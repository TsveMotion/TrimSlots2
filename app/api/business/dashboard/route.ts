import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import Business from '@/models/Business';
import Booking from '@/models/Booking';
import Service from '@/models/Service';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session || (session.user.role !== 'business_owner' && session.user.role !== 'admin' && session.user.role !== 'superadmin')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { 
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    await connectDB();

    // Get user's business ID
    const user = await User.findById(session.user.id);
    if (!user || !user.businessId) {
      return new Response(JSON.stringify({ error: 'Business not found' }), { 
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const businessId = user.businessId;

    // Calculate date ranges
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() - today.getDay());
    
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 7);
    
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 1);

    // Fetch real bookings from database
    const allBookings = await Booking.find({ businessId })
      .populate('customerId', 'name email')
      .populate('serviceId', 'name price')
      .populate('staffId', 'name email')
      .sort({ createdAt: -1 });

    // Calculate stats using real data
    const todayBookings = allBookings.filter(booking => {
      const bookingDate = new Date(booking.appointmentDate);
      return bookingDate >= today && bookingDate < tomorrow;
    }).length;

    const weekBookings = allBookings.filter(booking => {
      const bookingDate = new Date(booking.appointmentDate);
      return bookingDate >= weekStart && bookingDate < weekEnd;
    }).length;

    const monthBookings = allBookings.filter(booking => {
      const bookingDate = new Date(booking.appointmentDate);
      return bookingDate >= monthStart && bookingDate < monthEnd;
    }).length;

    const totalRevenue = allBookings
      .filter(booking => booking.status === 'completed' || booking.paymentStatus === 'paid')
      .reduce((sum, booking) => sum + booking.totalAmount, 0);

    // Get upcoming bookings (next 5)
    const upcomingBookings = allBookings
      .filter(booking => {
        const bookingDate = new Date(booking.appointmentDate);
        return bookingDate > new Date() && (booking.status === 'confirmed' || booking.status === 'pending');
      })
      .sort((a, b) => new Date(a.appointmentDate).getTime() - new Date(b.appointmentDate).getTime())
      .slice(0, 5)
      .map(booking => ({
        _id: booking._id,
        customerName: booking.customerId?.name || 'Unknown Customer',
        customerEmail: booking.customerId?.email || '',
        serviceName: booking.serviceId?.name || 'Unknown Service',
        appointmentDateTime: booking.appointmentDate,
        status: booking.status,
        totalAmount: booking.totalAmount,
        createdAt: booking.createdAt
      }));

    // Get recent bookings (last 5)
    const recentBookings = allBookings
      .slice(0, 5)
      .map(booking => ({
        _id: booking._id,
        customerName: booking.customerId?.name || 'Unknown Customer',
        customerEmail: booking.customerId?.email || '',
        serviceName: booking.serviceId?.name || 'Unknown Service',
        appointmentDateTime: booking.appointmentDate,
        status: booking.status,
        totalAmount: booking.totalAmount,
        createdAt: booking.createdAt
      }));

    // Calculate popular services
    const serviceStats: Record<string, { name: string; bookings: number; revenue: number }> = {};
    allBookings.forEach(booking => {
      if (booking.serviceId && booking.serviceId.name) {
        const serviceName = booking.serviceId.name;
        if (!serviceStats[serviceName]) {
          serviceStats[serviceName] = { name: serviceName, bookings: 0, revenue: 0 };
        }
        serviceStats[serviceName].bookings += 1;
        if (booking.status === 'completed' || booking.paymentStatus === 'paid') {
          serviceStats[serviceName].revenue += booking.totalAmount;
        }
      }
    });
    
    const popularServices = Object.values(serviceStats)
      .sort((a, b) => b.bookings - a.bookings)
      .slice(0, 5);

    // Calculate staff performance
    const staffStats: Record<string, { name: string; bookingsCompleted: number; revenue: number; rating: number }> = {};
    allBookings.forEach(booking => {
      if (booking.staffId && booking.staffId.name) {
        const staffName = booking.staffId.name;
        if (!staffStats[staffName]) {
          staffStats[staffName] = { 
            name: staffName, 
            bookingsCompleted: 0, 
            revenue: 0,
            rating: 4.5 // Default rating - you can implement a real rating system later
          };
        }
        if (booking.status === 'completed') {
          staffStats[staffName].bookingsCompleted += 1;
          if (booking.paymentStatus === 'paid') {
            staffStats[staffName].revenue += booking.totalAmount;
          }
        }
      }
    });
    
    const staffPerformance = Object.values(staffStats)
      .sort((a, b) => b.bookingsCompleted - a.bookingsCompleted)
      .slice(0, 5);

    const dashboardStats = {
      todayBookings,
      weekBookings,
      monthBookings,
      totalRevenue,
      upcomingBookings,
      recentBookings,
      staffPerformance,
      popularServices
    };

    return new Response(JSON.stringify(dashboardStats), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Dashboard API error:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
