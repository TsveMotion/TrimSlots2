import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import Business from '@/models/Business';
import User from '@/models/User';
import Booking from '@/models/Booking';
import Service from '@/models/Service';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session || (session.user.role !== 'admin' && session.user.role !== 'superadmin')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    // Get business details
    const business = await Business.findById(params.id)
      .populate('ownerId', 'firstName lastName email phone isActive createdAt')
      .lean();

    if (!business) {
      return NextResponse.json({ error: 'Business not found' }, { status: 404 });
    }

    // Get business analytics
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

    // Get staff members
    const staff = await User.find({ 
      businessId: params.id,
      role: { $in: ['business_owner', 'staff'] }
    }).select('-password').lean();

    // Get customers who have bookings with this business
    const customerBookings = await Booking.find({ businessId: params.id })
      .populate('customerId', 'firstName lastName email phone createdAt')
      .lean();

    const uniqueCustomers = customerBookings.reduce((acc, booking) => {
      if (booking.customerId && !acc.find((c: any) => c._id.toString() === booking.customerId._id.toString())) {
        acc.push(booking.customerId);
      }
      return acc;
    }, [] as any[]);

    // Get services
    const services = await Service.find({ businessId: params.id }).lean();

    // Get bookings
    const [totalBookings, thisMonthBookings, lastMonthBookings] = await Promise.all([
      Booking.countDocuments({ businessId: params.id }),
      Booking.countDocuments({ 
        businessId: params.id,
        createdAt: { $gte: startOfMonth }
      }),
      Booking.countDocuments({ 
        businessId: params.id,
        createdAt: { $gte: startOfLastMonth, $lte: endOfLastMonth }
      })
    ]);

    // Get recent bookings
    const recentBookings = await Booking.find({ businessId: params.id })
      .populate('customerId', 'firstName lastName email')
      .populate('serviceId', 'name price duration')
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    // Calculate revenue (mock data for now - would be real payment data in production)
    const mockRevenue = {
      thisMonth: thisMonthBookings * 50, // Average $50 per booking
      lastMonth: lastMonthBookings * 50,
      total: totalBookings * 50
    };

    // Get booking status distribution
    const bookingStatusDistribution = await Booking.aggregate([
      { $match: { businessId: params.id } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Get daily bookings for the last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const dailyBookings = await Booking.aggregate([
      {
        $match: {
          businessId: params.id,
          createdAt: { $gte: thirtyDaysAgo }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$createdAt'
            }
          },
          count: { $sum: 1 },
          revenue: { $sum: 50 } // Mock revenue calculation
        }
      },
      {
        $sort: { _id: 1 }
      }
    ]);

    // Format business data
    const businessData = {
      ...business,
      owner: (business as any).ownerId
    };

    return NextResponse.json({
      business: businessData,
      analytics: {
        staff: {
          total: staff.length,
          active: staff.filter((s: any) => s.isActive).length,
          businessOwners: staff.filter((s: any) => s.role === 'business_owner').length,
          staffMembers: staff.filter((s: any) => s.role === 'staff').length
        },
        customers: {
          total: uniqueCustomers.length,
          thisMonth: uniqueCustomers.filter((c: any) => 
            new Date(c.createdAt) >= startOfMonth
          ).length
        },
        bookings: {
          total: totalBookings,
          thisMonth: thisMonthBookings,
          lastMonth: lastMonthBookings,
          growth: lastMonthBookings > 0 ? 
            Math.round(((thisMonthBookings - lastMonthBookings) / lastMonthBookings) * 100) : 
            thisMonthBookings > 0 ? 100 : 0
        },
        revenue: {
          ...mockRevenue,
          growth: mockRevenue.lastMonth > 0 ? 
            Math.round(((mockRevenue.thisMonth - mockRevenue.lastMonth) / mockRevenue.lastMonth) * 100) : 
            mockRevenue.thisMonth > 0 ? 100 : 0
        },
        services: {
          total: services.length,
          active: services.filter((s: any) => s.isActive !== false).length
        },
        charts: {
          dailyBookings,
          bookingStatusDistribution
        }
      },
      staff,
      customers: uniqueCustomers,
      services,
      recentBookings
    });

  } catch (error) {
    console.error('Error fetching business details:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session || (session.user.role !== 'admin' && session.user.role !== 'superadmin')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const body = await request.json();
    const { action, ...updateData } = body;

    if (action === 'updateBusiness') {
      const business = await Business.findByIdAndUpdate(
        params.id,
        updateData,
        { new: true }
      ).populate('ownerId', 'firstName lastName email');

      if (!business) {
        return NextResponse.json({ error: 'Business not found' }, { status: 404 });
      }

      return NextResponse.json({ 
        message: 'Business updated successfully',
        business 
      });
    }

    if (action === 'updateOwnerPassword') {
      const { newPassword } = updateData;
      
      if (!newPassword || newPassword.length < 6) {
        return NextResponse.json({ 
          error: 'Password must be at least 6 characters' 
        }, { status: 400 });
      }

      const business = await Business.findById(params.id);
      if (!business) {
        return NextResponse.json({ error: 'Business not found' }, { status: 404 });
      }

      const { hashPassword } = await import('@/lib/auth');
      const hashedPassword = await hashPassword(newPassword);
      
      await User.findByIdAndUpdate(business.ownerId, {
        password: hashedPassword
      });

      return NextResponse.json({ 
        message: 'Owner password updated successfully' 
      });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });

  } catch (error) {
    console.error('Error updating business:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session || session.user.role !== 'superadmin') {
      return NextResponse.json({ error: 'Only super admins can delete businesses' }, { status: 403 });
    }

    await connectDB();

    const business = await Business.findById(params.id);
    if (!business) {
      return NextResponse.json({ error: 'Business not found' }, { status: 404 });
    }

    // Delete related data
    await Promise.all([
      Booking.deleteMany({ businessId: params.id }),
      Service.deleteMany({ businessId: params.id }),
      User.updateMany({ businessId: params.id }, { $unset: { businessId: 1 } })
    ]);

    // Delete the business
    await Business.findByIdAndDelete(params.id);

    return NextResponse.json({ 
      message: 'Business and related data deleted successfully' 
    });

  } catch (error) {
    console.error('Error deleting business:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
