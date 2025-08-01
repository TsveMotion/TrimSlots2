import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import Service from '@/models/Service';
import Booking from '@/models/Booking';
import User from '@/models/User';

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

    // Get staff user to find their business
    const staffUser = await User.findById(staffId);
    if (!staffUser || !staffUser.businessId) {
      return NextResponse.json({ error: 'Staff member not associated with a business' }, { status: 400 });
    }

    // Get all services for the business
    const allServices = await Service.find({ 
      businessId: staffUser.businessId 
    });

    const activeServices = allServices.filter(service => service.isActive);

    // Get bookings by this staff member
    const allBookings = await Booking.find({ 
      staffId: staffUser._id 
    }).populate('serviceId', 'name');

    const completedBookings = allBookings.filter(booking => booking.status === 'completed');

    // Calculate total revenue from completed bookings
    const totalRevenue = completedBookings.reduce((sum, booking) => {
      // Get price from serviceId if it exists
      const price = booking.serviceId?.price || booking.totalAmount || 0;
      return sum + price;
    }, 0);

    // Calculate average rating
    const ratedBookings = allBookings.filter(booking => booking.rating && booking.rating > 0);
    const averageRating = ratedBookings.length > 0
      ? ratedBookings.reduce((sum, booking) => sum + booking.rating, 0) / ratedBookings.length
      : 0;

    // Find most popular service
    const serviceBookingCounts = new Map();
    allBookings.forEach(booking => {
      if (booking.serviceId) {
        const serviceId = booking.serviceId._id.toString();
        const serviceName = booking.serviceId.name;
        const current = serviceBookingCounts.get(serviceId) || { name: serviceName, count: 0 };
        serviceBookingCounts.set(serviceId, { name: serviceName, count: current.count + 1 });
      }
    });

    let popularService = '';
    let maxCount = 0;
    serviceBookingCounts.forEach(({ name, count }) => {
      if (count > maxCount) {
        maxCount = count;
        popularService = name;
      }
    });

    const stats = {
      totalServices: allServices.length,
      activeServices: activeServices.length,
      totalBookings: allBookings.length,
      totalRevenue,
      averageRating,
      popularService
    };

    return NextResponse.json(stats);

  } catch (error) {
    console.error('Error fetching service stats:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
