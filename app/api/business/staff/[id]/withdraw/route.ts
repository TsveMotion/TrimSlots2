import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import mongoose from 'mongoose';
import { Payout } from '@/models/Commission';

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    
    // Check authentication
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }
    
    // Check if user is business owner or admin
    if (!['business_owner', 'admin', 'superadmin'].includes(session.user.role)) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403 }
      );
    }
    
    const staffId = params.id;
    
    // Validate staffId
    if (!mongoose.Types.ObjectId.isValid(staffId)) {
      return NextResponse.json(
        { error: 'Invalid staff ID' },
        { status: 400 }
      );
    }
    
    await connectDB();
    
    // Get the staff member
    const staffMember = await User.findById(staffId);
    
    if (!staffMember) {
      return NextResponse.json(
        { error: 'Staff member not found' },
        { status: 404 }
      );
    }
    
    // Check if the staff member belongs to the business owner's business
    if (session.user.role === 'business_owner' && 
        staffMember.businessId.toString() !== session.user.businessId) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403 }
      );
    }
    
    // Get withdrawal data from request body
    const { amount, paymentMethod = 'bacs' } = await request.json();
    
    // Validate amount
    if (typeof amount !== 'number' || amount <= 0) {
      return NextResponse.json(
        { error: 'Invalid withdrawal amount' },
        { status: 400 }
      );
    }
    
    // Check if staff has enough balance
    if (!staffMember.balance || staffMember.balance < amount) {
      return NextResponse.json(
        { error: 'Insufficient balance' },
        { status: 400 }
      );
    }
    
    // Create a new payout record
    const payout = await Payout.create({
      userId: staffId,
      businessId: staffMember.businessId,
      amount,
      status: 'completed', // Mark as completed immediately for now
      paymentMethod,
      paymentDetails: {
        bankName: staffMember.bankDetails?.bankName || '',
        accountNumber: staffMember.bankDetails?.accountNumber || '',
        sortCode: staffMember.bankDetails?.sortCode || '',
      },
      processedBy: session.user.id,
      processedAt: new Date(),
    });
    
    // Update staff balance
    const updatedStaff = await User.findByIdAndUpdate(
      staffId,
      { $inc: { balance: -amount } }, // Decrease balance by withdrawal amount
      { new: true }
    );
    
    return NextResponse.json({
      message: 'Withdrawal processed successfully',
      payout: {
        _id: payout._id,
        amount,
        status: payout.status,
        paymentMethod,
        createdAt: payout.createdAt
      },
      staff: {
        _id: updatedStaff._id,
        firstName: updatedStaff.firstName,
        lastName: updatedStaff.lastName,
        balance: updatedStaff.balance
      }
    });
    
  } catch (error) {
    console.error('Error processing withdrawal:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
