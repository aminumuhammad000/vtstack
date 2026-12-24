'use client';

import React from 'react';
import Link from 'next/link';

export const AuthLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    return (
        <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-primary-100 flex items-center justify-center p-4">
            <div className="w-full max-w-md">
                {/* Brand Section */}
                <div className="text-center mb-1">
                    <Link href="/" aria-label="VTStack home" className="inline-block mb-6">
                        <img src="/logo.png" alt="VTStack" className="h-20 mx-auto object-contain drop-shadow-sm transition-opacity hover:opacity-90" />
                    </Link>
                </div>

                {/* Auth Content */}
                {children}

                {/* Footer */}
                <div className="mt-8 text-center space-y-2">
                    <p className="text-xs text-gray-400 font-medium">
                        © {new Date().getFullYear()} VTStack. Protected by enterprise-grade security.
                    </p>
                    <div className="flex items-center justify-center gap-4 text-[10px] text-gray-400 uppercase tracking-widest font-semibold">
                        <Link href="/privacy" className="hover:text-primary-600 transition-colors">Privacy</Link>
                        <span>•</span>
                        <Link href="/terms" className="hover:text-primary-600 transition-colors">Terms</Link>
                        <span>•</span>
                        <Link href="/contact" className="hover:text-primary-600 transition-colors">Help</Link>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AuthLayout;
