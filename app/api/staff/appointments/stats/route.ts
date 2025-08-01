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

    const staffId = session.user.id;
    console.log('Calculating stats for staff ID:', staffId);

    // Get all appointments for this staff member
    const allAppointments = await Booking.find({ staffId })
      .populate('customerId', 'name email')
      .populate('serviceId', 'name price');

    console.log('Total appointments found:', allAppointments.length);

    // Calculate today's date
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    console.log('Today date for filtering:', today.toISOString());

    // Calculate stats
    const totalAppointments = allAppointments.length;
    
    const todayAppointments = allAppointments.filter(appointment => {
      if (!appointment.appointmentDate) return false;
      const appointmentDate = new Date(appointment.appointmentDate);
      appointmentDate.setHours(0, 0, 0, 0);
      return appointmentDate.getTime() === today.getTime();
    }).length;

    console.log('Today appointments count:', todayAppointments);

    const pendingAppointments = allAppointments.filter(
      appointment => appointment.status === 'pending'
    ).length;

    console.log('Pending appointments count:', pendingAppointments);

    const completedAppointments = allAppointments.filter(
      appointment => appointment.status === 'completed'
    ).length;

    console.log('Completed appointments count:', completedAppointments);

    const totalRevenue = allAppointments
      .filter(appointment => 
        appointment.status === 'completed' || 
        appointment.paymentStatus === 'paid'
      )
      .reduce((sum, appointment) => {
        // Get price from serviceId if it exists
        const price = appointment.serviceId?.price || appointment.totalAmount || 0;
        return sum + price;
      }, 0);

    console.log('Total revenue:', totalRevenue);

    // Calculate average rating (if ratings exist)
    const ratedAppointments = allAppointments.filter(
      appointment => appointment.rating && appointment.rating > 0
    );
    const averageRating = ratedAppointments.length > 0
      ? ratedAppointments.reduce((sum, appointment) => sum + appointment.rating, 0) / ratedAppointments.length
      : 0;

    const stats = {
      totalAppointments,
      todayAppointments,
      pendingAppointments,
      completedAppointments,
      totalRevenue,
      averageRating
    };

    console.log('Final stats:', stats);

    return NextResponse.json(stats);

  } catch (error: any) {
    console.error('Error fetching appointment stats:', error);
    return NextResponse.json(
      { error: 'Internal server error', message: error?.message || 'Unknown error' },
      { status: 500 }
    );
  }
}
