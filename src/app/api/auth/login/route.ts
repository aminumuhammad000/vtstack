import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';
import { comparePassword, signToken } from '@/lib/auth/jwt';

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json({ success: false, message: 'Email and password are required' }, { status: 400 });
    }

    const cleanEmail = email.toLowerCase().trim();
    const cleanPassword = typeof password === 'string' ? password.trim() : password;

    const user = await db.users.findByEmail(cleanEmail);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Invalid email or password' }, { status: 401 });
    }

    let isMatch = await comparePassword(password, user.passwordHash);
    if (!isMatch && cleanPassword !== password) {
      isMatch = await comparePassword(cleanPassword, user.passwordHash);
    }
    if (!isMatch) {
      return NextResponse.json({ success: false, message: 'Invalid email or password' }, { status: 401 });
    }

    if (user.status !== 'active') {
      return NextResponse.json({ success: false, message: 'Account is not active' }, { status: 403 });
    }

    if (user.role === 'user' && user.isEmailVerified === false) {
      return NextResponse.json(
        { success: false, message: 'Please verify your email address before logging in.' },
        { status: 403 }
      );
    }

    const token = signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    const wallet = await db.wallets.findByUserId(user.id);

    const response = NextResponse.json({
      success: true,
      message: 'Login successful',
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
        wallet: wallet ? {
          id: wallet.id,
          balance: wallet.balance,
          lockedBalance: wallet.lockedBalance,
          currency: wallet.currency,
        } : null,
        token,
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
  } catch (error: any) {
    console.error('Login error:', error);
    return NextResponse.json({ success: false, message: 'Internal server error' }, { status: 500 });
  }
}
