import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    {
      success: false,
      message: 'This endpoint is not yet enabled. Use the merchant dashboard payout flow (/api/payout) which initiates real transfers via PalmPay.',
    },
    { status: 501 }
  );
}
