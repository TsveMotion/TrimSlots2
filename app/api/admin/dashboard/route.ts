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
      return NextResponse.json(
        { message: 'Unauthorized' },
        { status: 401 }
      );
    }

    await connectDB();

    // Get total counts
    const [totalBusinesses, totalUsers, totalBookings] = await Promise.all([
      Business.countDocuments({ isActive: true }),
      User.countDocuments({ isActive: true }),
      Booking.countDocuments(),
    ]);

    // Calculate monthly revenue (mock calculation for now)
    const currentMonth = new Date();
    currentMonth.setDate(1);
    const nextMonth = new Date(currentMonth);
    nextMonth.setMonth(nextMonth.getMonth() + 1);

    const monthlyBookings = await Booking.find({
      createdAt: { $gte: currentMonth, $lt: nextMonth },
      paymentStatus: 'paid'
    });

    const monthlyRevenue = monthlyBookings.reduce((sum, booking) => sum + booking.totalAmount, 0);

    // Get recent businesses
    const recentBusinesses = await Business.find({ isActive: true })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('name email isActive createdAt')
      .lean();

    // Get recent users
    const recentUsers = await User.find({ isActive: true })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('firstName lastName email role createdAt')
      .lean();

    return NextResponse.json({
      totalBusinesses,
      totalUsers,
      totalBookings,
      monthlyRevenue,
      recentBusinesses,
      recentUsers,
    });
  } catch (error) {
    console.error('Dashboard API error:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}
