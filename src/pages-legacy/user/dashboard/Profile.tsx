'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { User, Mail, Phone, Camera, Briefcase, Lock, Shield, CheckCircle, AlertCircle, Loader2, ChevronRight, ShieldAlert, Award } from 'lucide-react';

export const Profile: React.FC = () => {
    const { user, updateUser } = useAuth();
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState<'general' | 'security'>('general');
    const [isEditing, setIsEditing] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    const [profileData, setProfileData] = useState({
        firstName: user?.firstName || '',
        lastName: user?.lastName || '',
        businessName: user?.businessName || '',
        phone: user?.phone || '',
        webhookActive: user?.webhookActive ?? true,
        profilePicture: user?.profilePicture || ''
    });

    const [isUploadingImage, setIsUploadingImage] = useState(false);

    const [passwords, setPasswords] = useState({
        current: '',
        new: '',
        confirm: ''
    });

    // Update local state when user context changes
    useEffect(() => {
        if (user) {
            setProfileData({
                firstName: user.firstName || '',
                lastName: user.lastName || '',
                businessName: user.businessName || '',
                phone: user.phone || '',
                webhookActive: user.webhookActive ?? true,
                profilePicture: user.profilePicture || ''
            });
        }
    }, [user]);

    const handleProfileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setProfileData({ ...profileData, [e.target.name]: e.target.value });
    };

    const handleToggleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setProfileData({ ...profileData, [e.target.name]: e.target.checked });
    };

    const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setPasswords({ ...passwords, [e.target.name]: e.target.value });
    };

    const handleSaveProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setMessage(null);

        try {
            const response = await api.put('/auth/profile', profileData);
            if (response.data.success) {
                updateUser(response.data.data);
                setMessage({ type: 'success', text: 'Profile updated successfully!' });
                setIsEditing(false);
            }
        } catch (error: any) {
            console.error('Update profile error:', error);
            setMessage({
                type: 'error',
                text: error.response?.data?.message || 'Failed to update profile'
            });
        } finally {
            setIsLoading(false);
            setTimeout(() => setMessage(null), 5000);
        }
    };

    const compressImageToDataUrl = (file: File): Promise<string> =>
        new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('Failed to read image file'));
            reader.onload = () => {
                const img = new Image();
                img.onerror = () => reject(new Error('Invalid image file'));
                img.onload = () => {
                    const maxSize = 320;
                    let { width, height } = img;
                    if (width > height && width > maxSize) {
                        height = Math.round((height * maxSize) / width);
                        width = maxSize;
                    } else if (height > maxSize) {
                        width = Math.round((width * maxSize) / height);
                        height = maxSize;
                    }
                    const canvas = document.createElement('canvas');
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    if (!ctx) {
                        resolve(reader.result as string);
                        return;
                    }
                    ctx.drawImage(img, 0, 0, width, height);
                    const outType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
                    resolve(canvas.toDataURL(outType, 0.85));
                };
                img.src = reader.result as string;
            };
            reader.readAsDataURL(file);
        });

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;

        const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
        if (!allowedTypes.includes(file.type.toLowerCase())) {
            setMessage({ type: 'error', text: 'Please select a JPEG, PNG, WebP, or GIF image.' });
            setTimeout(() => setMessage(null), 5000);
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            setMessage({ type: 'error', text: 'Image must be less than 5MB.' });
            setTimeout(() => setMessage(null), 5000);
            return;
        }

        setIsUploadingImage(true);
        setMessage(null);
        try {
            const compressedDataUrl = await compressImageToDataUrl(file);
            let finalUrl = compressedDataUrl;

            // Upload to storage if configured; fall back cleanly to compact data URL
            try {
                const uploadRes = await api.post('/kyc/upload', {
                    file: compressedDataUrl,
                    folder: 'avatars',
                });
                const uploadedUrl = uploadRes.data?.url || uploadRes.data?.data?.url;
                if (typeof uploadedUrl === 'string' && uploadedUrl.startsWith('http')) {
                    finalUrl = uploadedUrl;
                }
            } catch {
                // Keep compressedDataUrl fallback
            }

            const saveRes = await api.put('/auth/profile', { profilePicture: finalUrl });
            if (saveRes.data?.success && saveRes.data?.data) {
                setProfileData(prev => ({ ...prev, profilePicture: finalUrl }));
                updateUser(saveRes.data.data);
                setMessage({ type: 'success', text: 'Profile icon updated successfully!' });
            } else {
                throw new Error('Failed to save profile icon');
            }
        } catch (error: any) {
            console.error('Profile image upload error:', error);
            setMessage({
                type: 'error',
                text: error.response?.data?.message || error.message || 'Failed to update profile icon'
            });
        } finally {
            setIsUploadingImage(false);
            setTimeout(() => setMessage(null), 5000);
        }
    };

    const handleRemoveImage = async () => {
        setIsUploadingImage(true);
        setMessage(null);
        try {
            const saveRes = await api.put('/auth/profile', { profilePicture: '' });
            if (saveRes.data?.success && saveRes.data?.data) {
                setProfileData(prev => ({ ...prev, profilePicture: '' }));
                updateUser(saveRes.data.data);
                setMessage({ type: 'success', text: 'Profile icon removed.' });
            }
        } catch (error: any) {
            setMessage({
                type: 'error',
                text: error.response?.data?.message || 'Failed to remove profile icon'
            });
        } finally {
            setIsUploadingImage(false);
            setTimeout(() => setMessage(null), 5000);
        }
    };

    const handleUpdatePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (passwords.new !== passwords.confirm) {
            setMessage({ type: 'error', text: 'New passwords do not match' });
            return;
        }

        setIsLoading(true);
        try {
            await api.put('/auth/change-password', {
                currentPassword: passwords.current,
                newPassword: passwords.new
            });
            setMessage({ type: 'success', text: 'Password updated successfully!' });
            setPasswords({ current: '', new: '', confirm: '' });
        } catch (error: any) {
            setMessage({
                type: 'error',
                text: error.response?.data?.message || 'Failed to update password'
            });
        } finally {
            setIsLoading(false);
            setTimeout(() => setMessage(null), 5000);
        }
    };

    return (
        <div className="max-w-6xl mx-auto space-y-5 md:space-y-8 pb-10 animate-fade-in p-1 sm:p-2 md:p-4 min-w-0">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 md:p-6 rounded-2xl border border-gray-100 shadow-sm relative overflow-hidden">
                <div className="relative z-10">
                    <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight">Account Settings</h1>
                    <p className="text-sm text-gray-500 mt-1">Manage your personal info, business details, and security.</p>
                </div>
                <div className="absolute top-0 right-0 w-64 h-64 bg-primary-100/50 rounded-full blur-3xl opacity-50 -translate-y-1/2 translate-x-1/3"></div>

                <div className="flex p-1 bg-gray-100 rounded-xl self-start sm:self-center relative z-10">
                    <button
                        onClick={() => setActiveTab('general')}
                        className={`px-4 py-2 text-xs md:text-sm font-black rounded-lg transition-all uppercase tracking-widest ${activeTab === 'general' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'}`}
                    >
                        Profile
                    </button>
                    <button
                        onClick={() => setActiveTab('security')}
                        className={`px-4 py-2 text-xs md:text-sm font-black rounded-lg transition-all uppercase tracking-widest ${activeTab === 'security' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'}`}
                    >
                        Security
                    </button>
                </div>
            </div>

            {/* Feedback Message */}
            {message && (
                <div className={`p-4 rounded-xl flex items-start gap-3 animate-fade-in ${message.type === 'success' ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
                    <div className={`flex-shrink-0 mt-0.5 ${message.type === 'success' ? 'text-green-600' : 'text-red-600'}`}>
                        {message.type === 'success' ? <CheckCircle size={20} /> : <AlertCircle size={20} />}
                    </div>
                    <p className={`text-sm font-medium ${message.type === 'success' ? 'text-green-800' : 'text-red-800'}`}>
                        {message.text}
                    </p>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left Sidebar - Profile Summary & Verification */}
                <div className="space-y-6">
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                        <div className="h-24 bg-gradient-to-r from-primary-400 to-primary-600"></div>
                        <div className="px-6 pb-8 text-center relative">
                            <div className="relative w-24 h-24 bg-white rounded-full p-1 mx-auto -mt-12 mb-3 shadow-xl">
                                <div className="w-full h-full bg-primary-50 rounded-full flex items-center justify-center text-3xl font-black text-primary-600 uppercase overflow-hidden">
                                    {profileData.profilePicture ? (
                                        <img src={profileData.profilePicture} alt="Profile" className="w-full h-full object-cover" />
                                    ) : (
                                        user?.firstName?.charAt(0)
                                    )}
                                </div>
                                {isUploadingImage ? (
                                    <div className="absolute inset-1 flex items-center justify-center bg-black/40 rounded-full">
                                        <Loader2 size={24} className="animate-spin text-white" />
                                    </div>
                                ) : (
                                    <label
                                        title="Change profile icon"
                                        aria-label="Change profile icon"
                                        className="absolute bottom-0 right-0 bg-white p-2 rounded-full shadow-lg border border-gray-200 text-gray-600 hover:text-primary-600 hover:border-primary-300 transition-all transform hover:scale-110 cursor-pointer"
                                    >
                                        <Camera size={14} />
                                        <input
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp,image/gif"
                                            onChange={handleImageUpload}
                                            className="hidden"
                                        />
                                    </label>
                                )}
                            </div>
                            {profileData.profilePicture && !isUploadingImage && (
                                <button
                                    type="button"
                                    onClick={handleRemoveImage}
                                    className="text-xs font-semibold text-red-500 hover:text-red-600 hover:underline mb-3"
                                >
                                    Remove photo
                                </button>
                            )}
                            <h2 className="text-xl md:text-2xl font-black text-gray-900 tracking-tight">{user?.firstName} {user?.lastName}</h2>
                            <p className="text-sm text-gray-500 mb-6 font-medium">{user?.email}</p>
                            <div className="flex items-center justify-center gap-3">
                                <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest ${user?.kyc_tier === 't3' ? 'bg-amber-100 text-amber-700' : user?.kyc_tier === 't2' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-700'}`}>
                                    {user?.kyc_tier?.toUpperCase() || (user?.kycLevel === 1 ? 'T1' : user?.kycLevel === 2 ? 'T2' : user?.kycLevel === 3 ? 'T3' : 'T0')}
                                </span>
                                <span className="px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest bg-gray-100 text-gray-600">
                                    User
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Verification Status Card */}
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                        <div className="p-6">
                            <h3 className="text-xs font-black text-gray-400 mb-4 uppercase tracking-widest">Verification Status</h3>

                            {/* T1: Email verified, T2 not yet submitted */}
                            {(user?.kyc_tier === 't1' || (user?.kycLevel === 1 && !user?.bvn)) && !user?.bvn ? (
                                <div className="bg-green-50 rounded-xl p-4 border border-green-100">
                                    <div className="flex items-center gap-3 mb-3">
                                        <div className="bg-white p-2 rounded-lg text-green-600 shadow-sm">
                                            <CheckCircle size={20} />
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold text-green-900">Tier 1 Approved ✓</p>
                                            <p className="text-xs text-green-700">Submit Tier 2 details to unlock more</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => navigate('/dashboard/verification')}
                                        className="w-full py-2.5 bg-green-600 hover:bg-green-700 text-white text-xs font-bold rounded-lg transition-colors shadow-lg shadow-green-200 flex items-center justify-center gap-2"
                                    >
                                        Verify Tier 2 <ChevronRight size={14} />
                                    </button>
                                </div>
                            ) : (user?.kycLevel || 0) < 2 && user?.bvn ? (
                                <div className="bg-amber-50 rounded-xl p-4 border border-amber-100">
                                    <div className="flex items-center gap-3 mb-3">
                                        <div className="bg-white p-2 rounded-lg text-amber-600 shadow-sm">
                                            <ShieldAlert size={20} />
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold text-amber-900">T2 Under Review</p>
                                            <p className="text-xs text-amber-700">Compliance team reviewing docs</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => navigate('/dashboard/verification')}
                                        className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg transition-colors shadow-lg shadow-amber-200 flex items-center justify-center gap-2"
                                    >
                                        View Status <ChevronRight size={14} />
                                    </button>
                                </div>
                            ) : (user?.kycLevel === 2 && user?.kyc_status === 'pending') ? (
                                <div className="bg-primary-50 rounded-xl p-4 border border-primary-100">
                                    <div className="flex items-center gap-3 mb-3">
                                        <div className="bg-white p-2 rounded-lg text-primary-600 shadow-sm">
                                            <Loader2 size={20} className="animate-spin" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold text-primary-900">T2 In Review</p>
                                            <p className="text-xs text-primary-700">Verifying documents...</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => navigate('/dashboard/verification')}
                                        className="w-full py-2.5 bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold rounded-lg transition-colors shadow-lg shadow-primary-200 flex items-center justify-center gap-2"
                                    >
                                        View Status <ChevronRight size={14} />
                                    </button>
                                </div>
                            ) : (
                                <div className="bg-green-50 rounded-xl p-4 border border-green-100">
                                    <div className="flex items-center gap-3 mb-3">
                                        <div className="bg-white p-2 rounded-lg text-green-600 shadow-sm">
                                            <Award size={20} />
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold text-green-900">{user?.kyc_tier === 't3' ? 'Tier 3 Verified' : 'Tier 2 Verified'}</p>
                                            <p className="text-xs text-green-700">{user?.kyc_tier === 't3' ? 'Full Business Access' : 'Personal Verified'}</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => navigate('/dashboard/verification')}
                                        className="w-full py-2.5 bg-green-600 hover:bg-green-700 text-white text-xs font-bold rounded-lg transition-colors shadow-lg shadow-green-200 flex items-center justify-center gap-2"
                                    >
                                        Upgrade / View Details <ChevronRight size={14} />
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Quick Stats or Info */}
                    <div className="bg-white rounded-2xl p-6 md:p-8 border border-gray-100 shadow-sm">
                        <h3 className="text-[10px] md:text-xs font-black text-gray-400 mb-6 uppercase tracking-widest">Account Info</h3>
                        <div className="space-y-5">
                            <div className="flex justify-between items-center text-sm">
                                <span className="text-gray-500 font-medium">Member Since</span>
                                <span className="font-black text-gray-900">Jan 2024</span>
                            </div>
                            <div className="flex justify-between items-center text-sm">
                                <span className="text-gray-500 font-medium">Last Login</span>
                                <span className="font-black text-gray-900">Today, 10:23 AM</span>
                            </div>
                            <div className="flex justify-between items-center text-sm">
                                <span className="text-gray-500 font-medium">Status</span>
                                <span className={`font-black uppercase text-[10px] tracking-widest px-2 py-0.5 rounded-md ${user?.status === 'active' ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
                                    {user?.status || 'Unknown'}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Content - Forms */}
                <div className="lg:col-span-2">
                    {activeTab === 'general' ? (
                        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                            <div className="p-5 md:p-6 border-b border-gray-100 bg-gray-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div>
                                    <h3 className="text-base md:text-lg font-black text-gray-900">Personal Information</h3>
                                    <p className="text-[10px] md:text-xs text-gray-500 mt-0.5">Update your personal details and business info.</p>
                                </div>
                                <button
                                    onClick={() => setIsEditing(!isEditing)}
                                    className={`w-full sm:w-auto px-6 py-2.5 rounded-xl text-xs md:text-sm font-black transition-all uppercase tracking-widest ${isEditing ? 'bg-gray-100 text-gray-700 hover:bg-gray-200' : 'bg-primary-600 text-white hover:bg-primary-700 shadow-lg shadow-primary-200'}`}
                                >
                                    {isEditing ? 'Cancel' : 'Edit Profile'}
                                </button>
                            </div>
                            <div className="p-5 md:p-8">
                                <form onSubmit={handleSaveProfile} className="space-y-6">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div>
                                            <label className="text-[10px] md:text-xs uppercase tracking-widest text-gray-500 font-black mb-2.5 block">First Name</label>
                                            <div className="relative group">
                                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                                    <User className="h-5 w-5 text-gray-400 group-focus-within:text-primary-600 transition-colors" />
                                                </div>
                                                <input
                                                    type="text"
                                                    name="firstName"
                                                    value={profileData.firstName}
                                                    onChange={handleProfileChange}
                                                    disabled={!isEditing}
                                                    className="w-full pl-11 pr-4 py-3.5 bg-gray-50 border-2 border-gray-100 rounded-xl md:rounded-2xl text-sm md:text-base font-bold text-gray-900 focus:outline-none focus:border-primary-500 transition-all disabled:opacity-70 disabled:cursor-not-allowed"
                                                />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="text-[10px] md:text-xs uppercase tracking-widest text-gray-500 font-black mb-2.5 block">Last Name</label>
                                            <div className="relative group">
                                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                                    <User className="h-5 w-5 text-gray-400 group-focus-within:text-primary-600 transition-colors" />
                                                </div>
                                                <input
                                                    type="text"
                                                    name="lastName"
                                                    value={profileData.lastName}
                                                    onChange={handleProfileChange}
                                                    disabled={!isEditing}
                                                    className="w-full pl-11 pr-4 py-3.5 bg-gray-50 border-2 border-gray-100 rounded-xl md:rounded-2xl text-sm md:text-base font-bold text-gray-900 focus:outline-none focus:border-primary-500 transition-all disabled:opacity-70 disabled:cursor-not-allowed"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="text-[10px] md:text-xs uppercase tracking-widest text-gray-500 font-black mb-2.5 block">Business Name</label>
                                        <div className="relative group">
                                            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                                <Briefcase className="h-5 w-5 text-gray-400 group-focus-within:text-primary-600 transition-colors" />
                                            </div>
                                            <input
                                                type="text"
                                                name="businessName"
                                                value={profileData.businessName}
                                                onChange={handleProfileChange}
                                                placeholder="Enter your business name"
                                                disabled={!isEditing}
                                                className="w-full pl-11 pr-4 py-3.5 bg-gray-50 border-2 border-gray-100 rounded-xl md:rounded-2xl text-sm md:text-base font-bold text-gray-900 focus:outline-none focus:border-primary-500 transition-all disabled:opacity-70 disabled:cursor-not-allowed"
                                            />
                                        </div>
                                        <p className="text-[10px] text-gray-400 mt-2 font-medium">This name will appear on your invoices and transactions.</p>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div>
                                            <label className="text-[10px] md:text-xs uppercase tracking-widest text-gray-500 font-black mb-2.5 block">Email Address</label>
                                            <div className="relative">
                                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                                    <Mail className="h-5 w-5 text-gray-400" />
                                                </div>
                                                <input
                                                    type="email"
                                                    value={user?.email || ''}
                                                    disabled
                                                    className="w-full pl-11 pr-4 py-3.5 bg-gray-100 border-2 border-gray-100 rounded-xl md:rounded-2xl text-sm md:text-base font-bold text-gray-500 cursor-not-allowed"
                                                />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="text-[10px] md:text-xs uppercase tracking-widest text-gray-500 font-black mb-2.5 block">Phone Number</label>
                                            <div className="relative group">
                                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                                    <Phone className="h-5 w-5 text-gray-400 group-focus-within:text-primary-600 transition-colors" />
                                                </div>
                                                <input
                                                    type="tel"
                                                    name="phone"
                                                    value={profileData.phone}
                                                    onChange={handleProfileChange}
                                                    disabled={!isEditing}
                                                    className="w-full pl-11 pr-4 py-3.5 bg-gray-50 border-2 border-gray-100 rounded-xl md:rounded-2xl text-sm md:text-base font-bold text-gray-900 focus:outline-none focus:border-primary-500 transition-all disabled:opacity-70 disabled:cursor-not-allowed"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div>
                                        <div className="flex items-center justify-between p-4 bg-gray-50 border border-gray-100 rounded-xl md:rounded-2xl">
                                            <div>
                                                <h4 className="text-sm font-bold text-gray-900">Webhook Notifications</h4>
                                                <p className="text-[10px] md:text-xs text-gray-500 mt-1">Receive webhook notifications when a transaction is successful.</p>
                                            </div>
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input 
                                                    type="checkbox" 
                                                    name="webhookActive" 
                                                    checked={profileData.webhookActive} 
                                                    onChange={handleToggleChange} 
                                                    disabled={!isEditing}
                                                    className="sr-only peer" 
                                                />
                                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed"></div>
                                            </label>
                                        </div>
                                    </div>

                                    {isEditing && (
                                        <div className="pt-6 flex justify-end border-t border-gray-100 mt-8">
                                            <button
                                                type="submit"
                                                disabled={isLoading}
                                                className="w-full sm:w-auto px-8 py-4 bg-primary-600 hover:bg-primary-700 text-white rounded-xl md:rounded-2xl font-black text-sm transition-all shadow-xl shadow-primary-200 flex items-center justify-center gap-3 transform hover:-translate-y-1 active:translate-y-0"
                                            >
                                                {isLoading ? (
                                                    <Loader2 size={20} className="animate-spin" />
                                                ) : (
                                                    <CheckCircle size={20} />
                                                )}
                                                Save Profile Changes
                                            </button>
                                        </div>
                                    )}
                                </form>
                            </div>
                        </div>
                    ) : (
                        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                            <div className="p-5 md:p-6 border-b border-gray-100 bg-gray-50/50">
                                <h3 className="text-base md:text-lg font-black text-gray-900">Security Settings</h3>
                                <p className="text-[10px] md:text-xs text-gray-500 mt-0.5">Update your password and secure your account.</p>
                            </div>
                            <div className="p-5 md:p-8">
                                <form onSubmit={handleUpdatePassword} className="space-y-6 max-w-lg">
                                    <div>
                                        <label className="text-[10px] md:text-xs uppercase tracking-widest text-gray-500 font-black mb-2.5 block">Current Password</label>
                                        <div className="relative group">
                                            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                                <Lock className="h-5 w-5 text-gray-400 group-focus-within:text-primary-600 transition-colors" />
                                            </div>
                                            <input
                                                type="password"
                                                name="current"
                                                value={passwords.current}
                                                onChange={handlePasswordChange}
                                                className="w-full pl-11 pr-4 py-3.5 bg-gray-50 border-2 border-gray-100 rounded-xl md:rounded-2xl text-sm md:text-base font-bold text-gray-900 focus:outline-none focus:border-primary-500 transition-all"
                                                placeholder="Enter current password"
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div>
                                            <label className="text-[10px] md:text-xs uppercase tracking-widest text-gray-500 font-black mb-2.5 block">New Password</label>
                                            <div className="relative group">
                                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                                    <Shield className="h-5 w-5 text-gray-400 group-focus-within:text-primary-600 transition-colors" />
                                                </div>
                                                <input
                                                    type="password"
                                                    name="new"
                                                    value={passwords.new}
                                                    onChange={handlePasswordChange}
                                                    className="w-full pl-11 pr-4 py-3.5 bg-gray-50 border-2 border-gray-100 rounded-xl md:rounded-2xl text-sm md:text-base font-bold text-gray-900 focus:outline-none focus:border-primary-500 transition-all"
                                                    placeholder="New password"
                                                />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="text-[10px] md:text-xs uppercase tracking-widest text-gray-500 font-black mb-2.5 block">Confirm Password</label>
                                            <div className="relative group">
                                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                                    <Shield className="h-5 w-5 text-gray-400 group-focus-within:text-primary-600 transition-colors" />
                                                </div>
                                                <input
                                                    type="password"
                                                    name="confirm"
                                                    value={passwords.confirm}
                                                    onChange={handlePasswordChange}
                                                    className="w-full pl-11 pr-4 py-3.5 bg-gray-50 border-2 border-gray-100 rounded-xl md:rounded-2xl text-sm md:text-base font-bold text-gray-900 focus:outline-none focus:border-primary-500 transition-all"
                                                    placeholder="Confirm new password"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="pt-6">
                                        <button
                                            type="submit"
                                            disabled={isLoading}
                                            className="w-full sm:w-auto px-8 py-4 bg-primary-600 hover:bg-primary-700 text-white rounded-xl md:rounded-2xl font-black text-sm transition-all shadow-xl shadow-primary-200 flex items-center justify-center gap-3 transform hover:-translate-y-1 active:translate-y-0"
                                        >
                                            {isLoading ? (
                                                <Loader2 size={20} className="animate-spin" />
                                            ) : (
                                                <Shield size={20} />
                                            )}
                                            Update Password
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
