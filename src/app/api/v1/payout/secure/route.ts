import { NextRequest } from 'next/server';
import { handlePayoutApiRequest } from '@/lib/payout/apiAuth';

export async function POST(req: NextRequest) {
  return handlePayoutApiRequest(req);
}
