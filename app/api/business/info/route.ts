import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import Business from '@/models/Business';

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

    // Get business information
    const business = await Business.findById(businessId).select('name slug email phone address website description');
    
    if (!business) {
      return Response.json({ error: 'Business not found' }, { status: 404 });
    }

    return Response.json({
      success: true,
      business: {
        _id: business._id.toString(),
        name: business.name,
        slug: business.slug || 'no-slug-set',
        email: business.email,
        phone: business.phone,
        address: typeof business.address === 'string' 
          ? business.address 
          : business.address 
            ? `${business.address.street}, ${business.address.city}, ${business.address.state} ${business.address.zipCode}`
            : '',
        website: business.website,
        description: business.description
      }
    });

  } catch (error) {
    console.error('Error fetching business info:', error);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
