import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import Booking from '@/models/Booking';

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session || (session.user.role !== 'business_owner' && session.user.role !== 'admin' && session.user.role !== 'superadmin')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { 
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    await connectDB();

    // Get user's business ID
    const user = await User.findById(session.user.id);
    if (!user || !user.businessId) {
      return new Response(JSON.stringify({ error: 'Business not found' }), { 
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const staffId = params.id;
    const { isActive } = await request.json();

    // Find staff member and verify they belong to this business
    const staffMember = await User.findOne({
      _id: staffId,
      businessId: user.businessId,
      role: { $in: ['staff', 'business_owner'] }
    });

    if (!staffMember) {
      return new Response(JSON.stringify({ error: 'Staff member not found' }), { 
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Update staff member
    staffMember.isActive = isActive;
    await staffMember.save();

    return new Response(JSON.stringify({ 
      success: true,
      message: `Staff member ${isActive ? 'activated' : 'deactivated'} successfully`
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Staff update API error:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session || (session.user.role !== 'business_owner' && session.user.role !== 'admin' && session.user.role !== 'superadmin')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { 
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    await connectDB();

    // Get user's business ID
    const user = await User.findById(session.user.id);
    if (!user || !user.businessId) {
      return new Response(JSON.stringify({ error: 'Business not found' }), { 
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const staffId = params.id;

    // Find staff member and verify they belong to this business
    const staffMember = await User.findOne({
      _id: staffId,
      businessId: user.businessId,
      role: { $in: ['staff', 'business_owner'] }
    });

    if (!staffMember) {
      return new Response(JSON.stringify({ error: 'Staff member not found' }), { 
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Prevent deleting the business owner themselves
    if (staffMember._id.toString() === session.user.id) {
      return new Response(JSON.stringify({ error: 'Cannot delete yourself' }), { 
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Cancel any pending bookings for this staff member
    await Booking.updateMany(
      { 
        staffId: staffId,
        status: { $in: ['pending', 'confirmed'] },
        appointmentDate: { $gte: new Date() }
      },
      { status: 'cancelled' }
    );

    // Delete the staff member
    await User.findByIdAndDelete(staffId);

    return new Response(JSON.stringify({ 
      success: true,
      message: 'Staff member deleted successfully'
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Staff delete API error:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
