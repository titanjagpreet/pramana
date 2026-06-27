import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  // Allow public access to batch and product pages for QR code scanning
  const publicPaths = ['/batch/', '/product/', '/auth/', '/api/'];
  const isPublicPath = publicPaths.some(path => request.nextUrl.pathname.startsWith(path));
  
  if (isPublicPath || request.nextUrl.pathname === '/') {
    return NextResponse.next();
  }

  // Check for authentication token in cookies
  const token = request.cookies.get('user-session')?.value;
  
  if (!token) {
    return NextResponse.redirect(new URL('/auth/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};