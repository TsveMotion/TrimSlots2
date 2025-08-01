import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import Service from '@/models/Service';
import Booking from '@/models/Booking';
import User from '@/models/User';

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

    // Get staff user to find their business
    const staffUser = await User.findById(staffId);
    if (!staffUser || !staffUser.businessId) {
      return NextResponse.json({ error: 'Staff member not associated with a business' }, { status: 400 });
    }

    // Get all services for the business
    const services = await Service.find({ 
      businessId: staffUser.businessId,
      isActive: true 
    });

    // Get bookings for each service by this staff member
    const bookingsData = await Booking.aggregate([
      {
        $match: {
          staffId: staffUser._id,
          status: { $in: ['completed', 'confirmed', 'in_progress'] }
        }
      },
      {
        $group: {
          _id: '$serviceId',
          bookingsCount: { $sum: 1 },
          totalRevenue: { 
            $sum: { 
              $cond: [
                { $in: ['$status', ['completed']] }, 
                '$totalAmount', 
                0
              ]
            }
          },
          averageRating: { 
            $avg: { 
              $cond: [
                { $gt: ['$rating', 0] }, 
                '$rating', 
                null
              ]
            }
          }
        }
      }
    ]);

    // Create a map for quick lookup
    const bookingsMap = new Map();
    bookingsData.forEach(item => {
      bookingsMap.set(item._id.toString(), {
        bookingsCount: item.bookingsCount,
        totalRevenue: item.totalRevenue,
        averageRating: item.averageRating || 0
      });
    });

    // Combine services with their booking stats
    const servicesWithStats = services.map(service => {
      const stats = bookingsMap.get(service._id.toString()) || {
        bookingsCount: 0,
        totalRevenue: 0,
        averageRating: 0
      };

      return {
        _id: service._id,
        name: service.name,
        description: service.description,
        price: service.price,
        duration: service.duration,
        category: service.category,
        isActive: service.isActive,
        bookingsCount: stats.bookingsCount,
        totalRevenue: stats.totalRevenue,
        averageRating: stats.averageRating,
        createdAt: service.createdAt
      };
    });

    return NextResponse.json({ 
      services: servicesWithStats 
    });

  } catch (error) {
    console.error('Error fetching staff services:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
