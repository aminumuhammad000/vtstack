'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';
import {
    Wallet,
    ArrowUpRight,
    ArrowDownLeft,
    TrendingUp,
    TrendingDown,
    Eye,
    EyeOff,
    Plus,
    CheckCircle2,
    CreditCard,
    Info,
    Clock,
    ShieldAlert,
    ChevronRight,
    Calendar,
    CalendarDays,
    Activity,
    BarChart3
} from 'lucide-react';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer
} from 'recharts';
import { Link } from 'react-router-dom';

const SettlementCountdown: React.FC<{ clearanceDate?: string; createdAt: string }> = ({ clearanceDate, createdAt }) => {
    const [timeLeft, setTimeLeft] = useState('');

    useEffect(() => {
        // Use clearanceDate if provided, otherwise fallback to admin-style 24h 5m from createdAt
        const target = clearanceDate 
            ? new Date(clearanceDate).getTime() 
            : new Date(createdAt).getTime() + (24 * 60 * 60 * 1000) + (5 * 60 * 1000);

        const updateTimer = () => {
            const now = new Date().getTime();
            const difference = target - now;

            if (difference <= 0) {
                setTimeLeft('Processing...');
                return;
            }

            const hours = Math.floor((difference / (1000 * 60 * 60)) % 24);
            const minutes = Math.floor((difference / 1000 / 60) % 60);
            const seconds = Math.floor((difference / 1000) % 60);

            setTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
        };

        updateTimer();
        const interval = setInterval(updateTimer, 1000);
        return () => clearInterval(interval);
    }, [clearanceDate, createdAt]);

    return (
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-600 border border-amber-200 mt-1 w-fit shadow-sm">
            <Clock size={10} className="animate-pulse" />
            {timeLeft}
        </div>
    );
};

