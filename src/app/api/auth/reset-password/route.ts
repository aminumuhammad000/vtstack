import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import db from '@/lib/db';
import { hashPassword } from '@/lib/auth/jwt';

const MAX_RESET_ATTEMPTS = 5;
const failedResetAttempts = new Map<string, number>();

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const email = typeof body?.email === 'string' ? body.email.toLowerCase().trim() : '';
    const otp = String(body?.otp ?? '').trim();
    const newPassword = typeof (body?.newPassword ?? body?.password) === 'string'
      ? String(body.newPassword ?? body.password)
      : '';

    if (!email || !otp || !newPassword) {
      return NextResponse.json(
        { success: false, message: 'Email, reset OTP, and new password are required' },
        { status: 400 }
      );
    }

    if (!/^\d{6}$/.test(otp)) {
      return NextResponse.json(
        { success: false, message: 'Reset code must be a valid 6-digit OTP' },
        { status: 400 }
      );
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { success: false, message: 'Password must be at least 8 characters long' },
        { status: 400 }
      );
    }

    const user = await db.users.findByEmail(email);
    if (!user) {
      return NextResponse.json(
        { success: false, message: 'Invalid or expired reset code' },
        { status: 400 }
      );
    }

    const storedOtp = user.resetPasswordOtp ? String(user.resetPasswordOtp).trim() : '';
    const expiresAt = user.resetPasswordOtpExpires
      ? new Date(user.resetPasswordOtpExpires).getTime()
      : 0;

    if (!storedOtp || !/^\d{6}$/.test(storedOtp) || !expiresAt || Number.isNaN(expiresAt)) {
      return NextResponse.json(
        { success: false, message: 'Invalid or expired reset code' },
        { status: 400 }
      );
    }

    if (expiresAt < Date.now()) {
      failedResetAttempts.delete(user.id);
      await db.users.update(user.id, {
        resetPasswordOtp: null as any,
        resetPasswordOtpExpires: null as any,
      });
      return NextResponse.json(
        { success: false, message: 'Reset code has expired. Please request a new one.' },
        { status: 400 }
      );
    }

    const matches = crypto.timingSafeEqual(
      Buffer.from(otp, 'utf8'),
      Buffer.from(storedOtp, 'utf8')
    );

    if (!matches) {
      const attempts = (failedResetAttempts.get(user.id) || 0) + 1;
      if (attempts >= MAX_RESET_ATTEMPTS) {
        failedResetAttempts.delete(user.id);
        await db.users.update(user.id, {
          resetPasswordOtp: null as any,
          resetPasswordOtpExpires: null as any,
        });
        return NextResponse.json(
          { success: false, message: 'Too many invalid attempts. Please request a new reset code.' },
          { status: 400 }
        );
      }
      failedResetAttempts.set(user.id, attempts);
      return NextResponse.json(
        { success: false, message: 'Invalid or expired reset code' },
        { status: 400 }
      );
    }

    failedResetAttempts.delete(user.id);
    const passwordHash = await hashPassword(newPassword);
    await db.users.update(user.id, {
      passwordHash,
      resetPasswordOtp: null as any,
      resetPasswordOtpExpires: null as any,
    });

    return NextResponse.json({ success: true, message: 'Password reset successfully' });
  } catch (error) {
    console.error('Reset password error:', error);
    return NextResponse.json({ success: false, message: 'Failed to reset password' }, { status: 500 });
  }
}
