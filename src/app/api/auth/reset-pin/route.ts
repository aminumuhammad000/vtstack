import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';
import { getAuthenticatedUser } from '@/lib/auth/middleware';
import { hashPassword } from '@/lib/auth/jwt';
import { isValidPin, serializeUserProfile } from '@/lib/auth/pin';

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const otp = String(body?.otp ?? '').trim();
    const newPin = String(body?.newPin ?? '').trim();

    if (!/^\d{6}$/.test(otp) || !isValidPin(newPin)) {
      return NextResponse.json(
        { success: false, message: 'Please provide a valid 6-digit OTP and 4-digit PIN' },
        { status: 400 }
      );
    }

    const storedOtp = user.resetPasswordOtp ? String(user.resetPasswordOtp).trim() : '';
    const expiresAt = user.resetPasswordOtpExpires
      ? new Date(user.resetPasswordOtpExpires).getTime()
      : 0;

    if (!storedOtp || storedOtp !== otp || !expiresAt || expiresAt < Date.now()) {
      return NextResponse.json(
        { success: false, message: 'Invalid or expired reset code' },
        { status: 400 }
      );
    }

    const transactionPinHash = await hashPassword(newPin);
    const updated = await db.users.update(user.id, {
      transactionPinHash,
      transactionPinSet: true,
      resetPasswordOtp: null as any,
      resetPasswordOtpExpires: null as any,
    });

    if (!updated) {
      return NextResponse.json(
        { success: false, message: 'Failed to reset transaction PIN' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Transaction PIN reset successfully',
      data: serializeUserProfile(updated),
    });
  } catch (error) {
    console.error('Reset PIN error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to reset transaction PIN' },
      { status: 500 }
    );
  }
}
