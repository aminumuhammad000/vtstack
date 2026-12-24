'use client';

import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '../context/AuthContext';
import { AdminAuthProvider } from '../contexts/AdminAuthContext';

export const Providers: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [queryClient] = useState(() => new QueryClient({
        defaultOptions: {
            queries: {
                refetchOnWindowFocus: false,
                retry: 1,
            },
        },
    }));

    return (
        <QueryClientProvider client={queryClient}>
            <AuthProvider>
                <AdminAuthProvider>
                    <Toaster
                        position="top-right"
                        containerStyle={{ zIndex: 9999 }}
                        toastOptions={{
                            duration: 4000,
                            style: {
                                borderRadius: '12px',
                                background: '#111827',
                                color: '#fff',
                                fontSize: '13px',
                                fontWeight: 600,
                                padding: '12px 16px',
                                boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.2)',
                            },
                            success: {
                                style: {
                                    background: '#065f46',
                                    color: '#ecfdf5',
                                },
                                iconTheme: {
                                    primary: '#34d399',
                                    secondary: '#065f46',
                                },
                            },
                            error: {
                                style: {
                                    background: '#991b1b',
                                    color: '#fef2f2',
                                },
                                iconTheme: {
                                    primary: '#f87171',
                                    secondary: '#991b1b',
                                },
                            },
                        }}
                    />
                    {children}
                </AdminAuthProvider>
            </AuthProvider>
        </QueryClientProvider>
    );
};

export default Providers;
