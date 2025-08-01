import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import Booking from '@/models/Booking';
import '@/models/Business'; // Import Business model to register schema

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

    // Get staff profile
    const staffProfile = await User.findById(staffId)
      .populate('businessId', 'name')
      .select('-password');

    if (!staffProfile) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    }

    // Get booking stats for this staff member
    const allBookings = await Booking.find({ staffId });
    const completedBookings = allBookings.filter(booking => booking.status === 'completed');
    
    const totalRevenue = completedBookings.reduce((sum, booking) => sum + (booking.totalAmount || 0), 0);
    
    // Calculate average rating
    const ratedBookings = allBookings.filter(booking => booking.rating && booking.rating > 0);
    const averageRating = ratedBookings.length > 0
      ? ratedBookings.reduce((sum, booking) => sum + booking.rating, 0) / ratedBookings.length
      : 0;

    // Default working hours if not set
    const defaultWorkingHours = {
      monday: { start: '09:00', end: '17:00', isWorking: true },
      tuesday: { start: '09:00', end: '17:00', isWorking: true },
      wednesday: { start: '09:00', end: '17:00', isWorking: true },
      thursday: { start: '09:00', end: '17:00', isWorking: true },
      friday: { start: '09:00', end: '17:00', isWorking: true },
      saturday: { start: '10:00', end: '16:00', isWorking: true },
      sunday: { start: '10:00', end: '16:00', isWorking: false }
    };

    // Default preferences if not set
    const defaultPreferences = {
      notifications: {
        email: true,
        sms: false,
        push: true
      },
      bookingReminders: true,
      autoAcceptBookings: false
    };

    const profile = {
      _id: staffProfile._id,
      name: staffProfile.name,
      email: staffProfile.email,
      phone: staffProfile.phone,
      avatar: staffProfile.avatar,
      role: staffProfile.role,
      specialties: staffProfile.specialties || [],
      workingHours: staffProfile.workingHours || defaultWorkingHours,
      bio: staffProfile.bio,
      experience: staffProfile.experience || 0,
      rating: averageRating,
      totalBookings: allBookings.length,
      completedBookings: completedBookings.length,
      totalRevenue,
      joinedDate: staffProfile.createdAt,
      isActive: staffProfile.isActive !== false,
      lastLogin: staffProfile.lastLogin,
      preferences: staffProfile.preferences || defaultPreferences
    };

    return NextResponse.json({ profile });

  } catch (error) {
    console.error('Error fetching staff profile:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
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
    const updates = await request.json();

    // Only allow certain fields to be updated
    const allowedUpdates = {
      name: updates.name,
      phone: updates.phone,
      bio: updates.bio,
      experience: updates.experience,
      specialties: updates.specialties,
      workingHours: updates.workingHours,
      preferences: updates.preferences
    };

    // Remove undefined values
    Object.keys(allowedUpdates).forEach(key => {
      if ((allowedUpdates as any)[key] === undefined) {
        delete (allowedUpdates as any)[key];
      }
    });

    const updatedProfile = await User.findByIdAndUpdate(
      staffId,
      { 
        ...allowedUpdates,
        updatedAt: new Date()
      },
      { new: true }
    ).select('-password');

    if (!updatedProfile) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    }

    return NextResponse.json({ 
      message: 'Profile updated successfully',
      profile: updatedProfile 
    });

  } catch (error) {
    console.error('Error updating staff profile:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
