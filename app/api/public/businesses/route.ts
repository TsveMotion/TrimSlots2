import { NextRequest } from 'next/server';
import connectDB from '@/lib/mongodb';
import Business from '@/models/Business';

export async function GET(request: NextRequest) {
  try {
    await connectDB();

    // Get all active businesses
    const businesses = await Business.find({ 
      isActive: { $ne: false } // Include businesses without isActive field (null/undefined) 
    }).select('name email phone address website description');

    return Response.json({
      success: true,
      businesses: businesses.map(business => ({
        _id: business._id.toString(),
        name: business.name,
        email: business.email,
        phone: business.phone,
        address: typeof business.address === 'string' 
          ? business.address 
          : business.address 
            ? `${business.address.street}, ${business.address.city}, ${business.address.state} ${business.address.zipCode}`
            : '',
        website: business.website,
        description: business.description
      }))
    });

  } catch (error) {
    console.error('Error fetching businesses:', error);
    return Response.json({ 
      success: false, 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}
