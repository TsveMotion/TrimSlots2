import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import GalleryImage from '@/models/GalleryImage';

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

    // Fetch gallery images for this business
    const images = await GalleryImage.find({ businessId: user.businessId })
      .sort({ uploadedAt: -1 })
      .lean();

    const formattedImages = images.map(image => ({
      _id: (image._id as any).toString(),
      url: image.url,
      title: image.title,
      description: image.description,
      tags: image.tags,
      uploadedAt: image.uploadedAt.toISOString()
    }));

    return new Response(JSON.stringify({
      images: formattedImages,
      total: formattedImages.length
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Gallery API GET error:', error);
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

    const { url, title, description, tags } = await request.json();

    // Validate required fields
    if (!url || !title) {
      return new Response(JSON.stringify({ error: 'URL and title are required' }), { 
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Create new gallery image
    const newImage = await GalleryImage.create({
      businessId: user.businessId,
      url: url.trim(),
      title: title.trim(),
      description: description?.trim() || '',
      tags: Array.isArray(tags) ? tags.filter(tag => tag && tag.trim()).map(tag => tag.trim()) : [],
      uploadedAt: new Date()
    });

    return new Response(JSON.stringify({
      success: true,
      message: 'Image uploaded successfully',
      image: {
        _id: newImage._id.toString(),
        url: newImage.url,
        title: newImage.title,
        description: newImage.description,
        tags: newImage.tags,
        uploadedAt: newImage.uploadedAt.toISOString()
      }
    }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Gallery API POST error:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
