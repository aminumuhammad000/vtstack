import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/middleware';
import { signToken } from '@/lib/auth/jwt';

/**
 * POST /api/admin/refresh
 * Sliding-session endpoint called periodically while the admin tab is active.
 * Re-issues fresh HttpOnly session cookies for active admin/subadmin users.
 */
export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin(req);
    if (!admin) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const token = signToken({
      userId: admin.id,
      email: admin.email,
      role: admin.role,
    });

    const response = NextResponse.json({
      success: true,
      message: 'Session refreshed',
      data: {
        user: {
          id: admin.id,
          _id: admin.id,
          email: admin.email,
          firstName: admin.firstName,
          lastName: admin.lastName,
          first_name: admin.firstName,
          last_name: admin.lastName,
          phone: admin.phone,
          role: admin.role,
          status: admin.status,
        },
      },
    });

    const isProd = process.env.NODE_ENV === 'production';
    const thirtyDays = 30 * 24 * 60 * 60;
    response.cookies.set('authToken', token, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/',
      maxAge: thirtyDays,
    });
    response.cookies.set('admin_token', token, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/',
      maxAge: thirtyDays,
    });

    return response;
  } catch (error) {
    console.error('Admin session refresh error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to refresh session' },
      { status: 500 }
    );
  }
}
