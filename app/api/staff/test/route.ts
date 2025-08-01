import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import Booking from '@/models/Booking';
import Service from '@/models/Service';
import User from '@/models/User';
import { ObjectId } from 'mongodb';

// Helper function to generate random date within range
function randomDate(start: Date, end: Date) {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

// Helper function to generate random time string (HH:MM)
function randomTime(startHour = 9, endHour = 17) {
  const hour = Math.floor(Math.random() * (endHour - startHour + 1)) + startHour;
  const minute = Math.random() > 0.5 ? 0 : 30; // Either 00 or 30 minutes
  return `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
}

// Helper function to calculate end time based on start time and duration
function calculateEndTime(startTime: string, durationMinutes: number) {
  const [hours, minutes] = startTime.split(':').map(Number);
  const totalMinutes = hours * 60 + minutes + durationMinutes;
  const endHours = Math.floor(totalMinutes / 60);
  const endMinutes = totalMinutes % 60;
  return `${endHours.toString().padStart(2, '0')}:${endMinutes.toString().padStart(2, '0')}`;
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user is staff or admin
    if (!['staff', 'admin', 'superadmin'].includes(session.user.role)) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    await connectDB();

    const staffId = session.user.id;
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action') || 'status';
    
    if (action === 'status') {
      // Get current status
      const bookingsCount = await Booking.countDocuments({ staffId });
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayEnd = new Date();
      todayEnd.setHours(23, 59, 59, 999);
      
      const todayBookingsCount = await Booking.countDocuments({
        staffId,
        appointmentDate: { $gte: todayStart, $lte: todayEnd }
      });
      
      const pendingBookingsCount = await Booking.countDocuments({
        staffId,
        status: 'pending'
      });
      
      return NextResponse.json({
        message: 'Current staff bookings status',
        staffId,
        totalBookings: bookingsCount,
        todayBookings: todayBookingsCount,
        pendingBookings: pendingBookingsCount
      });
    }
    
    if (action === 'generate') {
      // First, clear existing bookings for this staff
      const deleteResult = await Booking.deleteMany({ staffId });
      console.log(`Deleted ${deleteResult.deletedCount} existing bookings`);
      
      // Get services for this staff's business
      const staffUser = await User.findById(staffId);
      if (!staffUser || !staffUser.businessId) {
        return NextResponse.json({ error: 'Staff user or business not found' }, { status: 404 });
      }
      
      const services = await Service.find({ businessId: staffUser.businessId });
      if (!services || services.length === 0) {
        return NextResponse.json({ error: 'No services found for this business' }, { status: 404 });
      }
      
      // Get some customers (or create dummy ones if needed)
      let customers = await User.find({ role: 'customer' }).limit(5);
      if (!customers || customers.length === 0) {
        // Create dummy customers
        const dummyCustomers = [
          { name: 'John Doe', email: 'john@example.com', phone: '555-1234' },
          { name: 'Jane Smith', email: 'jane@example.com', phone: '555-5678' },
          { name: 'Bob Johnson', email: 'bob@example.com', phone: '555-9012' }
        ];
        
        customers = await Promise.all(dummyCustomers.map(async (customer) => {
          return await User.create({
            ...customer,
            role: 'customer',
            password: 'password123' // In a real app, this would be hashed
          });
        }));
      }
      
      // Generate random bookings
      const now = new Date();
      const pastStart = new Date(now);
      pastStart.setDate(pastStart.getDate() - 30); // 30 days ago
      
      const futureEnd = new Date(now);
      futureEnd.setDate(futureEnd.getDate() + 30); // 30 days in future
      
      // Generate 10 bookings
      const bookingsToCreate = [];
      
      // Create 1 booking for today
      const todayBooking = {
        customerId: customers[0]._id,
        staffId,
        businessId: staffUser.businessId,
        serviceId: services[0]._id,
        appointmentDate: new Date(),
        startTime: randomTime(),
        endTime: calculateEndTime(randomTime(), services[0].duration || 60),
        status: 'confirmed',
        totalAmount: services[0].price || 25,
        notes: 'Today booking test',
        createdAt: new Date()
      };
      bookingsToCreate.push(todayBooking);
      
      // Create 2 pending bookings
      for (let i = 0; i < 2; i++) {
        const futureDate = randomDate(now, futureEnd);
        const service = services[Math.floor(Math.random() * services.length)];
        const startTime = randomTime();
        
        bookingsToCreate.push({
          customerId: customers[Math.floor(Math.random() * customers.length)]._id,
          staffId,
          businessId: staffUser.businessId,
          serviceId: service._id,
          appointmentDate: futureDate,
          startTime,
          endTime: calculateEndTime(startTime, service.duration || 60),
          status: 'pending',
          totalAmount: service.price || 25,
          notes: 'Pending booking test',
          createdAt: new Date()
        });
      }
      
      // Create 3 completed bookings in the past
      for (let i = 0; i < 3; i++) {
        const pastDate = randomDate(pastStart, now);
        const service = services[Math.floor(Math.random() * services.length)];
        const startTime = randomTime();
        
        bookingsToCreate.push({
          customerId: customers[Math.floor(Math.random() * customers.length)]._id,
          staffId,
          businessId: staffUser.businessId,
          serviceId: service._id,
          appointmentDate: pastDate,
          startTime,
          endTime: calculateEndTime(startTime, service.duration || 60),
          status: 'completed',
          totalAmount: service.price || 25,
          notes: 'Completed booking test',
          createdAt: new Date(pastDate.getTime() - 86400000) // Created 1 day before appointment
        });
      }
      
      // Create 4 more bookings with various statuses
      const statuses = ['confirmed', 'cancelled', 'no_show', 'in_progress'];
      for (let i = 0; i < 4; i++) {
        const date = randomDate(pastStart, futureEnd);
        const service = services[Math.floor(Math.random() * services.length)];
        const startTime = randomTime();
        
        bookingsToCreate.push({
          customerId: customers[Math.floor(Math.random() * customers.length)]._id,
          staffId,
          businessId: staffUser.businessId,
          serviceId: service._id,
          appointmentDate: date,
          startTime,
          endTime: calculateEndTime(startTime, service.duration || 60),
          status: statuses[i],
          totalAmount: service.price || 25,
          notes: `${statuses[i]} booking test`,
          createdAt: new Date(date.getTime() - 86400000 * 2) // Created 2 days before appointment
        });
      }
      
      // Insert all bookings
      const result = await Booking.insertMany(bookingsToCreate);
      
      return NextResponse.json({
        message: 'Test data generated successfully',
        bookingsCreated: result.length,
        firstFewBookings: result.slice(0, 3)
      });
    }
    
    return NextResponse.json({
      message: 'Invalid action. Use ?action=status or ?action=generate'
    });

  } catch (error: any) {
    console.error('Error in staff test endpoint:', error);
    return NextResponse.json(
      { error: 'Internal server error', message: error?.message || 'Unknown error' },
      { status: 500 }
    );
  }
}
