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
    const status = searchParams.get('status') || 'all';
    const limit = parseInt(searchParams.get('limit') || '10');
    const page = parseInt(searchParams.get('page') || '1');

    // Build query
    let query: any = { customer: session.user.id };

    if (status !== 'all') {
      query.status = status;
    }

    // Get customer's bookings
    const bookings = await Booking.find(query)
      .populate('business', 'name address phone')
      .populate('service', 'name duration price category')
      .populate('staff', 'firstName lastName avatar')
      .populate('customer', 'firstName lastName email')
      .sort({ appointmentDate: -1, startTime: -1 })
      .limit(limit)
      .skip((page - 1) * limit);

    const total = await Booking.countDocuments(query);

    // Add status counts
    const statusCounts = await Booking.aggregate([
      { $match: { customer: session.user.id } },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    const statusSummary = statusCounts.reduce((acc: any, item: any) => {
      acc[item._id] = item.count;
      return acc;
    }, {});

    return NextResponse.json({
      bookings,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      },
      statusSummary
    });
  } catch (error) {
    console.error('Error fetching bookings:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== 'customer') {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const body = await request.json();
    const {
      businessId,
      serviceId,
      staffId,
      appointmentDate,
      startTime,
      notes
    } = body;

    // Validate required fields
    if (!businessId || !serviceId || !staffId || !appointmentDate || !startTime) {
      return NextResponse.json(
        { message: 'All booking details are required' },
        { status: 400 }
      );
    }

    // Validate business exists and is active
    const business = await Business.findById(businessId);
    if (!business || !business.isActive) {
      return NextResponse.json(
        { message: 'Business not found or inactive' },
        { status: 404 }
      );
    }

    // Validate service exists and belongs to business
    const service = await Service.findById(serviceId);
    if (!service || service.business.toString() !== businessId) {
      return NextResponse.json(
        { message: 'Service not found or does not belong to this business' },
        { status: 404 }
      );
    }

    // Validate staff exists and belongs to business
    const staff = await User.findById(staffId);
    if (!staff || staff.business.toString() !== businessId || staff.role !== 'staff') {
      return NextResponse.json(
        { message: 'Staff member not found or does not belong to this business' },
        { status: 404 }
      );
    }

    // Calculate end time based on service duration
    const startDateTime = new Date(`${appointmentDate}T${startTime}`);
    const endDateTime = new Date(startDateTime.getTime() + service.duration * 60000);
    const endTime = endDateTime.toTimeString().slice(0, 5);

    // Check for conflicts with existing bookings
    const conflictingBooking = await Booking.findOne({
      staff: staffId,
      appointmentDate: new Date(appointmentDate),
      $or: [
        {
          startTime: { $lte: startTime },
          endTime: { $gt: startTime }
        },
        {
          startTime: { $lt: endTime },
          endTime: { $gte: endTime }
        },
        {
          startTime: { $gte: startTime },
          endTime: { $lte: endTime }
        }
      ],
      status: { $in: ['confirmed', 'in_progress'] }
    });

    if (conflictingBooking) {
      return NextResponse.json(
        { message: 'Time slot is no longer available' },
        { status: 409 }
      );
    }

    // Generate booking reference
    const bookingReference = `BK${Date.now().toString().slice(-8)}`;

    // Create booking
    const booking = new Booking({
      business: businessId,
      customer: session.user.id,
      staff: staffId,
      service: serviceId,
      appointmentDate: new Date(appointmentDate),
      startTime,
      endTime,
      status: 'confirmed',
      totalAmount: service.price,
      bookingReference,
      paymentStatus: 'pending',
      notes,
      createdAt: new Date()
    });

    await booking.save();

    // Populate the booking for response
    const populatedBooking = await Booking.findById(booking._id)
      .populate('business', 'name address phone')
      .populate('service', 'name duration price category')
      .populate('staff', 'firstName lastName avatar')
      .populate('customer', 'firstName lastName email');

    // TODO: Send confirmation email/SMS
    // TODO: Create calendar event
    // TODO: Process payment if required

    return NextResponse.json({
      message: 'Booking created successfully',
      booking: populatedBooking
    }, { status: 201 });
  } catch (error) {
    console.error('Error creating booking:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}
