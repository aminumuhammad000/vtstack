import crypto from 'crypto';
import db, { DbUser } from '@/lib/db';

export const DEFAULT_ADJUSTMENT_OTP_EMAIL = 'aminumuhammad00015@gmail.com';
export const ADJUSTMENT_OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_OTP_ATTEMPTS = 5;

const failedAttempts = new Map<string, number>();

export function getAdjustmentOtpEmail(): string {
  const configured = process.env.WALLET_ADJUSTMENT_OTP_EMAIL?.trim();
  return configured || DEFAULT_ADJUSTMENT_OTP_EMAIL;
}

export function generateAdjustmentOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function resetAdjustmentOtpAttempts(adminId: string): void {
  failedAttempts.delete(adminId);
}

export async function clearAdjustmentOtp(adminId: string): Promise<boolean> {
  failedAttempts.delete(adminId);
  const updated = await db.users.update(adminId, {
    resetPasswordOtp: null as any,
    resetPasswordOtpExpires: null as any,
  });
  return Boolean(updated);
}

export interface VerifyOtpResult {
  ok: boolean;
  status?: number;
  message?: string;
}

export async function verifyAndConsumeAdjustmentOtp(
  admin: DbUser,
  rawOtp: unknown
): Promise<VerifyOtpResult> {
  const otp = String(rawOtp ?? '').trim();

  if (!otp) {
    return {
      ok: false,
      status: 400,
      message: 'Security OTP is required before adjusting a wallet',
    };
  }

  if (!/^\d{6}$/.test(otp)) {
    return {
      ok: false,
      status: 400,
      message: 'Security OTP must be a valid 6-digit code',
    };
  }

  const storedOtp = admin.resetPasswordOtp ? String(admin.resetPasswordOtp).trim() : '';
  const expiresAt = admin.resetPasswordOtpExpires
    ? new Date(admin.resetPasswordOtpExpires).getTime()
    : 0;

  if (!storedOtp || !/^\d{6}$/.test(storedOtp) || !expiresAt || Number.isNaN(expiresAt)) {
    return {
      ok: false,
      status: 401,
      message: 'No active security OTP found. Please request a new code.',
    };
  }

  if (expiresAt < Date.now()) {
    await clearAdjustmentOtp(admin.id);
    return {
      ok: false,
      status: 401,
      message: 'Security OTP has expired. Please request a new code.',
    };
  }

  const matches = crypto.timingSafeEqual(
    Buffer.from(otp, 'utf8'),
    Buffer.from(storedOtp, 'utf8')
  );

  if (!matches) {
    const attempts = (failedAttempts.get(admin.id) || 0) + 1;
    if (attempts >= MAX_OTP_ATTEMPTS) {
      await clearAdjustmentOtp(admin.id);
      return {
        ok: false,
        status: 401,
        message: 'Too many invalid OTP attempts. Please request a new code.',
      };
    }
    failedAttempts.set(admin.id, attempts);
    return {
      ok: false,
      status: 401,
      message: 'Invalid security OTP',
    };
  }

  const cleared = await clearAdjustmentOtp(admin.id);
  if (!cleared) {
    return {
      ok: false,
      status: 500,
      message: 'Failed to verify security OTP',
    };
  }

  return { ok: true };
}
