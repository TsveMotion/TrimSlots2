import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import { hashPassword } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    console.log('Connected to MongoDB');

    const results = {
      superadmin: { created: false, exists: false },
      admin: { created: false, exists: false }
    };

    // Check if superadmin already exists
    const existingSuperAdmin = await User.findOne({ 
      email: process.env.SUPERADMIN_EMAIL?.toLowerCase() 
    });

    if (!existingSuperAdmin) {
      const hashedSuperAdminPassword = await hashPassword(process.env.SUPERADMIN_PASSWORD!);
      
      const superAdmin = new User({
        email: process.env.SUPERADMIN_EMAIL!.toLowerCase(),
        password: hashedSuperAdminPassword,
        firstName: 'Super',
        lastName: 'Admin',
        role: 'superadmin',
        isActive: true,
      });

      await superAdmin.save();
      results.superadmin.created = true;
      console.log('✅ Super admin created:', process.env.SUPERADMIN_EMAIL);
    } else {
      results.superadmin.exists = true;
      console.log('ℹ️ Super admin already exists:', process.env.SUPERADMIN_EMAIL);
    }

    // Check if admin already exists
    const existingAdmin = await User.findOne({ 
      email: process.env.ADMIN_USERNAME?.toLowerCase() 
    });

    if (!existingAdmin) {
      const hashedAdminPassword = await hashPassword(process.env.ADMIN_PASSWORD!);
      
      const admin = new User({
        email: process.env.ADMIN_USERNAME!.toLowerCase(),
        password: hashedAdminPassword,
        firstName: 'Admin',
        lastName: 'User',
        role: 'admin',
        isActive: true,
      });

      await admin.save();
      results.admin.created = true;
      console.log('✅ Admin user created:', process.env.ADMIN_USERNAME);
    } else {
      results.admin.exists = true;
      console.log('ℹ️ Admin user already exists:', process.env.ADMIN_USERNAME);
    }

    return NextResponse.json({
      success: true,
      message: 'User seeding completed!',
      results,
      credentials: {
        superadmin: {
          email: process.env.SUPERADMIN_EMAIL,
          password: process.env.SUPERADMIN_PASSWORD
        },
        admin: {
          email: process.env.ADMIN_USERNAME,
          password: process.env.ADMIN_PASSWORD
        }
      }
    });
    
  } catch (error) {
    console.error('❌ Error seeding users:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({
    message: 'Use POST to seed users',
    method: 'POST'
  });
}
