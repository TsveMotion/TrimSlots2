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

    // Get business details if business owner
    let business = null;
    if (businessId) {
      business = await Business.findById(businessId);
    }

    // Return mock settings data for now
    // TODO: Replace with real business settings when Business model is updated
    const mockSettings = {
      business: {
        name: business?.name || 'Sample Barber Shop',
        email: business?.email || 'contact@barbershop.com',
        phone: business?.phone || '+1 (555) 123-4567',
        website: business?.website || 'https://barbershop.com',
        address: typeof business?.address === 'string' ? business.address : 
                 business?.address ? `${business.address.street}, ${business.address.city}, ${business.address.state} ${business.address.zipCode}` : 
                 '123 Main St, Anytown, ST 12345',
        description: business?.description || 'Professional barber services'
      },
      notifications: {
        emailBookings: true,
        emailCancellations: true,
        emailReminders: true,
        smsReminders: false
      },
      booking: {
        allowOnlineBooking: true,
        requireDeposit: false,
        depositAmount: 10,
        cancellationPolicy: '24-hour cancellation policy. Cancellations with less than 24 hours notice may be subject to a fee.',
        advanceBookingDays: 30
      },
      operating: {
        timezone: 'America/New_York',
        currency: 'GBP',
        language: 'en'
      }
    };

    return Response.json(mockSettings);

  } catch (error) {
    console.error('Error fetching settings:', error);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user has appropriate role
    if (!['business_owner', 'admin', 'superadmin'].includes(session.user.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const settingsData = await request.json();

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

    // Update business record with proper validation
    if (businessId) {
      const business = await Business.findById(businessId);
      if (business && settingsData.business) {
        // Update basic business info
        if (settingsData.business.name) {
          business.name = settingsData.business.name;
        }
        if (settingsData.business.email) {
          business.email = settingsData.business.email;
        }
        if (settingsData.business.phone) {
          business.phone = settingsData.business.phone;
        }
        if (settingsData.business.website !== undefined) {
          business.website = settingsData.business.website;
        }
        if (settingsData.business.description !== undefined) {
          business.description = settingsData.business.description;
        }
        
        // Handle slug update - ensure it's URL-friendly
        if (settingsData.business.slug) {
          const slugValue = settingsData.business.slug
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9-]/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '');
          
          if (slugValue) {
            business.slug = slugValue;
          }
        }
        
        // Update address - only if all required fields are provided
        if (settingsData.business.address && typeof settingsData.business.address === 'object') {
          const addressObj = settingsData.business.address;
          
          // Only update address if all required fields have values
          if (addressObj.street && addressObj.city && addressObj.state && 
              addressObj.zipCode && addressObj.country) {
            business.address = {
              street: addressObj.street.trim(),
              city: addressObj.city.trim(),
              state: addressObj.state.trim(),
              zipCode: addressObj.zipCode.trim(),
              country: addressObj.country.trim()
            };
          }
        } else if (typeof settingsData.business.address === 'string' && settingsData.business.address.trim()) {
          // If address is a string, only update the street field if we have existing address data
          if (business.address && business.address.city && business.address.state && 
              business.address.zipCode && business.address.country) {
            business.address.street = settingsData.business.address.trim();
          }
        }
        
        await business.save();
      }
    }

    return Response.json({ 
      success: true, 
      message: 'Settings updated successfully',
      settings: settingsData 
    });

  } catch (error) {
    console.error('Error updating settings:', error);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
