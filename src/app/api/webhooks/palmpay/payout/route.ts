import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';
import palmpayService from '@/lib/palmpay/service';
import { dispatchWebhook } from '@/lib/webhookDispatcher';

const inFlightPayoutWebhooks = new Set<string>();

export async function GET() {
  return NextResponse.json({
    success: true,
    message: 'PalmPay Payout Webhook endpoint is active',
    endpoint: '/api/webhooks/palmpay/payout',
    status: 'OPERATIONAL',
    timestamp: new Date().toISOString(),
  });
}

export async function POST(req: NextRequest) {
  let rawBody = '';
  let body: any = {};

  try {
    rawBody = await req.text();
    try {
      body = JSON.parse(rawBody);
    } catch {
      body = {};
    }

    console.log('[PalmPay Payout Webhook] Received notification');

    const rawSignature =
      req.headers.get('signature') ||
      req.headers.get('x-palm-signature') ||
      req.headers.get('sign') ||
      body.sign ||
      '';

    const isValidSignature = palmpayService.verifyWebhookSignature(rawBody, rawSignature, body);

    const payloadData = body.data && typeof body.data === 'object' ? body.data : body;
    const orderNo = payloadData.orderNo || body.orderNo;
    const orderId = payloadData.orderId || body.orderId;
    const orderStatus = Number(payloadData.orderStatus ?? body.orderStatus);
    const errorMsg = payloadData.errorMsg || body.errorMsg || payloadData.message || 'Transfer failed';
    const skipVerify = process.env.NODE_ENV !== 'production' && process.env.PALMPAY_SKIP_SIG_VERIFY === 'true';

    if (!isValidSignature && !skipVerify) {
      console.warn('[PalmPay Payout Webhook] Invalid signature');
      await db.webhooks.create({
        source: 'palmpay',
        eventType: 'payout_notify',
        payload: body,
        signature: rawSignature,
        signatureValid: false,
        dispatchStatus: 'failed',
        processingResult: 'Invalid signature',
        createdAt: new Date().toISOString(),
      });
      return new NextResponse('Invalid signature', { status: 400 });
    }

    const payout =
      (orderId ? await db.payouts.findByReference(orderId) : null) ||
      (orderNo ? await db.payouts.findByReference(orderNo) : null);

    if (payout) {
      if (inFlightPayoutWebhooks.has(payout.id)) {
        return new NextResponse('success', { status: 200, headers: { 'Content-Type': 'text/plain' } });
      }
      inFlightPayoutWebhooks.add(payout.id);
      try {
      // PalmPay payout statuses: 1 = processing, 2 = success, 3 = failed, 4 = refunded/reversed, -1 = failed
      if (orderStatus === 2) {
        if (payout.status !== 'SUCCESS') {
          const completedAt = new Date().toISOString();
          await db.payouts.update(payout.id, {
            status: 'SUCCESS',
            externalRef: orderNo || payout.externalRef,
            completedAt,
          });

          // Mark matching debit transaction as success
          const userTxs = await db.transactions.findByUserId(payout.userId);
          const matchingTx = userTxs.find(
            t => t.reference === payout.reference || (orderNo && t.externalRef === orderNo) || t.metadata?.payoutId === payout.id
          );
          if (matchingTx) {
            await db.transactions.update(matchingTx.id, {
              status: 'success',
              externalRef: orderNo || matchingTx.externalRef,
              isCleared: true,
              clearedAt: completedAt,
            });
          }

          await db.notifications.create({
            userId: payout.userId,
            title: 'Payout Completed',
            message: `Your transfer of ₦${payout.amount.toLocaleString()} to ${payout.accountName} (${payout.accountNumber}) was successful.`,
            type: 'success',
            isRead: false,
          });

          try {
            await dispatchWebhook({
              userId: payout.userId,
              event: 'payout.success',
              payload: {
                event: 'payout.success',
                data: {
                  reference: payout.reference,
                  orderNo: orderNo || payout.externalRef,
                  amount: payout.amount,
                  fee: payout.fee,
                  totalDebit: payout.totalDebit,
                  accountNumber: payout.accountNumber,
                  accountName: payout.accountName,
                  bankCode: payout.bankCode,
                  status: 'SUCCESS',
                  timestamp: completedAt,
                },
              },
              req,
              source: 'vtstack',
            });
          } catch (whErr) {
            console.error('[PalmPay Payout Webhook] Dispatch error:', whErr);
          }
        }
      } else if (orderStatus === 3 || orderStatus === 4 || orderStatus === -1) {
        // Guard against duplicate failure/reversal webhooks double-refunding the wallet
        if (payout.status !== 'FAILED' && payout.status !== 'REVERSED') {
          const nextStatus = orderStatus === 4 ? 'REVERSED' : 'FAILED';
          await db.payouts.update(payout.id, {
            status: nextStatus,
            externalRef: orderNo || payout.externalRef,
            failureReason: errorMsg,
          });

          const userTxs = await db.transactions.findByUserId(payout.userId);
          const matchingTx = userTxs.find(
            t => t.reference === payout.reference || (orderNo && t.externalRef === orderNo) || t.metadata?.payoutId === payout.id
          );
          if (matchingTx) {
            await db.transactions.update(matchingTx.id, {
              status: 'failed',
              narration: `${matchingTx.narration} (${nextStatus}: ${errorMsg})`,
            });
          }

          const wallet = await db.wallets.findByUserId(payout.userId);
          if (wallet) {
            const refundAmount = Number(payout.totalDebit || payout.amount);
            const balBefore = Number(wallet.balance) || 0;
            const clearedBefore = Number(wallet.clearedBalance) || 0;
            const balAfter = Number((balBefore + refundAmount).toFixed(2));
            const clearedAfter = Number((clearedBefore + refundAmount).toFixed(2));

            await db.wallets.update(wallet.id, {
              balance: balAfter,
              clearedBalance: clearedAfter,
            });

            await db.transactions.create({
              walletId: wallet.id,
              userId: payout.userId,
              type: 'credit',
              category: 'refund',
              amount: refundAmount,
              fee: 0,
              balanceBefore: balBefore,
              balanceAfter: balAfter,
              reference: `REF-${payout.reference}`,
              externalRef: orderNo || payout.externalRef,
              narration: `Refund for ${nextStatus.toLowerCase()} payout ${payout.reference}: ${errorMsg}`,
              status: 'success',
              isCleared: true,
              clearedAt: new Date().toISOString(),
            });

            await db.notifications.create({
              userId: payout.userId,
              title: 'Payout Failed & Refunded',
              message: `Your transfer of ₦${payout.amount.toLocaleString()} failed (${errorMsg}). ₦${refundAmount.toLocaleString()} has been refunded to your wallet.`,
              type: 'warning',
              isRead: false,
            });
          }

          try {
            await dispatchWebhook({
              userId: payout.userId,
              event: 'payout.failed',
              payload: {
                event: 'payout.failed',
                data: {
                  reference: payout.reference,
                  orderNo: orderNo || payout.externalRef,
                  amount: payout.amount,
                  fee: payout.fee,
                  accountNumber: payout.accountNumber,
                  accountName: payout.accountName,
                  bankCode: payout.bankCode,
                  status: nextStatus,
                  reason: errorMsg,
                  timestamp: new Date().toISOString(),
                },
              },
              req,
              source: 'vtstack',
            });
          } catch (whErr) {
            console.error('[PalmPay Payout Webhook] Dispatch error:', whErr);
          }
        }
      }
      } finally {
        inFlightPayoutWebhooks.delete(payout.id);
      }
    } else {
      console.warn(`[PalmPay Payout Webhook] Payout not found for orderId=${orderId}, orderNo=${orderNo}`);
    }

    await db.webhooks.create({
      source: 'palmpay',
      eventType: 'payout_notify',
      payload: body,
      signature: rawSignature,
      signatureValid: true,
      dispatchStatus: 'success',
      processingResult: `Processed payout status ${orderStatus} for order ${orderId || orderNo}`,
      createdAt: new Date().toISOString(),
    });

    return new NextResponse('success', {
      status: 200,
      headers: { 'Content-Type': 'text/plain' },
    });
  } catch (error: any) {
    console.error('[PalmPay Payout Webhook] Error:', error);
    return new NextResponse('success', { status: 200, headers: { 'Content-Type': 'text/plain' } });
  }
}
