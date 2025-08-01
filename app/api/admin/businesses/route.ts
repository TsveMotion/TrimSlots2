import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, hashPassword } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import Business from '@/models/Business';
import User from '@/models/User';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session || (session.user.role !== 'admin' && session.user.role !== 'superadmin')) {
      return NextResponse.json(
        { message: 'Unauthorized' },
        { status: 401 }
      );
    }

    await connectDB();

    const businesses = await Business.find()
      .populate('ownerId', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .lean();

    const formattedBusinesses = businesses.map(business => ({
      ...business,
      owner: business.ownerId,
      ownerId: business.ownerId._id,
    }));

    return NextResponse.json({
      businesses: formattedBusinesses,
    });
  } catch (error) {
    console.error('Businesses API error:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session || (session.user.role !== 'admin' && session.user.role !== 'superadmin')) {
      return NextResponse.json(
        { message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const {
      name,
      description,
      address,
      phone,
      email,
      website,
      owner,
      subscriptionPlan = 'basic',
      subscriptionStatus = 'trial'
    } = await request.json();

    // Validate required fields
    if (!name || !address || !phone || !email || !owner) {
      return NextResponse.json(
        { message: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Validate owner information
    if (!owner.firstName || !owner.lastName || !owner.email || !owner.password) {
      return NextResponse.json(
        { message: 'Missing owner information (firstName, lastName, email, password required)' },
        { status: 400 }
      );
    }

    await connectDB();

    // Check if business with this email already exists
    const existingBusiness = await Business.findOne({ email });
    if (existingBusiness) {
      return NextResponse.json(
        { message: 'Business with this email already exists' },
        { status: 409 }
      );
    }

    // Check if user with owner email already exists
    const existingUser = await User.findOne({ email: owner.email.toLowerCase() });
    if (existingUser) {
      return NextResponse.json(
        { message: 'User with this email already exists' },
        { status: 409 }
      );
    }

    // Create business owner user first
    const hashedPassword = await hashPassword(owner.password);
    const newOwner = new User({
      email: owner.email.toLowerCase(),
      password: hashedPassword,
      firstName: owner.firstName,
      lastName: owner.lastName,
      phone: owner.phone,
      role: 'business_owner',
      isActive: true,
    });

    await newOwner.save();

    // Create business with the new owner
    const business = new Business({
      name,
      description,
      address,
      phone,
      email,
      website,
      ownerId: newOwner._id,
      subscriptionPlan,
      subscriptionStatus,
      isActive: true,
    });

    await business.save();

    // Update the owner's businessId
    await User.findByIdAndUpdate(newOwner._id, { businessId: business._id });

    const populatedBusiness = await Business.findById(business._id)
      .populate('ownerId', 'firstName lastName email phone')
      .lean();

    if (!populatedBusiness) {
      return NextResponse.json(
        { message: 'Failed to retrieve created business' },
        { status: 500 }
      );
    }

    const businessData = populatedBusiness as any;
    
    return NextResponse.json(
      { 
        message: 'Business and owner created successfully',
        business: {
          ...businessData,
          owner: businessData.ownerId,
          ownerId: businessData.ownerId._id,
        }
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Create business API error:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}
