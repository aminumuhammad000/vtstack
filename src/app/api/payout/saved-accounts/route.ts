import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';
import { getAuthenticatedUser } from '@/lib/auth/middleware';

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  const accounts = (user.payoutAccounts || []).map((account: any) => ({
    ...account,
    _id: account._id || account.id,
  }));
  return NextResponse.json({ success: true, data: accounts });
}

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  const body = await req.json();
  const accounts = user.payoutAccounts || [];
  const id = Date.now().toString();
  accounts.push({ id, _id: id, ...body });
  await db.users.update(user.id, { payoutAccounts: accounts });
  return NextResponse.json({
    success: true,
    message: 'Account saved',
    data: accounts.map((account: any) => ({ ...account, _id: account._id || account.id })),
  });
}
