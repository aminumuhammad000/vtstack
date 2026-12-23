import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';
import { requireAdmin } from '@/lib/auth/middleware';
import { sendWalletAdjustmentOtpEmail } from '@/lib/email/resend';
import {
  ADJUSTMENT_OTP_TTL_MS,
  clearAdjustmentOtp,
  generateAdjustmentOtp,
  getAdjustmentOtpEmail,
  resetAdjustmentOtpAttempts,
} from '@/lib/auth/adjustmentOtp';

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin(req);
    if (!admin) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const type = body?.type === 'credit' || body?.type === 'debit' ? body.type : undefined;
    const rawAmount = body?.amount !== undefined ? Number(body.amount) : undefined;
    const amount = rawAmount !== undefined && Number.isFinite(rawAmount) && rawAmount > 0 ? rawAmount : undefined;
    const tenantEmail = typeof body?.tenantEmail === 'string' && body.tenantEmail.trim()
      ? body.tenantEmail.trim()
      : undefined;

    const otp = generateAdjustmentOtp();
    const expires = new Date(Date.now() + ADJUSTMENT_OTP_TTL_MS).toISOString();

    const updated = await db.users.update(admin.id, {
      resetPasswordOtp: otp,
      resetPasswordOtpExpires: expires,
    });

    if (!updated) {
      return NextResponse.json(
        { success: false, message: 'Failed to generate security OTP' },
        { status: 500 }
      );
    }

    resetAdjustmentOtpAttempts(admin.id);

    const recipientEmail = getAdjustmentOtpEmail();
    const emailResult = await sendWalletAdjustmentOtpEmail(recipientEmail, otp, {
      adminEmail: admin.email,
      tenantEmail,
      type,
      amount,
    });

    if (!emailResult?.success) {
      console.error('Wallet adjustment OTP email error:', emailResult?.error);
      await clearAdjustmentOtp(admin.id);
      return NextResponse.json(
        { success: false, message: emailResult?.error || 'Failed to send security OTP email' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Security OTP has been sent to the authorized email address.',
    });
  } catch (error) {
    console.error('Request adjustment OTP error:', error);
    return NextResponse.json({ success: false, message: 'Failed to request OTP' }, { status: 500 });
  }
}
