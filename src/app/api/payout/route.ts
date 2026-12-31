import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import db from '@/lib/db';
import { getAuthenticatedUser } from '@/lib/auth/middleware';
import { executePayout } from '@/lib/payout/executePayout';

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const payouts = await db.payouts.findByUserId(user.id);
    return NextResponse.json({ success: true, data: payouts });
  } catch (error) {
    return NextResponse.json({ success: false, message: 'Failed to fetch payouts' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    if (user.status === 'suspended') {
      return NextResponse.json(
        { success: false, message: 'Your account is suspended. Please contact support.' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const rawAmount = Number(body.amount);
    const bankCode = typeof body.bankCode === 'string' ? body.bankCode.trim() : '';
    const accountNumber = typeof body.accountNumber === 'string' ? body.accountNumber.trim() : '';
    const accountName = typeof body.accountName === 'string' ? body.accountName.trim() : '';

    // Determine amount in Naira explicitly (never guess/divide >= 10000 integers)
    const amountInNaira =
      body.amountInNaira !== undefined && body.amountInNaira !== null && body.amountInNaira !== ''
        ? Number(body.amountInNaira)
        : body.isKobo
        ? rawAmount / 100
        : rawAmount;

    // Enforce PIN verification when the user has a transaction PIN set
    if (user.transactionPinHash) {
      if (!body.pin) {
        return NextResponse.json({ success: false, message: 'Transaction PIN is required' }, { status: 400 });
      }
      const isPinValid = await bcrypt.compare(String(body.pin), user.transactionPinHash);
      if (!isPinValid) {
        return NextResponse.json({ success: false, message: 'Invalid transaction PIN' }, { status: 400 });
      }
    }

    return await executePayout({
      user,
      bankCode,
      accountNumber,
      accountName,
      bankName: typeof body.bankName === 'string' ? body.bankName.trim() : '',
      amountInNaira,
      narration: typeof body.narration === 'string' ? body.narration : undefined,
      saveAccount: Boolean(body.saveAccount || body.saveBeneficiary),
      req,
    });
  } catch (error: any) {
    console.error('[Payout] Unexpected error:', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Payout failed' },
      { status: 500 }
    );
  }
}
