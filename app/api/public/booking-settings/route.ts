import { NextRequest } from 'next/server';
import connectDB from '@/lib/mongodb';
import Business from '@/models/Business';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const businessId = searchParams.get('businessId');

    if (!businessId) {
      return new Response(JSON.stringify({ error: 'Business ID is required' }), { 
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    await connectDB();

    const business = await Business.findById(businessId);
    if (!business) {
      return new Response(JSON.stringify({ error: 'Business not found' }), { 
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Return booking page settings (with defaults if not set)
    const settings = business.bookingPageSettings || {
      primaryColor: '#3B82F6',
      secondaryColor: '#6B7280',
      accentColor: '#10B981',
      fontFamily: 'Inter',
      headerStyle: 'professional',
      buttonStyle: 'rounded',
      showBusinessLogo: true,
      welcomeMessage: 'Book your appointment with us',
      footerText: 'Thank you for choosing our services'
    };

    return new Response(JSON.stringify({
      success: true,
      settings
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Public booking settings GET error:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
