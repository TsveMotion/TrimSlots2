import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import Booking from '@/models/Booking';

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

    const { searchParams } = new URL(request.url);
    const view = searchParams.get('view') || 'week'; // day, week, month
    const date = searchParams.get('date') || new Date().toISOString().split('T')[0];

    const staffId = session.user.id;
    const selectedDate = new Date(date);

    let startDate: Date;
    let endDate: Date;

    // Calculate date range based on view
    switch (view) {
      case 'day':
        startDate = new Date(selectedDate);
        startDate.setHours(0, 0, 0, 0);
        endDate = new Date(selectedDate);
        endDate.setHours(23, 59, 59, 999);
        break;
      
      case 'month':
        startDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
        endDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 1, 0);
        endDate.setHours(23, 59, 59, 999);
        break;
      
      case 'week':
      default:
        // Get start of week (Monday)
        const dayOfWeek = selectedDate.getDay();
        const daysToSubtract = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // Sunday = 0, Monday = 1
        startDate = new Date(selectedDate);
        startDate.setDate(selectedDate.getDate() - daysToSubtract);
        startDate.setHours(0, 0, 0, 0);
        
        // Get end of week (Sunday)
        endDate = new Date(startDate);
        endDate.setDate(startDate.getDate() + 6);
        endDate.setHours(23, 59, 59, 999);
        break;
    }

    // Fetch appointments for the date range
    const appointments = await Booking.find({
      staffId,
      appointmentDate: {
        $gte: startDate,
        $lte: endDate
      }
    })
    .populate('customerId', 'name email phone')
    .populate('serviceId', 'name price duration')
    .sort({ appointmentDate: 1, startTime: 1 });

    // Transform appointments for calendar display
    const scheduleData = appointments.map(appointment => ({
      _id: appointment._id,
      title: `${appointment.serviceId?.name || 'Service'} - ${appointment.customerId?.name || 'Customer'}`,
      customerName: appointment.customerId?.name || 'Unknown Customer',
      customerEmail: appointment.customerId?.email || '',
      customerPhone: appointment.customerId?.phone || '',
      serviceName: appointment.serviceId?.name || 'Unknown Service',
      servicePrice: appointment.serviceId?.price || 0,
      serviceDuration: appointment.serviceId?.duration || 0,
      date: appointment.appointmentDate,
      startTime: appointment.startTime,
      endTime: appointment.endTime,
      status: appointment.status,
      totalAmount: appointment.totalAmount,
      notes: appointment.notes,
      createdAt: appointment.createdAt
    }));

    return NextResponse.json({
      schedule: scheduleData,
      view,
      startDate,
      endDate
    });

  } catch (error) {
    console.error('Error fetching staff schedule:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
