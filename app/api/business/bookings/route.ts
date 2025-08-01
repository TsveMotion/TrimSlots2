import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import Booking from '@/models/Booking';
import Service from '@/models/Service';

export async function GET(request: NextRequest) {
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

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const period = searchParams.get('period');

    // Build query for real bookings
    let query: any = { businessId: user.businessId };
    
    // Filter by status
    if (status && status !== 'all') {
      query.status = status;
    }
    
    // Filter by period
    if (period && period !== 'all') {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      
      switch (period) {
        case 'today':
          const tomorrow = new Date(today);
          tomorrow.setDate(tomorrow.getDate() + 1);
          query.appointmentDate = {
            $gte: today,
            $lt: tomorrow
          };
          break;
        case 'week':
          const weekEnd = new Date(today);
          weekEnd.setDate(weekEnd.getDate() + 7);
          query.appointmentDate = {
            $gte: today,
            $lt: weekEnd
          };
          break;
        case 'month':
          const monthEnd = new Date(today);
          monthEnd.setMonth(monthEnd.getMonth() + 1);
          query.appointmentDate = {
            $gte: today,
            $lt: monthEnd
          };
          break;
      }
    }
    
    // Fetch real bookings from database
    const bookings = await Booking.find(query)
      .populate('customerId', 'firstName lastName email phone')
      .populate('serviceId', 'name price')
      .populate('staffId', 'firstName lastName')
      .sort({ appointmentDate: -1, startTime: -1 })
      .lean();
    
    // Format bookings for frontend
    const formattedBookings = bookings.map((booking: any) => {
      const customer = booking.customerId as any;
      const service = booking.serviceId as any;
      const staff = booking.staffId as any;
      
      return {
        _id: booking._id.toString(),
        customerName: `${customer?.firstName || ''} ${customer?.lastName || ''}`.trim(),
        customerEmail: customer?.email || '',
        customerPhone: customer?.phone || '',
        serviceName: service?.name || 'Unknown Service',
        servicePrice: service?.price || 0,
        staffName: staff ? `${staff.firstName} ${staff.lastName}` : 'Unassigned',
        appointmentDate: booking.appointmentDate,
        startTime: booking.startTime,
        endTime: booking.endTime,
        status: booking.status,
        totalAmount: booking.totalAmount || service?.price || 0,
        paymentStatus: booking.paymentStatus || 'pending',
        notes: booking.notes || '',
        createdAt: booking.createdAt.toISOString(),
        updatedAt: booking.updatedAt.toISOString()
      };
    });

    return new Response(JSON.stringify({
      bookings: formattedBookings,
      total: formattedBookings.length
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Bookings API error:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