export const Overview: React.FC = () => {
    const { user } = useAuth();
    const [wallet, setWallet] = useState<any>(null);
    const [transactions, setTransactions] = useState<any[]>([]);
    const [walletStats, setWalletStats] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [showBalance, setShowBalance] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [walletRes, txnsRes, statsRes] = await Promise.all([
                    api.get('/wallet'),
                    api.get('/wallet/transactions?limit=10'),
                    api.get('/wallet/stats')
                ]);
                setWallet(walletRes.data?.data);
                const txData = txnsRes.data?.data;
                setTransactions(Array.isArray(txData) ? txData : (txData?.transactions || []));
                setWalletStats(statsRes.data?.data);
            } catch (error) {
                console.error('Error fetching dashboard data:', error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchData();
    }, []);

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-NG', {
            style: 'currency',
            currency: 'NGN',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
        }).format(amount);
    };

    const formatCompactCurrency = (amount: number) => {
        const abs = Math.abs(amount);
        const sign = amount < 0 ? '-' : '';
        if (abs >= 1000000) {
            return `${sign}₦${(abs / 1000000).toFixed(1)}M`;
        }
        if (abs >= 1000) {
            return `${sign}₦${(abs / 1000).toFixed(1)}K`;
        }
        return formatCurrency(amount);
    };

    const formatTxnCount = (count: number = 0) => {
        return `${count} ${count === 1 ? 'txn' : 'txns'}`;
    };

    const getDeltaBadge = (current: number = 0, previous: number = 0, kind: 'income' | 'outflow') => {
        if (current === 0 && previous === 0) return null;
        if (previous === 0 && current > 0) {
            return {
                label: 'New',
                className: kind === 'income'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200',
            };
        }
        const pct = ((current - previous) / previous) * 100;
        const rounded = Math.abs(pct) >= 100 ? Math.round(pct) : Number(pct.toFixed(1));
        const isUp = pct > 0;
        const isFlat = pct === 0;
        if (isFlat) {
            return {
                label: '0%',
                className: 'bg-gray-50 text-gray-600 border-gray-200',
            };
        }
        const isPositiveTone = kind === 'income' ? isUp : !isUp;
        return {
            label: `${isUp ? '+' : ''}${rounded}%`,
            className: isPositiveTone
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-rose-50 text-rose-700 border-rose-200',
        };
    };

    const dailyInflow = Number(walletStats?.dailyInflowNaira || 0);
    const monthlyInflow = Number(walletStats?.monthlyInflowNaira || 0);
    const totalInflow = Number(walletStats?.totalInflowNaira || 0);
    const dailyOutflow = Number(walletStats?.dailyOutflowNaira || 0);
    const monthlyOutflow = Number(walletStats?.monthlyOutflowNaira || 0);
    const totalOutflow = Number(walletStats?.totalOutflowNaira || 0);

    const dailyNet = Number(walletStats?.dailyNetNaira ?? (dailyInflow - dailyOutflow));
    const monthlyNet = Number(walletStats?.monthlyNetNaira ?? (monthlyInflow - monthlyOutflow));
    const totalNet = Number(walletStats?.totalNetNaira ?? (totalInflow - totalOutflow));

    const totalTransactions = Number(walletStats?.totalInflowCount || 0) + Number(walletStats?.totalOutflowCount || 0);
    const chartData = Array.isArray(walletStats?.last7Days) ? walletStats.last7Days : [];

    const dailyInflowDelta = getDeltaBadge(dailyInflow, Number(walletStats?.yesterdayInflowNaira || 0), 'income');
    const monthlyInflowDelta = getDeltaBadge(monthlyInflow, Number(walletStats?.prevMonthlyInflowNaira || 0), 'income');
    const dailyOutflowDelta = getDeltaBadge(dailyOutflow, Number(walletStats?.yesterdayOutflowNaira || 0), 'outflow');
    const monthlyOutflowDelta = getDeltaBadge(monthlyOutflow, Number(walletStats?.prevMonthlyOutflowNaira || 0), 'outflow');

    const incomeStats = [
        {
            label: 'Daily Income',
            subtitle: `Today · ${formatTxnCount(walletStats?.dailyInflowCount)}`,
            value: dailyInflow,
            delta: dailyInflowDelta,
            deltaNote: 'vs yesterday',
            icon: Calendar,
        },
        {
            label: 'Monthly Income',
            subtitle: `This month · ${formatTxnCount(walletStats?.monthlyInflowCount)}`,
            value: monthlyInflow,
            delta: monthlyInflowDelta,
            deltaNote: 'vs last month',
            icon: CalendarDays,
        },
        {
            label: 'Total Income',
            subtitle: `All time · ${formatTxnCount(walletStats?.totalInflowCount)}`,
            value: totalInflow,
            delta: null,
            deltaNote: '',
            icon: TrendingUp,
        },
    ];

    const outflowStats = [
        {
            label: 'Daily Outflow',
            subtitle: `Today · ${formatTxnCount(walletStats?.dailyOutflowCount)}`,
            value: dailyOutflow,
            delta: dailyOutflowDelta,
            deltaNote: 'vs yesterday',
            icon: Calendar,
        },
        {
            label: 'Monthly Outflow',
            subtitle: `This month · ${formatTxnCount(walletStats?.monthlyOutflowCount)}`,
            value: monthlyOutflow,
            delta: monthlyOutflowDelta,
            deltaNote: 'vs last month',
            icon: CalendarDays,
        },
        {
            label: 'Total Outflow',
            subtitle: `All time · ${formatTxnCount(walletStats?.totalOutflowCount)}`,
            value: totalOutflow,
            delta: null,
            deltaNote: '',
            icon: TrendingDown,
        },
    ];

    const netStats = [
        { label: 'Daily Net', value: dailyNet },
        { label: 'Monthly Net', value: monthlyNet },
        { label: 'Total Net', value: totalNet },
    ];

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-12 h-12 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin"></div>
                    <p className="text-gray-600 font-medium">Loading dashboard...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-6xl mx-auto p-1 sm:p-2 md:p-4 space-y-5 md:space-y-8 min-w-0">
            {/* Verification Banner */}
            {(user?.kycLevel || 0) < 2 && (
                <div className="bg-primary-50 border border-primary-100 rounded-2xl p-4 md:p-5 flex flex-col md:flex-row items-center justify-between gap-4 animate-fade-in relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-primary-100 rounded-full blur-3xl opacity-20 -translate-y-1/2 translate-x-1/2"></div>

                    <div className="flex items-center gap-4 relative z-10">
                        <div className="w-12 h-12 bg-white rounded-xl shadow-sm text-primary-600 flex items-center justify-center flex-shrink-0 animate-pulse-slow">
                            <ShieldAlert size={24} />
                        </div>
                        <div>
                            <h3 className="font-bold text-gray-900 text-lg">Verify your identity</h3>
                            <p className="text-primary-800 text-sm font-medium mt-0.5">
                                Upgrade your account to unlock higher limits and unrestricted features.
                            </p>
                        </div>
                    </div>

                    <Link
                        to="/dashboard/verification"
                        className="w-full md:w-auto px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl shadow-lg shadow-primary-200 transition-all transform active:scale-[0.98] flex items-center justify-center gap-2 whitespace-nowrap relative z-10"
                    >
                        Verify Account
                        <ChevronRight size={18} />
                    </Link>
                </div>
            )}

            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl md:text-3xl font-bold text-gray-900 tracking-tight">Dashboard</h1>
                    <div className="flex items-center gap-2 mt-1">
                        <p className="text-gray-500">Overview of your account activity</p>
                        <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black tracking-widest uppercase border ${
                            user?.kyc_tier === 't3' ? 'bg-amber-50 text-amber-600 border-amber-200' : 
                            user?.kyc_tier === 't2' ? 'bg-indigo-50 text-indigo-600 border-indigo-200' : 
                            'bg-slate-50 text-slate-500 border-slate-200'
                        }`}>
                            {user?.kyc_tier?.toUpperCase() || (user?.kycLevel === 1 ? 'T1' : user?.kycLevel === 2 ? 'T2' : user?.kycLevel === 3 ? 'T3' : 'T0')}
                        </span>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => setShowBalance(!showBalance)}
                        className="p-2.5 hover:bg-white bg-gray-50 text-gray-500 rounded-xl transition-all border border-transparent hover:border-gray-200 hover:shadow-sm"
                        title={showBalance ? "Hide Balances" : "Show Balances"}
                    >
                        {showBalance ? <Eye size={20} /> : <EyeOff size={20} />}
                    </button>
                    <Link
                        to="/dashboard/wallet"
                        className="px-6 py-2.5 bg-primary-500 hover:bg-primary-600 text-white font-bold rounded-xl transition-all shadow-lg shadow-primary-200 hover:shadow-primary-300 flex items-center gap-2"
                    >
                        <Plus className="w-5 h-5" />
                        Fund Wallet
                    </Link>
                </div>
            </div>

            <div className="space-y-4">
                <h3 className="text-lg font-bold text-gray-900">Balances</h3>

                {/* 3 Colored Cards Layout */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6">
                    {/* Card 1: Total Deposits (Money In) */}
                    <div className="bg-cyan-50 p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-cyan-100 flex flex-col justify-between min-h-[128px] sm:h-40 group relative min-w-0">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-cyan-100 rounded-full flex items-center justify-center text-cyan-600">
                                    <TrendingUp size={20} />
                                </div>
                                <span className="text-cyan-900 font-semibold text-sm">Total Deposits</span>
                            </div>
                            <div className="group-hover:opacity-100 opacity-0 transition-opacity absolute top-6 right-6" title="Total amount deposited into your wallet">
                                <Info size={16} className="text-cyan-400" />
                            </div>
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-gray-900">
                                {showBalance ? formatCompactCurrency(walletStats?.totalInflowNaira || 0) : '••••••'}
                            </p>
                            <p className="text-xs text-cyan-700 mt-1 font-medium">All time deposits</p>
                        </div>
                    </div>

                    {/* Card 2: Locked Balance */}
                    <div className="bg-amber-50 p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-amber-100 flex flex-col justify-between min-h-[128px] sm:h-40 min-w-0">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-amber-100 rounded-full flex items-center justify-center text-amber-600">
                                <Wallet size={20} />
                            </div>
                            <span className="text-amber-900 font-semibold text-sm">Locked Balance</span>
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-gray-900">
                                {showBalance ? formatCurrency(wallet?.lockedBalanceNaira ?? wallet?.lockedBalance ?? 0) : '••••••'}
                            </p>
                        </div>
                    </div>

                    {/* Card 3: Available Balance (Primary Highlight) */}
                    <div className="bg-gray-100 p-4 sm:p-6 rounded-2xl sm:rounded-3xl border-2 border-gray-200 flex flex-col justify-between min-h-[128px] sm:h-40 relative overflow-hidden min-w-0">
                        <div className="flex items-center gap-3 relative z-10">
                            <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center text-gray-600">
                                <CheckCircle2 size={20} />
                            </div>
                            <span className="text-gray-900 font-semibold text-sm">Available Balance</span>
                        </div>
                        <div className="relative z-10">
                            <p className="text-3xl font-extrabold text-gray-900 tracking-tight">
                                {showBalance ? formatCurrency(wallet?.availableBalanceNaira ?? wallet?.clearedBalance ?? wallet?.balance ?? 0) : '••••••••'}
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Income & Outflow Statistics */}
            <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <h3 className="text-lg font-bold text-gray-900">Income &amp; Outflow Statistics</h3>
                        <p className="text-sm text-gray-500">Successful transactions breakdown by day, month, and all time (WAT)</p>
                    </div>
                </div>

                {/* Income Row */}
                <div className="space-y-3">
                    <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center">
                            <ArrowDownLeft size={14} />
                        </span>
                        <h4 className="text-sm font-bold text-gray-700 uppercase tracking-wider">Income (Inflow)</h4>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {incomeStats.map((stat) => {
                            const Icon = stat.icon;
                            return (
                                <div key={stat.label} className="bg-white p-5 rounded-2xl border border-emerald-100 shadow-sm hover:shadow-md transition-shadow min-w-0">
                                    <div className="flex items-center justify-between gap-2 mb-3">
                                        <span className="text-sm font-semibold text-gray-600">{stat.label}</span>
                                        <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                                            <Icon size={18} />
                                        </div>
                                    </div>
                                    <p
                                        className="text-xl sm:text-2xl font-bold text-gray-900 tabular-nums truncate"
                                        title={showBalance ? formatCurrency(stat.value) : undefined}
                                    >
                                        {showBalance ? formatCurrency(stat.value) : '••••••'}
                                    </p>
                                    <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
                                        <span className="text-xs text-gray-500 font-medium">{stat.subtitle}</span>
                                        {stat.delta && (
                                            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap ${stat.delta.className}`}>
                                                {stat.delta.label} <span className="font-normal opacity-80">{stat.deltaNote}</span>
                                            </span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Outflow Row */}
                <div className="space-y-3">
                    <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center">
                            <ArrowUpRight size={14} />
                        </span>
                        <h4 className="text-sm font-bold text-gray-700 uppercase tracking-wider">Outflow (Withdrawals &amp; Debits)</h4>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {outflowStats.map((stat) => {
                            const Icon = stat.icon;
                            return (
                                <div key={stat.label} className="bg-white p-5 rounded-2xl border border-rose-100 shadow-sm hover:shadow-md transition-shadow min-w-0">
                                    <div className="flex items-center justify-between gap-2 mb-3">
                                        <span className="text-sm font-semibold text-gray-600">{stat.label}</span>
                                        <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                                            <Icon size={18} />
                                        </div>
                                    </div>
                                    <p
                                        className="text-xl sm:text-2xl font-bold text-gray-900 tabular-nums truncate"
                                        title={showBalance ? formatCurrency(stat.value) : undefined}
                                    >
                                        {showBalance ? formatCurrency(stat.value) : '••••••'}
                                    </p>
                                    <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
                                        <span className="text-xs text-gray-500 font-medium">{stat.subtitle}</span>
                                        {stat.delta && (
                                            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap ${stat.delta.className}`}>
                                                {stat.delta.label} <span className="font-normal opacity-80">{stat.deltaNote}</span>
                                            </span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Net Cash Flow Summary Strip */}
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-gray-100">
                        {netStats.map((item, idx) => (
                            <div key={item.label} className={`flex items-center justify-between sm:block ${idx > 0 ? 'pt-3 sm:pt-0 sm:pl-5' : ''}`}>
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{item.label}</p>
                                <p className={`text-lg font-bold tabular-nums sm:mt-1 ${item.value >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                    {showBalance ? `${item.value > 0 ? '+' : ''}${formatCurrency(item.value)}` : '••••••'}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* 7-Day Cash Flow Chart */}
                <div className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-gray-100 shadow-sm min-w-0">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-600 shrink-0">
                                <BarChart3 size={20} />
                            </div>
                            <div>
                                <h4 className="text-base font-bold text-gray-900">Last 7 Days Cash Flow</h4>
                                <p className="text-xs text-gray-500">Daily income vs outflow comparison</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-4 text-xs font-semibold text-gray-600">
                            <span className="flex items-center gap-1.5">
                                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
                                Income
                            </span>
                            <span className="flex items-center gap-1.5">
                                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block"></span>
                                Outflow
                            </span>
                        </div>
                    </div>

                    {!showBalance ? (
                        <div className="h-[240px] flex items-center justify-center bg-gray-50 rounded-2xl text-sm text-gray-500 font-medium">
                            Chart hidden while balances are concealed
                        </div>
                    ) : chartData.length === 0 ? (
                        <div className="h-[240px] flex items-center justify-center bg-gray-50 rounded-2xl text-sm text-gray-500">
                            No cash flow data available yet
                        </div>
                    ) : (
                        <div className="h-[240px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                                    <XAxis
                                        dataKey="label"
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: '#64748B', fontSize: 12 }}
                                        dy={6}
                                    />
                                    <YAxis
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: '#64748B', fontSize: 11 }}
                                        tickFormatter={(value) => formatCompactCurrency(Number(value) || 0)}
                                        width={64}
                                    />
                                    <Tooltip
                                        cursor={{ fill: '#F8FAFC' }}
                                        contentStyle={{
                                            backgroundColor: '#fff',
                                            borderRadius: '12px',
                                            border: '1px solid #E2E8F0',
                                            boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.08)',
                                        }}
                                        formatter={(value: any, name: any) => [
                                            formatCurrency(Number(value) || 0),
                                            name === 'inflow' ? 'Income' : 'Outflow',
                                        ]}
                                    />
                                    <Bar dataKey="inflow" name="inflow" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={28} />
                                    <Bar dataKey="outflow" name="outflow" fill="#F43F5E" radius={[6, 6, 0, 0]} maxBarSize={28} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </div>
            </div>

            {/* Metrics Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
                <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4">
                    <div className="w-12 h-12 bg-green-50 rounded-xl flex items-center justify-center text-green-600">
                        <CreditCard size={24} />
                    </div>
                    <div>
                        <p className="text-sm text-gray-500 font-medium">Active Virtual Accounts</p>
                        <p className="text-xl font-bold text-gray-900">{walletStats?.activeVirtualAccounts || 0}</p>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4">
                    <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600">
                        <Activity size={24} />
                    </div>
                    <div>
                        <p className="text-sm text-gray-500 font-medium">Successful Transactions</p>
                        <p className="text-xl font-bold text-gray-900">{totalTransactions}</p>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4">
                    <div className="w-12 h-12 bg-purple-50 rounded-xl flex items-center justify-center text-purple-600">
                        <Clock size={24} />
                    </div>
                    <div>
                        <p className="text-sm text-gray-500 font-medium">Pending Settlements</p>
                        <p className="text-xl font-bold text-gray-900">{walletStats?.pendingSettlements || 0}</p>
                    </div>
                </div>
            </div>

            {/* Recent Transactions List (Full width below) */}
            <div className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-gray-100 shadow-sm min-w-0">
                <div className="flex items-center justify-between gap-2 mb-5">
                    <h3 className="text-base sm:text-lg font-bold text-gray-900">Recent Transactions</h3>
                    <Link to="/dashboard/transactions" className="text-primary-600 font-medium hover:text-primary-700 text-sm whitespace-nowrap">View All</Link>
                </div>

                <div className="space-y-3">
                    {transactions.length === 0 ? (
                        <p className="text-gray-500 text-center py-8">No recent transactions</p>
                    ) : (
                        transactions.slice(0, 5).map((txn) => (
                            <div key={txn.id} className="flex items-center justify-between gap-3 p-2.5 sm:p-3 hover:bg-gray-50 rounded-xl transition-colors min-w-0">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 ${txn.type === 'credit' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
                                        {txn.type === 'credit' ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
                                    </div>
                                    <div className="min-w-0">
                                        <p className="font-bold text-gray-900 text-sm truncate">{txn.type === 'credit' ? 'Deposit' : 'Withdrawal'}</p>
                                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                            <p className="text-xs text-gray-500 whitespace-nowrap">{new Date(txn.createdAt).toLocaleDateString()}</p>
                                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium whitespace-nowrap ${
                                                txn.status === 'success' ? 'bg-green-50 text-green-600' : 
                                                txn.status === 'pending' ? 'bg-amber-50 text-amber-600' : 
                                                'bg-red-50 text-red-600'
                                            }`}>
                                                {txn.status}
                                            </span>
                                        </div>
                                        {txn.status === 'pending' && !txn.isCleared && (
                                            <SettlementCountdown 
                                                clearanceDate={txn.metadata?.clearanceDate} 
                                                createdAt={txn.createdAt} 
                                            />
                                        )}
                                    </div>
                                </div>
                                <p className={`font-bold text-sm sm:text-base whitespace-nowrap shrink-0 tabular-nums ${txn.type === 'credit' ? 'text-green-600' : 'text-gray-900'}`}>
                                    {showBalance ? `${txn.type === 'credit' ? '+' : '-'}${formatCurrency(txn.amountNaira ?? txn.amount ?? 0)}` : '••••••'}
                                </p>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
};
