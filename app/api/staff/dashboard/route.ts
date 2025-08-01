import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import Booking from '@/models/Booking';
import User from '@/models/User';
import Service from '@/models/Service';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user is staff
    if (!['staff', 'admin', 'superadmin'].includes(session.user.role)) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    await connectDB();

    const staffId = session.user.id;
    
    // Get today's date range
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));
    
    // Get this week's date range
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay());
    startOfWeek.setHours(0, 0, 0, 0);
    
    // Get staff's appointments for today
    const todayAppointments = await Booking.find({
      staffId,
      appointmentDate: {
        $gte: startOfDay,
        $lte: endOfDay
      }
    }).populate('customerId', 'name email phone')
      .populate('serviceId', 'name price duration')
      .sort({ startTime: 1 });

    // Get completed appointments today
    const completedToday = await Booking.countDocuments({
      staffId,
      appointmentDate: {
        $gte: startOfDay,
        $lte: endOfDay
      },
      status: 'completed'
    });

    // Get upcoming appointments (next 7 days)
    const upcomingAppointments = await Booking.find({
      staffId,
      appointmentDate: {
        $gte: endOfDay,
        $lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      },
      status: { $in: ['confirmed', 'pending'] }
    }).populate('customerId', 'name email phone')
      .populate('serviceId', 'name price duration')
      .sort({ appointmentDate: 1, startTime: 1 })
      .limit(5);

    // Calculate total earnings this week
    const weeklyEarnings = await Booking.aggregate([
      {
        $match: {
          staffId: staffId,
          appointmentDate: { $gte: startOfWeek },
          status: 'completed'
        }
      },
      {
        $group: {
          _id: null,
          totalEarnings: { $sum: '$totalAmount' }
        }
      }
    ]);

    // Get recent customers (last 10 unique customers)
    const recentCustomers = await Booking.aggregate([
      {
        $match: {
          staffId: staffId,
          status: 'completed'
        }
      },
      {
        $sort: { appointmentDate: -1, createdAt: -1 }
      },
      {
        $group: {
          _id: '$customerId',
          lastVisit: { $first: '$appointmentDate' },
          totalBookings: { $sum: 1 },
          totalSpent: { $sum: '$totalAmount' },
          lastService: { $first: '$serviceId' }
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'customer'
        }
      },
      {
        $lookup: {
          from: 'services',
          localField: 'lastService',
          foreignField: '_id',
          as: 'service'
        }
      },
      {
        $project: {
          _id: 1,
          customerName: { $arrayElemAt: ['$customer.name', 0] },
          customerEmail: { $arrayElemAt: ['$customer.email', 0] },
          lastVisit: 1,
          totalBookings: 1,
          totalSpent: 1,
          lastServiceName: { $arrayElemAt: ['$service.name', 0] }
        }
      },
      {
        $sort: { lastVisit: -1 }
      },
      {
        $limit: 6
      }
    ]);

    // Find next appointment
    const nextAppointment = upcomingAppointments.length > 0 ? upcomingAppointments[0] : null;

    // Calculate customer rating (avg of last 10 completed bookings if ratings exist)
    const ratingsData = await Booking.aggregate([
      {
        $match: {
          staffId: staffId,
          status: 'completed',
          rating: { $exists: true, $ne: null }
        }
      },
      {
        $sort: { appointmentDate: -1 }
      },
      {
        $limit: 10
      },
      {
        $group: {
          _id: null,
          avgRating: { $avg: '$rating' },
          totalRatings: { $sum: 1 }
        }
      }
    ]);

    const customerRating = ratingsData.length > 0 ? 
      Math.round(ratingsData[0].avgRating * 10) / 10 : 0;

    return NextResponse.json({
      success: true,
      todayAppointments: todayAppointments.length,
      completedToday,
      totalEarnings: weeklyEarnings.length > 0 ? weeklyEarnings[0].totalEarnings : 0,
      customerRating,
      upcomingAppointments: upcomingAppointments.map(apt => ({
        _id: apt._id,
        customerName: apt.customerId?.name || 'New Customer',
        customerEmail: apt.customerId?.email || '',
        serviceName: apt.serviceId?.name || 'Unknown Service',
        appointmentDate: apt.appointmentDate,
        startTime: apt.startTime,
        endTime: apt.endTime,
        status: apt.status,
        totalAmount: apt.totalAmount || 0
      })),
      nextAppointment: nextAppointment ? {
        _id: nextAppointment._id,
        customerName: nextAppointment.customerId?.name || 'New Customer',
        serviceName: nextAppointment.serviceId?.name || 'Unknown Service',
        appointmentDate: nextAppointment.appointmentDate,
        startTime: nextAppointment.startTime,
        totalAmount: nextAppointment.totalAmount || 0
      } : null,
      recentCustomers: recentCustomers.map(customer => ({
        _id: customer._id,
        name: customer.customerName || 'New Customer',
        email: customer.customerEmail || '',
        lastVisit: customer.lastVisit,
        totalBookings: customer.totalBookings,
        totalSpent: customer.totalSpent,
        lastService: customer.lastServiceName || 'Unknown Service'
      }))
    });

  } catch (error) {
    console.error('Error fetching staff dashboard stats:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
