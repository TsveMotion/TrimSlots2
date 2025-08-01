import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import Booking from '@/models/Booking';
import Service from '@/models/Service';
import User from '@/models/User';
import Business from '@/models/Business';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== 'customer') {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const { searchParams } = new URL(request.url);
    const staffId = searchParams.get('staffId');
    const date = searchParams.get('date');
    const serviceId = searchParams.get('serviceId');

    if (!staffId || !date || !serviceId) {
      return NextResponse.json(
        { message: 'Staff ID, date, and service ID are required' },
        { status: 400 }
      );
    }

    // Get staff member and validate
    const staff = await User.findById(staffId);
    if (!staff || staff.role !== 'staff') {
      return NextResponse.json({ message: 'Staff member not found' }, { status: 404 });
    }

    // Get service details
    const service = await Service.findById(serviceId);
    if (!service) {
      return NextResponse.json({ message: 'Service not found' }, { status: 404 });
    }

    // Get business to check business hours
    const business = await Business.findById(staff.business);
    if (!business) {
      return NextResponse.json({ message: 'Business not found' }, { status: 404 });
    }

    // Parse date
    const requestedDate = new Date(date);
    const dayOfWeek = requestedDate.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();

    // Get business hours for the day
    const businessHours = business.businessHours?.find(
      (hours: any) => hours.day.toLowerCase() === dayOfWeek
    );

    if (!businessHours || !businessHours.isOpen) {
      return NextResponse.json({
        timeSlots: [],
        message: 'Business is closed on this day'
      });
    }

    // Generate time slots based on business hours and service duration
    const startTime = new Date(`${date}T${businessHours.openTime}`);
    const endTime = new Date(`${date}T${businessHours.closeTime}`);
    const serviceDuration = service.duration; // in minutes

    // Get existing bookings for the staff member on this date
    const startOfDay = new Date(requestedDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(requestedDate);
    endOfDay.setHours(23, 59, 59, 999);

    const existingBookings = await Booking.find({
      staff: staffId,
      appointmentDate: {
        $gte: startOfDay,
        $lt: endOfDay
      },
      status: { $in: ['confirmed', 'in_progress'] }
    }).select('startTime endTime');

    // Generate available time slots
    const timeSlots = [];
    const slotInterval = 30; // 30-minute intervals
    let currentTime = new Date(startTime);

    while (currentTime < endTime) {
      const slotEndTime = new Date(currentTime.getTime() + serviceDuration * 60000);
      
      // Check if this slot conflicts with existing bookings
      const isConflicting = existingBookings.some((booking: any) => {
        const bookingStart = new Date(`${date}T${booking.startTime}`);
        const bookingEnd = new Date(`${date}T${booking.endTime}`);
        
        return (
          (currentTime >= bookingStart && currentTime < bookingEnd) ||
          (slotEndTime > bookingStart && slotEndTime <= bookingEnd) ||
          (currentTime <= bookingStart && slotEndTime >= bookingEnd)
        );
      });

      // Check if slot ends before business closes
      const isWithinBusinessHours = slotEndTime <= endTime;

      // Don't show slots in the past
      const now = new Date();
      const isInFuture = currentTime > now;

      if (isWithinBusinessHours && isInFuture) {
        timeSlots.push({
          time: currentTime.toTimeString().slice(0, 5), // HH:MM format
          available: !isConflicting,
          endTime: slotEndTime.toTimeString().slice(0, 5)
        });
      }

      // Move to next slot
      currentTime = new Date(currentTime.getTime() + slotInterval * 60000);
    }

    // If it's today, filter out past times
    if (requestedDate.toDateString() === new Date().toDateString()) {
      const now = new Date();
      const currentHour = now.getHours();
      const currentMinute = now.getMinutes();
      
      timeSlots.forEach((slot: any) => {
        const [slotHour, slotMinute] = slot.time.split(':').map(Number);
        if (slotHour < currentHour || (slotHour === currentHour && slotMinute <= currentMinute)) {
          slot.available = false;
        }
      });
    }

    return NextResponse.json({
      timeSlots,
      businessHours: {
        open: businessHours.openTime,
        close: businessHours.closeTime
      },
      serviceDuration,
      date
    });
  } catch (error) {
    console.error('Error fetching availability:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}
