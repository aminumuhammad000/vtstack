import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import db from '@/lib/db';

const MAX_VERIFY_ATTEMPTS = 5;
const failedVerifyAttempts = new Map<string, number>();

function safeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const email = typeof body?.email === 'string' ? body.email.toLowerCase().trim() : '';
    const trimmedOtp = String(body?.otp ?? '').trim();

    if (!email || !trimmedOtp) {
      return NextResponse.json({ success: false, message: 'Email and OTP required' }, { status: 400 });
    }

    if (!/^\d{6}$/.test(trimmedOtp)) {
      return NextResponse.json({ success: false, message: 'OTP must be a valid 6-digit code' }, { status: 400 });
    }

    const user = await db.users.findByEmail(email);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Invalid or expired OTP code' }, { status: 400 });
    }

    const storedVerification = user.verificationToken ? String(user.verificationToken).trim() : '';
    const storedReset = user.resetPasswordOtp ? String(user.resetPasswordOtp).trim() : '';

    if (!storedVerification && !storedReset) {
      return NextResponse.json({ success: false, message: 'Invalid or expired OTP code' }, { status: 400 });
    }

    if (user.resetPasswordOtpExpires) {
      const expiresAt = new Date(user.resetPasswordOtpExpires).getTime();
      if (!Number.isNaN(expiresAt) && expiresAt < Date.now() && !storedVerification) {
        await db.users.update(user.id, {
          resetPasswordOtp: null as any,
          resetPasswordOtpExpires: null as any,
        });
        return NextResponse.json({ success: false, message: 'OTP has expired. Please request a new code.' }, { status: 400 });
      }
    }

    const matchesVerification = /^\d{6}$/.test(storedVerification) && safeEqual(trimmedOtp, storedVerification);
    const resetNotExpired = !user.resetPasswordOtpExpires || new Date(user.resetPasswordOtpExpires).getTime() >= Date.now();
    const matchesReset = /^\d{6}$/.test(storedReset) && resetNotExpired && safeEqual(trimmedOtp, storedReset);

    if (!matchesVerification && !matchesReset) {
      const attempts = (failedVerifyAttempts.get(user.id) || 0) + 1;
      if (attempts >= MAX_VERIFY_ATTEMPTS) {
        failedVerifyAttempts.delete(user.id);
        await db.users.update(user.id, {
          verificationToken: null as any,
          resetPasswordOtp: null as any,
          resetPasswordOtpExpires: null as any,
        });
        return NextResponse.json({ success: false, message: 'Too many invalid attempts. Please request a new code.' }, { status: 400 });
      }
      failedVerifyAttempts.set(user.id, attempts);
      return NextResponse.json({ success: false, message: 'Invalid or expired OTP code' }, { status: 400 });
    }

    failedVerifyAttempts.delete(user.id);
    await db.users.update(user.id, {
      kycLevel: Math.max(user.kycLevel || 0, 1),
      isEmailVerified: true,
      verificationToken: null as any,
      resetPasswordOtp: null as any,
      resetPasswordOtpExpires: null as any,
    });
    return NextResponse.json({ success: true, message: 'Email verified successfully' });
  } catch (error) {
    return NextResponse.json({ success: false, message: 'Verification failed' }, { status: 500 });
  }
}
