import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import Booking from '@/models/Booking';
import mongoose from 'mongoose';
import { updateBalancesForCompletedBooking } from '@/lib/commissionUtils';

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user is business owner, staff, or admin
    if (!['business_owner', 'staff', 'admin', 'superadmin'].includes(session.user.role)) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    const bookingId = params.id;
    
    // Validate bookingId
    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return NextResponse.json(
        { error: 'Invalid booking ID' },
        { status: 400 }
      );
    }
    
    await connectDB();
    
    // Get the booking
    const booking = await Booking.findById(bookingId);
    
    if (!booking) {
      return NextResponse.json(
        { error: 'Booking not found' },
        { status: 404 }
      );
    }
    
    // Check if the user has permission to update this booking
    if (session.user.role === 'business_owner' && 
        booking.businessId.toString() !== session.user.businessId) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    if (session.user.role === 'staff' && 
        booking.staffId.toString() !== session.user.id) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Get status data from request body
    const { status } = await request.json();
    
    // Validate status
    if (!['pending', 'confirmed', 'completed', 'cancelled'].includes(status)) {
      return NextResponse.json(
        { error: 'Invalid status' },
        { status: 400 }
      );
    }
    
    // Update booking status
    const updatedBooking = await Booking.findByIdAndUpdate(
      bookingId,
      { $set: { status } },
      { new: true }
    );
    
    // If status is 'completed', update balances
    if (status === 'completed' && !booking.commissionProcessed) {
      await updateBalancesForCompletedBooking(bookingId);
    }
    
    return NextResponse.json({
      message: 'Booking status updated successfully',
      booking: {
        _id: updatedBooking._id,
        status: updatedBooking.status,
        appointmentDate: updatedBooking.appointmentDate,
        customerName: updatedBooking.customerName,
        serviceName: updatedBooking.serviceName,
        totalAmount: updatedBooking.totalAmount
      }
    });
    
  } catch (error) {
    console.error('Error updating booking status:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
