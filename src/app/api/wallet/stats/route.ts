import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';
import { getAuthenticatedUser } from '@/lib/auth/middleware';

const DEFAULT_TIME_ZONE = 'Africa/Lagos';

function getDateKeyInTimeZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const [transactions, virtualAccounts, payouts, wallet] = await Promise.all([
      db.transactions.findByUserId(user.id),
      db.virtualAccounts.findByUserId(user.id),
      db.payouts.findByUserId(user.id),
      db.wallets.findByUserId(user.id),
    ]);

    const todayKey = getDateKeyInTimeZone(new Date(), DEFAULT_TIME_ZONE);
    const currentMonthKey = todayKey.slice(0, 7);

    const [yearNum, monthNum, dayNum] = todayKey.split('-').map(Number);
    const prevMonthDate = new Date(Date.UTC(yearNum, monthNum - 2, 1));
    const prevMonthKey = `${prevMonthDate.getUTCFullYear()}-${String(prevMonthDate.getUTCMonth() + 1).padStart(2, '0')}`;

    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const daysAgo = 6 - i;
      const d = new Date(Date.UTC(yearNum, monthNum - 1, dayNum - daysAgo));
      const date = d.toISOString().slice(0, 10);
      const label = new Intl.DateTimeFormat('en-NG', {
        timeZone: 'UTC',
        weekday: 'short',
        day: 'numeric',
      }).format(d);
      return { date, label, inflow: 0, outflow: 0, inflowCount: 0, outflowCount: 0 };
    });
    const last7DaysMap = new Map(last7Days.map(entry => [entry.date, entry]));
    const yesterdayKey = last7Days[last7Days.length - 2]?.date;

    let dailyInflowNaira = 0;
    let dailyInflowCount = 0;
    let yesterdayInflowNaira = 0;
    let monthlyInflowNaira = 0;
    let monthlyInflowCount = 0;
    let prevMonthlyInflowNaira = 0;
    let totalInflowNaira = 0;
    let totalInflowCount = 0;

    let dailyOutflowNaira = 0;
    let dailyOutflowCount = 0;
    let yesterdayOutflowNaira = 0;
    let monthlyOutflowNaira = 0;
    let monthlyOutflowCount = 0;
    let prevMonthlyOutflowNaira = 0;
    let totalOutflowNaira = 0;
    let totalOutflowCount = 0;

    for (const tx of transactions) {
      if (tx.status !== 'success') continue;

      const amount = Number(tx.amount || 0);
      const txDate = new Date(tx.createdAt);
      const hasValidDate = !Number.isNaN(txDate.getTime());
      const txDateKey = hasValidDate ? getDateKeyInTimeZone(txDate, DEFAULT_TIME_ZONE) : '';
      const txMonthKey = txDateKey ? txDateKey.slice(0, 7) : '';
      const dayBucket = txDateKey ? last7DaysMap.get(txDateKey) : undefined;

      if (tx.type === 'credit') {
        totalInflowNaira += amount;
        totalInflowCount += 1;

        if (txMonthKey === currentMonthKey) {
          monthlyInflowNaira += amount;
          monthlyInflowCount += 1;
        } else if (txMonthKey === prevMonthKey) {
          prevMonthlyInflowNaira += amount;
        }

        if (txDateKey === todayKey) {
          dailyInflowNaira += amount;
          dailyInflowCount += 1;
        } else if (txDateKey === yesterdayKey) {
          yesterdayInflowNaira += amount;
        }

        if (dayBucket) {
          dayBucket.inflow += amount;
          dayBucket.inflowCount += 1;
        }
      } else if (tx.type === 'debit') {
        totalOutflowNaira += amount;
        totalOutflowCount += 1;

        if (txMonthKey === currentMonthKey) {
          monthlyOutflowNaira += amount;
          monthlyOutflowCount += 1;
        } else if (txMonthKey === prevMonthKey) {
          prevMonthlyOutflowNaira += amount;
        }

        if (txDateKey === todayKey) {
          dailyOutflowNaira += amount;
          dailyOutflowCount += 1;
        } else if (txDateKey === yesterdayKey) {
          yesterdayOutflowNaira += amount;
        }

        if (dayBucket) {
          dayBucket.outflow += amount;
          dayBucket.outflowCount += 1;
        }
      }
    }

    const dailyNetNaira = dailyInflowNaira - dailyOutflowNaira;
    const monthlyNetNaira = monthlyInflowNaira - monthlyOutflowNaira;
    const totalNetNaira = totalInflowNaira - totalOutflowNaira;

    const activeVirtualAccounts = virtualAccounts.filter(va => va.status === 'active').length;
    const pendingSettlements = payouts.filter(p => p.status === 'PROCESSING' || p.status === 'INITIATED' || p.status === 'LOCKED').length;

    return NextResponse.json({
      success: true,
      data: {
        // Legacy flat fields preserved for compatibility
        totalInflowNaira,
        totalOutflowNaira,
        activeVirtualAccounts,
        pendingSettlements,
        balance: wallet?.balance || 0,
        clearedBalance: wallet?.clearedBalance || 0,
        lockedBalance: wallet?.lockedBalance || 0,

        // Detailed income (inflow) statistics
        dailyInflowNaira,
        dailyInflowCount,
        yesterdayInflowNaira,
        monthlyInflowNaira,
        monthlyInflowCount,
        prevMonthlyInflowNaira,
        totalInflowCount,

        // Detailed outflow statistics
        dailyOutflowNaira,
        dailyOutflowCount,
        yesterdayOutflowNaira,
        monthlyOutflowNaira,
        monthlyOutflowCount,
        prevMonthlyOutflowNaira,
        totalOutflowCount,

        // Net flow summaries
        dailyNetNaira,
        monthlyNetNaira,
        totalNetNaira,

        // Structured breakdown
        daily: {
          inflow: dailyInflowNaira,
          outflow: dailyOutflowNaira,
          net: dailyNetNaira,
          inflowCount: dailyInflowCount,
          outflowCount: dailyOutflowCount,
          prevInflow: yesterdayInflowNaira,
          prevOutflow: yesterdayOutflowNaira,
        },
        monthly: {
          inflow: monthlyInflowNaira,
          outflow: monthlyOutflowNaira,
          net: monthlyNetNaira,
          inflowCount: monthlyInflowCount,
          outflowCount: monthlyOutflowCount,
          prevInflow: prevMonthlyInflowNaira,
          prevOutflow: prevMonthlyOutflowNaira,
        },
        total: {
          inflow: totalInflowNaira,
          outflow: totalOutflowNaira,
          net: totalNetNaira,
          inflowCount: totalInflowCount,
          outflowCount: totalOutflowCount,
        },

        last7Days,
        period: {
          today: todayKey,
          month: currentMonthKey,
          timeZone: DEFAULT_TIME_ZONE,
        },
      },
    });
  } catch (error: any) {
    console.error('Error fetching wallet stats:', error);
    return NextResponse.json({ success: false, message: 'Failed to fetch wallet stats' }, { status: 500 });
  }
}
