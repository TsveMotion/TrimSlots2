import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import Business from '@/models/Business';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session || (session.user.role !== 'business_owner' && session.user.role !== 'admin' && session.user.role !== 'superadmin')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { 
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    await connectDB();

    // Get user's business
    const user = await User.findById(session.user.id);
    if (!user || !user.businessId) {
      return new Response(JSON.stringify({ error: 'Business not found' }), { 
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const business = await Business.findById(user.businessId);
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
    console.error('Booking settings GET error:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session || (session.user.role !== 'business_owner' && session.user.role !== 'admin' && session.user.role !== 'superadmin')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { 
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    await connectDB();

    // Get user's business
    const user = await User.findById(session.user.id);
    if (!user || !user.businessId) {
      return new Response(JSON.stringify({ error: 'Business not found' }), { 
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const settings = await request.json();

    // Update the business with new booking page settings
    await Business.findByIdAndUpdate(
      user.businessId,
      {
        $set: {
          bookingPageSettings: {
            primaryColor: settings.primaryColor || '#3B82F6',
            secondaryColor: settings.secondaryColor || '#6B7280',
            accentColor: settings.accentColor || '#10B981',
            fontFamily: settings.fontFamily || 'Inter',
            headerStyle: settings.headerStyle || 'professional',
            buttonStyle: settings.buttonStyle || 'rounded',
            showBusinessLogo: settings.showBusinessLogo !== false,
            welcomeMessage: settings.welcomeMessage || 'Book your appointment with us',
            footerText: settings.footerText || 'Thank you for choosing our services',
            customCSS: settings.customCSS || ''
          }
        }
      },
      { new: true }
    );

    return new Response(JSON.stringify({
      success: true,
      message: 'Booking page settings updated successfully'
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Booking settings PUT error:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
