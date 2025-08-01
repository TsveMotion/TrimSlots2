import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import Booking from '@/models/Booking';
import User from '@/models/User';
import { Payout } from '@/models/Commission';
import '@/models/Service'; // Import Service model to register schema
import mongoose from 'mongoose';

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
    
    // Get all completed bookings for this staff member
    const completedBookings = await Booking.find({ 
      staffId, 
      status: 'completed',
      paymentStatus: 'paid'
    })
    .populate('serviceId', 'name price duration')
    .sort({ appointmentDate: -1 });

    // Calculate total earnings - all completed bookings are immediately available
    let totalEarnings = 0;
    let availableEarnings = 0;
    
    completedBookings.forEach(booking => {
      const price = booking.serviceId?.price || booking.totalAmount || 0;
      totalEarnings += price;
      // All completed bookings are immediately available for withdrawal
      availableEarnings += price;
    });
    
    // No pending earnings - funds are released immediately upon completion
    const pendingEarnings = 0;

    // Calculate earnings by month for the current year
    const currentYear = new Date().getFullYear();
    const monthlyEarnings = Array(12).fill(0);
    
    completedBookings.forEach(booking => {
      const bookingDate = new Date(booking.appointmentDate);
      if (bookingDate.getFullYear() === currentYear) {
        const month = bookingDate.getMonth();
        const price = booking.serviceId?.price || booking.totalAmount || 0;
        monthlyEarnings[month] += price;
      }
    });

    // Get user data to check balance, commission settings, and bank details
    const user = await User.findById(staffId).select('balance commissionType commissionPercentage fixedCommission bankDetails');
    
    // Get recent payouts from database
    const recentPayouts = await Payout.find({ 
      userId: staffId 
    })
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();
    
    // Format payouts for frontend
    const formattedPayouts = recentPayouts.map(payout => ({
      id: payout._id ? payout._id.toString() : '',
      date: payout.createdAt,
      amount: payout.amount || 0,
      status: payout.status || 'completed',
      method: payout.paymentMethod || 'BACS Transfer'
    }));

    // Get current balance from user record (this represents manually added balance)
    const manualBalance = user?.balance || 0;
    
    // Total available for withdrawal = available earnings + manual balance
    const totalAvailableForWithdrawal = availableEarnings + manualBalance;

    return NextResponse.json({
      totalEarnings,
      pendingEarnings,
      availableEarnings,
      pendingPayout: totalAvailableForWithdrawal,
      monthlyEarnings,
      recentPayouts: formattedPayouts,
      bankDetails: user?.bankDetails || { bankName: '', accountNumber: '', sortCode: '' },
      completedBookings: completedBookings.map(booking => ({
        _id: booking._id,
        serviceName: booking.serviceId?.name || 'Unknown Service',
        appointmentDate: booking.appointmentDate,
        amount: booking.serviceId?.price || booking.totalAmount || 0,
        customerName: booking.customerName || 'Unknown Customer',
        status: 'available' // All completed bookings are immediately available
      }))
    });

  } catch (error) {
    console.error('Error fetching payout data:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Update bank details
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
    const body = await request.json();
    const { bankName, accountNumber, sortCode } = body;

    console.log('PUT /api/staff/payouts - Request body:', body);
    console.log('Extracted fields:', { bankName, accountNumber, sortCode });

    // Validate bank details
    if (!bankName || !accountNumber || !sortCode) {
      console.log('Validation failed - missing fields:', { 
        hasBankName: !!bankName, 
        hasAccountNumber: !!accountNumber, 
        hasSortCode: !!sortCode 
      });
      return NextResponse.json({ 
        error: 'All bank details are required',
        details: {
          bankName: !bankName ? 'Bank name is required' : null,
          accountNumber: !accountNumber ? 'Account number is required' : null,
          sortCode: !sortCode ? 'Sort code is required' : null
        }
      }, { status: 400 });
    }

    // Enhanced validation
    const errors: string[] = [];
    
    if (bankName.trim().length < 2) {
      errors.push('Bank name must be at least 2 characters');
    }
    
    if (bankName.length > 50) {
      errors.push('Bank name must be less than 50 characters');
    }
    
    // Clean sort code and validate
    const cleanSortCode = sortCode.replace(/[-\s]/g, '');
    if (!/^\d{6}$/.test(cleanSortCode)) {
      errors.push('Sort code must be exactly 6 digits');
    }
    
    // Clean account number and validate
    const cleanAccountNumber = accountNumber.replace(/[^\d]/g, '');
    if (!/^\d{8}$/.test(cleanAccountNumber)) {
      errors.push('Account number must be exactly 8 digits');
    }
    
    if (errors.length > 0) {
      console.log('Validation errors:', errors);
      return NextResponse.json({ 
        error: 'Validation failed', 
        details: errors 
      }, { status: 400 });
    }

    // Update user's bank details
    const updatedUser = await User.findByIdAndUpdate(
      staffId,
      { 
        bankDetails: {
          bankName,
          accountNumber,
          sortCode
        } 
      },
      { new: true }
    ).select('bankDetails');

    if (!updatedUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      bankDetails: updatedUser.bankDetails
    });

  } catch (error) {
    console.error('Error updating bank details:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Process withdrawal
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
    const body = await request.json();
    const { amount } = body;

    console.log('POST /api/staff/payouts - Withdrawal request:', { staffId, body, amount });

    // Validate withdrawal amount
    if (!amount || amount <= 0) {
      console.log('Withdrawal validation failed - invalid amount:', { amount, hasAmount: !!amount, isPositive: amount > 0 });
      return NextResponse.json({ error: 'Valid withdrawal amount is required' }, { status: 400 });
    }

    // Get user data and calculate available earnings
    const user = await User.findById(staffId).select('balance bankDetails');
    
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Calculate available earnings from completed bookings
    const completedBookings = await Booking.find({
      staffId,
      status: 'completed'
    }).populate('serviceId', 'price');
    
    let availableEarnings = 0;
    completedBookings.forEach(booking => {
      const price = booking.serviceId?.price || booking.totalAmount || 0;
      availableEarnings += price;
    });
    
    // Subtract any previous withdrawals
    const previousWithdrawals = await Payout.aggregate([
      {
        $match: {
          userId: staffId,
          status: { $in: ['completed', 'processing'] }
        }
      },
      {
        $group: {
          _id: null,
          totalWithdrawn: { $sum: '$amount' }
        }
      }
    ]);
    
    const totalWithdrawn = previousWithdrawals.length > 0 ? previousWithdrawals[0].totalWithdrawn : 0;
    const actualBalance = availableEarnings - totalWithdrawn;

    console.log('User data retrieved:', { 
      hasUser: !!user, 
      hasBankDetails: !!user?.bankDetails,
      bankName: user?.bankDetails?.bankName,
      accountNumber: user?.bankDetails?.accountNumber ? 'SET' : 'NOT_SET',
      sortCode: user?.bankDetails?.sortCode ? 'SET' : 'NOT_SET',
      availableEarnings,
      totalWithdrawn,
      actualBalance
    });

    // Check if user has bank details
    if (!user.bankDetails?.bankName || !user.bankDetails?.accountNumber || !user.bankDetails?.sortCode) {
      console.log('Withdrawal failed - missing bank details:', {
        hasBankName: !!user.bankDetails?.bankName,
        hasAccountNumber: !!user.bankDetails?.accountNumber,
        hasSortCode: !!user.bankDetails?.sortCode
      });
      return NextResponse.json({ error: 'Bank details must be set before withdrawing' }, { status: 400 });
    }

    // Check if user has sufficient balance
    if (actualBalance < amount) {
      console.log('Withdrawal failed - insufficient balance:', { actualBalance, requestedAmount: amount });
      return NextResponse.json({ error: 'Insufficient balance' }, { status: 400 });
    }

    // Start a session for transaction
    const session2 = await mongoose.startSession();
    session2.startTransaction();

    try {
      // Update user balance
      const updatedUser = await User.findByIdAndUpdate(
        staffId,
        { $inc: { balance: -amount } },
        { new: true, session: session2 }
      ).select('balance');

      // Create payout record
      const newPayout = await Payout.create(
        [{
          userId: staffId,
          amount,
          status: 'processing',
          paymentMethod: 'BACS Transfer',
          description: `Withdrawal to ${user.bankDetails.bankName} account ending in ${user.bankDetails.accountNumber.slice(-4)}`,
          createdAt: new Date()
        }],
        { session: session2 }
      );

      await session2.commitTransaction();
      session2.endSession();

      return NextResponse.json({
        success: true,
        newBalance: updatedUser.balance,
        payout: {
          id: newPayout[0]._id,
          date: newPayout[0].createdAt,
          amount: newPayout[0].amount,
          status: newPayout[0].status,
          method: newPayout[0].paymentMethod
        }
      });

    } catch (txError) {
      // If an error occurred, abort the transaction
      await session2.abortTransaction();
      session2.endSession();
      throw txError;
    }

  } catch (error) {
    console.error('Error processing withdrawal:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
