import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth/middleware';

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

  return NextResponse.json({
    success: false,
    message: 'Bank account name verification is currently unavailable. Please try again later.',
    data: { accountNumber, bankCode, verified: false },
  }, {
    status: 503,
  });
}
