import { withAuth } from 'next-auth/middleware';
import { NextResponse } from 'next/server';

export default withAuth(
  function middleware(req) {
    const { pathname } = req.nextUrl;
    const token = req.nextauth.token;

    // Public routes that don't require authentication
    const publicRoutes = ['/auth/signin', '/auth/signup', '/auth/signup/client', '/auth/signup/business', '/auth/error', '/'];
    
    // Check if current path is a public route (exact match or starts with /auth/)
    const isPublicRoute = publicRoutes.includes(pathname) || pathname.startsWith('/auth/');
    
    if (isPublicRoute) {
      return NextResponse.next();
    }

    // Check if user is authenticated
    if (!token) {
      return NextResponse.redirect(new URL('/auth/signin', req.url));
    }

    // Role-based access control
    const userRole = token.role as string;

    // Admin routes
    if (pathname.startsWith('/admin')) {
      if (userRole !== 'superadmin' && userRole !== 'admin') {
        return NextResponse.redirect(new URL('/unauthorized', req.url));
      }
    }

    // Business dashboard routes
    if (pathname.startsWith('/business')) {
      if (userRole !== 'business_owner' && userRole !== 'admin' && userRole !== 'superadmin') {
        return NextResponse.redirect(new URL('/unauthorized', req.url));
      }
    }

    // Staff routes
    if (pathname.startsWith('/staff')) {
      if (userRole !== 'staff' && userRole !== 'business_owner' && userRole !== 'admin' && userRole !== 'superadmin') {
        return NextResponse.redirect(new URL('/unauthorized', req.url));
      }
    }

    // Customer routes
    if (pathname.startsWith('/customer')) {
      if (userRole !== 'customer' && userRole !== 'admin' && userRole !== 'superadmin') {
        return NextResponse.redirect(new URL('/unauthorized', req.url));
      }
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        const { pathname } = req.nextUrl;
        const publicRoutes = ['/auth/signin', '/auth/signup', '/auth/signup/client', '/auth/signup/business', '/auth/error', '/'];
        
        // Allow access to public routes (exact match or starts with /auth/)
        const isPublicRoute = publicRoutes.includes(pathname) || pathname.startsWith('/auth/');
        if (isPublicRoute) {
          return true;
        }

        // Require authentication for all other routes
        return !!token;
      },
    },
  }
);

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|public).*)',
  ],
};
