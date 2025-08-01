import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import Booking from '@/models/Booking';
import mongoose from 'mongoose';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user is business owner or admin
    if (!['business_owner', 'admin', 'superadmin'].includes(session.user.role)) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    await connectDB();
    
    const businessId = session.user.businessId;
    
    // Get all staff for this business
    const staffMembers = await User.find({
      businessId,
      role: 'staff'
    }).lean();
    
    // Calculate total and active staff
    const totalStaff = staffMembers.length;
    const activeStaff = staffMembers.filter(staff => staff.isActive).length;
    
    // Get all completed bookings for this business
    const completedBookings = await Booking.find({
      businessId,
      status: 'completed'
    }).populate('serviceId').lean();
    
    // Calculate total revenue
    const totalRevenue = completedBookings.reduce((sum, booking) => {
      return sum + (booking.totalAmount || booking.serviceId?.price || 0);
    }, 0);
    
    // Calculate average rating (if ratings exist)
    let totalRating = 0;
    let ratingCount = 0;
    
    completedBookings.forEach(booking => {
      if (booking.rating) {
        totalRating += booking.rating;
        ratingCount++;
      }
    });
    
    const averageRating = ratingCount > 0 ? totalRating / ratingCount : 0;
    
    // Calculate staff performance metrics
    const staffPerformance = staffMembers.map(staff => {
      const staffBookings = completedBookings.filter(
        booking => booking.staffId && booking.staffId.toString() === (staff._id as any).toString()
      );
      
      const staffRevenue = staffBookings.reduce((sum, booking) => {
        return sum + (booking.totalAmount || booking.serviceId?.price || 0);
      }, 0);
      
      let staffRating = 0;
      let staffRatingCount = 0;
      
      staffBookings.forEach(booking => {
        if (booking.rating) {
          staffRating += booking.rating;
          staffRatingCount++;
        }
      });
      
      const averageStaffRating = staffRatingCount > 0 ? staffRating / staffRatingCount : 0;
      
      return {
        _id: staff._id,
        firstName: staff.firstName,
        lastName: staff.lastName,
        email: staff.email,
        isActive: staff.isActive,
        totalBookings: staffBookings.length,
        totalRevenue: staffRevenue,
        averageRating: averageStaffRating
      };
    });
    
    // Find top performer (by revenue)
    const topPerformer = staffPerformance.length > 0 
      ? staffPerformance.reduce((top, staff) => {
          return staff.totalRevenue > top.totalRevenue ? staff : top;
        }, staffPerformance[0])
      : null;
    
    return NextResponse.json({
      totalStaff,
      activeStaff,
      totalRevenue,
      averageRating,
      topPerformer
    });
    
  } catch (error) {
    console.error('Error fetching staff stats:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
