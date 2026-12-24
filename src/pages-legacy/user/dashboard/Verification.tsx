'use client';

import React, { useState } from 'react';
import api from '@/services/api';
import {
    Upload,
    AlertCircle,
    Clock,
    CheckCircle2,
    ShieldCheck,
    Info,
    User,
    Zap,
    RefreshCw,
    MapPin,
    Building2,
    Briefcase,
    Hash,
    ChevronRight,
    ChevronLeft,
    Loader2
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Link } from 'react-router-dom';
import { NIGERIAN_STATES } from '@/data/nigeria';

export const Verification: React.FC = () => {
    const { user, refreshUser } = useAuth();

    // Steps: 1 = Personal Info, 2 = Identity, 3 = Documents
    const [step, setStep] = useState(1);
    const [isBusinessUpgrade, setIsBusinessUpgrade] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [kycSubmitted, setKycSubmitted] = useState(false); // optimistic: flip to Under Review immediately after submit

    const [formData, setFormData] = useState({
        // Step 1
        state: user?.state || '',
        lga: user?.lga || '',
        address: user?.address || '',
        // Step 2
        identityType: user?.identityType || '',
        idNumber: user?.nin || '', // NIN / Voter Card No / License No / Passport No
        bvn: user?.bvn || '',
        nin: user?.nin || '',
        // Step 3
        idCard: user?.idCardPath || '',
        selfie: user?.selfiePath || '',
        utilityBill: user?.utilityBillPath || '',

        // Business Upgrade
        businessName: user?.businessName || '',
        businessAddress: user?.businessAddress || '',
        businessPhone: user?.businessPhone || '',
        rcNumber: user?.rcNumber || '',
        cacDocument: user?.cacDocumentPath || ''
    });

    const [error, setError] = useState('');
    const [successMsg, setSuccessMsg] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    // Derived state for dropdowns
    const availableLgas = NIGERIAN_STATES.find(s => s.name === formData.state)?.lgas || [];

    const handleRefresh = async () => {
        setIsRefreshing(true);
        await refreshUser();
        setTimeout(() => setIsRefreshing(false), 1000);
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
        setError('');
        if (e.target.name === 'state') {
            setFormData(prev => ({ ...prev, state: e.target.value, lga: '' }));
        }
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        const fieldName = e.target.name;
        if (file) {
            setIsLoading(true);
            setError('');
            const reader = new FileReader();
            reader.onloadend = async () => {
                try {
                    const base64 = reader.result as string;
                    const res = await api.post('/kyc/upload', {
                        file: base64,
                        folder: isBusinessUpgrade ? `business/${user?.id}/${fieldName}` : `kyc/${user?.id}/${fieldName}`
                    });
                    const uploadedUrl = res.data?.url || res.data?.data?.url || base64;
                    setFormData(prev => ({ ...prev, [fieldName]: uploadedUrl }));
                } catch (err: any) {
                    setError('Failed to upload document. Please check your connection.');
                    console.error('Upload error:', err);
                } finally {
                    setIsLoading(false);
                }
            };
            reader.readAsDataURL(file);
        }
    };

    const handleNext = () => {
        setError('');
        if (step === 1) {
            if (!formData.state || !formData.lga || !formData.address) {
                setError('Please complete all fields in this step.');
                return;
            }
            setStep(2);
        } else if (step === 2) {
            if (!formData.identityType || !formData.bvn) {
                setError('Please select identity type and enter BVN.');
                return;
            }
            setStep(3);
        }
    };

    const handleBack = () => {
        setError('');
        setStep(prev => prev - 1);
    };

    const handleSubmitKYC = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError('');

        try {
            await api.post('/kyc/submit', {
                state: formData.state,
                lga: formData.lga,
                address: formData.address,
                bvn: formData.bvn,
                nin: formData.idNumber,  // maps idNumber → nin on backend
                identityType: formData.identityType,
                idCard: formData.idCard,
                selfie: formData.selfie,
                utilityBill: formData.utilityBill
            });
            // Mark submitted immediately so UI transitions to Under Review
            setKycSubmitted(true);
            await refreshUser();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to submit KYC details.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleBusinessUpgrade = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError('');
        setSuccessMsg('');

        try {
            const res = await api.post('/kyc/upgrade-business', {
                businessName: formData.businessName,
                businessAddress: formData.businessAddress,
                businessPhone: formData.businessPhone,
                rcNumber: formData.rcNumber,
                cacDocument: formData.cacDocument,
                utilityBill: formData.utilityBill
            });
            setSuccessMsg(res.data.message || 'Business upgrade request submitted!');
            setIsBusinessUpgrade(false);
            await refreshUser();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to submit business details.');
        } finally {
            setIsLoading(false);
        }
    };

    // Safety check - if user is not loaded
    if (!user) return <div className="flex items-center justify-center p-16"><Loader2 className="animate-spin text-gray-400" size={24} /></div>;

    // 1. Account Suspended
    if (user.status === 'suspended') {
        return (
            <div className="max-w-3xl mx-auto p-1 sm:p-2 md:p-4 animate-fade-in">
                <div className="bg-white border border-red-200 rounded-xl px-5 py-6 sm:px-6 sm:py-8 text-center shadow-sm">
                    <div className="w-12 h-12 bg-red-50 border border-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <AlertCircle size={24} className="text-red-500" />
                    </div>
                    <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-1.5">Account Suspended</h2>
                    <p className="text-sm text-gray-500 max-w-md mx-auto leading-relaxed mb-5">
                        Your account has been suspended by the administration. Please contact support.
                    </p>
                    <Link to="/dashboard/help" className="inline-flex items-center px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition-colors">Contact Support</Link>
                </div>
            </div>
        );
    }

    // 2. Personal KYC In Review — either already submitted (has bvn) or just submitted this session
    if ((user.kyc_status === 'pending' && user.kycLevel < 2 && user.bvn) || kycSubmitted) {
        return (
            <div className="max-w-3xl mx-auto p-1 sm:p-2 md:p-4 animate-fade-in">
                <div className="bg-white border border-gray-200 rounded-xl px-5 py-6 sm:px-6 sm:py-7 shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-gray-100">
                        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                            <div className="w-10 h-10 bg-amber-50 border border-amber-100 rounded-lg flex items-center justify-center shrink-0">
                                <Clock size={20} className="text-amber-600" />
                            </div>
                            <div className="min-w-0">
                                <h2 className="text-lg font-bold text-gray-900">Verification In Review</h2>
                                <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                                    Our compliance team is reviewing your personal documents. This usually takes 24 hours.
                                </p>
                            </div>
                        </div>
                        <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full uppercase tracking-wider shrink-0 self-start sm:self-center">
                            Pending Approval
                        </span>
                    </div>

                    <div className="mt-5 bg-gray-50/70 rounded-lg p-4 border border-gray-200/80">
                        <h3 className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-3">Documents Provided</h3>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                            <div className="min-w-0"><span className="text-gray-400 block text-[11px] mb-0.5">ID Type</span> <span className="font-semibold text-gray-800 break-words">{user.identityType || 'N/A'}</span></div>
                            <div className="min-w-0"><span className="text-gray-400 block text-[11px] mb-0.5">BVN</span> <span className="font-semibold text-gray-800 font-mono">*******{(user.bvn || '').slice(-4)}</span></div>
                            <div className="min-w-0"><span className="text-gray-400 block text-[11px] mb-0.5">State</span> <span className="font-semibold text-gray-800 break-words">{user.state || 'Processing...'}</span></div>
                            <div className="min-w-0"><span className="text-gray-400 block text-[11px] mb-0.5">LGA</span> <span className="font-semibold text-gray-800 break-words">{user.lga || 'Processing...'}</span></div>
                        </div>
                    </div>

                    <div className="mt-4 flex justify-end">
                        <button onClick={handleRefresh} disabled={isRefreshing} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 hover:text-gray-900 transition-colors">
                            <RefreshCw size={13} className={isRefreshing ? "animate-spin" : ""} /> {isRefreshing ? 'Checking...' : 'Refresh Status'}
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // 3. Fully Verified or Tier 2/T3 Verified
    if (user.kycLevel >= 2 || user.kyc_tier === 't2' || user.kyc_tier === 't3') {
        const isT3 = user.kyc_tier === 't3';
        const isT2 = user.kyc_tier === 't2';

        return (
            <div className="max-w-4xl mx-auto p-1 sm:p-2 md:p-4 animate-fade-in space-y-4 min-w-0">
                {/* Verified Header — Thin, Neutral & Aligned */}
                <div className="rounded-xl border border-gray-200 bg-white px-4 py-3.5 sm:px-5 sm:py-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                        <div className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${isT3 ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-emerald-50 border-emerald-200 text-emerald-600'}`}>
                            {isT3 ? <ShieldCheck size={20} /> : <CheckCircle2 size={20} />}
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-base sm:text-lg font-bold text-gray-900 tracking-tight leading-tight">
                                {isT3 ? 'Business Verified (T3)' : 'Personal Verified (T2)'}
                            </h2>
                            <p className="text-xs sm:text-sm text-gray-500 mt-0.5 leading-snug">
                                {isT3 ? 'Your account has full programmatic payout access.' : 'Upgrade to Tier 3 Business to unlock Payout APIs.'}
                            </p>
                        </div>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider border shrink-0 self-start sm:self-center ${isT3 ? 'bg-slate-100 text-slate-700 border-slate-200' : isT2 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-gray-100 text-gray-700 border-gray-200'}`}>
                        {isT3 ? 'Corporate Tier' : isT2 ? 'Personal Tier' : 'Standard Tier'}
                    </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                    {/* Personal Info */}
                    <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 shadow-sm flex flex-col min-w-0">
                        <div className="flex items-center justify-between pb-3 mb-4 border-b border-gray-100">
                            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-2">
                                <User size={14} className="text-gray-400" /> Personal Information
                            </h3>
                            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                        </div>

                        <div className="space-y-3 flex-1 flex flex-col">
                            <div className="px-3.5 py-2.5 bg-gray-50/70 rounded-lg border border-gray-100">
                                <label className="text-[10px] text-gray-400 font-semibold uppercase tracking-wider block mb-0.5">Legal Full Name</label>
                                <p className="font-semibold text-gray-900 text-sm uppercase break-words">{user.fullName || `${user.firstName} ${user.lastName}`}</p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="px-3.5 py-2.5 bg-gray-50/70 rounded-lg border border-gray-100 min-w-0">
                                    <label className="text-[10px] text-gray-400 font-semibold uppercase tracking-wider block mb-0.5">State</label>
                                    <p className="font-semibold text-gray-900 text-sm break-words">{user.state || 'N/A'}</p>
                                </div>
                                <div className="px-3.5 py-2.5 bg-gray-50/70 rounded-lg border border-gray-100 min-w-0">
                                    <label className="text-[10px] text-gray-400 font-semibold uppercase tracking-wider block mb-0.5">LGA</label>
                                    <p className="font-semibold text-gray-900 text-sm break-words">{user.lga || 'N/A'}</p>
                                </div>
                            </div>

                            <div className="mt-auto pt-3">
                                <div className="flex items-center justify-center gap-1.5 text-emerald-700 text-[11px] font-semibold bg-emerald-50/60 border border-emerald-100 py-2 rounded-lg">
                                    <ShieldCheck size={13} /> Personal Docs Verified
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Business Column */}
                    <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 shadow-sm flex flex-col min-w-0">
                        <div className="flex items-center justify-between pb-3 mb-4 border-b border-gray-100">
                            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-2">
                                <Briefcase size={14} className="text-gray-400" /> Business Status
                            </h3>
                            {isT3 && <Zap size={15} className="text-gray-500 shrink-0" />}
                        </div>

                        {user.payoutRequestStatus === 'pending' ? (
                            <div className="flex-1 flex flex-col justify-between gap-3">
                                <div className="space-y-3">
                                    <div className="flex items-center gap-2.5 px-3.5 py-2.5 bg-amber-50/70 border border-amber-100 rounded-lg">
                                        <Clock size={16} className="text-amber-600 shrink-0" />
                                        <span className="text-xs font-semibold text-amber-800">Upgrade Under Review</span>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div className="px-3.5 py-2.5 bg-gray-50/70 rounded-lg border border-gray-100 min-w-0">
                                            <label className="text-[10px] text-gray-400 font-semibold uppercase tracking-wider block mb-0.5">Business Name</label>
                                            <p className="text-sm font-semibold text-gray-900 break-words">{user.businessName}</p>
                                        </div>
                                        <div className="px-3.5 py-2.5 bg-gray-50/70 rounded-lg border border-gray-100 min-w-0">
                                            <label className="text-[10px] text-gray-400 font-semibold uppercase tracking-wider block mb-0.5">RC Number</label>
                                            <p className="text-sm font-semibold text-gray-900 font-mono break-words">{user.rcNumber}</p>
                                        </div>
                                    </div>
                                </div>
                                <button onClick={handleRefresh} disabled={isRefreshing} className="w-full py-2 bg-white border border-gray-200 text-gray-700 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-gray-50 transition-colors">
                                    <RefreshCw size={12} className={isRefreshing ? 'animate-spin' : ''} /> {isRefreshing ? 'Verifying...' : 'Refresh Status'}
                                </button>
                            </div>
                        ) : isT3 ? (
                            <div className="space-y-3 flex-1 flex flex-col">
                                <div className="px-3.5 py-2.5 bg-gray-50/70 rounded-lg border border-gray-100">
                                    <label className="text-[10px] text-gray-400 font-semibold uppercase tracking-wider block mb-0.5">Registered Business Name</label>
                                    <p className="font-semibold text-gray-900 text-sm uppercase break-words">{user.businessName}</p>
                                </div>

                                <div className="px-3.5 py-2.5 bg-gray-50/70 rounded-lg border border-gray-100">
                                    <label className="text-[10px] text-gray-400 font-semibold uppercase tracking-wider block mb-0.5">RC Number / Registration</label>
                                    <p className="font-semibold text-gray-900 font-mono text-sm tracking-wider">{user.rcNumber}</p>
                                </div>

                                <div className="mt-auto pt-3">
                                    <div className="flex items-center justify-center gap-2 text-slate-700 bg-slate-50 border border-slate-200 rounded-lg py-2 px-3">
                                        <Zap size={13} className="text-slate-600 shrink-0" />
                                        <span className="text-[11px] font-semibold">Payout Access Activated</span>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="flex-1 flex flex-col items-center justify-center text-center py-3">
                                <div className="w-11 h-11 bg-gray-50 border border-gray-100 rounded-lg flex items-center justify-center mb-3">
                                    <Building2 size={20} className="text-gray-400" />
                                </div>
                                <h4 className="text-gray-900 font-semibold text-sm mb-1">Corporate Upgrade</h4>
                                <p className="text-gray-500 text-xs mb-4 max-w-xs leading-relaxed">
                                    Accept massive API payouts and unlock corporate-scale limits for your business.
                                </p>
                                <button
                                    onClick={() => setIsBusinessUpgrade(true)}
                                    className="w-full py-2.5 bg-gray-900 hover:bg-gray-800 text-white rounded-lg font-semibold text-xs uppercase tracking-wider transition-colors"
                                >
                                    Get Tier 3 Access
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* Business Modal */}
                {isBusinessUpgrade && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in">
                        <div className="bg-white rounded-xl border border-gray-200 w-full max-w-lg shadow-xl overflow-hidden max-h-[90vh] overflow-y-auto">
                            <div className="px-5 py-4 border-b border-gray-100 flex justify-between items-center">
                                <div>
                                    <h3 className="text-base font-bold text-gray-900 tracking-tight">Business Upgrade (T3)</h3>
                                    <p className="text-[11px] text-gray-500 mt-0.5">Corporate verification</p>
                                </div>
                                <button onClick={() => setIsBusinessUpgrade(false)} className="w-8 h-8 rounded-lg border border-gray-200 flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-50 transition-colors">
                                    <span className="text-lg leading-none">&times;</span>
                                </button>
                            </div>
                            <form onSubmit={handleBusinessUpgrade} className="p-5 space-y-4">
                                {successMsg && (
                                    <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-lg flex items-center gap-2">
                                        <CheckCircle2 size={15} className="shrink-0" /> {successMsg}
                                    </div>
                                )}
                                {error && (
                                    <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
                                        <AlertCircle size={15} className="shrink-0" /> {error}
                                    </div>
                                )}

                                <div>
                                    <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1.5">Registered Business Name</label>
                                    <div className="relative">
                                        <input
                                            type="text" name="businessName" value={formData.businessName} onChange={handleChange} required
                                            className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-gray-200 focus:border-gray-400 outline-none transition-colors text-sm text-gray-900"
                                            placeholder="e.g. VTStack Ventures"
                                        />
                                        <Building2 size={15} className="absolute left-3 top-3 text-gray-400" />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1.5">Business Physical Address</label>
                                    <div className="relative">
                                        <input
                                            type="text" name="businessAddress" value={formData.businessAddress} onChange={handleChange} required
                                            className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-gray-200 focus:border-gray-400 outline-none transition-colors text-sm text-gray-900"
                                            placeholder="Full business address"
                                        />
                                        <MapPin size={15} className="absolute left-3 top-3 text-gray-400" />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1.5">RC Number (CAC)</label>
                                        <div className="relative">
                                            <input
                                                type="text" name="rcNumber" value={formData.rcNumber} onChange={handleChange} required
                                                className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-gray-200 focus:border-gray-400 outline-none transition-colors text-sm font-mono font-semibold text-gray-900"
                                                placeholder="RC123456"
                                            />
                                            <Hash size={15} className="absolute left-3 top-3 text-gray-400" />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1.5">Company Phone</label>
                                        <input
                                            type="tel" name="businessPhone" value={formData.businessPhone} onChange={handleChange} required
                                            className="w-full px-3.5 py-2.5 rounded-lg border border-gray-200 focus:border-gray-400 outline-none transition-colors text-sm text-gray-900"
                                            placeholder="080..."
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1.5">CAC Certificate</label>
                                        <input type="file" name="cacDocument" id="cacDocument" className="hidden" onChange={handleFileChange} />
                                        <label htmlFor="cacDocument" className="flex items-center justify-center gap-2 w-full px-3 py-3 border border-dashed border-gray-300 rounded-lg bg-gray-50/60 hover:bg-gray-50 cursor-pointer transition-colors">
                                            {formData.cacDocument ? (
                                                <CheckCircle2 className="text-emerald-600 shrink-0" size={16} />
                                            ) : (
                                                <Upload size={15} className="text-gray-400 shrink-0" />
                                            )}
                                            <span className="text-xs text-gray-600 font-medium truncate">
                                                {formData.cacDocument ? 'CAC Ready' : 'Upload CAC'}
                                            </span>
                                        </label>
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1.5">Business Utility Bill</label>
                                        <input type="file" name="utilityBill" id="bizUtility" className="hidden" onChange={handleFileChange} />
                                        <label htmlFor="bizUtility" className="flex items-center justify-center gap-2 w-full px-3 py-3 border border-dashed border-gray-300 rounded-lg bg-gray-50/60 hover:bg-gray-50 cursor-pointer transition-colors">
                                            {formData.utilityBill ? (
                                                <CheckCircle2 className="text-emerald-600 shrink-0" size={16} />
                                            ) : (
                                                <Upload size={15} className="text-gray-400 shrink-0" />
                                            )}
                                            <span className="text-xs text-gray-600 font-medium truncate">
                                                {formData.utilityBill ? 'Utility Ready' : 'Upload Bill'}
                                            </span>
                                        </label>
                                    </div>
                                </div>

                                <button
                                    type="submit" disabled={isLoading}
                                    className="w-full py-2.5 bg-gray-900 hover:bg-gray-800 text-white rounded-lg font-semibold text-xs uppercase tracking-wider transition-colors disabled:opacity-50 mt-2"
                                >
                                    {isLoading ? 'Upgrading...' : 'Submit Upgrade Request'}
                                </button>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    // 4. Default: Verification Wizard (Step 1-3)
    return (
        <div className="max-w-4xl mx-auto p-1 sm:p-2 md:p-4 space-y-4 pb-16 animate-fade-in min-w-0">
            {/* T1 Verified Banner */}
            {(user.kycLevel === 1 || user.kyc_tier === 't1') && (
                <div className="bg-white border border-gray-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-center shrink-0">
                            <CheckCircle2 size={16} className="text-emerald-600" />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-gray-900 font-semibold text-sm leading-tight">Tier 1 (T1) Approved</h3>
                            <p className="text-gray-500 text-xs mt-0.5">Your email is verified. Submit your Tier 2 details below for review.</p>
                        </div>
                    </div>
                    <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-[10px] font-semibold uppercase tracking-wider shrink-0 self-start sm:self-center">
                        T1 Active
                    </span>
                </div>
            )}

            {/* Steps Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white px-4 py-3.5 sm:px-5 sm:py-4 rounded-xl border border-gray-200 shadow-sm">
                <div className="min-w-0">
                    <h1 className="text-lg sm:text-xl font-bold text-gray-900 tracking-tight">Personal Verification</h1>
                    <p className="text-xs sm:text-sm text-gray-500 mt-0.5">Complete Tier 2 or 3 verification to unlock higher transaction limits and Payout APIs.</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    {[1, 2, 3].map(i => (
                        <div key={i} className={`h-1.5 rounded-full transition-all duration-300 ${step >= i ? 'w-8 bg-gray-900' : 'w-5 bg-gray-200'}`}></div>
                    ))}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
                <div className="lg:col-span-2 min-w-0">
                    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                        <div className="px-4 sm:px-5 py-3 border-b border-gray-100 bg-gray-50/50 flex justify-between items-center gap-2">
                            <span className="text-sm font-semibold text-gray-900">
                                {step === 1 && 'Home Address & Location'}
                                {step === 2 && 'Identity Documents (BVN)'}
                                {step === 3 && 'Photography & Proof'}
                            </span>
                            <span className="text-[10px] font-semibold text-gray-600 bg-white border border-gray-200 px-2.5 py-0.5 rounded-full uppercase tracking-wider shrink-0">Step {step} of 3</span>
                        </div>

                        <div className="p-4 sm:p-5">
                            {error && (
                                <div className="mb-4 px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2.5">
                                    <AlertCircle size={16} className="text-red-500 shrink-0" />
                                    <p className="text-xs sm:text-sm text-red-700 font-medium">{error}</p>
                                </div>
                            )}

                            <form onSubmit={handleSubmitKYC} className="space-y-4">
                                {step === 1 && (
                                    <div className="space-y-3.5 animate-fade-in">
                                        <div>
                                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600 mb-1.5">Legal State of Residence</label>
                                            <div className="relative">
                                                <select
                                                    name="state" value={formData.state} onChange={handleChange}
                                                    className="w-full pl-3.5 pr-9 py-2.5 rounded-lg border border-gray-200 focus:border-gray-400 outline-none appearance-none text-sm font-medium text-gray-900 bg-white transition-colors"
                                                >
                                                    <option value="">Select Resident State</option>
                                                    {NIGERIAN_STATES.map(s => <option key={s.name} value={s.name}>{s.name}</option>)}
                                                </select>
                                                <MapPin className="absolute right-3 top-3 text-gray-400 pointer-events-none" size={16} />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600 mb-1.5">Local Government Area (LGA)</label>
                                            <div className="relative">
                                                <select
                                                    name="lga" value={formData.lga} onChange={handleChange}
                                                    className="w-full pl-3.5 pr-9 py-2.5 rounded-lg border border-gray-200 focus:border-gray-400 outline-none appearance-none text-sm font-medium text-gray-900 bg-white disabled:bg-gray-50 disabled:text-gray-400 transition-colors"
                                                    disabled={!formData.state}
                                                >
                                                    <option value="">Select LGA</option>
                                                    {availableLgas.map(lga => <option key={lga} value={lga}>{lga}</option>)}
                                                </select>
                                                <MapPin className="absolute right-3 top-3 text-gray-400 pointer-events-none" size={16} />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600 mb-1.5">Full Residential Address</label>
                                            <textarea
                                                name="address" value={formData.address} onChange={handleChange}
                                                className="w-full px-3.5 py-2.5 rounded-lg border border-gray-200 focus:border-gray-400 outline-none text-sm font-medium text-gray-900 bg-white transition-colors placeholder:text-gray-400"
                                                placeholder="Street Name, Building Number..." rows={3}
                                            />
                                        </div>
                                    </div>
                                )}

                                {step === 2 && (
                                    <div className="space-y-4 animate-fade-in">
                                        <div>
                                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600 mb-2">Select Identity Document</label>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                                {['National ID Card', 'Driver\'s License', 'Voter\'s Card', 'Intl. Passport'].map(type => (
                                                    <label key={type} className={`
                                                        cursor-pointer px-3.5 py-2.5 rounded-lg border flex items-center gap-2.5 transition-colors
                                                        ${formData.identityType === type ? 'border-gray-900 bg-gray-50 text-gray-900' : 'border-gray-200 hover:border-gray-300 bg-white text-gray-700'}
                                                    `}>
                                                        <input type="radio" name="identityType" value={type} checked={formData.identityType === type} onChange={handleChange} className="hidden" />
                                                        <ShieldCheck size={15} className={formData.identityType === type ? 'text-gray-900 shrink-0' : 'text-gray-300 shrink-0'} />
                                                        <span className="text-xs font-semibold">{type}</span>
                                                    </label>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Dynamic ID Number Field based on identity type */}
                                        {formData.identityType && (
                                            <div>
                                                <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600 mb-1.5">
                                                    {formData.identityType === 'National ID Card' ? 'National Identification Number (NIN)' :
                                                     formData.identityType === 'Driver\'s License' ? "Driver's License Number" :
                                                     formData.identityType === 'Voter\'s Card' ? 'Voter Registration Number (VIN)' :
                                                     formData.identityType === 'Intl. Passport' ? 'Passport Number' : 'ID Number'}
                                                </label>
                                                <div className="relative">
                                                    <input
                                                        type="text"
                                                        name="idNumber"
                                                        value={formData.idNumber}
                                                        onChange={handleChange}
                                                        placeholder={
                                                            formData.identityType === 'National ID Card' ? 'Enter your 11-digit NIN' :
                                                            formData.identityType === 'Driver\'s License' ? 'Enter license number (e.g. AAA00000AA00)' :
                                                            formData.identityType === 'Voter\'s Card' ? 'Enter Voter ID Number (VIN)' :
                                                            formData.identityType === 'Intl. Passport' ? 'Enter passport number (e.g. A12345678)' : 'Enter ID number'
                                                        }
                                                        className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-gray-200 focus:border-gray-400 outline-none font-mono text-sm font-semibold tracking-wider bg-white text-gray-900"
                                                    />
                                                    <Hash className="absolute left-3 top-3 text-gray-400" size={16} />
                                                </div>
                                            </div>
                                        )}

                                        <div>
                                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-600 mb-1.5">Bank Verification Number (BVN — 11 Digits)</label>
                                            <div className="relative">
                                                <input
                                                    type="text" name="bvn" value={formData.bvn} onChange={handleChange} placeholder="00000000000" maxLength={11}
                                                    className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-gray-200 focus:border-gray-400 outline-none font-mono font-semibold text-sm tracking-widest bg-white text-gray-900"
                                                />
                                                <Hash className="absolute left-3 top-3 text-gray-400" size={16} />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {step === 3 && (
                                    <div className="space-y-4 animate-fade-in">
                                        <div className="bg-gray-50 border border-gray-200 px-3.5 py-2.5 rounded-lg flex items-start gap-2.5">
                                            <Info size={16} className="text-gray-500 shrink-0 mt-0.5" />
                                            <p className="text-xs text-gray-600 leading-relaxed">
                                                Ensure your selfie matches the ID card you provide. Images must be clear without glare or shadows.
                                            </p>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div className="space-y-1.5">
                                                <label className="text-[11px] font-semibold uppercase tracking-wider text-gray-600">Identity Card Image</label>
                                                <input type="file" name="idCard" id="idCard" className="hidden" onChange={handleFileChange} />
                                                <label htmlFor="idCard" className="flex flex-col items-center justify-center p-5 bg-gray-50/60 border border-dashed border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
                                                    {formData.idCard ? <CheckCircle2 size={18} className="text-emerald-600 mb-1.5" /> : <Upload size={18} className="text-gray-400 mb-1.5" />}
                                                    <span className="text-xs font-medium text-gray-600">{formData.idCard ? 'Selected' : 'Click to Upload'}</span>
                                                </label>
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="text-[11px] font-semibold uppercase tracking-wider text-gray-600">Live Selfie Photo</label>
                                                <input type="file" name="selfie" id="selfie" className="hidden" onChange={handleFileChange} />
                                                <label htmlFor="selfie" className="flex flex-col items-center justify-center p-5 bg-gray-50/60 border border-dashed border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
                                                    {formData.selfie ? <CheckCircle2 size={18} className="text-emerald-600 mb-1.5" /> : <User size={18} className="text-gray-400 mb-1.5" />}
                                                    <span className="text-xs font-medium text-gray-600">{formData.selfie ? 'Selected' : 'Click to Upload'}</span>
                                                </label>
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <label className="text-[11px] font-semibold uppercase tracking-wider text-gray-600">Utility Bill (Proof of Address)</label>
                                            <input type="file" name="utilityBill" id="personalUtility" className="hidden" onChange={handleFileChange} />
                                            <label htmlFor="personalUtility" className="flex flex-col items-center justify-center p-5 bg-gray-50/60 border border-dashed border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
                                                {formData.utilityBill ? <CheckCircle2 size={18} className="text-emerald-600 mb-1.5" /> : <MapPin size={18} className="text-gray-400 mb-1.5" />}
                                                <span className="text-xs font-medium text-gray-600">{formData.utilityBill ? 'Selected' : 'Click to Upload'}</span>
                                            </label>
                                        </div>
                                    </div>
                                )}

                                <div className="pt-4 mt-4 border-t border-gray-100 flex items-center justify-between gap-3">
                                    {step > 1 ? (
                                        <button type="button" onClick={handleBack} className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-900 transition-colors">
                                            <ChevronLeft size={16} /> Previous
                                        </button>
                                    ) : <div />}

                                    {step < 3 ? (
                                        <button
                                            type="button" onClick={handleNext}
                                            className="px-5 py-2.5 bg-gray-900 hover:bg-gray-800 text-white rounded-lg font-semibold text-xs uppercase tracking-wider transition-colors flex items-center gap-1.5"
                                        >
                                            Proceed <ChevronRight size={15} />
                                        </button>
                                    ) : (
                                        <button
                                            type="submit" disabled={isLoading || !formData.idCard || !formData.selfie || !formData.utilityBill}
                                            className="px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-lg font-semibold text-xs uppercase tracking-wider transition-colors flex items-center gap-2 disabled:opacity-50"
                                        >
                                            {isLoading ? <Loader2 size={15} className="animate-spin" /> : <ShieldCheck size={15} />}
                                            Finalize Verification
                                        </button>
                                    )}
                                </div>
                            </form>
                        </div>
                    </div>
                </div>

                {/* Sidebar Column */}
                <div className="min-w-0">
                    <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-5 shadow-sm">
                        <h4 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2">
                            <Zap size={15} className="text-gray-500" /> Full Control
                        </h4>
                        <div className="space-y-3">
                            <div className="flex items-center gap-3">
                                <div className="w-6 h-6 bg-gray-100 border border-gray-200 rounded-md flex items-center justify-center text-[11px] font-semibold text-gray-700 shrink-0">1</div>
                                <p className="text-xs text-gray-600 leading-snug">Get unlimited virtual accounts.</p>
                            </div>
                            <div className="flex items-center gap-3">
                                <div className="w-6 h-6 bg-gray-100 border border-gray-200 rounded-md flex items-center justify-center text-[11px] font-semibold text-gray-700 shrink-0">2</div>
                                <p className="text-xs text-gray-600 leading-snug">Withdraw to 100+ Banks.</p>
                            </div>
                            <div className="flex items-center gap-3">
                                <div className="w-6 h-6 bg-gray-100 border border-gray-200 rounded-md flex items-center justify-center text-[11px] font-semibold text-gray-700 shrink-0">3</div>
                                <p className="text-xs text-gray-600 leading-snug">Access REST API keys.</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
