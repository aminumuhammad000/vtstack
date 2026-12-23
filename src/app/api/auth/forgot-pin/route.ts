import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import db from '@/lib/db';
import { getAuthenticatedUser } from '@/lib/auth/middleware';
import { sendOtpEmail } from '@/lib/email/resend';

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const expires = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    const updated = await db.users.update(user.id, {
      resetPasswordOtp: otp,
      resetPasswordOtpExpires: expires,
    });

    if (!updated) {
      return NextResponse.json(
        { success: false, message: 'Failed to generate reset code' },
        { status: 500 }
      );
    }

    const emailResult = await sendOtpEmail(user.email, otp);
    if (!emailResult?.success) {
      console.error('Forgot PIN email error:', emailResult?.error);
      return NextResponse.json(
        { success: false, message: emailResult?.error || 'Failed to send reset code email' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'A reset code has been sent to your email.',
    });
  } catch (error) {
    console.error('Forgot PIN error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to process request' },
      { status: 500 }
    );
  }
}
