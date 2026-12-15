import { NextResponse } from 'next/server';
import palmpayService from '@/lib/palmpay/service';

export async function GET() {
  try {
    const banks = await palmpayService.getBankList();
    return NextResponse.json({ success: true, data: banks });
  } catch (error: any) {
    console.error('[Banks] Failed to load PalmPay bank directory:', error.message);
    return NextResponse.json({
      success: false,
      message: error.message || 'Could not load supported banks from PalmPay.',
      data: [],
    }, { status: 502 });
  }
}
