import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';
import { getAuthenticatedUser } from '@/lib/auth/middleware';
import { comparePassword, hashPassword } from '@/lib/auth/jwt';
import { isValidPin, serializeUserProfile } from '@/lib/auth/pin';

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const currentPin = String(body?.currentPin ?? body?.oldPin ?? '').trim();
    const newPin = String(body?.newPin ?? '').trim();

    if (!isValidPin(currentPin) || !isValidPin(newPin)) {
      return NextResponse.json(
        { success: false, message: 'Invalid PIN format. PIN must be a 4-digit number.' },
        { status: 400 }
      );
    }

    if (!user.transactionPinHash) {
      return NextResponse.json(
        { success: false, message: 'Transaction PIN is not set. Use set-pin instead.' },
        { status: 400 }
      );
    }

    const isMatch = await comparePassword(currentPin, user.transactionPinHash);
    if (!isMatch) {
      return NextResponse.json(
        { success: false, message: 'Incorrect current PIN' },
        { status: 400 }
      );
    }

    const transactionPinHash = await hashPassword(newPin);
    const updated = await db.users.update(user.id, {
      transactionPinHash,
      transactionPinSet: true,
    });

    if (!updated) {
      return NextResponse.json(
        { success: false, message: 'Failed to update transaction PIN' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Transaction PIN updated successfully',
      data: serializeUserProfile(updated),
    });
  } catch (error) {
    console.error('Change PIN error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to update transaction PIN' },
      { status: 500 }
    );
  }
}
