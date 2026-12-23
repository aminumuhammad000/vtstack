'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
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

export const AdminAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<AdminUser | null>(null);
    const [loading, setLoading] = useState(true);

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
            if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
                setUser(null);
                if (typeof window !== 'undefined') {
                    localStorage.removeItem('authUser');
                    localStorage.removeItem('admin_user');
                    const isAdminPage = window.location.pathname.startsWith('/admin') &&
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
