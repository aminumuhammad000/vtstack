import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import db, { DbUser } from '@/lib/db';
import palmpayService from '@/lib/palmpay/service';
import { executePayout } from './executePayout';

const FIVE_MINUTES_MS = 5 * 60 * 1000;

function extractClientIp(req: NextRequest): string {
  return (
    req.headers.get('x-real-ip')?.trim() ||
    req.headers.get('cf-connecting-ip')?.trim() ||
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    ''
  ).replace(/^::ffff:/, '');
}

/**
 * Shared handler for public Merchant Payout API endpoints:
 * - POST /api/v1/payouts
 * - POST /api/v1/payouts/request
 * - POST /api/v1/payout/secure
 *
 * Enforces API key authentication, payout enablement, IP whitelist (if configured),
 * timestamp replay protection (±5 min), constant-time HMAC-SHA256 payload signature
 * (`timestamp + rawBody`), and idempotency key.
 */
export async function handlePayoutApiRequest(req: NextRequest): Promise<NextResponse> {
  try {
    const authHeader = req.headers.get('authorization');
    const apiKeyHeader = req.headers.get('x-api-key') || req.headers.get('api-key');
    const rawSecret =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : apiKeyHeader?.trim() || '';

    if (!rawSecret) {
      return NextResponse.json(
        { success: false, message: 'Missing Authorization header containing the Payout Secret Key' },
        { status: 401 }
      );
    }

    const signature = (req.headers.get('x-signature') || '').trim().toLowerCase();
    const timestamp = (req.headers.get('x-timestamp') || '').trim();
    const idempotencyKey = (req.headers.get('x-idempotency-key') || '').trim();

    if (!signature || !timestamp || !idempotencyKey) {
      return NextResponse.json(
        { success: false, message: 'Missing required headers: x-signature, x-timestamp, x-idempotency-key' },
        { status: 400 }
      );
    }

    if (idempotencyKey.length < 4 || idempotencyKey.length > 128) {
      return NextResponse.json(
        { success: false, message: 'x-idempotency-key must be between 4 and 128 characters' },
        { status: 400 }
      );
    }

    const requestTime = Number(timestamp);
    if (!Number.isFinite(requestTime) || Math.abs(Date.now() - requestTime) > FIVE_MINUTES_MS) {
      return NextResponse.json(
        { success: false, message: 'Request timestamp is invalid or outside the allowed 5-minute window' },
        { status: 401 }
      );
    }

    const user: DbUser | null = await db.users.findByApiKey(rawSecret);
    if (!user || user.status !== 'active') {
      return NextResponse.json({ success: false, message: 'Invalid or inactive API Key' }, { status: 401 });
    }

    if (!user.isPayoutEnabled) {
      return NextResponse.json(
        { success: false, message: 'Payout access is suspended or not enabled for this account' },
        { status: 403 }
      );
    }

    if (Array.isArray(user.payoutIpWhitelist) && user.payoutIpWhitelist.length > 0) {
      const clientIp = extractClientIp(req);
      const normalizedWhitelist = user.payoutIpWhitelist.map(ip => ip.trim().replace(/^::ffff:/, ''));
      if (!clientIp || !normalizedWhitelist.includes(clientIp)) {
        return NextResponse.json(
          { success: false, message: `IP address ${clientIp || 'unknown'} is not whitelisted for payouts` },
          { status: 403 }
        );
      }
    }

    const rawBody = await req.text();
    let body: any = {};
    try {
      body = rawBody ? JSON.parse(rawBody) : {};
    } catch {
      return NextResponse.json({ success: false, message: 'Invalid JSON request body' }, { status: 400 });
    }

    // Verify HMAC-SHA256(rawSecret, timestamp + rawBody) in constant time
    const expectedHex = crypto
      .createHmac('sha256', rawSecret)
      .update(timestamp + rawBody)
      .digest('hex')
      .toLowerCase();
    const expectedBuf = Buffer.from(expectedHex, 'utf8');
    const providedBuf = Buffer.from(signature, 'utf8');
    let sigValid = expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf);

    // Fallback: match JSON.stringify(body) in case client serialized differently from wire spacing
    if (!sigValid && rawBody) {
      const canonicalHex = crypto
        .createHmac('sha256', rawSecret)
        .update(timestamp + JSON.stringify(body))
        .digest('hex')
        .toLowerCase();
      const canonicalBuf = Buffer.from(canonicalHex, 'utf8');
      sigValid = canonicalBuf.length === providedBuf.length && crypto.timingSafeEqual(canonicalBuf, providedBuf);
    }

    if (!sigValid) {
      return NextResponse.json({ success: false, message: 'Invalid payload signature' }, { status: 401 });
    }

    const bankCode = typeof body.bankCode === 'string' ? body.bankCode.trim() : '';
    const accountNumber = typeof body.accountNumber === 'string' ? body.accountNumber.trim() : '';
    let accountName = typeof body.accountName === 'string' ? body.accountName.trim() : '';

    if (!bankCode || !/^\d{10}$/.test(accountNumber)) {
      return NextResponse.json(
        { success: false, message: 'Valid bankCode and 10-digit accountNumber are required' },
        { status: 400 }
      );
    }

    // Auto-resolve beneficiary account name via PalmPay if caller omitted it
    if (!accountName) {
      try {
        const resolved = await palmpayService.resolveBankAccount({ bankCode, accountNumber });
        accountName = resolved.accountName;
      } catch (err: any) {
        return NextResponse.json(
          { success: false, message: err?.message || 'Could not resolve beneficiary account name' },
          { status: 422 }
        );
      }
    }

    const rawAmount = Number(body.amount);
    const amountInNaira =
      body.amountInNaira !== undefined && body.amountInNaira !== null && body.amountInNaira !== ''
        ? Number(body.amountInNaira)
        : body.isKobo
        ? rawAmount / 100
        : rawAmount;

    return await executePayout({
      user,
      bankCode,
      accountNumber,
      accountName,
      bankName: typeof body.bankName === 'string' ? body.bankName.trim() : '',
      amountInNaira,
      narration: typeof body.narration === 'string' ? body.narration : undefined,
      idempotencyKey,
      req,
    });
  } catch (error: any) {
    console.error('[PayoutAPI] Unexpected error:', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Payout failed' },
      { status: 500 }
    );
  }
}
