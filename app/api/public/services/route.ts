import { NextRequest } from 'next/server';
import connectDB from '@/lib/mongodb';
import Service from '@/models/Service';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const businessId = searchParams.get('businessId');

    if (!businessId) {
      return Response.json({ 
        success: false, 
        error: 'Business ID is required' 
      }, { status: 400 });
    }

    await connectDB();

    // Get all active services for the business
    const services = await Service.find({ 
      businessId,
      isActive: true 
    }).select('name description duration price category');

    return Response.json({
      success: true,
      services: services.map(service => ({
        _id: service._id.toString(),
        name: service.name,
        description: service.description,
        duration: service.duration,
        price: service.price,
        category: service.category
      }))
    });

  } catch (error) {
    console.error('Error fetching services:', error);
    return Response.json({ 
      success: false, 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}
