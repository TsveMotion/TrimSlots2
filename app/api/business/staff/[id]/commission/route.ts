import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import mongoose from 'mongoose';

export async function PUT(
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
    
    // Get commission data from request body
    const { commissionType, commissionPercentage, fixedCommission } = await request.json();
    
    // Validate commission data
    if (!['percentage', 'fixed', 'full'].includes(commissionType)) {
      return NextResponse.json(
        { error: 'Invalid commission type' },
        { status: 400 }
      );
    }
    
    // Update staff commission settings
    const updateData: any = { commissionType };
    
    if (commissionType === 'percentage') {
      if (typeof commissionPercentage !== 'number' || 
          commissionPercentage < 0 || 
          commissionPercentage > 100) {
        return NextResponse.json(
          { error: 'Invalid commission percentage' },
          { status: 400 }
        );
      }
      updateData.commissionPercentage = commissionPercentage;
    } else if (commissionType === 'fixed') {
      if (typeof fixedCommission !== 'number' || fixedCommission < 0) {
        return NextResponse.json(
          { error: 'Invalid fixed commission amount' },
          { status: 400 }
        );
      }
      updateData.fixedCommission = fixedCommission;
    }
    
    // Update the staff member
    const updatedStaff = await User.findByIdAndUpdate(
      staffId,
      { $set: updateData },
      { new: true }
    );
    
    return NextResponse.json({
      message: 'Commission settings updated successfully',
      staff: {
        _id: updatedStaff._id,
        firstName: updatedStaff.firstName,
        lastName: updatedStaff.lastName,
        commissionType: updatedStaff.commissionType,
        commissionPercentage: updatedStaff.commissionPercentage,
        fixedCommission: updatedStaff.fixedCommission
      }
    });
    
  } catch (error) {
    console.error('Error updating staff commission:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
