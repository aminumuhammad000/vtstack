'use client';

import React, { useState } from 'react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

export const DashboardLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isDesktopOpen, setIsDesktopOpen] = useState(true);

    return (
        <div className="flex h-screen bg-[#F9FAFB] overflow-hidden">
            <Sidebar
                isMobileOpen={isMobileMenuOpen}
                setIsMobileOpen={setIsMobileMenuOpen}
                isDesktopOpen={isDesktopOpen}
                setIsDesktopOpen={setIsDesktopOpen}
            />
            <div
                className={`flex-1 flex flex-col min-w-0 overflow-hidden transition-all duration-300 ease-in-out ${isDesktopOpen ? 'lg:ml-64' : 'lg:ml-20'}`}
            >
                <Topbar onMenuClick={() => setIsMobileMenuOpen(true)} />
                <main className="flex-1 overflow-y-auto overflow-x-hidden min-w-0 p-3 sm:p-5 lg:p-8 scroll-smooth">
                    <div className="max-w-[1600px] mx-auto min-w-0">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
};

export default DashboardLayout;
