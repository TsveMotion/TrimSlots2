import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import Booking from '@/models/Booking';
import Service from '@/models/Service';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user has appropriate role
    if (!['business_owner', 'admin', 'superadmin'].includes(session.user.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    await connectDB();

    // Get user's business ID
    const user = await User.findById(session.user.id);
    if (!user) {
      return Response.json({ error: 'User not found' }, { status: 404 });
    }

    const businessId = user.businessId;
    if (!businessId && session.user.role === 'business_owner') {
      return Response.json({ error: 'Business not found' }, { status: 404 });
    }

    // Fetch all bookings for this business with populated data
    const allBookings = await Booking.find({ businessId })
      .populate('customerId', 'name email createdAt')
      .populate('serviceId', 'name price')
      .sort({ createdAt: -1 });

    // Fetch all services for this business
    const allServices = await Service.find({ businessId, isActive: true });

    // Calculate date ranges
    const now = new Date();
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);

    // Calculate revenue metrics
    const totalRevenue = allBookings
      .filter(b => b.status === 'completed' || b.paymentStatus === 'paid')
      .reduce((sum, b) => sum + b.totalAmount, 0);

    const thisMonthRevenue = allBookings
      .filter(b => {
        const bookingDate = new Date(b.appointmentDate);
        return bookingDate >= thisMonthStart && (b.status === 'completed' || b.paymentStatus === 'paid');
      })
      .reduce((sum, b) => sum + b.totalAmount, 0);

    const lastMonthRevenue = allBookings
      .filter(b => {
        const bookingDate = new Date(b.appointmentDate);
        return bookingDate >= lastMonthStart && bookingDate <= lastMonthEnd && (b.status === 'completed' || b.paymentStatus === 'paid');
      })
      .reduce((sum, b) => sum + b.totalAmount, 0);

    const revenueGrowth = lastMonthRevenue > 0 ? ((thisMonthRevenue - lastMonthRevenue) / lastMonthRevenue * 100) : 0;

    // Calculate booking metrics
    const thisMonthBookings = allBookings.filter(b => {
      const bookingDate = new Date(b.appointmentDate);
      return bookingDate >= thisMonthStart;
    }).length;

    const completedBookings = allBookings.filter(b => b.status === 'completed').length;
    const cancelledBookings = allBookings.filter(b => b.status === 'cancelled').length;

    // Calculate customer metrics
    const uniqueCustomers = new Set(allBookings.map(b => b.customerId?.toString()).filter(Boolean));
    const totalCustomers = uniqueCustomers.size;

    const newCustomersThisMonth = new Set(
      allBookings
        .filter(b => {
          if (!b.customerId?.createdAt) return false;
          const joinDate = new Date(b.customerId.createdAt);
          return joinDate >= thisMonthStart;
        })
        .map(b => b.customerId?._id.toString())
        .filter(Boolean)
    ).size;

    const returningCustomers = totalCustomers - newCustomersThisMonth;
    const retentionRate = totalCustomers > 0 ? (returningCustomers / totalCustomers * 100) : 0;

    // Calculate service metrics
    const serviceBookingCounts: Record<string, number> = {};
    allBookings.forEach(booking => {
      if (booking.serviceId?.name) {
        serviceBookingCounts[booking.serviceId.name] = (serviceBookingCounts[booking.serviceId.name] || 0) + 1;
      }
    });

    const mostPopularService = Object.keys(serviceBookingCounts).length > 0 
      ? Object.keys(serviceBookingCounts).reduce((a, b) => serviceBookingCounts[a] > serviceBookingCounts[b] ? a : b)
      : 'No services booked';

    const averageServicePrice = allServices.length > 0 
      ? allServices.reduce((sum, service) => sum + service.price, 0) / allServices.length 
      : 0;

    // Generate chart data for the last 6 months
    const monthLabels = [];
    const monthlyRevenue = [];
    const monthlyBookings = [];

    for (let i = 5; i >= 0; i--) {
      const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const nextMonthDate = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      
      const monthName = monthDate.toLocaleDateString('en-US', { month: 'short' });
      monthLabels.push(monthName);

      const monthRevenue = allBookings
        .filter(b => {
          const bookingDate = new Date(b.appointmentDate);
          return bookingDate >= monthDate && bookingDate < nextMonthDate && (b.status === 'completed' || b.paymentStatus === 'paid');
        })
        .reduce((sum, b) => sum + b.totalAmount, 0);
      
      const monthBookingCount = allBookings
        .filter(b => {
          const bookingDate = new Date(b.appointmentDate);
          return bookingDate >= monthDate && bookingDate < nextMonthDate;
        }).length;

      monthlyRevenue.push(Math.round(monthRevenue * 100) / 100);
      monthlyBookings.push(monthBookingCount);
    }

    const analytics = {
      revenue: {
        total: Math.round(totalRevenue * 100) / 100,
        thisMonth: Math.round(thisMonthRevenue * 100) / 100,
        lastMonth: Math.round(lastMonthRevenue * 100) / 100,
        growth: Math.round(revenueGrowth * 100) / 100
      },
      bookings: {
        total: allBookings.length,
        thisMonth: thisMonthBookings,
        completed: completedBookings,
        cancelled: cancelledBookings
      },
      customers: {
        total: totalCustomers,
        new: newCustomersThisMonth,
        returning: returningCustomers,
        retention: Math.round(retentionRate * 100) / 100
      },
      services: {
        mostPopular: mostPopularService,
        totalServices: allServices.length,
        averagePrice: Math.round(averageServicePrice * 100) / 100
      },
      chartData: {
        labels: monthLabels,
        revenue: monthlyRevenue,
        bookings: monthlyBookings
      }
    };

    return Response.json(analytics);

  } catch (error) {
    console.error('Error fetching analytics:', error);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
