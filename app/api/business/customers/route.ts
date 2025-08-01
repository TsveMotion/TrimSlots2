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
    
    if (!session?.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user has appropriate role
    if (!['business_owner', 'admin', 'superadmin'].includes(session.user.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    await connectDB();

    // Get user's business ID
    const user = await User.findById(session.user.id);
    if (!user) {
      return Response.json({ error: 'User not found' }, { status: 404 });
    }

    const businessId = user.businessId;
    if (!businessId && session.user.role === 'business_owner') {
      return Response.json({ error: 'Business not found' }, { status: 404 });
    }

    // Fetch all bookings for this business with customer and service data populated
    const allBookings = await Booking.find({ businessId })
      .populate('customerId', 'name email phone createdAt')
      .populate('serviceId', 'name price')
      .sort({ createdAt: -1 });

    // Group bookings by customer to derive customer statistics
    const customerMap = new Map();
    
    allBookings.forEach(booking => {
      if (!booking.customerId) return;
      
      const customerId = booking.customerId._id.toString();
      const customer = booking.customerId;
      
      if (!customerMap.has(customerId)) {
        customerMap.set(customerId, {
          id: customerId,
          name: customer.name || 'Unknown Customer',
          email: customer.email || '',
          phone: customer.phone || '',
          totalBookings: 0,
          totalSpent: 0,
          lastVisit: null,
          joinDate: customer.createdAt,
          status: 'active', // Default to active
          preferredServices: new Set(),
          bookings: []
        });
      }
      
      const customerData = customerMap.get(customerId);
      customerData.totalBookings++;
      customerData.bookings.push(booking);
      
      // Add to total spent if booking is completed or paid
      if (booking.status === 'completed' || booking.paymentStatus === 'paid') {
        customerData.totalSpent += booking.totalAmount;
      }
      
      // Update last visit date
      const appointmentDate = new Date(booking.appointmentDate);
      if (!customerData.lastVisit || appointmentDate > new Date(customerData.lastVisit)) {
        customerData.lastVisit = appointmentDate;
      }
      
      // Add to preferred services
      if (booking.serviceId && booking.serviceId.name) {
        customerData.preferredServices.add(booking.serviceId.name);
      }
    });
    
    // Convert customer data to final format
    const customers = Array.from(customerMap.values()).map(customer => {
      const now = new Date();
      const lastVisit = customer.lastVisit ? new Date(customer.lastVisit) : null;
      const daysSinceLastVisit = lastVisit ? Math.floor((now.getTime() - lastVisit.getTime()) / (1000 * 60 * 60 * 24)) : null;
      
      return {
        ...customer,
        preferredServices: Array.from(customer.preferredServices),
        status: daysSinceLastVisit !== null && daysSinceLastVisit > 90 ? 'inactive' : 'active',
        lastVisit: lastVisit ? lastVisit.toISOString().split('T')[0] : null,
        joinDate: customer.joinDate ? customer.joinDate.toISOString().split('T')[0] : null,
        notes: `${customer.totalBookings} total bookings` // Simple note based on booking count
      };
    }).filter(customer => customer.totalBookings > 0); // Only include customers with actual bookings
    
    // Calculate stats
    const now = new Date();
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    
    const newThisMonth = customers.filter(customer => {
      if (!customer.joinDate) return false;
      const joinDate = new Date(customer.joinDate);
      return joinDate >= thisMonthStart;
    }).length;
    
    const activeCustomers = customers.filter(c => c.status === 'active').length;
    const totalSpent = customers.reduce((acc, c) => acc + c.totalSpent, 0);
    const averageSpending = customers.length > 0 ? totalSpent / customers.length : 0;
    
    const stats = {
      totalCustomers: customers.length,
      activeCustomers,
      newThisMonth,
      averageSpending: Math.round(averageSpending * 100) / 100
    };

    return Response.json({
      customers: customers.sort((a, b) => b.totalSpent - a.totalSpent), // Sort by total spent
      stats
    });

  } catch (error) {
    console.error('Error fetching customers:', error);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
