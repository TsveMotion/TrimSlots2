import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import Service from '@/models/Service';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== 'customer') {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const businessId = params.id;
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');

    // Build query
    let query: any = { 
      business: businessId,
      isActive: true 
    };

    if (category && category !== 'all') {
      query.category = category;
    }

    // Get services for the business
    const services = await Service.find(query)
      .populate('staff', 'firstName lastName avatar rating')
      .select('name description duration price category isActive')
      .sort({ category: 1, price: 1 });

    // Group services by category for better organization
    const servicesByCategory = services.reduce((acc: any, service: any) => {
      if (!acc[service.category]) {
        acc[service.category] = [];
      }
      acc[service.category].push(service);
      return acc;
    }, {});

    return NextResponse.json({
      services,
      servicesByCategory,
      categories: Object.keys(servicesByCategory)
    });
  } catch (error) {
    console.error('Error fetching services:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}
