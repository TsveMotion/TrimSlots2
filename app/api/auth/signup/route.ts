import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import Business from '@/models/Business';

export async function POST(request: NextRequest) {
  try {
    const { firstName, lastName, email, password, phone, role, businessInfo } = await request.json();

    // Validate required fields
    if (!firstName || !lastName || !email || !password || !role) {
      return NextResponse.json(
        { message: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Validate email format
    const emailRegex = /^\S+@\S+\.\S+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { message: 'Invalid email format' },
        { status: 400 }
      );
    }

    // Validate password length
    if (password.length < 6) {
      return NextResponse.json(
        { message: 'Password must be at least 6 characters long' },
        { status: 400 }
      );
    }

    // Validate role
    const validRoles = ['customer', 'business_owner'];
    if (!validRoles.includes(role)) {
      return NextResponse.json(
        { message: 'Invalid role' },
        { status: 400 }
      );
    }

    await connectDB();

    // Check if user already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return NextResponse.json(
        { message: 'User with this email already exists' },
        { status: 409 }
      );
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create user
    const user = new User({
      firstName,
      lastName,
      email: email.toLowerCase(),
      password: hashedPassword,
      phone,
      role,
      isActive: true,
    });

    await user.save();

    // If this is a business owner, create a business record
    if (role === 'business_owner' && businessInfo) {
      const business = new Business({
        name: businessInfo.name,
        slug: businessInfo.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
        description: businessInfo.description,
        type: businessInfo.type,
        website: businessInfo.website || '',
        email: email.toLowerCase(),
        phone: phone,
        address: {
          street: businessInfo.address.street,
          city: businessInfo.address.city,
          state: businessInfo.address.state,
          zipCode: businessInfo.address.zipCode,
          country: businessInfo.address.country
        },
        ownerId: user._id,
        isActive: true
      });
      
      await business.save();
      
      // Update user with businessId
      user.businessId = business._id;
      await user.save();
    }

    return NextResponse.json(
      { 
        message: 'User created successfully',
        user: {
          id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          role: user.role,
        }
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Signup error:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}
