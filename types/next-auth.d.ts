import NextAuth from 'next-auth';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      role: 'superadmin' | 'admin' | 'business_owner' | 'staff' | 'customer';
      businessId?: string;
      avatar?: string;
    };
  }

  interface User {
    id: string;
    email: string;
    name: string;
    role: 'superadmin' | 'admin' | 'business_owner' | 'staff' | 'customer';
    businessId?: string;
    avatar?: string;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    role: string;
    businessId?: string;
    avatar?: string;
  }
}
