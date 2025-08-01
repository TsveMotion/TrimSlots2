import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import Service from '@/models/Service';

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

    // Get user's business ID
    const user = await User.findById(session.user.id);
    if (!user || !user.businessId) {
      return new Response(JSON.stringify({ error: 'Business not found' }), { 
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Fetch real services from database
    const services = await Service.find({ 
      businessId: user.businessId 
    }).select('name description duration price category isActive createdAt updatedAt');

    // If no services exist, create default services for the business
    if (services.length === 0) {
      const defaultServices = [
        {
          businessId: user.businessId,
          name: 'Haircut',
          description: 'Professional haircut and styling',
          duration: 30,
          price: 25.00,
          category: 'Hair Services',
          isActive: true
        },
        {
          businessId: user.businessId,
          name: 'Hair Wash & Style',
          description: 'Complete hair wash and professional styling',
          duration: 45,
          price: 35.00,
          category: 'Hair Services',
          isActive: true
        },
        {
          businessId: user.businessId,
          name: 'Beard Trim',
          description: 'Professional beard trimming and shaping',
          duration: 20,
          price: 15.00,
          category: 'Beard Services',
          isActive: true
        },
        {
          businessId: user.businessId,
          name: 'Hair Color',
          description: 'Full hair coloring service',
          duration: 120,
          price: 85.00,
          category: 'Hair Services',
          isActive: false
        }
      ];

      await Service.insertMany(defaultServices);

      // Fetch the newly created services
      const newServices = await Service.find({ 
        businessId: user.businessId 
      }).select('name description duration price category isActive createdAt updatedAt');

      return new Response(JSON.stringify({
        services: newServices.map(service => ({
          _id: service._id.toString(),
          name: service.name,
          description: service.description,
          duration: service.duration,
          price: service.price,
          category: service.category,
          isActive: service.isActive,
          createdAt: service.createdAt.toISOString(),
          updatedAt: service.updatedAt.toISOString()
        }))
      }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    return new Response(JSON.stringify({
      services: services.map(service => ({
        _id: service._id.toString(),
        name: service.name,
        description: service.description,
        duration: service.duration,
        price: service.price,
        category: service.category,
        isActive: service.isActive,
        createdAt: service.createdAt.toISOString(),
        updatedAt: service.updatedAt.toISOString()
      }))
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Services API error:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

export async function POST(request: NextRequest) {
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

    const { name, description, duration, price, category } = await request.json();

    // Validate required fields
    if (!name || !duration || !price) {
      return new Response(JSON.stringify({ error: 'Name, duration, and price are required' }), { 
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Create new service in database
    const newService = new Service({
      businessId: user.businessId,
      name: name.trim(),
      description: description?.trim() || '',
      duration: parseInt(duration),
      price: parseFloat(price),
      category: category?.trim() || 'General',
      isActive: true
    });

    await newService.save();

    return new Response(JSON.stringify({
      success: true,
      service: {
        _id: newService._id.toString(),
        name: newService.name,
        description: newService.description,
        duration: newService.duration,
        price: newService.price,
        category: newService.category,
        isActive: newService.isActive,
        createdAt: newService.createdAt.toISOString(),
        updatedAt: newService.updatedAt.toISOString()
      },
      message: 'Service added successfully'
    }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Add service API error:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
