import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';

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

    const { status } = await request.json();
    const bookingId = params.id;

    // Validate status
    const validStatuses = ['pending', 'confirmed', 'completed', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return new Response(JSON.stringify({ error: 'Invalid status' }), { 
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // For now, just return success (in real implementation, update the booking in database)
    // TODO: Implement actual booking update when Booking model is created
    console.log(`Updating booking ${bookingId} to status: ${status}`);

    return new Response(JSON.stringify({ 
      success: true,
      message: `Booking status updated to ${status}`
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Booking update API error:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
