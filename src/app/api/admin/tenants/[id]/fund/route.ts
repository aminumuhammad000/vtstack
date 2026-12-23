import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';
import { requireAdmin } from '@/lib/auth/middleware';
import { verifyAndConsumeAdjustmentOtp } from '@/lib/auth/adjustmentOtp';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin(req);
    if (!admin) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const { id } = await params;
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, message: 'Invalid request body' }, { status: 400 });
    }

    const { amount, reason } = body as { amount?: unknown; reason?: unknown };
    const securityOtp = (body as any).securityOtp ?? (body as any).otp;

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return NextResponse.json({ success: false, message: 'Invalid amount' }, { status: 400 });
    }

    const trimmedOtp = String(securityOtp ?? '').trim();
    if (!trimmedOtp) {
      return NextResponse.json(
        { success: false, message: 'Security OTP is required before funding a wallet' },
        { status: 400 }
      );
    }
    if (!/^\d{6}$/.test(trimmedOtp)) {
      return NextResponse.json(
        { success: false, message: 'Security OTP must be a valid 6-digit code' },
        { status: 400 }
      );
    }

    const wallet = await db.wallets.findByUserId(id);
    if (!wallet) return NextResponse.json({ success: false, message: 'Wallet not found' }, { status: 404 });

    const otpCheck = await verifyAndConsumeAdjustmentOtp(admin, trimmedOtp);
    if (!otpCheck.ok) {
      return NextResponse.json(
        { success: false, message: otpCheck.message || 'Invalid security OTP' },
        { status: otpCheck.status || 400 }
      );
    }

    const balanceBefore = Number(wallet.balance) || 0;
    const balanceAfter = balanceBefore + numericAmount;

    await db.wallets.update(wallet.id, {
      balance: balanceAfter,
      clearedBalance: (Number(wallet.clearedBalance) || 0) + numericAmount,
    });

    await db.transactions.create({
      userId: id,
      walletId: wallet.id,
      type: 'credit',
      category: 'adjustment',
      amount: numericAmount,
      balanceBefore,
      balanceAfter,
      narration: typeof reason === 'string' && reason.trim()
        ? reason.trim()
        : 'Admin wallet funding',
      status: 'success',
      reference: `ADMFUND-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    });

    return NextResponse.json({ success: true, message: 'Wallet funded successfully', data: { newBalance: balanceAfter } });
  } catch (error) {
    console.error('Fund wallet error:', error);
    return NextResponse.json({ success: false, message: 'Failed to fund wallet' }, { status: 500 });
  }
}
