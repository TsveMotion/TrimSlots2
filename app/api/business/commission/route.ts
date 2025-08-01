import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import { Commission } from '@/models/Commission';

// GET endpoint to retrieve business commission settings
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
    
    // Get commission settings for this business
    let commissionSettings = await Commission.findOne({ businessId });
    
    // If no settings exist, create default settings
    if (!commissionSettings) {
      commissionSettings = await Commission.create({
        businessId,
        platformFeePercentage: 5, // 5% for superadmin
        defaultStaffCommissionType: 'percentage',
        defaultStaffCommissionPercentage: 50,
        defaultStaffFixedCommission: 0
      });
    }
    
    return NextResponse.json({
      platformFeePercentage: commissionSettings.platformFeePercentage,
      defaultStaffCommissionType: commissionSettings.defaultStaffCommissionType,
      defaultStaffCommissionPercentage: commissionSettings.defaultStaffCommissionPercentage,
      defaultStaffFixedCommission: commissionSettings.defaultStaffFixedCommission
    });
    
  } catch (error) {
    console.error('Error fetching commission settings:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT endpoint to update business commission settings
export async function PUT(request: NextRequest) {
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
    
    // Get commission data from request body
    const { 
      defaultStaffCommissionType, 
      defaultStaffCommissionPercentage, 
      defaultStaffFixedCommission 
    } = await request.json();
    
    // Validate commission data
    if (defaultStaffCommissionType && 
        !['percentage', 'fixed', 'full'].includes(defaultStaffCommissionType)) {
      return NextResponse.json(
        { error: 'Invalid commission type' },
        { status: 400 }
      );
    }
    
    if (defaultStaffCommissionType === 'percentage' && 
        (typeof defaultStaffCommissionPercentage !== 'number' || 
         defaultStaffCommissionPercentage < 0 || 
         defaultStaffCommissionPercentage > 100)) {
      return NextResponse.json(
        { error: 'Invalid commission percentage' },
        { status: 400 }
      );
    }
    
    if (defaultStaffCommissionType === 'fixed' && 
        (typeof defaultStaffFixedCommission !== 'number' || 
         defaultStaffFixedCommission < 0)) {
      return NextResponse.json(
        { error: 'Invalid fixed commission amount' },
        { status: 400 }
      );
    }
    
    // Update or create commission settings
    const updateData: any = {};
    
    if (defaultStaffCommissionType) {
      updateData.defaultStaffCommissionType = defaultStaffCommissionType;
    }
    
    if (typeof defaultStaffCommissionPercentage === 'number') {
      updateData.defaultStaffCommissionPercentage = defaultStaffCommissionPercentage;
    }
    
    if (typeof defaultStaffFixedCommission === 'number') {
      updateData.defaultStaffFixedCommission = defaultStaffFixedCommission;
    }
    
    // Update or create commission settings
    const commissionSettings = await Commission.findOneAndUpdate(
      { businessId },
      { $set: updateData },
      { new: true, upsert: true }
    );
    
    return NextResponse.json({
      message: 'Commission settings updated successfully',
      platformFeePercentage: commissionSettings.platformFeePercentage,
      defaultStaffCommissionType: commissionSettings.defaultStaffCommissionType,
      defaultStaffCommissionPercentage: commissionSettings.defaultStaffCommissionPercentage,
      defaultStaffFixedCommission: commissionSettings.defaultStaffFixedCommission
    });
    
  } catch (error) {
    console.error('Error updating commission settings:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
