'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';
import { Bell, ChevronDown, LogOut, Settings, User } from 'lucide-react';

interface TopbarProps {
    onMenuClick: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({ onMenuClick }) => {
    const { user, logout } = useAuth();
    const router = useRouter();
    const pathname = usePathname();
    const [showDropdown, setShowDropdown] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const [avatarFailed, setAvatarFailed] = useState(false);
    const isNotificationsPage = pathname === '/app/notifications';

    useEffect(() => {
        setAvatarFailed(false);
    }, [user?.profilePicture]);

    useEffect(() => {
        let isMounted = true;
        const fetchUnread = async () => {
            try {
                const res = await api.get('/notifications');
                if (isMounted && res.data?.success) {
                    setUnreadCount(res.data.unreadCount ?? 0);
                }
            } catch (e) {
                // silent
            }
        };
        fetchUnread();

        const handleUpdated = (event: Event) => {
            const custom = event as CustomEvent<{ unreadCount?: number }>;
            if (typeof custom.detail?.unreadCount === 'number') {
                setUnreadCount(custom.detail.unreadCount);
            } else {
                fetchUnread();
            }
        };
        window.addEventListener('notifications:updated', handleUpdated);
        return () => {
            isMounted = false;
            window.removeEventListener('notifications:updated', handleUpdated);
        };
    }, [pathname]);

    const handleLogout = () => {
        logout();
        router.push('/login');
    };

    const getInitials = () => {
        if (!user) return 'U';
        return `${user.firstName?.charAt(0) || ''}${user.lastName?.charAt(0) || ''}`.toUpperCase();
    };

    return (
        <header className="w-full h-16 lg:h-20 bg-gray-50 flex items-center justify-between px-4 lg:px-8 sticky top-0 z-30">
            {/* Left Section - Mobile Menu */}
            <div className="flex items-center gap-3 lg:gap-4 flex-1">
                {/* Mobile Menu Button */}
                <button
                    onClick={onMenuClick}
                    className="lg:hidden p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-50 rounded-lg transition-all duration-200"
                    aria-label="Open mobile menu"
                >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                    </svg>
                </button>
            </div>

            {/* Right Section - User Menu */}
            <div className="flex items-center gap-3 lg:gap-5">
                {/* Notifications Icon */}
                <Link 
                    href="/app/notifications"
                    className="relative p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-all duration-200"
                    aria-label="Notifications"
                >
                    <Bell size={20} />
                    {unreadCount > 0 && !isNotificationsPage && (
                        <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 bg-red-500 text-white text-[10px] font-bold rounded-full border-2 border-white flex items-center justify-center animate-pulse">
                            {unreadCount > 9 ? '9+' : unreadCount}
                        </span>
                    )}
                </Link>

                {/* User Profile Dropdown */}
                <div className="relative">
                    <button
                        onClick={() => setShowDropdown(!showDropdown)}
                        className="flex items-center gap-2 lg:gap-3 pl-2 py-1 hover:bg-gray-50 rounded-full transition-all duration-200"
                        aria-label="User profile menu"
                    >
                        {/* Avatar */}
                        <div className="w-8 h-8 lg:w-9 lg:h-9 bg-gray-100 rounded-full flex items-center justify-center overflow-hidden border border-gray-200">
                            {user?.profilePicture && !avatarFailed ? (
                                <img
                                    src={user.profilePicture}
                                    alt="Profile"
                                    className="w-full h-full object-cover"
                                    onError={() => setAvatarFailed(true)}
                                />
                            ) : (
                                <div className="w-full h-full bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center text-white font-bold text-xs lg:text-sm">
                                    {getInitials()}
                                </div>
                            )}
                        </div>

                        <ChevronDown
                            size={14}
                            className={`text-gray-400 transition-transform hidden md:block ${showDropdown ? 'rotate-180' : ''}`}
                        />
                    </button>

                    {/* Dropdown Menu */}
                    {showDropdown && (
                        <>
                            {/* Mobile Overlay */}
                            <div className="fixed inset-0 z-40 md:hidden" onClick={() => setShowDropdown(false)} />

                            <div className="absolute right-0 mt-2 w-48 bg-white border border-gray-100 rounded-xl shadow-xl z-50 py-1 animate-fade-in-down overflow-hidden">
                                <div className="px-4 py-3 border-b border-gray-50">
                                    <p className="text-sm font-bold text-gray-900 truncate">{user?.firstName} {user?.lastName}</p>
                                    <p className="text-xs text-gray-500 truncate">{user?.email}</p>
                                </div>
                                <Link
                                    href="/app/profile"
                                    className="flex items-center gap-2 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 hover:text-primary-600 transition-colors"
                                    onClick={() => setShowDropdown(false)}
                                >
                                    <User size={16} />
                                    Profile
                                </Link>
                                <Link
                                    href="/app/notifications"
                                    className="flex items-center justify-between px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 hover:text-primary-600 transition-colors"
                                    onClick={() => setShowDropdown(false)}
                                >
                                    <div className="flex items-center gap-2">
                                        <Bell size={16} />
                                        Notifications
                                    </div>
                                    {unreadCount > 0 && !isNotificationsPage && (
                                        <span className="px-1.5 py-0.5 text-[10px] bg-red-100 text-red-600 font-bold rounded-full">
                                            {unreadCount}
                                        </span>
                                    )}
                                </Link>
                                <Link
                                    href="/app/settings"
                                    className="flex items-center gap-2 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 hover:text-primary-600 transition-colors"
                                    onClick={() => setShowDropdown(false)}
                                >
                                    <Settings size={16} />
                                    Settings
                                </Link>
                                <hr className="my-1 border-gray-50" />
                                <button
                                    onClick={handleLogout}
                                    className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2 transition-colors"
                                >
                                    <LogOut size={16} />
                                    Logout
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </header>
    );
};

export default Topbar;
