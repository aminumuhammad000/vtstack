'use client';

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import axios from 'axios';

export interface AdminUser {
    _id: string;
    id?: string;
    email: string;
    firstName?: string;
    lastName?: string;
    first_name?: string;
    last_name?: string;
    role: string;
    status: string;
}

interface AdminAuthContextType {
    user: AdminUser | null;
    token: string | null;
    isAuthenticated: boolean;
    login: (_token: string | null, user: AdminUser) => void;
    logout: () => void;
    refreshUser: () => Promise<void>;
    loading: boolean;
}

const AdminAuthContext = createContext<AdminAuthContextType | undefined>(undefined);

const ACTIVE_REFRESH_INTERVAL_MS = 5 * 60 * 1000; // Refresh cookie every 5 min while tab is active
const RECENT_ACTIVITY_WINDOW_MS = 15 * 60 * 1000; // Consider tab active if interacted within 15 min

export const AdminAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<AdminUser | null>(null);
    const [loading, setLoading] = useState(true);
    const lastActivityRef = useRef<number>(Date.now());

    useEffect(() => {
        if (typeof window !== 'undefined') {
            // Purge any legacy JS-stored admin JWT tokens
            localStorage.removeItem('authToken');
            localStorage.removeItem('admin_token');

            const storedUser = localStorage.getItem('authUser') || localStorage.getItem('admin_user');
            if (storedUser && storedUser !== 'undefined') {
                try {
                    setUser(JSON.parse(storedUser));
                } catch {
                    localStorage.removeItem('authUser');
                    localStorage.removeItem('admin_user');
                }
            }

            void refreshUser().finally(() => setLoading(false));
        } else {
            setLoading(false);
        }
    }, []);

    // Keep the admin session alive continuously while the user is active in the visible tab
    useEffect(() => {
        if (typeof window === 'undefined' || !user) return;

        const markActive = () => {
            lastActivityRef.current = Date.now();
        };

        const refreshSession = async () => {
            if (document.visibilityState !== 'visible') return;
            if (Date.now() - lastActivityRef.current > RECENT_ACTIVITY_WINDOW_MS) return;

            try {
                const res = await axios.post('/api/admin/refresh', {}, { withCredentials: true });
                if (res.data?.success && res.data?.data?.user) {
                    setUser(res.data.data.user);
                    localStorage.setItem('authUser', JSON.stringify(res.data.data.user));
                }
            } catch (error) {
                if (axios.isAxiosError(error) && error.response?.status === 401) {
                    setUser(null);
                    localStorage.removeItem('authUser');
                    localStorage.removeItem('admin_user');
                    const isAdminPage =
                        window.location.pathname.startsWith('/admin') &&
                        window.location.pathname !== '/admin/login';
                    if (isAdminPage) {
                        window.location.replace('/admin/login');
                    }
                }
                // Ignore transient network / 5xx errors so active sessions aren't dropped
            }
        };

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                markActive();
                void refreshSession();
            }
        };

        const events: Array<keyof WindowEventMap> = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
        events.forEach(evt => window.addEventListener(evt, markActive, { passive: true }));
        document.addEventListener('visibilitychange', handleVisibilityChange);

        const intervalId = window.setInterval(() => {
            void refreshSession();
        }, ACTIVE_REFRESH_INTERVAL_MS);

        return () => {
            events.forEach(evt => window.removeEventListener(evt, markActive));
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.clearInterval(intervalId);
        };
    }, [user?.id]);

    const refreshUser = async () => {
        try {
            const response = await axios.get('/api/admin/profile', {
                withCredentials: true,
            });
            if (response.data && response.data.success && response.data.data) {
                const newUser = response.data.data;
                setUser(newUser);
                if (typeof window !== 'undefined') {
                    localStorage.setItem('authUser', JSON.stringify(newUser));
                }
            }
        } catch (error) {
            // Only log out on an explicit 401 from /api/admin/profile (never 403/5xx/network hiccups)
            if (axios.isAxiosError(error) && error.response?.status === 401) {
                setUser(null);
                if (typeof window !== 'undefined') {
                    localStorage.removeItem('authUser');
                    localStorage.removeItem('admin_user');
                    const isAdminPage =
                        window.location.pathname.startsWith('/admin') &&
                        window.location.pathname !== '/admin/login';
                    if (isAdminPage) {
                        window.location.replace('/admin/login');
                    }
                }
                return;
            }
            console.error('Failed to refresh admin user:', error);
        }
    };

    const login = (_newToken: string | null, newUser: AdminUser) => {
        // Admin JWT is stored exclusively in HttpOnly cookies set by the server
        lastActivityRef.current = Date.now();
        setUser(newUser);
        if (typeof window !== 'undefined') {
            localStorage.removeItem('authToken');
            localStorage.removeItem('admin_token');
            localStorage.setItem('authUser', JSON.stringify(newUser));
        }
    };

    const logout = () => {
        setUser(null);
        if (typeof window !== 'undefined') {
            localStorage.removeItem('authToken');
            localStorage.removeItem('admin_token');
            localStorage.removeItem('authUser');
            localStorage.removeItem('admin_user');
            void axios.post('/api/admin/logout', {}, { withCredentials: true }).catch(() => {});
        }
    };

    return (
        <AdminAuthContext.Provider value={{ user, token: null, isAuthenticated: !!user, login, logout, refreshUser, loading }}>
            {children}
        </AdminAuthContext.Provider>
    );
};

export const useAdminAuth = () => {
    const context = useContext(AdminAuthContext);
    if (context === undefined) {
        throw new Error('useAdminAuth must be used within an AdminAuthProvider');
    }
    return context;
};

export const useAuth = useAdminAuth;
export default AdminAuthContext;
