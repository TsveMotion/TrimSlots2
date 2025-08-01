import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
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

    const { searchParams } = new URL(request.url);
    const sortBy = searchParams.get('sortBy') || 'lastVisit';

    const staffId = session.user.id;

    // Get all bookings for this staff member with customer and service details
    const allBookings = await Booking.find({ staffId })
      .populate('customerId', 'name email phone createdAt')
      .populate('serviceId', 'name price')
      .sort({ createdAt: -1 });

    // Group bookings by customer and calculate stats
    const customerMap = new Map();
    
    allBookings.forEach(booking => {
      if (!booking.customerId) return;
      
      const customerId = booking.customerId._id.toString();
      const customer = booking.customerId;
      
      if (!customerMap.has(customerId)) {
        customerMap.set(customerId, {
          _id: customerId,
          name: customer.name,
          email: customer.email,
          phone: customer.phone,
          totalBookings: 0,
          completedBookings: 0,
          totalSpent: 0,
          lastVisit: null,
          nextAppointment: null,
          preferredServices: new Map(),
          ratings: [],
          createdAt: customer.createdAt
        });
      }
      
      const customerData = customerMap.get(customerId);
      customerData.totalBookings++;
      
      if (booking.status === 'completed') {
        customerData.completedBookings++;
        customerData.totalSpent += booking.totalAmount || 0;
        
        // Update last visit
        const bookingDate = new Date(booking.appointmentDate);
        if (!customerData.lastVisit || bookingDate > new Date(customerData.lastVisit)) {
          customerData.lastVisit = booking.appointmentDate;
        }
      }
      
      // Track next appointment (future confirmed bookings)
      if (['confirmed', 'pending'].includes(booking.status)) {
        const bookingDate = new Date(booking.appointmentDate);
        const now = new Date();
        if (bookingDate > now) {
          if (!customerData.nextAppointment || bookingDate < new Date(customerData.nextAppointment)) {
            customerData.nextAppointment = booking.appointmentDate;
          }
        }
      }
      
      // Track preferred services
      if (booking.serviceId) {
        const serviceName = booking.serviceId.name;
        const currentCount = customerData.preferredServices.get(serviceName) || 0;
        customerData.preferredServices.set(serviceName, currentCount + 1);
      }
      
      // Track ratings
      if (booking.rating && booking.rating > 0) {
        customerData.ratings.push(booking.rating);
      }
    });

    // Transform customer data for response
    const customers = Array.from(customerMap.values()).map(customer => {
      // Convert preferred services to array
      const preferredServicesArray = Array.from(customer.preferredServices.entries() as [string, number][])
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([service]) => service);

      // Calculate average rating
      const averageRating = customer.ratings.length > 0
        ? customer.ratings.reduce((sum: number, rating: number) => sum + rating, 0) / customer.ratings.length
        : 0;

      // Determine customer status
      let status = 'new';
      if (customer.totalBookings >= 10 || customer.totalSpent >= 500) {
        status = 'vip';
      } else if (customer.totalBookings >= 3) {
        status = 'regular';
      }
      
      // Check if inactive (no visits in last 3 months)
      if (customer.lastVisit) {
        const lastVisitDate = new Date(customer.lastVisit);
        const threeMonthsAgo = new Date();
        threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
        if (lastVisitDate < threeMonthsAgo) {
          status = 'inactive';
        }
      }

      return {
        _id: customer._id,
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        totalBookings: customer.totalBookings,
        completedBookings: customer.completedBookings,
        totalSpent: customer.totalSpent,
        lastVisit: customer.lastVisit,
        nextAppointment: customer.nextAppointment,
        preferredServices: preferredServicesArray,
        averageRating,
        status,
        createdAt: customer.createdAt
      };
    });

    // Sort customers based on sortBy parameter
    customers.sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'totalSpent':
          return b.totalSpent - a.totalSpent;
        case 'totalBookings':
          return b.totalBookings - a.totalBookings;
        case 'lastVisit':
        default:
          if (!a.lastVisit && !b.lastVisit) return 0;
          if (!a.lastVisit) return 1;
          if (!b.lastVisit) return -1;
          return new Date(b.lastVisit).getTime() - new Date(a.lastVisit).getTime();
      }
    });

    return NextResponse.json({ 
      customers 
    });

  } catch (error) {
    console.error('Error fetching staff customers:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
