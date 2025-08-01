import { NextRequest } from 'next/server';
import connectDB from '@/lib/mongodb';
import Business from '@/models/Business';

export async function GET(request: NextRequest, { params }: { params: { slug: string } }) {
  try {
    const { slug } = params;

    if (!slug) {
      return Response.json({ 
        success: false, 
        error: 'Business slug is required' 
      }, { status: 400 });
    }

    await connectDB();

    // Find business by slug
    const business = await Business.findOne({ 
      slug: slug.toLowerCase(),
      isActive: { $ne: false } // Include businesses without isActive field (null/undefined) 
    }).select('name slug email phone address website description');

    if (!business) {
      return Response.json({ 
        success: false, 
        error: 'Business not found' 
      }, { status: 404 });
    }

    return Response.json({
      success: true,
      business: {
        _id: business._id.toString(),
        name: business.name,
        slug: business.slug,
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
    console.error('Error fetching business by slug:', error);
    return Response.json({ 
      success: false, 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}
