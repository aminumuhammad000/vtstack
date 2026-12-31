import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import db, { DbUser } from '@/lib/db';
import { dispatchWebhook } from '@/lib/webhookDispatcher';
import { calculatePayoutFee } from '@/lib/fees';
import palmpayService from '@/lib/palmpay/service';

const inFlightPayoutUsers = new Set<string>();
const inFlightIdempotencyKeys = new Set<string>();

export interface ExecutePayoutInput {
  user: DbUser;
  bankCode: string;
  accountNumber: string;
  accountName: string;
  bankName?: string;
  amountInNaira: number;
  narration?: string;
  saveAccount?: boolean;
  idempotencyKey?: string;
  req: NextRequest;
}

export async function executePayout(input: ExecutePayoutInput): Promise<NextResponse> {
  const { user, req } = input;
  const bankCode = input.bankCode.trim();
  const accountNumber = input.accountNumber.trim();
  const accountName = input.accountName.trim();
  const amountInNaira = Number(input.amountInNaira);
  const idempotencyKey = input.idempotencyKey?.trim() || undefined;

  if (!bankCode) {
    return NextResponse.json({ success: false, message: 'Please select a destination bank' }, { status: 400 });
  }
  if (!/^\d{10}$/.test(accountNumber)) {
    return NextResponse.json({ success: false, message: 'Account number must be exactly 10 digits' }, { status: 400 });
  }
  if (!accountName) {
    return NextResponse.json(
      { success: false, message: 'Beneficiary account name is required. Please verify the account first.' },
      { status: 400 }
    );
  }
  if (!Number.isFinite(amountInNaira) || amountInNaira <= 0) {
    return NextResponse.json({ success: false, message: 'Invalid payout amount' }, { status: 400 });
  }

  // Idempotency check (for API retries) before locking
  const idemLockKey = idempotencyKey ? `${user.id}:${idempotencyKey}` : null;
  if (idemLockKey && inFlightIdempotencyKeys.has(idemLockKey)) {
    return NextResponse.json(
      { success: false, message: 'A payout with this idempotency key is currently being processed.' },
      { status: 409 }
    );
  }

  if (idempotencyKey) {
    const existingPayouts = await db.payouts.findByUserId(user.id);
    const duplicate = existingPayouts.find(p => p.idempotencyKey === idempotencyKey);
    if (duplicate) {
      return NextResponse.json({
        success: duplicate.status !== 'FAILED' && duplicate.status !== 'REVERSED',
        message: 'Duplicate request ignored (idempotency key already used).',
        data: {
          ...duplicate,
          payoutId: duplicate.id,
          amountInNaira: duplicate.amount,
          amountInKobo: Math.round(Number(duplicate.amount) * 100),
          totalDebitInNaira: duplicate.totalDebit,
          feeInNaira: duplicate.fee,
          idempotentReplay: true,
        },
      });
    }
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

  inFlightPayoutUsers.add(user.id);
  if (idemLockKey) inFlightIdempotencyKeys.add(idemLockKey);

  try {
    // Re-fetch wallet inside per-user lock to reduce concurrent double-spend risk
    const lockedWallet = (await db.wallets.findByUserId(user.id)) || wallet;

    // Check if recipient is an internal VA (still transferred via PalmPay rail; fee rule applied)
    const va = await db.virtualAccounts.findByAccountNumber(accountNumber);
    const isInternal = Boolean(va);

    const fees = await calculatePayoutFee(amountInNaira, isInternal);
    if (amountInNaira < fees.minAmount) {
      return NextResponse.json(
        { success: false, message: `Minimum payout amount is ₦${fees.minAmount.toLocaleString()}` },
        { status: 400 }
      );
    }

    const balanceBefore = Number(lockedWallet.balance) || 0;
    const clearedBefore = Number(lockedWallet.clearedBalance) || 0;
    const availableBal = clearedBefore > 0 ? clearedBefore : balanceBefore;
    if (availableBal < fees.totalDebit) {
      return NextResponse.json(
        { success: false, message: `Insufficient wallet balance. Total required: ₦${fees.totalDebit.toLocaleString()}` },
        { status: 400 }
      );
    }

    const reference = `PO-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const notifyUrl = palmpayService.getPayoutNotifyUrl();
    const totalFee = Number((fees.fee + fees.gatewayFee).toFixed(2));
    const amountInKobo = Math.round(amountInNaira * 100);
    const narration = input.narration?.trim() || `Payout to ${accountName} (${accountNumber})`;

    // 1. Create payout record as PROCESSING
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
      idempotencyKey,
      notifyUrl,
      status: 'PROCESSING',
    });

    // 2. Debit wallet immediately while PalmPay processes
    const newBalance = Number((balanceBefore - fees.totalDebit).toFixed(2));
    const newCleared = clearedBefore > 0 ? Number(Math.max(0, clearedBefore - fees.totalDebit).toFixed(2)) : 0;
    await db.wallets.update(lockedWallet.id, {
      balance: newBalance,
      clearedBalance: newCleared,
    });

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
        bankName: input.bankName || '',
        accountNumber,
        accountName,
        idempotencyKey,
      },
    });

    if (input.saveAccount) {
      await db.users.update(user.id, {
        savedBankDetails: {
          bankCode,
          accountNumber,
          accountName,
          bankName: input.bankName || 'Bank',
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
        const currentWallet = (await db.wallets.findByUserId(user.id)) || lockedWallet;
        const refundedBalance = Number(((Number(currentWallet.balance) || 0) + fees.totalDebit).toFixed(2));
        const refundedCleared =
          clearedBefore > 0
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
            payoutId: payout.id,
            status: 'PROCESSING',
            bankName: input.bankName || '',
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
        payoutId: updatedPayout.id,
        bankName: input.bankName || '',
        amountInNaira,
        amountInKobo,
        amount: amountInKobo, // legacy kobo compatibility
        totalDebitInNaira: fees.totalDebit,
        feeInNaira: totalFee,
      },
    });
  } finally {
    inFlightPayoutUsers.delete(user.id);
    if (idemLockKey) inFlightIdempotencyKeys.delete(idemLockKey);
  }
}
