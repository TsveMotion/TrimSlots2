import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import Booking from '@/models/Booking';
import Service from '@/models/Service';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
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

    // Verify staff member belongs to this business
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

    // Fetch bookings for this staff member with client details
    const bookings = await Booking.find({
      staffId: staffId,
      businessId: user.businessId
    })
    .populate('serviceId', 'name price')
    .sort({ appointmentDate: -1 })
    .limit(50) // Limit to recent 50 bookings
    .lean();

    // Format the client data
    const clients = bookings.map(booking => ({
      customerName: booking.customerName,
      customerEmail: booking.customerEmail,
      customerPhone: booking.customerPhone,
      serviceName: booking.serviceId?.name || 'Unknown Service',
      amount: booking.amount,
      appointmentDate: booking.appointmentDate,
      startTime: booking.startTime,
      status: booking.status,
      notes: booking.notes,
      createdAt: booking.createdAt
    }));

    return new Response(JSON.stringify({
      success: true,
      clients: clients,
      totalBookings: clients.length,
      staffName: `${staffMember.firstName} ${staffMember.lastName}`
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Staff clients API error:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
