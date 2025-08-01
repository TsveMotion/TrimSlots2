import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import { hashPassword } from '@/lib/auth';

async function seedUsers() {
  try {
    await connectDB();
    console.log('Connected to MongoDB');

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
      console.log('✅ Super admin created:', process.env.SUPERADMIN_EMAIL);
    } else {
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
      console.log('✅ Admin user created:', process.env.ADMIN_USERNAME);
    } else {
      console.log('ℹ️ Admin user already exists:', process.env.ADMIN_USERNAME);
    }

    console.log('🎉 User seeding completed!');
    console.log('\nYou can now sign in with:');
    console.log(`Super Admin: ${process.env.SUPERADMIN_EMAIL} / ${process.env.SUPERADMIN_PASSWORD}`);
    console.log(`Admin: ${process.env.ADMIN_USERNAME} / ${process.env.ADMIN_PASSWORD}`);
    
  } catch (error) {
    console.error('❌ Error seeding users:', error);
  } finally {
    process.exit(0);
  }
}

seedUsers();
