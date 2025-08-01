import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import Service from '@/models/Service';

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session || (session.user.role !== 'business_owner' && session.user.role !== 'admin' && session.user.role !== 'superadmin')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { 
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    await connectDB();

    // Get user's business ID
    const user = await User.findById(session.user.id);
    if (!user || !user.businessId) {
      return new Response(JSON.stringify({ error: 'Business not found' }), { 
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const serviceId = params.id;
    const updateData = await request.json();
    const { name, description, duration, price, category, isActive } = updateData;

    // Find and update the service in database
    const service = await Service.findOneAndUpdate(
      { 
        _id: serviceId, 
        businessId: user.businessId 
      },
      {
        ...(name !== undefined && { name: name.trim() }),
        ...(description !== undefined && { description: description?.trim() || '' }),
        ...(duration !== undefined && { duration: parseInt(duration.toString()) }),
        ...(price !== undefined && { price: parseFloat(price.toString()) }),
        ...(category !== undefined && { category: category?.trim() || 'General' }),
        ...(isActive !== undefined && { isActive: Boolean(isActive) }),
        updatedAt: new Date()
      },
      { 
        new: true, // Return updated document
        runValidators: true 
      }
    );

    if (!service) {
      return new Response(JSON.stringify({ 
        success: false,
        error: 'Service not found or access denied' 
      }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    return new Response(JSON.stringify({ 
      success: true,
      message: 'Service updated successfully',
      service: {
        _id: service._id.toString(),
        name: service.name,
        description: service.description,
        duration: service.duration,
        price: service.price,
        category: service.category,
        isActive: service.isActive,
        updatedAt: service.updatedAt.toISOString()
      }
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Service update API error:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
