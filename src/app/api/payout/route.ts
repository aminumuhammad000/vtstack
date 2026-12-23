import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import db from '@/lib/db';
import { getAuthenticatedUser } from '@/lib/auth/middleware';
import { dispatchWebhook } from '@/lib/webhookDispatcher';
import { calculatePayoutFee } from '@/lib/fees';
import palmpayService from '@/lib/palmpay/service';
import bcrypt from 'bcryptjs';

const inFlightPayoutUsers = new Set<string>();

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const payouts = await db.payouts.findByUserId(user.id);
    return NextResponse.json({ success: true, data: payouts });
  } catch (error) {
    return NextResponse.json({ success: false, message: 'Failed to fetch payouts' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    if (user.status === 'suspended') {
      return NextResponse.json({ success: false, message: 'Your account is suspended. Please contact support.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const rawAmount = Number(body.amount);
    const bankCode = typeof body.bankCode === 'string' ? body.bankCode.trim() : '';
    const accountNumber = typeof body.accountNumber === 'string' ? body.accountNumber.trim() : '';
    const accountName = typeof body.accountName === 'string' ? body.accountName.trim() : '';

    if (!bankCode) {
      return NextResponse.json({ success: false, message: 'Please select a destination bank' }, { status: 400 });
    }
    if (!/^\d{10}$/.test(accountNumber)) {
      return NextResponse.json({ success: false, message: 'Account number must be exactly 10 digits' }, { status: 400 });
    }
    if (!accountName) {
      return NextResponse.json({ success: false, message: 'Beneficiary account name is required. Please verify the account first.' }, { status: 400 });
    }

    // Determine amount in Naira explicitly (never guess/divide >= 10000 integers)
    const amountInNaira =
      body.amountInNaira !== undefined && body.amountInNaira !== null && body.amountInNaira !== ''
        ? Number(body.amountInNaira)
        : body.isKobo
        ? rawAmount / 100
        : rawAmount;

    if (!Number.isFinite(amountInNaira) || amountInNaira <= 0) {
      return NextResponse.json({ success: false, message: 'Invalid payout amount' }, { status: 400 });
    }

    if (inFlightPayoutUsers.has(user.id)) {
      return NextResponse.json(
        { success: false, message: 'Another payout is currently being processed for your account. Please wait a moment.' },
        { status: 409 }
      );
    }

    const wallet = await db.wallets.findByUserId(user.id);
    if (!wallet) {
      return NextResponse.json({ success: false, message: 'Wallet not found' }, { status: 404 });
    }

    // Enforce PIN verification when the user has a transaction PIN set
    if (user.transactionPinHash) {
      if (!body.pin) {
        return NextResponse.json({ success: false, message: 'Transaction PIN is required' }, { status: 400 });
      }
      const isPinValid = await bcrypt.compare(String(body.pin), user.transactionPinHash);
      if (!isPinValid) {
        return NextResponse.json({ success: false, message: 'Invalid transaction PIN' }, { status: 400 });
      }
    }

    inFlightPayoutUsers.add(user.id);
    let payoutDebited = false;
    try {
    // Re-fetch wallet inside the per-user lock to prevent concurrent double-spend
    const lockedWallet = (await db.wallets.findByUserId(user.id)) || wallet;

    // Check if recipient is internal VA (still transferred via PalmPay rail, fee rule applied)
    const va = await db.virtualAccounts.findByAccountNumber(accountNumber);
    const isInternal = Boolean(va);

    // Calculate fee dynamically using admin configured settings with fallback
    const fees = await calculatePayoutFee(amountInNaira, isInternal);

    if (amountInNaira < fees.minAmount) {
      return NextResponse.json(
        {
          success: false,
          message: `Minimum payout amount is ₦${fees.minAmount.toLocaleString()}`,
        },
        { status: 400 }
      );
    }

    const balanceBefore = Number(lockedWallet.balance) || 0;
    const clearedBefore = Number(lockedWallet.clearedBalance) || 0;
    const availableBal = clearedBefore > 0 ? clearedBefore : balanceBefore;
    if (availableBal < fees.totalDebit) {
      return NextResponse.json(
        {
          success: false,
          message: `Insufficient wallet balance. Total required: ₦${fees.totalDebit.toLocaleString()}`,
        },
        { status: 400 }
      );
    }

    const reference = `PO-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const notifyUrl = palmpayService.getPayoutNotifyUrl();
    const totalFee = Number((fees.fee + fees.gatewayFee).toFixed(2));
    const amountInKobo = Math.round(amountInNaira * 100);
    const narration = body.narration?.trim() || `Payout to ${accountName} (${accountNumber})`;

    // 1. Create payout record as PROCESSING (never mark SUCCESS before PalmPay accepts/settles it)
    const payout = await db.payouts.create({
      userId: user.id,
      amount: amountInNaira,
      fee: totalFee,
      payrantFee: fees.gatewayFee,
      totalDebit: fees.totalDebit,
      bankCode,
      accountNumber,
      accountName,
      payoutType: isInternal ? 'internal' : 'external',
      reference,
      notifyUrl,
      status: 'PROCESSING',
    });

    // 2. Debit wallet immediately to prevent double-spending while PalmPay processes
    const newBalance = Number((balanceBefore - fees.totalDebit).toFixed(2));
    const newCleared = clearedBefore > 0
      ? Number(Math.max(0, clearedBefore - fees.totalDebit).toFixed(2))
      : 0;
    await db.wallets.update(lockedWallet.id, {
      balance: newBalance,
      clearedBalance: newCleared,
    });
    payoutDebited = true;

    // 3. Create pending transaction record
    const txRecord = await db.transactions.create({
      walletId: lockedWallet.id,
      userId: user.id,
      type: 'debit',
      category: 'withdrawal',
      amount: amountInNaira,
      fee: totalFee,
      balanceBefore,
      balanceAfter: newBalance,
      reference,
      narration,
      status: 'pending',
      isCleared: false,
      metadata: {
        payoutId: payout.id,
        source: 'palmpay',
        bankCode,
        bankName: body.bankName || '',
        accountNumber,
        accountName,
      },
    });

    // Save bank details if requested
    if (body.saveAccount || body.saveBeneficiary) {
      await db.users.update(user.id, {
        savedBankDetails: {
          bankCode,
          accountNumber,
          accountName,
          bankName: body.bankName || 'Bank',
        },
      });
    }

    // 4. Initiate REAL transfer through PalmPay V2 API
    let transferResult;
    try {
      transferResult = await palmpayService.initiateTransfer({
        orderId: reference,
        amountInKobo,
        payeeBankCode: bankCode,
        payeeBankAccNo: accountNumber,
        payeeName: accountName,
        remark: narration,
        notifyUrl,
      });
    } catch (gatewayErr: any) {
      console.error(`[Payout] PalmPay initiation error for ${reference}:`, gatewayErr?.message || gatewayErr);

      if (gatewayErr?.isDefiniteRejection) {
        // Safe to refund immediately — re-read wallet and add back fees.totalDebit so concurrent deposits are never overwritten
        const currentWallet = (await db.wallets.findByUserId(user.id)) || lockedWallet;
        const refundedBalance = Number(((Number(currentWallet.balance) || 0) + fees.totalDebit).toFixed(2));
        const refundedCleared = clearedBefore > 0
          ? Number(((Number(currentWallet.clearedBalance) || 0) + fees.totalDebit).toFixed(2))
          : Number(currentWallet.clearedBalance) || 0;
        await db.wallets.update(lockedWallet.id, {
          balance: refundedBalance,
          clearedBalance: refundedCleared,
        });
        await db.payouts.update(payout.id, {
          status: 'FAILED',
          externalRef: gatewayErr?.orderNo || undefined,
          failureReason: gatewayErr.message || 'PalmPay rejected the transfer',
        });
        await db.transactions.update(txRecord.id, {
          status: 'failed',
          balanceAfter: refundedBalance,
          narration: `${narration} (Failed: ${gatewayErr.message || 'Gateway rejection'})`,
        });

        try {
          await dispatchWebhook({
            userId: user.id,
            event: 'payout.failed',
            payload: {
              event: 'payout.failed',
              data: {
                reference,
                amount: amountInNaira,
                fee: totalFee,
                totalDebit: fees.totalDebit,
                accountNumber,
                accountName,
                bankCode,
                status: 'FAILED',
                reason: gatewayErr.message || 'PalmPay rejected the transfer',
                timestamp: new Date().toISOString(),
              },
            },
            req,
            source: 'vtstack',
          });
        } catch (whErr) {
          console.error('[Payout] Failure webhook dispatch error:', whErr);
        }

        return NextResponse.json(
          {
            success: false,
            message: gatewayErr.message || 'PalmPay failed to initiate transfer. Your wallet has not been charged.',
          },
          { status: 502 }
        );
      }

      // Uncertain network timeout after sending request — leave as PROCESSING for webhook/reconciliation
      await db.payouts.update(payout.id, {
        failureReason: `Awaiting PalmPay confirmation: ${gatewayErr?.message || 'network timeout'}`,
      });
      return NextResponse.json(
        {
          success: true,
          message: 'Transfer submitted and awaiting confirmation from PalmPay. Please do not retry yet.',
          data: {
            ...payout,
            status: 'PROCESSING',
            bankName: body.bankName || '',
            amountInNaira,
            amountInKobo,
            amount: amountInKobo,
            totalDebitInNaira: fees.totalDebit,
            feeInNaira: totalFee,
          },
        },
        { status: 202 }
      );
    }

    // 5. PalmPay accepted the transfer
    const isCompleted = transferResult.status === 'SUCCESS';
    const completedAt = isCompleted ? new Date().toISOString() : undefined;

    const updatedPayout =
      (await db.payouts.update(payout.id, {
        externalRef: transferResult.orderNo,
        status: isCompleted ? 'SUCCESS' : 'PROCESSING',
        completedAt,
      })) || {
        ...payout,
        externalRef: transferResult.orderNo,
        status: isCompleted ? ('SUCCESS' as const) : ('PROCESSING' as const),
        completedAt,
      };

    await db.transactions.update(txRecord.id, {
      externalRef: transferResult.orderNo,
      status: isCompleted ? 'success' : 'pending',
      isCleared: isCompleted,
      clearedAt: completedAt,
    });

    // Only dispatch payout.success immediately if PalmPay confirmed final settlement (orderStatus=2).
    // Otherwise /api/webhooks/palmpay/payout will dispatch payout.success or payout.failed asynchronously.
    if (isCompleted) {
      try {
        await dispatchWebhook({
          userId: user.id,
          event: 'payout.success',
          payload: {
            event: 'payout.success',
            data: {
              reference,
              orderNo: transferResult.orderNo,
              amount: amountInNaira,
              fee: totalFee,
              totalDebit: fees.totalDebit,
              accountNumber,
              accountName,
              bankCode,
              status: 'SUCCESS',
              timestamp: new Date().toISOString(),
            },
          },
          req,
          source: 'vtstack',
        });
      } catch (whErr) {
        console.error('[Payout] Webhook dispatch error:', whErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: isCompleted
        ? 'Payout completed successfully'
        : 'Payout initiated via PalmPay and is being processed',
      data: {
        ...updatedPayout,
        bankName: body.bankName || '',
        amountInNaira,
        amountInKobo,
        amount: amountInKobo, // legacy kobo compatibility
        totalDebitInNaira: fees.totalDebit,
        feeInNaira: totalFee,
      },
    });
    } finally {
      inFlightPayoutUsers.delete(user.id);
    }
  } catch (error: any) {
    console.error('[Payout] Unexpected error:', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Payout failed' },
      { status: 500 }
    );
  }
}
