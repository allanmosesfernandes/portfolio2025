import { NextResponse } from 'next/server';
import { adminAuthorized, challenge } from './lib/admin-http';

// Keep the blog's existing optional HTTP gate. Its APIs also require ADMIN_SECRET.
export function middleware(request) {
    if (process.env.ADMIN_HTTP_PASSWORD && !adminAuthorized(request)) return challenge();
    return NextResponse.next();
}

export const config = {
    matcher: '/admin/:path*',
};
