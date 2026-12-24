'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';

export interface User {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    phone: string;
    kycLevel: number;
    kyc_status: 'pending' | 'verified' | 'rejected';
    kyc_tier: 't1' | 't2' | 't3' | 'none';
    status: string;
    role: 'user' | 'admin';
    fullName?: string;
    webhookActive?: boolean;
    profilePicture?: string;

    // KYC Fields
    state?: string;
    lga?: string;
    address?: string;
    identityType?: string;
    nin?: string;
    bvn?: string;
    idCardPath?: string;
    selfiePath?: string;
    utilityBillPath?: string;

    // Business Fields
    businessName?: string;
    businessAddress?: string;
    businessPhone?: string;
    rcNumber?: string;
    cacDocumentPath?: string;
    isPayoutEnabled?: boolean;
    payoutRequestStatus?: 'none' | 'pending' | 'approved' | 'rejected';
    payoutRequestReason?: string;
    payoutIpWhitelist?: string[];
    webhookUrl?: string;
    transactionPinSet?: boolean;
}

interface AuthContextType {
    user: User | null;
    token: string | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    login: (_token: string | null, user: User) => void;
    logout: () => void;
    updateUser: (user: User) => void;
    refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        if (typeof window !== 'undefined') {
            // Purge any legacy JS-stored JWT tokens
            localStorage.removeItem('token');

            const cachedUser = localStorage.getItem('user');
            if (cachedUser) {
                try {
                    setUser(JSON.parse(cachedUser));
                } catch {
                    localStorage.removeItem('user');
                }
            }

            void refreshUser().finally(() => setIsLoading(false));
        } else {
            setIsLoading(false);
        }
    }, []);

    const login = (_newToken: string | null, newUser: User) => {
        // JWT is stored exclusively in HttpOnly cookies set by the server
        if (typeof window !== 'undefined') {
            localStorage.removeItem('token');
            localStorage.setItem('user', JSON.stringify(newUser));
        }
        setUser(newUser);
    };

    const logout = () => {
        if (typeof window !== 'undefined') {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            void axios.post('/api/auth/logout', {}, { withCredentials: true }).catch(() => {});
        }
        setUser(null);
    };

    const updateUser = (updatedUser: User) => {
        if (typeof window !== 'undefined') {
            try {
                localStorage.setItem('user', JSON.stringify(updatedUser));
            } catch {
                // Ignore storage quota errors; backend DB remains source of truth
            }
        }
        setUser(updatedUser);
    };

    const refreshUser = async () => {
        try {
            const response = await axios.get('/api/auth/profile', {
                withCredentials: true,
            });
            if (response.data && response.data.success && response.data.data) {
                updateUser(response.data.data);
            }
        } catch (error) {
            if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
                if (typeof window !== 'undefined') {
                    localStorage.removeItem('user');
                }
                setUser(null);
                return;
            }
            console.warn('Failed to refresh user profile in background:', error);
        }
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                token: null,
                isAuthenticated: !!user,
                isLoading,
                login,
                logout,
                updateUser,
                refreshUser,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

export default AuthContext;
