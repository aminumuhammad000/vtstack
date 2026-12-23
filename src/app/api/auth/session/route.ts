import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';
import { verifyToken } from '@/lib/auth/jwt';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const token = typeof body?.token === 'string' ? body.token.trim() : '';
    if (!token) {
      return NextResponse.json({ success: false, message: 'Session token is required' }, { status: 400 });
    }

    const payload = verifyToken(token);
    if (!payload || !payload.userId) {
      return NextResponse.json({ success: false, message: 'Invalid or expired session token' }, { status: 401 });
    }

    const user = await db.users.findById(payload.userId);
    if (!user || user.status !== 'active' || user.role !== 'user') {
      return NextResponse.json({ success: false, message: 'Invalid session user' }, { status: 403 });
    }

    const response = NextResponse.json({
      success: true,
      data: {
        user: {
          id: user.id,
          _id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          fullName: user.fullName,
          phone: user.phone,
          businessName: user.businessName,
          kycLevel: user.kycLevel,
          kyc_status: user.kyc_status,
          kyc_tier: user.kyc_tier,
          payoutRequestStatus: user.payoutRequestStatus,
          isPayoutEnabled: user.isPayoutEnabled,
          status: user.status,
          role: user.role,
          webhookActive: user.webhookActive,
          webhookUrl: user.webhookUrl,
          profilePicture: user.profilePicture,
          transactionPinSet: user.transactionPinSet,
        },
      },
    });

    const isProd = process.env.NODE_ENV === 'production';
    const thirtyDays = 30 * 24 * 60 * 60;
    response.cookies.set('token', token, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/',
      maxAge: thirtyDays,
    });
    response.cookies.set('auth_token', token, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/',
      maxAge: thirtyDays,
    });

    return response;
  } catch (error) {
    console.error('Session exchange error:', error);
    return NextResponse.json({ success: false, message: 'Failed to establish session' }, { status: 500 });
  }
}
