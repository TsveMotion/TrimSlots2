import { NextRequest } from 'next/server';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const businessId = searchParams.get('businessId');

    if (!businessId) {
      return Response.json({ 
        success: false, 
        error: 'Business ID is required' 
      }, { status: 400 });
    }

    await connectDB();

    // Get all active staff members for the business
    const staff = await User.find({ 
      businessId,
      role: { $in: ['staff', 'business_owner'] },
      isActive: true 
    }).select('firstName lastName email');

    return Response.json({
      success: true,
      staff: staff.map(member => ({
        _id: member._id.toString(),
        firstName: member.firstName,
        lastName: member.lastName,
        email: member.email
      }))
    });

  } catch (error) {
    console.error('Error fetching staff:', error);
    return Response.json({ 
      success: false, 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}
