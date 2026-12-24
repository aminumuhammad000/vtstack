'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '@/lib/api/adminClient';
import Badge from '@/components/admin/common/Badge';
import { downloadFile } from '@/utils/exportUtils';
import toast from 'react-hot-toast';
import {
    ArrowLeft,
    RefreshCw,
    FileText,
    User,
    CreditCard,
    Shield,
    Download,
    Zap,
    Edit2,
    X,
    Check,
    Mail,
    Trash2,
    LogIn
} from 'lucide-react';

interface TenantDetailPageProps {
    tenantId: string;
}

const TenantDetailPage: React.FC<TenantDetailPageProps> = ({ tenantId }) => {
    const router = useRouter();
    const queryClient = useQueryClient();

    const [activeTab, setActiveTab] = useState<'overview' | 'transactions' | 'virtual-accounts' | 'kyc' | 'payout'>('overview');
    const [isAdjusting, setIsAdjusting] = useState(false);
    const [adjustmentData, setAdjustmentData] = useState({
        amount: '',
        type: 'debit' as 'credit' | 'debit',
        narration: '',
        securityPassword: '',
        securityOtp: ''
    });
    const [isRequestingOtp, setIsRequestingOtp] = useState(false);

    // Email Edit State
    const [isEditingEmail, setIsEditingEmail] = useState(false);
    const [emailEditValue, setEmailEditValue] = useState('');
    const [isSubmittingEmail, setIsSubmittingEmail] = useState(false);

    // Modals (destructive delete & message composer)
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [showSendMessage, setShowSendMessage] = useState(false);
    const [messageData, setMessageData] = useState({ subject: '', message: '' });
    const [isSending, setIsSending] = useState(false);

    const { data: detailData, isLoading: loadingDetail, isFetching, refetch: refetchDetail } = useQuery({
        queryKey: ['tenant-detail', tenantId],
        queryFn: () => adminApi.getTenantById(tenantId),
        enabled: Boolean(tenantId),
    });

    const { data: txnData, isLoading: loadingTxns } = useQuery({
        queryKey: ['tenant-transactions', tenantId],
        queryFn: () => adminApi.getTransactions({ tenantId }),
        enabled: Boolean(tenantId) && activeTab === 'transactions',
    });

    const fullTenant = detailData?.user;
    const wallet = detailData?.wallet;
    const stats = detailData?.stats;
    const virtualAccounts = detailData?.virtualAccounts || [];

    const tabs = [
        { id: 'overview', label: 'Overview', icon: User },
        { id: 'transactions', label: 'Transactions', icon: CreditCard },
        { id: 'virtual-accounts', label: 'Virtual Accounts', icon: CreditCard },
        { id: 'kyc', label: 'KYC & Documents', icon: Shield },
        { id: 'payout', label: 'Payout Access', icon: Zap },
    ] as const;

    const formatCurrency = (amount: number) =>
        new Intl.NumberFormat('en-NG', {
            style: 'currency',
            currency: 'NGN',
            minimumFractionDigits: 0,
        }).format((amount || 0) / 100);

    const handleStatusChange = async (newStatus: 'active' | 'suspended') => {
        if (!fullTenant) return;
        try {
            await adminApi.updateTenantStatus(fullTenant._id, newStatus);
            toast.success(`Tenant status updated to ${newStatus}`);
            await Promise.all([
                refetchDetail(),
                queryClient.invalidateQueries({ queryKey: ['admin-tenants'] }),
            ]);
        } catch {
            toast.error('Failed to update tenant status');
        }
    };

    const handleKycStatusChange = async (status: 'verified' | 'rejected') => {
        if (!fullTenant) return;
        try {
            await adminApi.updateTenantKycStatus(fullTenant._id, status);
            toast.success(`KYC status updated to ${status}`);
            await Promise.all([
                refetchDetail(),
                queryClient.invalidateQueries({ queryKey: ['admin-tenants'] }),
            ]);
        } catch {
            toast.error('Failed to update KYC status');
        }
    };

    const handleConfirmDelete = async () => {
        if (!fullTenant) return;
        try {
            setIsDeleting(true);
            await adminApi.deleteTenant(fullTenant._id);
            toast.success('Tenant deleted successfully');
            queryClient.invalidateQueries({ queryKey: ['admin-tenants'] });
            router.push('/admin/tenants');
        } catch {
            toast.error('Failed to delete tenant');
        } finally {
            setIsDeleting(false);
        }
    };

    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!fullTenant) return;
        try {
            setIsSending(true);
            await adminApi.sendSingleEmail({
                userId: fullTenant._id,
                subject: messageData.subject,
                message: messageData.message,
            });
            toast.success('Message sent successfully');
            setShowSendMessage(false);
            setMessageData({ subject: '', message: '' });
        } catch {
            toast.error('Failed to send message');
        } finally {
            setIsSending(false);
        }
    };

    const handleAccountStatusChange = async (accountId: string, newStatus: 'active' | 'frozen') => {
        try {
            await adminApi.updateVirtualAccountStatus(accountId, newStatus);
            toast.success(`Account ${newStatus === 'frozen' ? 'frozen' : 'unfrozen'} successfully`);
            refetchDetail();
        } catch {
            toast.error('Failed to update account status');
        }
    };

    const handleApprovePayout = async () => {
        if (!fullTenant) return;
        try {
            await adminApi.approvePayoutRequest(fullTenant._id);
            toast.success('Payout request approved successfully');
            refetchDetail();
        } catch {
            toast.error('Failed to approve payout request');
        }
    };

    const handleRejectPayout = async () => {
        if (!fullTenant) return;
        const reason = window.prompt('Reason for rejection:');
        if (reason === null) return;
        try {
            await adminApi.rejectPayoutRequest(fullTenant._id, reason);
            toast.success('Payout request rejected');
            refetchDetail();
        } catch {
            toast.error('Failed to reject payout request');
        }
    };

    const handleRequestOtp = async () => {
        if (!fullTenant) return;
        try {
            setIsRequestingOtp(true);
            const parsedAmount = adjustmentData.amount ? parseFloat(adjustmentData.amount) : undefined;
            const res = await adminApi.requestAdjustmentOtp({
                type: adjustmentData.type,
                amount: parsedAmount && !isNaN(parsedAmount) && parsedAmount > 0 ? parsedAmount : undefined,
                tenantEmail: fullTenant.email,
            });
            toast.success(res?.message || 'Security code sent to authorized email');
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Failed to send security code');
        } finally {
            setIsRequestingOtp(false);
        }
    };

    const handleManualAdjustment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!fullTenant) return;
        const trimmedOtp = adjustmentData.securityOtp.trim();
        if (!adjustmentData.amount || !adjustmentData.narration || !adjustmentData.securityPassword || !trimmedOtp) {
            toast.error('All fields including Security Password and OTP are required');
            return;
        }
        if (!/^\d{6}$/.test(trimmedOtp)) {
            toast.error('Please enter a valid 6-digit security OTP');
            return;
        }
        const amountNum = parseFloat(adjustmentData.amount);
        if (isNaN(amountNum) || amountNum <= 0) {
            toast.error('Please enter a valid amount');
            return;
        }
        try {
            setIsAdjusting(true);
            await adminApi.adjustTenantWallet(fullTenant._id, {
                amount: amountNum,
                type: adjustmentData.type,
                narration: adjustmentData.narration,
                securityPassword: adjustmentData.securityPassword,
                securityOtp: trimmedOtp,
            });
            toast.success(`Wallet ${adjustmentData.type}ed successfully`);
            setAdjustmentData({
                amount: '',
                type: 'debit',
                narration: '',
                securityPassword: '',
                securityOtp: '',
            });
            refetchDetail();
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Failed to adjust wallet');
        } finally {
            setIsAdjusting(false);
        }
    };

    const handleEmailUpdate = async () => {
        if (!fullTenant) return;
        if (!emailEditValue || !/^\S+@\S+\.\S+$/.test(emailEditValue)) {
            toast.error('Please enter a valid email address');
            return;
        }
        try {
            setIsSubmittingEmail(true);
            await adminApi.updateTenantEmail(fullTenant._id, emailEditValue);
            toast.success('Email updated successfully');
            setIsEditingEmail(false);
            refetchDetail();
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Failed to update email');
        } finally {
            setIsSubmittingEmail(false);
        }
    };

    if (loadingDetail) {
        return (
            <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
                <div className="bg-white rounded-2xl border border-slate-200 p-16 flex flex-col items-center justify-center gap-3">
                    <RefreshCw className="animate-spin text-primary-600" size={28} />
                    <p className="text-sm text-slate-500 font-medium">Loading tenant profile...</p>
                </div>
            </div>
        );
    }

    if (!fullTenant) {
        return (
            <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-4">
                <Link
                    href="/admin/tenants"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900"
                >
                    <ArrowLeft size={16} /> Back to Tenants
                </Link>
                <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
                    <h2 className="text-lg font-bold text-slate-900">Tenant not found</h2>
                    <p className="text-sm text-slate-500 mt-1">This tenant may have been deleted or does not exist.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
            {/* Top Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <Link
                    href="/admin/tenants"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-primary-600 transition-colors w-fit"
                >
                    <ArrowLeft size={16} />
                    <span>Back to Tenants</span>
                </Link>
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => refetchDetail()}
                        disabled={isFetching}
                        className="px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm disabled:opacity-50"
                    >
                        <RefreshCw size={14} className={isFetching ? 'animate-spin text-primary-600' : ''} />
                        <span>Refresh</span>
                    </button>
                    <button
                        type="button"
                        onClick={async () => {
                            try {
                                const loadingToast = toast.loading('Generating session...');
                                const data = await adminApi.impersonateTenant(fullTenant._id);
                                toast.dismiss(loadingToast);
                                const appUrl = process.env.NEXT_PUBLIC_APP_URL || '';
                                const userJson = encodeURIComponent(JSON.stringify(data.user));
                                window.open(`${appUrl}/login?token=${data.token}&user=${userJson}`, '_blank');
                                toast.success('Session opened in new tab');
                            } catch {
                                toast.error('Failed to generate impersonation session');
                            }
                        }}
                        className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
                    >
                        <LogIn size={14} />
                        <span>Login As User</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowSendMessage(true)}
                        className="px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
                    >
                        <Mail size={14} />
                        <span>Message</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowDeleteConfirm(true)}
                        className="px-3.5 py-2 bg-red-50 border border-red-200 hover:bg-red-100 text-red-600 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
                    >
                        <Trash2 size={14} />
                        <span>Delete</span>
                    </button>
                </div>
            </div>

            {/* Tenant Header Card */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100">
                    <div className="flex items-center gap-4 min-w-0">
                        <div className="w-14 h-14 rounded-2xl bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center font-black text-xl shrink-0 uppercase">
                            {fullTenant.firstName?.[0]}{fullTenant.lastName?.[0]}
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 truncate">
                                {fullTenant.firstName} {fullTenant.lastName}
                            </h1>
                            <p className="text-sm text-slate-500 truncate mt-0.5">{fullTenant.email}</p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Badge variant={fullTenant.status === 'active' ? 'success' : fullTenant.status === 'suspended' ? 'error' : 'neutral'}>
                            {fullTenant.status.toUpperCase()}
                        </Badge>
                        <Badge variant={fullTenant.kyc_status === 'verified' ? 'success' : fullTenant.kyc_status === 'pending' ? 'warning' : 'error'}>
                            KYC: {fullTenant.kyc_status.toUpperCase()}
                        </Badge>
                        <Badge variant={fullTenant.kyc_tier === 't3' ? 'success' : fullTenant.kyc_tier === 't2' ? 'info' : 'neutral'}>
                            {(fullTenant.kyc_tier || 't1').toUpperCase()}
                        </Badge>
                    </div>
                </div>

                {/* Tabs Navigation */}
                <div className="flex overflow-x-auto border-b border-slate-200 px-3 sm:px-6 bg-slate-50/50">
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex items-center gap-2 px-4 py-3.5 text-sm font-semibold transition-colors relative whitespace-nowrap shrink-0 ${
                                activeTab === tab.id
                                    ? 'text-primary-600'
                                    : 'text-slate-500 hover:text-slate-800'
                            }`}
                        >
                            <tab.icon size={16} />
                            {tab.label}
                            {activeTab === tab.id && (
                                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary-600 rounded-t-full" />
                            )}
                        </button>
                    ))}
                </div>

                {/* Tab Body */}
                <div className="p-5 sm:p-6 lg:p-8">
                    {activeTab === 'overview' && (
                        <div className="space-y-8">
                            {/* Financial Status */}
                            <div>
                                <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                                    <span className="w-1 h-4 bg-green-500 rounded-full" />
                                    Financial Status
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Balance</p>
                                        <p className="text-xl font-black text-slate-900 mt-1 tabular-nums">{formatCurrency(wallet?.balance ?? 0)}</p>
                                        <span className="inline-block mt-2 text-[10px] text-slate-500 font-bold bg-white border border-slate-200 px-2 py-0.5 rounded-full">TOTAL ASSETS</span>
                                    </div>
                                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Settled (Available)</p>
                                        <p className="text-xl font-black text-green-700 mt-1 tabular-nums">{formatCurrency((wallet?.clearedBalance ?? 0) - (wallet?.lockedBalance ?? 0))}</p>
                                        <span className="inline-block mt-2 text-[10px] text-green-600 font-bold bg-green-50 px-2 py-0.5 rounded-full">WITHDRAWABLE</span>
                                    </div>
                                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Uncleared (Pending)</p>
                                        <p className="text-xl font-black text-amber-600 mt-1 tabular-nums">{formatCurrency((wallet?.balance ?? 0) - (wallet?.clearedBalance ?? 0) + (wallet?.lockedBalance ?? 0))}</p>
                                        <span className="inline-block mt-2 text-[10px] text-amber-600 font-bold bg-amber-50 px-2 py-0.5 rounded-full">INCOMING / HELD</span>
                                    </div>
                                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Lifetime Volume</p>
                                        <p className="text-xl font-black text-slate-900 mt-1 tabular-nums">{formatCurrency(stats?.totalTransactionAmount ?? 0)}</p>
                                        <span className="inline-block mt-2 text-[10px] text-primary-600 font-bold bg-primary-50 px-2 py-0.5 rounded-full">{stats?.totalTransactionCount || 0} TOTAL TXNS</span>
                                    </div>
                                </div>
                            </div>

                            {/* Payout Upgrade Alert */}
                            {fullTenant.payoutRequestStatus === 'pending' && (
                                <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center text-amber-600 shrink-0">
                                            <Zap size={20} />
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold text-amber-900">Tier 3 (Business) Upgrade Pending</p>
                                            <p className="text-xs text-amber-700">This tenant has submitted business documents for review.</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => {
                                            setActiveTab('payout');
                                            handleApprovePayout();
                                        }}
                                        className="px-4 py-2 bg-amber-600 text-white rounded-lg text-xs font-bold hover:bg-amber-700 transition-colors shrink-0"
                                    >
                                        Approve T3 Now
                                    </button>
                                </div>
                            )}

                            {/* 2-Column Info + Manual Adjustment */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                                {/* Left: Business Info + Account Status + Controls */}
                                <div className="space-y-6">
                                    <div>
                                        <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                                            <span className="w-1 h-4 bg-primary-500 rounded-full" />
                                            Business Information
                                        </h3>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-5 rounded-xl border border-slate-200">
                                            <div>
                                                <p className="text-xs text-slate-500 uppercase tracking-wide">Business Name</p>
                                                <p className="text-sm font-semibold text-slate-900 mt-1 break-words">{fullTenant.businessName || 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-slate-500 uppercase tracking-wide">Phone</p>
                                                <p className="text-sm font-semibold text-slate-900 mt-1">{fullTenant.phone || 'N/A'}</p>
                                            </div>
                                            <div className="sm:col-span-2">
                                                <div className="flex items-center justify-between">
                                                    <p className="text-xs text-slate-500 uppercase tracking-wide">Email</p>
                                                    {!isEditingEmail && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setEmailEditValue(fullTenant.email);
                                                                setIsEditingEmail(true);
                                                            }}
                                                            className="text-primary-600 hover:text-primary-700 text-xs font-semibold flex items-center gap-1"
                                                        >
                                                            <Edit2 size={12} /> Edit
                                                        </button>
                                                    )}
                                                </div>
                                                {isEditingEmail ? (
                                                    <div className="mt-1.5 flex items-center gap-2">
                                                        <input
                                                            type="email"
                                                            value={emailEditValue}
                                                            onChange={(e) => setEmailEditValue(e.target.value)}
                                                            disabled={isSubmittingEmail}
                                                            className="flex-1 bg-white border border-slate-300 text-slate-900 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-primary-500 outline-none"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={handleEmailUpdate}
                                                            disabled={isSubmittingEmail}
                                                            className="p-2 bg-green-50 text-green-600 rounded-lg hover:bg-green-100 disabled:opacity-50"
                                                        >
                                                            {isSubmittingEmail ? <RefreshCw size={14} className="animate-spin" /> : <Check size={14} />}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setIsEditingEmail(false)}
                                                            disabled={isSubmittingEmail}
                                                            className="p-2 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 disabled:opacity-50"
                                                        >
                                                            <X size={14} />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <p className="text-sm font-semibold text-slate-900 mt-1 break-all">{fullTenant.email}</p>
                                                )}
                                            </div>
                                            <div>
                                                <p className="text-xs text-slate-500 uppercase tracking-wide">Joined Date</p>
                                                <p className="text-sm font-semibold text-slate-900 mt-1">{new Date(fullTenant.createdAt).toLocaleDateString()}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-slate-500 uppercase tracking-wide">State / LGA</p>
                                                <p className="text-sm font-semibold text-slate-900 mt-1">{fullTenant.state || 'N/A'} / {fullTenant.lga || 'N/A'}</p>
                                            </div>
                                            {fullTenant.webhookUrl && (
                                                <div className="sm:col-span-2">
                                                    <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Webhook URL</p>
                                                    <div className="bg-white px-3 py-2 rounded-lg border border-slate-200 font-mono text-xs text-slate-600 break-all">
                                                        {fullTenant.webhookUrl}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <div>
                                        <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                                            <span className="w-1 h-4 bg-blue-500 rounded-full" />
                                            Account Controls
                                        </h3>
                                        <div className="flex flex-wrap gap-3">
                                            {fullTenant.status !== 'active' && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleStatusChange('active')}
                                                    className="px-4 py-2.5 bg-green-600 text-white rounded-xl hover:bg-green-700 transition-colors text-sm font-semibold shadow-sm"
                                                >
                                                    Activate Account
                                                </button>
                                            )}
                                            {fullTenant.status !== 'suspended' && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleStatusChange('suspended')}
                                                    className="px-4 py-2.5 bg-yellow-50 text-yellow-700 border border-yellow-200 rounded-xl hover:bg-yellow-100 transition-colors text-sm font-semibold"
                                                >
                                                    Suspend Account
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    try {
                                                        const newState = !fullTenant.settlementEnabled;
                                                        await adminApi.toggleTenantSettlement(fullTenant._id, newState);
                                                        toast.success(`Settlements ${newState ? 'enabled' : 'stopped'} for this tenant`);
                                                        refetchDetail();
                                                    } catch {
                                                        toast.error('Failed to update settlement status');
                                                    }
                                                }}
                                                className={`px-4 py-2.5 rounded-xl border transition-colors text-sm font-semibold ${
                                                    fullTenant.settlementEnabled !== false
                                                        ? 'bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100'
                                                        : 'bg-green-50 text-green-700 border-green-200 hover:bg-green-100'
                                                }`}
                                            >
                                                {fullTenant.settlementEnabled !== false ? 'Stop Settlement' : 'Start Settlement'}
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* Right: Manual Wallet Correction */}
                                <div className="bg-slate-50 rounded-xl p-5 sm:p-6 border border-slate-200">
                                    <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                                        <span className="w-2 h-2 bg-red-500 rounded-full" />
                                        Manual Wallet Correction
                                    </h3>

                                    <form onSubmit={handleManualAdjustment} className="space-y-4">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-semibold text-slate-700 uppercase tracking-wide">Type</label>
                                                <select
                                                    value={adjustmentData.type}
                                                    onChange={(e) => setAdjustmentData({ ...adjustmentData, type: e.target.value as 'credit' | 'debit' })}
                                                    className="w-full bg-white border border-slate-200 text-slate-900 rounded-xl px-3 py-2.5 text-sm font-semibold focus:ring-2 focus:ring-primary-500 outline-none"
                                                >
                                                    <option value="debit">Debit Amount (-)</option>
                                                    <option value="credit">Credit Amount (+)</option>
                                                </select>
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-semibold text-slate-700 uppercase tracking-wide">Amount (₦)</label>
                                                <input
                                                    type="number"
                                                    placeholder="0.00"
                                                    value={adjustmentData.amount}
                                                    onChange={(e) => setAdjustmentData({ ...adjustmentData, amount: e.target.value })}
                                                    className="w-full bg-white border border-slate-200 text-slate-900 rounded-xl px-3 py-2.5 text-sm font-semibold focus:ring-2 focus:ring-primary-500 outline-none placeholder:text-slate-400"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div className="space-y-1.5">
                                                <div className="flex justify-between items-center">
                                                    <label className="text-xs font-semibold text-slate-700 uppercase tracking-wide">Security OTP</label>
                                                    <button
                                                        type="button"
                                                        onClick={handleRequestOtp}
                                                        disabled={isRequestingOtp}
                                                        className="text-[11px] text-primary-600 font-bold hover:underline disabled:opacity-50"
                                                    >
                                                        {isRequestingOtp ? 'Sending...' : 'Request Code'}
                                                    </button>
                                                </div>
                                                <input
                                                    type="text"
                                                    placeholder="6-digit code"
                                                    maxLength={6}
                                                    value={adjustmentData.securityOtp}
                                                    onChange={(e) => setAdjustmentData({ ...adjustmentData, securityOtp: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                                                    className="w-full bg-white border border-slate-200 text-slate-900 rounded-xl px-3 py-2.5 text-sm font-mono font-bold focus:ring-2 focus:ring-primary-500 outline-none placeholder:text-slate-400"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-semibold text-slate-700 uppercase tracking-wide">Security Password</label>
                                                <input
                                                    type="password"
                                                    placeholder="••••••"
                                                    value={adjustmentData.securityPassword}
                                                    onChange={(e) => setAdjustmentData({ ...adjustmentData, securityPassword: e.target.value })}
                                                    className="w-full bg-white border border-slate-200 text-slate-900 rounded-xl px-3 py-2.5 text-sm font-semibold focus:ring-2 focus:ring-primary-500 outline-none placeholder:text-slate-400"
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <label className="text-xs font-semibold text-slate-700 uppercase tracking-wide">Adjustment Narration</label>
                                            <input
                                                type="text"
                                                placeholder="e.g. Failed payout recovery reversal..."
                                                value={adjustmentData.narration}
                                                onChange={(e) => setAdjustmentData({ ...adjustmentData, narration: e.target.value })}
                                                className="w-full bg-white border border-slate-200 text-slate-900 rounded-xl px-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-primary-500 outline-none placeholder:text-slate-400"
                                            />
                                        </div>

                                        <button
                                            type="submit"
                                            disabled={isAdjusting}
                                            className={`w-full py-2.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 border ${
                                                adjustmentData.type === 'debit'
                                                    ? 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100'
                                                    : 'bg-green-50 text-green-700 border-green-200 hover:bg-green-100'
                                            }`}
                                        >
                                            {isAdjusting ? (
                                                <>
                                                    <RefreshCw size={16} className="animate-spin" />
                                                    Processing...
                                                </>
                                            ) : (
                                                adjustmentData.type === 'debit' ? 'Execute Debit' : 'Execute Credit'
                                            )}
                                        </button>
                                    </form>
                                    <p className="mt-3 text-xs text-slate-500 italic text-center">
                                        OTP verification is sent to the authorized email before any credit or debit can succeed.
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'transactions' && (
                        <div>
                            {loadingTxns ? (
                                <div className="flex items-center justify-center py-12">
                                    <RefreshCw className="animate-spin text-primary-600" size={24} />
                                </div>
                            ) : txnData?.transactions && txnData.transactions.length > 0 ? (
                                <div className="overflow-x-auto rounded-xl border border-slate-200">
                                    <table className="w-full text-left text-sm">
                                        <thead className="bg-slate-50 border-b border-slate-200">
                                            <tr>
                                                <th className="px-4 py-3 font-semibold text-slate-600">Reference</th>
                                                <th className="px-4 py-3 font-semibold text-slate-600">Amount</th>
                                                <th className="px-4 py-3 font-semibold text-slate-600">Status</th>
                                                <th className="px-4 py-3 font-semibold text-slate-600 text-right">Date</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {txnData.transactions.slice(0, 25).map((txn: any) => (
                                                <tr key={txn._id} className="hover:bg-slate-50">
                                                    <td className="px-4 py-3 font-mono text-xs">{txn.reference}</td>
                                                    <td className="px-4 py-3 font-semibold tabular-nums">₦{Number(txn.amount || 0).toLocaleString()}</td>
                                                    <td className="px-4 py-3">
                                                        <Badge variant={txn.status === 'success' ? 'success' : txn.status === 'pending' ? 'warning' : 'error'}>
                                                            {txn.status}
                                                        </Badge>
                                                    </td>
                                                    <td className="px-4 py-3 text-slate-500 text-right whitespace-nowrap">
                                                        {new Date(txn.createdAt).toLocaleDateString()}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                        {txnData.transactions.length > 25 && (
                                            <tfoot className="bg-slate-50 border-t border-slate-200">
                                                <tr>
                                                    <td colSpan={4} className="px-4 py-3 text-center text-xs text-slate-500">
                                                        Showing recent 25 transactions.{' '}
                                                        <Link href="/admin/transactions" className="text-primary-600 font-semibold hover:underline">
                                                            View all
                                                        </Link>
                                                    </td>
                                                </tr>
                                            </tfoot>
                                        )}
                                    </table>
                                </div>
                            ) : (
                                <div className="text-center py-12 bg-slate-50 rounded-xl border border-dashed border-slate-300">
                                    <FileText className="mx-auto text-slate-400 mb-2" size={32} />
                                    <p className="text-slate-500 text-sm">No transactions found for this tenant.</p>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'virtual-accounts' && (
                        <div>
                            {virtualAccounts.length > 0 ? (
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                    {virtualAccounts.map((acc: any) => (
                                        <div key={acc._id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 hover:border-primary-200 transition-colors">
                                            <div className="flex items-center gap-4 min-w-0">
                                                <div className="w-12 h-12 bg-primary-50 rounded-xl flex items-center justify-center text-primary-600 shrink-0">
                                                    <CreditCard size={24} />
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="text-sm font-bold text-slate-900">{acc.bankName}</span>
                                                        <Badge variant={acc.status === 'active' ? 'success' : 'error'}>
                                                            {acc.status.toUpperCase()}
                                                        </Badge>
                                                    </div>
                                                    <p className="text-lg font-mono font-black text-slate-800 tracking-tight mt-0.5">{acc.accountNumber}</p>
                                                    <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider truncate">{acc.accountName}</p>
                                                </div>
                                            </div>
                                            <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-2 shrink-0">
                                                <div className="text-left sm:text-right">
                                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Received</p>
                                                    <p className="text-base font-black text-slate-900 tabular-nums">₦{((acc.totalVolume || 0) / 100).toLocaleString()}</p>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => handleAccountStatusChange(acc._id, acc.status === 'frozen' ? 'active' : 'frozen')}
                                                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                                                        acc.status === 'frozen'
                                                            ? 'bg-green-50 text-green-700 hover:bg-green-600 hover:text-white'
                                                            : 'bg-red-50 text-red-600 hover:bg-red-600 hover:text-white'
                                                    }`}
                                                >
                                                    {acc.status === 'frozen' ? 'UNFREEZE ACCOUNT' : 'FREEZE ACCOUNT'}
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-12 bg-slate-50 rounded-xl border border-dashed border-slate-300">
                                    <CreditCard className="mx-auto text-slate-300 mb-3" size={44} />
                                    <h4 className="text-slate-900 font-bold">No Virtual Accounts</h4>
                                    <p className="text-slate-500 text-sm mt-1">This tenant doesn&apos;t have any virtual accounts assigned yet.</p>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'kyc' && (
                        <div className="space-y-6">
                            <div className="bg-slate-50 p-5 rounded-xl border border-slate-200">
                                <h3 className="text-sm font-bold text-slate-900 mb-3">KYC Information</h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <p className="text-xs text-slate-500 uppercase tracking-wide">NIN</p>
                                        <p className="text-sm font-mono font-semibold text-slate-900 mt-1">{fullTenant.nin || 'Not provided'}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-slate-500 uppercase tracking-wide">BVN</p>
                                        <p className="text-sm font-mono font-semibold text-slate-900 mt-1">{fullTenant.bvn || 'Not provided'}</p>
                                    </div>
                                </div>
                            </div>

                            <div>
                                <h3 className="text-sm font-bold text-slate-900 mb-3">Submitted Documents</h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    {fullTenant.idCardPath ? (
                                        <div className="flex items-center p-3.5 bg-white rounded-xl border border-slate-200 gap-3">
                                            <div className="w-12 h-12 bg-blue-50 rounded-lg overflow-hidden flex items-center justify-center border border-blue-100 shrink-0">
                                                {fullTenant.idCardPath.match(/\.(jpeg|jpg|gif|png)$/i) ? (
                                                    <img src={fullTenant.idCardPath} className="w-full h-full object-cover" alt="ID Card" />
                                                ) : (
                                                    <FileText size={20} className="text-blue-600" />
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-semibold text-slate-900 truncate">Identity Document</p>
                                                <p className="text-xs text-slate-500">Provided identification card</p>
                                            </div>
                                            <div className="flex gap-1.5 shrink-0">
                                                <a href={fullTenant.idCardPath} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200">
                                                    View
                                                </a>
                                                <button
                                                    type="button"
                                                    onClick={() => downloadFile(fullTenant.idCardPath!, `ID_${fullTenant.firstName}_${fullTenant.lastName}`)}
                                                    className="p-1.5 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200"
                                                    title="Download"
                                                >
                                                    <Download size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="text-center py-6 bg-slate-50 rounded-xl border border-dashed border-slate-200 md:col-span-2">
                                            <p className="text-xs text-slate-500 italic">No identity document uploaded.</p>
                                        </div>
                                    )}

                                    {fullTenant.selfiePath && (
                                        <div className="flex items-center p-3.5 bg-white rounded-xl border border-slate-200 gap-3">
                                            <div className="w-12 h-12 bg-purple-50 rounded-lg overflow-hidden flex items-center justify-center border border-purple-100 shrink-0">
                                                <img src={fullTenant.selfiePath} className="w-full h-full object-cover" alt="Selfie" />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-semibold text-slate-900 truncate">Selfie Image</p>
                                                <p className="text-xs text-slate-500">Live portrait for verification</p>
                                            </div>
                                            <div className="flex gap-1.5 shrink-0">
                                                <a href={fullTenant.selfiePath} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200">
                                                    View
                                                </a>
                                                <button
                                                    type="button"
                                                    onClick={() => downloadFile(fullTenant.selfiePath!, `Selfie_${fullTenant.firstName}_${fullTenant.lastName}`)}
                                                    className="p-1.5 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200"
                                                    title="Download"
                                                >
                                                    <Download size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {fullTenant.utilityBillPath && (
                                        <div className="flex items-center p-3.5 bg-white rounded-xl border border-slate-200 gap-3">
                                            <div className="w-12 h-12 bg-green-50 rounded-lg overflow-hidden flex items-center justify-center border border-green-100 shrink-0">
                                                {fullTenant.utilityBillPath.match(/\.(pdf)$/i) ? (
                                                    <FileText size={20} className="text-green-600" />
                                                ) : (
                                                    <img src={fullTenant.utilityBillPath} className="w-full h-full object-cover" alt="Utility Bill" />
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-semibold text-slate-900 truncate">Utility Bill</p>
                                                <p className="text-xs text-slate-500">Proof of Address</p>
                                            </div>
                                            <div className="flex gap-1.5 shrink-0">
                                                <a href={fullTenant.utilityBillPath} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200">
                                                    View
                                                </a>
                                                <button
                                                    type="button"
                                                    onClick={() => downloadFile(fullTenant.utilityBillPath!, `Utility_${fullTenant.firstName}_${fullTenant.lastName}`)}
                                                    className="p-1.5 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200"
                                                    title="Download"
                                                >
                                                    <Download size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {fullTenant.cacDocumentPath && (
                                        <div className="flex items-center p-3.5 bg-white rounded-xl border border-slate-200 gap-3">
                                            <div className="w-12 h-12 bg-primary-50 rounded-lg overflow-hidden flex items-center justify-center border border-primary-100 shrink-0">
                                                {fullTenant.cacDocumentPath.match(/\.(pdf)$/i) ? (
                                                    <FileText size={20} className="text-primary-600" />
                                                ) : (
                                                    <img src={fullTenant.cacDocumentPath} className="w-full h-full object-cover" alt="CAC Cert" />
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-semibold text-slate-900 truncate">Business Document</p>
                                                <p className="text-xs text-slate-500">CAC Registration Certificate</p>
                                            </div>
                                            <div className="flex gap-1.5 shrink-0">
                                                <a href={fullTenant.cacDocumentPath} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200">
                                                    View
                                                </a>
                                                <button
                                                    type="button"
                                                    onClick={() => downloadFile(fullTenant.cacDocumentPath!, `CAC_${fullTenant.businessName || fullTenant.firstName}`)}
                                                    className="p-1.5 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200"
                                                    title="Download"
                                                >
                                                    <Download size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="flex flex-wrap gap-3 pt-4 border-t border-slate-100">
                                {fullTenant.kyc_status !== 'verified' && (
                                    <button
                                        type="button"
                                        onClick={() => handleKycStatusChange('verified')}
                                        className="px-5 py-2.5 bg-primary-600 text-white rounded-xl hover:bg-primary-700 transition-colors text-sm font-semibold"
                                    >
                                        Approve KYC
                                    </button>
                                )}
                                {fullTenant.kyc_status !== 'rejected' && (
                                    <button
                                        type="button"
                                        onClick={() => handleKycStatusChange('rejected')}
                                        className="px-5 py-2.5 bg-red-600 text-white rounded-xl hover:bg-red-700 transition-colors text-sm font-semibold"
                                    >
                                        Reject KYC
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    {activeTab === 'payout' && (
                        <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 space-y-6">
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                <div>
                                    <h3 className="text-lg font-bold text-slate-900">Private Payout API Access</h3>
                                    <p className="text-sm text-slate-500">Manage tenant&apos;s ability to trigger programmatic external payouts.</p>
                                </div>
                                <Badge variant={fullTenant.payoutRequestStatus === 'approved' ? 'success' : fullTenant.payoutRequestStatus === 'pending' ? 'warning' : 'neutral'}>
                                    {(fullTenant.payoutRequestStatus || 'none').toUpperCase()}
                                </Badge>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <p className="text-xs text-slate-500 uppercase tracking-wide">Status</p>
                                    <p className="text-sm font-semibold text-slate-900 mt-1">{fullTenant.isPayoutEnabled ? 'Enabled' : 'Disabled'}</p>
                                </div>
                                {fullTenant.payoutRequestReason && (
                                    <div>
                                        <p className="text-xs text-slate-500 uppercase tracking-wide">Request / Reason</p>
                                        <p className="text-sm font-semibold text-slate-900 mt-1">{fullTenant.payoutRequestReason}</p>
                                    </div>
                                )}
                            </div>

                            {fullTenant.payoutIpWhitelist && fullTenant.payoutIpWhitelist.length > 0 && (
                                <div>
                                    <p className="text-xs text-slate-500 uppercase tracking-wide">Whitelisted IPs</p>
                                    <div className="mt-2 flex flex-wrap gap-2">
                                        {fullTenant.payoutIpWhitelist.map((ip: string, i: number) => (
                                            <span key={i} className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs font-mono font-semibold text-slate-700">
                                                {ip}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="pt-4 border-t border-slate-200 flex flex-wrap gap-3">
                                {(fullTenant.payoutRequestStatus === 'pending' || fullTenant.payoutRequestStatus === 'rejected') && (
                                    <button
                                        type="button"
                                        onClick={handleApprovePayout}
                                        className="px-4 py-2.5 bg-green-600 text-white rounded-xl hover:bg-green-700 text-sm font-semibold transition-colors"
                                    >
                                        Approve Payout Access
                                    </button>
                                )}
                                {(fullTenant.payoutRequestStatus === 'pending' || fullTenant.payoutRequestStatus === 'approved') && (
                                    <button
                                        type="button"
                                        onClick={handleRejectPayout}
                                        className="px-4 py-2.5 bg-red-600 text-white rounded-xl hover:bg-red-700 text-sm font-semibold transition-colors"
                                    >
                                        Revoke / Reject Access
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Delete Confirmation Modal */}
            {showDeleteConfirm && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
                        <div className="text-center">
                            <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4 text-red-600">
                                <Trash2 size={22} />
                            </div>
                            <h3 className="text-lg font-bold text-slate-900 mb-2">Delete Tenant</h3>
                            <p className="text-sm text-slate-500 mb-6">
                                Are you sure you want to permanently delete{' '}
                                <strong className="text-slate-800">{fullTenant.firstName} {fullTenant.lastName}</strong>?
                                This action cannot be undone.
                            </p>
                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setShowDeleteConfirm(false)}
                                    disabled={isDeleting}
                                    className="flex-1 px-4 py-2.5 bg-white border border-slate-300 text-slate-700 rounded-xl hover:bg-slate-50 font-semibold text-sm"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={handleConfirmDelete}
                                    disabled={isDeleting}
                                    className="flex-1 px-4 py-2.5 bg-red-600 text-white rounded-xl hover:bg-red-700 font-semibold text-sm disabled:opacity-60"
                                >
                                    {isDeleting ? 'Deleting...' : 'Yes, Delete'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Send Message Modal */}
            {showSendMessage && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden">
                        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
                            <h2 className="text-lg font-bold text-slate-900">Send Message to {fullTenant.firstName}</h2>
                            <button
                                type="button"
                                onClick={() => setShowSendMessage(false)}
                                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
                            >
                                <X size={20} />
                            </button>
                        </div>
                        <form onSubmit={handleSendMessage} className="p-5 space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1.5">Subject</label>
                                <input
                                    type="text"
                                    required
                                    value={messageData.subject}
                                    onChange={(e) => setMessageData({ ...messageData, subject: e.target.value })}
                                    className="w-full px-3.5 py-2.5 border border-slate-300 bg-white text-slate-900 rounded-xl text-sm focus:ring-2 focus:ring-primary-500 outline-none"
                                    placeholder="Enter subject"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1.5">Message</label>
                                <textarea
                                    required
                                    rows={5}
                                    value={messageData.message}
                                    onChange={(e) => setMessageData({ ...messageData, message: e.target.value })}
                                    className="w-full px-3.5 py-2.5 border border-slate-300 bg-white text-slate-900 rounded-xl text-sm focus:ring-2 focus:ring-primary-500 outline-none resize-none"
                                    placeholder="Type your message here..."
                                />
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowSendMessage(false)}
                                    disabled={isSending}
                                    className="flex-1 px-4 py-2.5 bg-slate-100 text-slate-700 rounded-xl hover:bg-slate-200 font-semibold text-sm"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSending}
                                    className="flex-1 px-4 py-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 font-semibold text-sm disabled:opacity-50"
                                >
                                    {isSending ? 'Sending...' : 'Send Message'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default TenantDetailPage;
