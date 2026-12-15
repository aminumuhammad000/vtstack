import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth/middleware';
import palmpayService from '@/lib/palmpay/service';

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const bankCode = searchParams.get('bankCode');
  const accountNumber = searchParams.get('accountNumber');

  if (!bankCode || !accountNumber) {
    return NextResponse.json({ success: false, message: 'bankCode and accountNumber are required' }, { status: 400 });
  }

  try {
    const account = await palmpayService.resolveBankAccount({ bankCode, accountNumber });
    return NextResponse.json({ success: true, data: { ...account, verified: true } });
  } catch (error: any) {
    console.error('[Banks] Account verification failed:', error.message);
    return NextResponse.json({
      success: false,
      message: error.message || 'Bank account verification is temporarily unavailable.',
      data: { accountNumber, bankCode, verified: false },
    }, { status: 422 });
  }
}
