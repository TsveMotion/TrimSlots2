import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import Business from '@/models/Business';
import Booking from '@/models/Booking';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session || (session.user.role !== 'admin' && session.user.role !== 'superadmin')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const { searchParams } = new URL(request.url);
    const period = searchParams.get('period') || '30'; // days
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(period));

    // Get total counts
    const [totalUsers, totalBusinesses, totalBookings] = await Promise.all([
      User.countDocuments(),
      Business.countDocuments(),
      Booking.countDocuments()
    ]);

    // Get new registrations in period
    const [newUsers, newBusinesses, newBookings] = await Promise.all([
      User.countDocuments({ createdAt: { $gte: startDate } }),
      Business.countDocuments({ createdAt: { $gte: startDate } }),
      Booking.countDocuments({ createdAt: { $gte: startDate } })
    ]);

    // Get user role distribution
    const userRoleDistribution = await User.aggregate([
      {
        $group: {
          _id: '$role',
          count: { $sum: 1 }
        }
      }
    ]);

    // Get business status distribution
    const businessStatusDistribution = await Business.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Get booking status distribution
    const bookingStatusDistribution = await Booking.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Get daily registrations for the period
    const dailyRegistrations = await User.aggregate([
      {
        $match: {
          createdAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$createdAt'
            }
          },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { _id: 1 }
      }
    ]);

    // Get daily bookings for the period
    const dailyBookings = await Booking.aggregate([
      {
        $match: {
          createdAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$createdAt'
            }
          },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { _id: 1 }
      }
    ]);

    // Get recent activities
    const recentUsers = await User.find()
      .select('-password')
      .sort({ createdAt: -1 })
      .limit(5);

    const recentBusinesses = await Business.find()
      .sort({ createdAt: -1 })
      .limit(5);

    const recentBookings = await Booking.find()
      .populate('customerId', 'firstName lastName email')
      .populate('businessId', 'name')
      .sort({ createdAt: -1 })
      .limit(5);

    return NextResponse.json({
      overview: {
        totalUsers,
        totalBusinesses,
        totalBookings,
        newUsers,
        newBusinesses,
        newBookings
      },
      distributions: {
        userRoles: userRoleDistribution,
        businessStatus: businessStatusDistribution,
        bookingStatus: bookingStatusDistribution
      },
      charts: {
        dailyRegistrations,
        dailyBookings
      },
      recent: {
        users: recentUsers,
        businesses: recentBusinesses,
        bookings: recentBookings
      }
    });

  } catch (error) {
    console.error('Error fetching analytics:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
