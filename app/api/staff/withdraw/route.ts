import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import { Payout } from '@/models/Commission';

export async function POST(request: NextRequest) {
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
    
    // Get withdrawal data from request body
    const { amount, paymentMethod = 'bacs' } = await request.json();
    
    // Validate amount
    if (typeof amount !== 'number' || amount <= 0) {
      return NextResponse.json(
        { error: 'Invalid withdrawal amount' },
        { status: 400 }
      );
    }
    
    // Get staff member
    const staffMember = await User.findById(staffId);
    
    if (!staffMember) {
      return NextResponse.json(
        { error: 'Staff member not found' },
        { status: 404 }
      );
    }
    
    // Check if staff has enough balance
    if (!staffMember.balance || staffMember.balance < amount) {
      return NextResponse.json(
        { error: 'Insufficient balance' },
        { status: 400 }
      );
    }
    
    // Create a new payout request
    const payout = await Payout.create({
      userId: staffId,
      businessId: staffMember.businessId,
      amount,
      status: 'pending', // Set as pending until approved by business owner
      paymentMethod,
      paymentDetails: {
        bankName: staffMember.bankDetails?.bankName || '',
        accountNumber: staffMember.bankDetails?.accountNumber || '',
        sortCode: staffMember.bankDetails?.sortCode || '',
      },
      requestedAt: new Date(),
    });
    
    return NextResponse.json({
      message: 'Withdrawal request submitted successfully',
      payout: {
        _id: payout._id,
        amount,
        status: payout.status,
        paymentMethod,
        createdAt: payout.createdAt
      }
    });
    
  } catch (error) {
    console.error('Error processing withdrawal request:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
