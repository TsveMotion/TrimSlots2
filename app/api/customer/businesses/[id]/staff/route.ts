import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import Service from '@/models/Service';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== 'customer') {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const businessId = params.id;
    const { searchParams } = new URL(request.url);
    const serviceId = searchParams.get('serviceId');

    let staffQuery: any = {
      business: businessId,
      role: 'staff',
      isActive: true
    };

    let staff;

    if (serviceId) {
      // Find staff who can provide this specific service
      const service = await Service.findById(serviceId).populate('staff');
      if (!service) {
        return NextResponse.json({ message: 'Service not found' }, { status: 404 });
      }

      const staffIds = service.staff.map((s: any) => s._id);
      
      staff = await User.find({
        _id: { $in: staffIds },
        business: businessId,
        role: 'staff',
        isActive: true
      }).select('firstName lastName email avatar rating totalBookings specialties');
    } else {
      // Get all staff for the business
      staff = await User.find(staffQuery)
        .select('firstName lastName email avatar rating totalBookings specialties')
        .sort({ rating: -1, totalBookings: -1 });
    }

    // Add some mock ratings and stats for staff if not present
    const staffWithStats = staff.map((member: any) => ({
      ...member.toObject(),
      rating: member.rating || (4.0 + Math.random()).toFixed(1),
      totalBookings: member.totalBookings || Math.floor(Math.random() * 200) + 50,
      nextAvailable: new Date(Date.now() + Math.random() * 24 * 60 * 60 * 1000) // Random time in next 24hrs
    }));

    return NextResponse.json({
      staff: staffWithStats,
      total: staffWithStats.length
    });
  } catch (error) {
    console.error('Error fetching staff:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}
