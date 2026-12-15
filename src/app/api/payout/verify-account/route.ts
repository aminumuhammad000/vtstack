import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth/middleware';
import palmpayService from '@/lib/palmpay/service';

/** Verify beneficiary details submitted by the payout form. */
export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const accountNumber = typeof body.accountNumber === 'string' ? body.accountNumber.trim() : '';
  const bankCode = typeof body.bankCode === 'string' ? body.bankCode.trim() : '';

  if (!/^\d{10}$/.test(accountNumber)) {
    return NextResponse.json({ success: false, message: 'Account number must be exactly 10 digits' }, { status: 400 });
  }
  if (!bankCode) {
    return NextResponse.json({ success: false, message: 'Please select a bank' }, { status: 400 });
  }

  try {
    const account = await palmpayService.resolveBankAccount({ bankCode, accountNumber });
    return NextResponse.json({ success: true, data: { ...account, verified: true } });
  } catch (error: any) {
    const providerMessage = error.message || 'Bank account verification is temporarily unavailable.';
    console.error('[Payout] Bank account verification failed:', providerMessage);
    return NextResponse.json({
      success: false,
      message: providerMessage,
      data: { accountNumber, bankCode, verified: false },
    }, { status: 502 });
  }
}
