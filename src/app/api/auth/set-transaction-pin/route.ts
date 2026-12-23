import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';
import { getAuthenticatedUser } from '@/lib/auth/middleware';
import { hashPassword } from '@/lib/auth/jwt';
import { isValidPin, serializeUserProfile } from '@/lib/auth/pin';

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => null);
    const pin = String(body?.pin ?? '').trim();
    if (!isValidPin(pin)) {
      return NextResponse.json({ success: false, message: 'PIN must be a 4-digit number' }, { status: 400 });
    }

    if (user.transactionPinHash) {
      return NextResponse.json(
        { success: false, message: 'Transaction PIN is already set. Use change-pin or reset-pin instead.' },
        { status: 400 }
      );
    }

    const transactionPinHash = await hashPassword(pin);
    const updated = await db.users.update(user.id, { transactionPinHash, transactionPinSet: true });
    if (!updated) {
      return NextResponse.json({ success: false, message: 'Failed to set PIN' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: 'PIN set successfully',
      data: serializeUserProfile(updated),
    });
  } catch (error) {
    console.error('Set transaction PIN error:', error);
    return NextResponse.json({ success: false, message: 'Failed to set PIN' }, { status: 500 });
  }
}
