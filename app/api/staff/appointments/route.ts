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
    const status = searchParams.get('status');
    const date = searchParams.get('date');
    const search = searchParams.get('search');

    console.log('Staff ID:', session.user.id);
    console.log('Filters:', { status, date, search });

    // Build query for the logged-in staff member
    let query: any = { 
      staffId: session.user.id 
    };

    // Add status filter
    if (status && status !== 'all') {
      query.status = status;
    }

    // Add date filter
    if (date) {
      const startDate = new Date(date);
      const endDate = new Date(date);
      endDate.setDate(endDate.getDate() + 1);
      
      query.appointmentDate = {
        $gte: startDate,
        $lt: endDate
      };
    }

    console.log('Query:', JSON.stringify(query));

    let appointments = await Booking.find(query)
      .populate('customerId', 'name email phone')
      .populate('serviceId', 'name price duration')
      .populate('businessId', 'name')
      .sort({ appointmentDate: -1, startTime: 1 });

    console.log('Found appointments:', appointments.length);

    // Apply search filter after population
    if (search) {
      appointments = appointments.filter(appointment => {
        const customerName = appointment.customerId?.name?.toLowerCase() || '';
        const serviceName = appointment.serviceId?.name?.toLowerCase() || '';
        const searchTerm = search.toLowerCase();
        
        return customerName.includes(searchTerm) || serviceName.includes(searchTerm);
      });
    }

    // Transform the data for the frontend
    const transformedAppointments = appointments.map(appointment => ({
      _id: appointment._id,
      customerName: appointment.customerId?.name || 'New Customer',
      customerEmail: appointment.customerId?.email || '',
      customerPhone: appointment.customerId?.phone || '',
      serviceName: appointment.serviceId?.name || 'Standard Service',
      appointmentDate: appointment.appointmentDate,
      startTime: appointment.startTime,
      endTime: appointment.endTime,
      status: appointment.status,
      totalAmount: appointment.totalAmount || 0,
      notes: appointment.notes,
      customerNotes: appointment.customerNotes,
      createdAt: appointment.createdAt
    }));

    console.log('Transformed appointments:', transformedAppointments.length);

    return NextResponse.json({ 
      success: true,
      appointments: transformedAppointments 
    });

  } catch (error: any) {
    console.error('Error fetching staff appointments:', error);
    return NextResponse.json(
      { error: 'Internal server error', message: error?.message || 'Unknown error' },
      { status: 500 }
    );
  }
}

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

    const { appointmentId, status } = await request.json();

    if (!appointmentId || !status) {
      return NextResponse.json(
        { error: 'Appointment ID and status are required' },
        { status: 400 }
      );
    }

    // Find and update the appointment, ensuring it belongs to this staff member
    const appointment = await Booking.findOneAndUpdate(
      { 
        _id: appointmentId, 
        staffId: session.user.id 
      },
      { 
        status,
        updatedAt: new Date()
      },
      { new: true }
    );

    if (!appointment) {
      return NextResponse.json(
        { error: 'Appointment not found or access denied' },
        { status: 404 }
      );
    }

    return NextResponse.json({ 
      message: 'Appointment updated successfully',
      appointment 
    });

  } catch (error) {
    console.error('Error updating appointment:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
