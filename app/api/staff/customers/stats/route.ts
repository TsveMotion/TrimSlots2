import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import Booking from '@/models/Booking';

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

    // Get all bookings for this staff member
    const allBookings = await Booking.find({ staffId })
      .populate('customerId', 'name email createdAt');

    // Calculate unique customers
    const uniqueCustomers = new Set();
    let totalRevenue = 0;
    const customerStats = new Map();

    allBookings.forEach(booking => {
      if (booking.customerId) {
        const customerId = booking.customerId._id.toString();
        uniqueCustomers.add(customerId);

        // Track customer stats for classification
        if (!customerStats.has(customerId)) {
          customerStats.set(customerId, {
            totalBookings: 0,
            totalSpent: 0,
            lastVisit: null,
            createdAt: booking.customerId.createdAt
          });
        }

        const stats = customerStats.get(customerId);
        stats.totalBookings++;

        if (booking.status === 'completed') {
          stats.totalSpent += booking.totalAmount || 0;
          totalRevenue += booking.totalAmount || 0;

          // Update last visit
          const bookingDate = new Date(booking.appointmentDate);
          if (!stats.lastVisit || bookingDate > new Date(stats.lastVisit)) {
            stats.lastVisit = booking.appointmentDate;
          }
        }
      }
    });

    const totalCustomers = uniqueCustomers.size;

    // Classify customers
    let newCustomers = 0;
    let regularCustomers = 0;
    let vipCustomers = 0;

    customerStats.forEach(stats => {
      if (stats.totalBookings >= 10 || stats.totalSpent >= 500) {
        vipCustomers++;
      } else if (stats.totalBookings >= 3) {
        regularCustomers++;
      } else {
        newCustomers++;
      }
    });

    // Calculate average spending per customer
    const averageSpending = totalCustomers > 0 ? totalRevenue / totalCustomers : 0;

    const statsResponse = {
      totalCustomers,
      newCustomers,
      regularCustomers,
      vipCustomers,
      totalRevenue,
      averageSpending
    };

    return NextResponse.json(statsResponse);

  } catch (error) {
    console.error('Error fetching customer stats:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
