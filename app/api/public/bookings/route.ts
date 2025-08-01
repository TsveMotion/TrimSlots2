import { NextRequest } from 'next/server';
import connectDB from '@/lib/mongodb';
import Booking from '@/models/Booking';
import User from '@/models/User';
import Service from '@/models/Service';
import Business from '@/models/Business';

export async function POST(request: NextRequest) {
  try {
    const bookingData = await request.json();
    
    const {
      businessId,
      serviceId,
      staffId,
      customerName,
      customerEmail,
      customerPhone,
      appointmentDate,
      startTime,
      notes,
      paymentIntentId,
      totalAmount
    } = bookingData;

    // Validate required fields
    if (!businessId || !serviceId || !staffId || !customerName || 
        !customerEmail || !customerPhone || !appointmentDate || 
        !startTime || !paymentIntentId || !totalAmount) {
      return Response.json({ 
        success: false, 
        error: 'Missing required fields' 
      }, { status: 400 });
    }

    await connectDB();

    // Verify business, service, and staff exist
    const [business, service, staff] = await Promise.all([
      Business.findById(businessId),
      Service.findById(serviceId),
      User.findById(staffId)
    ]);

    if (!business) {
      return Response.json({ 
        success: false, 
        error: 'Business not found' 
      }, { status: 404 });
    }

    if (!service) {
      return Response.json({ 
        success: false, 
        error: 'Service not found' 
      }, { status: 404 });
    }

    if (!staff) {
      return Response.json({ 
        success: false, 
        error: 'Staff member not found' 
      }, { status: 404 });
    }

    // Check if the time slot is available
    const appointmentDateTime = new Date(`${appointmentDate}T${startTime}`);
    const endTime = new Date(appointmentDateTime.getTime() + service.duration * 60000);
    
    const existingBooking = await Booking.findOne({
      businessId,
      staffId,
      appointmentDate: new Date(appointmentDate),
      startTime,
      status: { $nin: ['cancelled', 'no_show'] }
    });

    if (existingBooking) {
      return Response.json({ 
        success: false, 
        error: 'This time slot is already booked' 
      }, { status: 409 });
    }

    // Create or find customer user
    let customer = await User.findOne({ 
      email: customerEmail.toLowerCase(),
      role: 'customer' 
    });

    if (!customer) {
      // Check if user exists with different role first
      const existingUser = await User.findOne({ 
        email: customerEmail.toLowerCase() 
      });
      
      if (existingUser) {
        // User exists but is not a customer - use existing user for booking
        customer = existingUser;
      } else {
        // Create new customer user
        const nameParts = customerName.trim().split(' ');
        const firstName = nameParts[0] || customerName;
        const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : 'Customer';
        
        customer = new User({
          firstName,
          lastName,
          email: customerEmail.toLowerCase(),
          phone: customerPhone,
          role: 'customer',
          isActive: true,
          // No password needed for customers created through public booking
          password: 'no-password-needed'
        });
        
        await customer.save();
      }
    }

    // Calculate end time
    const endTimeString = endTime.toTimeString().slice(0, 5);

    // Create the booking
    const newBooking = new Booking({
      businessId,
      customerId: customer._id,
      staffId,
      serviceId,
      appointmentDate: new Date(appointmentDate),
      startTime,
      endTime: endTimeString,
      status: 'confirmed', // Since payment was successful
      notes: notes || '',
      totalAmount,
      paymentStatus: 'paid',
      paymentIntentId,
      reminderSent: false
    });

    await newBooking.save();

    // Populate the booking with related data for response
    const populatedBooking = await Booking.findById(newBooking._id)
      .populate('serviceId', 'name duration price')
      .populate('staffId', 'firstName lastName')
      .populate('businessId', 'name email phone address');

    return Response.json({
      success: true,
      message: 'Booking created successfully',
      booking: {
        _id: populatedBooking._id,
        appointmentDate: populatedBooking.appointmentDate,
        startTime: populatedBooking.startTime,
        endTime: populatedBooking.endTime,
        status: populatedBooking.status,
        totalAmount: populatedBooking.totalAmount,
        service: populatedBooking.serviceId,
        staff: populatedBooking.staffId,
        business: populatedBooking.businessId
      }
    });

  } catch (error) {
    console.error('Error creating booking:', error);
    return Response.json({ 
      success: false, 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}
