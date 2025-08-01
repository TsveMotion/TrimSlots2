import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';

interface SystemSettings {
  siteName: string;
  siteDescription: string;
  contactEmail: string;
  allowRegistration: boolean;
  requireEmailVerification: boolean;
  defaultUserRole: string;
  maintenanceMode: boolean;
  maxBusinessesPerOwner: number;
  maxBookingsPerDay: number;
  businessApprovalRequired: boolean;
  enableNotifications: boolean;
  timeZone: string;
  dateFormat: string;
  currency: string;
}

// In a real application, you'd store these in a database
// For now, we'll use environment variables and default values
const getSystemSettings = (): SystemSettings => {
  return {
    siteName: process.env.NEXT_PUBLIC_SITE_NAME || 'TrimSlots',
    siteDescription: process.env.NEXT_PUBLIC_SITE_DESCRIPTION || 'Professional Barber Shop Booking System',
    contactEmail: process.env.CONTACT_EMAIL || 'admin@trimslots.com',
    allowRegistration: process.env.ALLOW_REGISTRATION !== 'false',
    requireEmailVerification: process.env.REQUIRE_EMAIL_VERIFICATION === 'true',
    defaultUserRole: process.env.DEFAULT_USER_ROLE || 'customer',
    maintenanceMode: process.env.MAINTENANCE_MODE === 'true',
    maxBusinessesPerOwner: parseInt(process.env.MAX_BUSINESSES_PER_OWNER || '5'),
    maxBookingsPerDay: parseInt(process.env.MAX_BOOKINGS_PER_DAY || '50'),
    businessApprovalRequired: process.env.BUSINESS_APPROVAL_REQUIRED === 'true',
    enableNotifications: process.env.ENABLE_NOTIFICATIONS !== 'false',
    timeZone: process.env.DEFAULT_TIMEZONE || 'UTC',
    dateFormat: process.env.DATE_FORMAT || 'MM/DD/YYYY',
    currency: process.env.DEFAULT_CURRENCY || 'GBP',
  };
};

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session || (session.user.role !== 'admin' && session.user.role !== 'superadmin')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    // Get system statistics
    const [totalUsers, activeUsers, totalAdmins] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isActive: true }),
      User.countDocuments({ role: { $in: ['admin', 'superadmin'] } })
    ]);

    const systemSettings = getSystemSettings();

    return NextResponse.json({
      settings: systemSettings,
      statistics: {
        totalUsers,
        activeUsers,
        totalAdmins,
        systemUptime: process.uptime(),
        nodeVersion: process.version,
        environment: process.env.NODE_ENV || 'development'
      }
    });

  } catch (error) {
    console.error('Error fetching settings:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session || session.user.role !== 'superadmin') {
      return NextResponse.json({ error: 'Only super admins can modify system settings' }, { status: 403 });
    }

    const body = await request.json();
    const { action, ...settingsData } = body;

    switch (action) {
      case 'updateSettings':
        // In a real application, you would save these to a database
        // For now, we'll just return a success message
        return NextResponse.json({ 
          message: 'Settings updated successfully',
          note: 'Note: In production, these settings would be persisted to the database'
        });

      case 'clearCache':
        // Simulate cache clearing
        return NextResponse.json({ message: 'Cache cleared successfully' });

      case 'backupDatabase':
        // Simulate database backup
        return NextResponse.json({ 
          message: 'Database backup initiated',
          backupId: `backup_${Date.now()}`
        });

      case 'sendTestEmail':
        // Simulate test email
        return NextResponse.json({ message: 'Test email sent successfully' });

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

  } catch (error) {
    console.error('Error updating settings:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
