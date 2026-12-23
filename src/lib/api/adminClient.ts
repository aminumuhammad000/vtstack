import axios from 'axios';

const api = axios.create({
    baseURL: process.env.NEXT_PUBLIC_API_URL || '/api',
    headers: {
        'Content-Type': 'application/json',
    },
});

api.interceptors.request.use((config) => {
    if (typeof window !== 'undefined') {
        const token = localStorage.getItem('authToken');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
    }
    return config;
});

let isRedirectingAfterSessionExpiry = false;

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (typeof window !== 'undefined' && (error.response?.status === 401 || error.response?.status === 403)) {
            const requestUrl = error.config?.url || '';
            const isLoginRequest = requestUrl.includes('/admin/login');
            const isAdminPage = window.location.pathname.startsWith('/admin') &&
                window.location.pathname !== '/admin/login';

            if (!isLoginRequest && isAdminPage && !isRedirectingAfterSessionExpiry) {
                isRedirectingAfterSessionExpiry = true;
                const storedToken = localStorage.getItem('authToken') || localStorage.getItem('admin_token') || '';
                let sessionExpired = false;
                try {
                    const payload = storedToken.split('.')[1];
                    if (payload) {
                        const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
                        const decoded = JSON.parse(window.atob(normalized));
                        sessionExpired = typeof decoded.exp === 'number' && decoded.exp * 1000 <= Date.now();
                    }
                } catch {
                    // The server's 401/403 response remains the source of truth.
                }
                localStorage.removeItem('authToken');
                localStorage.removeItem('admin_token');
                localStorage.removeItem('authUser');
                localStorage.removeItem('admin_user');
                document.cookie = 'authToken=; path=/; max-age=0; SameSite=Lax';
                document.cookie = 'admin_token=; path=/; max-age=0; SameSite=Lax';
                window.alert(sessionExpired
                    ? 'Your admin session has expired. Please log in again.'
                    : 'Your admin session is no longer valid. Please log in again.');
                window.location.assign('/admin/login');
            }
        }
        return Promise.reject(error);
    }
);

export interface ApiResponse<T = any> {
    success: boolean;
    message?: string;
    data?: T;
}

export interface Tenant {
    _id: string;
    id?: string;
    email: string;
    firstName: string;
    lastName: string;
    phone: string;
    businessName?: string;
    nin?: string;
    bvn?: string;
    idCardPath?: string;
    selfiePath?: string;
    utilityBillPath?: string;
    cacDocumentPath?: string;
    kycLevel: number;
    kyc_status: 'pending' | 'verified' | 'rejected';
    kyc_tier: 't1' | 't2' | 't3' | 'none';
    status: 'active' | 'inactive' | 'suspended';
    state?: string;
    lga?: string;
    webhookUrl?: string;
    isPayoutEnabled?: boolean;
    settlementEnabled?: boolean;
    payoutRequestStatus?: 'none' | 'pending' | 'approved' | 'rejected';
    payoutRequestReason?: string;
    payoutIpWhitelist?: string[];
    createdAt: string;
    updatedAt: string;
}

export interface Wallet {
    _id: string;
    userId: string;
    balance: number;
    clearedBalance: number;
    lockedBalance: number;
    currency: string;
}

export interface TenantDetail {
    user: Tenant;
    wallet?: Wallet;
    stats?: {
        totalTransactionAmount: number;
        totalTransactionCount: number;
    };
    virtualAccounts?: any[];
}

export interface Admin {
    _id: string;
    id?: string;
    email: string;
    firstName: string;
    lastName: string;
    phone: string;
    status: 'active' | 'inactive' | 'suspended';
    role: string;
    createdAt: string;
    updatedAt: string;
}

export const adminApi = {
    getAllTenants: async (): Promise<Tenant[]> => {
        const response = await api.get<ApiResponse<Tenant[]>>('/admin/tenants');
        return response.data.data || [];
    },
    getAllAdmins: async (): Promise<Admin[]> => {
        const response = await api.get<ApiResponse<Admin[]>>('/admin/admins');
        return response.data.data || [];
    },
    createAdmin: async (data: any): Promise<Admin> => {
        const response = await api.post<ApiResponse<Admin>>('/admin/admins', data);
        return response.data.data!;
    },
    getAdminById: async (id: string): Promise<Admin> => {
        const response = await api.get<ApiResponse<Admin>>(`/admin/admins/${id}`);
        return response.data.data!;
    },
    updateAdmin: async (id: string, data: any): Promise<Admin> => {
        const response = await api.put<ApiResponse<Admin>>(`/admin/admins/${id}`, data);
        return response.data.data!;
    },
    deleteAdmin: async (id: string): Promise<void> => {
        await api.delete(`/admin/admins/${id}`);
    },
    triggerBackup: async (): Promise<any> => {
        const response = await api.post<ApiResponse<any>>('/admin/backup');
        return response.data;
    },
    getTenantById: async (id: string): Promise<TenantDetail> => {
        const response = await api.get<ApiResponse<TenantDetail>>(`/admin/tenants/${id}`);
        return response.data.data!;
    },
    updateTenantStatus: async (id: string, status: string): Promise<void> => {
        await api.patch(`/admin/tenants/${id}/status`, { status });
    },
    updateTenantEmail: async (id: string, email: string): Promise<void> => {
        await api.patch(`/admin/tenants/${id}/email`, { email });
    },
    deleteTenant: async (id: string): Promise<void> => {
        await api.delete(`/admin/tenants/${id}`);
    },
    updateTenantKycStatus: async (id: string, status: 'pending' | 'verified' | 'rejected'): Promise<void> => {
        await api.patch(`/admin/tenants/${id}/kyc`, { status });
    },
    approvePayoutRequest: async (id: string): Promise<void> => {
        await api.post(`/admin/payout/approve/${id}`);
    },
    rejectPayoutRequest: async (id: string, reason: string): Promise<void> => {
        await api.post(`/admin/payout/reject/${id}`, { reason });
    },
    impersonateTenant: async (id: string): Promise<any> => {
        const response = await api.post<ApiResponse<any>>(`/admin/tenants/${id}/impersonate`);
        return response.data.data;
    },
    toggleTenantSettlement: async (id: string, enabled: boolean): Promise<void> => {
        await api.patch(`/admin/tenants/${id}/settlement`, { enabled });
    },
    fundTenantWallet: async (id: string, amount: number, securityOtp: string, reason?: string): Promise<any> => {
        const response = await api.post<ApiResponse<any>>(`/admin/tenants/${id}/fund`, { amount, reason, securityOtp });
        return response.data;
    },
    adjustTenantWallet: async (id: string, data: { amount: number; type: 'credit' | 'debit'; narration: string; securityPassword?: string; securityOtp: string }): Promise<any> => {
        const response = await api.post<ApiResponse<any>>(`/admin/tenants/${id}/adjust-wallet`, data);
        return response.data;
    },
    requestAdjustmentOtp: async (context?: { type?: 'credit' | 'debit'; amount?: number; tenantEmail?: string }): Promise<any> => {
        const response = await api.post<ApiResponse<any>>('/admin/tenants/request-adjustment-otp', context || {});
        return response.data;
    },
    getAllVirtualAccounts: async (): Promise<any[]> => {
        const response = await api.get<ApiResponse<any[]>>('/admin/virtual-accounts');
        return response.data.data || [];
    },
    getVirtualAccountById: async (id: string): Promise<any> => {
        const response = await api.get<ApiResponse<any>>(`/admin/virtual-accounts/${id}`);
        return response.data.data;
    },
    updateVirtualAccountStatus: async (id: string, status: 'active' | 'frozen'): Promise<void> => {
        await api.patch(`/admin/virtual-accounts/${id}/status`, { status });
    },
    getStats: async (params?: any): Promise<any> => {
        const response = await api.get<ApiResponse<any>>('/admin/stats', { params });
        return response.data.data;
    },
    getTransactions: async (params?: any): Promise<any> => {
        const response = await api.get<ApiResponse<any>>('/admin/transactions', { params });
        return response.data.data;
    },
    flagTransaction: async (id: string, flagged: boolean): Promise<any> => {
        const response = await api.patch<ApiResponse<any>>(`/admin/transactions/${id}/flag`, { flagged });
        return response.data.data;
    },
    verifyTransaction: async (id: string): Promise<any> => {
        const response = await api.post<ApiResponse<any>>(`/admin/transactions/${id}/verify`);
        return response.data;
    },
    getSettlements: async (params?: any): Promise<any> => {
        const response = await api.get<ApiResponse<any>>('/admin/settlements', { params });
        return response.data.data || [];
    },
    processSettlement: async (id: string): Promise<any> => {
        const response = await api.post<ApiResponse<any>>(`/admin/settlements/${id}/process`);
        return response.data;
    },
    retrySettlement: async (id: string): Promise<any> => {
        const response = await api.post<ApiResponse<any>>(`/admin/settlements/${id}/retry`);
        return response.data;
    },
    getDisputes: async (): Promise<any[]> => {
        const response = await api.get<ApiResponse<any[]>>('/admin/disputes');
        return response.data.data || [];
    },
    createDispute: async (data: any): Promise<any> => {
        const response = await api.post<ApiResponse<any>>('/admin/dispute', data);
        return response.data.data;
    },
    updateDispute: async (id: string, data: any): Promise<any> => {
        const response = await api.patch<ApiResponse<any>>(`/admin/dispute/${id}`, data);
        return response.data;
    },
    manualTriggerSettlement: async (data: any): Promise<any> => {
        const response = await api.post<ApiResponse<any>>('/admin/settlements/manual-trigger', data);
        return response.data;
    },
    getGlobalSettlementConfig: async (): Promise<any> => {
        const response = await api.get<ApiResponse<any>>('/admin/settlements/global-config');
        return response.data.data;
    },
    updateGlobalSettlementConfig: async (data: any): Promise<any> => {
        const response = await api.put<ApiResponse<any>>('/admin/settlements/global-config', data);
        return response.data;
    },
    bulkConfigureSettlements: async (force: boolean = false): Promise<any> => {
        const response = await api.post<ApiResponse<any>>('/admin/settlements/bulk-configure', { force });
        return response.data;
    },
    getWebhooks: async (params?: any): Promise<any> => {
        const response = await api.get<ApiResponse<any>>('/admin/webhooks', { params });
        return response.data.data;
    },
    retryWebhook: async (id: string): Promise<any> => {
        const response = await api.post<ApiResponse<any>>(`/admin/webhooks/${id}/retry`);
        return response.data;
    },
    reprocessWebhook: async (id: string): Promise<any> => {
        const response = await api.post<ApiResponse<any>>(`/admin/webhooks/${id}/reprocess`);
        return response.data;
    },
    getApiKeys: async (): Promise<any[]> => {
        const response = await api.get<ApiResponse<any[]>>('/admin/api-keys');
        return response.data.data || [];
    },
    generateApiKey: async (data: any): Promise<any> => {
        const response = await api.post<ApiResponse<any>>('/admin/api-keys', data);
        return response.data.data;
    },
    revokeApiKey: async (id: string): Promise<any> => {
        const response = await api.delete<ApiResponse<any>>(`/admin/api-keys/${id}`);
        return response.data;
    },
    getFees: async (): Promise<any[]> => {
        const response = await api.get<ApiResponse<any[]>>('/admin/fees');
        return response.data.data || [];
    },
    createFee: async (data: any): Promise<any> => {
        const response = await api.post<ApiResponse<any>>('/admin/fees', data);
        return response.data.data;
    },
    updateFee: async (id: string, data: any): Promise<any> => {
        const response = await api.patch<ApiResponse<any>>(`/admin/fees/${id}`, data);
        return response.data.data;
    },
    deleteFee: async (id: string): Promise<any> => {
        const response = await api.delete<ApiResponse<any>>(`/admin/fees/${id}`);
        return response.data;
    },
    getFeeRevenue: async (): Promise<any> => {
        const response = await api.get<ApiResponse<any>>('/admin/fees/revenue');
        return response.data.data;
    },
    getCronStatus: async (): Promise<any> => {
        const response = await api.get<ApiResponse<any>>('/admin/settlements/cron/status');
        return response.data.data;
    },
    pauseSettlementCron: async (): Promise<any> => {
        const response = await api.post<ApiResponse<any>>('/admin/settlements/cron/pause');
        return response.data;
    },
    resumeSettlementCron: async (): Promise<any> => {
        const response = await api.post<ApiResponse<any>>('/admin/settlements/cron/resume');
        return response.data;
    },
    updateSettlementSettings: async (data: { weekendSettlementEnabled: boolean }): Promise<any> => {
        const response = await api.patch<ApiResponse<any>>('/admin/settlements/settings', data);
        return response.data;
    },
    getRiskRules: async (): Promise<any[]> => {
        const response = await api.get<ApiResponse<any[]>>('/admin/risk');
        return response.data.data || [];
    },
    createRiskRule: async (data: any): Promise<any> => {
        const response = await api.post<ApiResponse<any>>('/admin/risk', data);
        return response.data.data;
    },
    updateRiskRule: async (id: string, data: any): Promise<any> => {
        const response = await api.patch<ApiResponse<any>>(`/admin/risk/${id}`, data);
        return response.data.data;
    },
    deleteRiskRule: async (id: string): Promise<any> => {
        const response = await api.delete<ApiResponse<any>>(`/admin/risk/${id}`);
        return response.data;
    },
    sendBulkEmail: async (data: any): Promise<any> => {
        const response = await api.post<ApiResponse<any>>('/admin/communications/send', data);
        return response.data;
    },
    sendSingleEmail: async (data: { userId: string; subject: string; message: string }): Promise<any> => {
        const response = await api.post<ApiResponse<any>>('/admin/communications/send-single', data);
        return response.data;
    },
    getRecentCommunications: async (): Promise<any[]> => {
        const response = await api.get<ApiResponse<any[]>>('/admin/communications/recent');
        return response.data.data || [];
    },
    getSystemSettings: async (): Promise<any> => {
        const response = await api.get<ApiResponse<any>>('/admin/settings');
        return response.data.data;
    },
    updateSystemSettings: async (data: any): Promise<any> => {
        const response = await api.patch<ApiResponse<any>>('/admin/settings', data);
        return response.data.data;
    },
    getSystemStatus: async (): Promise<any> => {
        const response = await api.get<ApiResponse<any>>('/admin/system/cron-status');
        return response.data.data;
    },
    verifyConnectivity: async (): Promise<any> => {
        const response = await api.get<ApiResponse<any>>('/admin/verify-connectivity');
        return response.data;
    },
    updateAdminProfile: (data: any) => api.put('/admin/profile', data),
    changeAdminPassword: (data: any) => api.put('/admin/profile/password', data),
    getAdminProfile: () => api.get('/admin/profile'),
    getHelpMessages: async (): Promise<any[]> => {
        const response = await api.get<ApiResponse<any[]>>('/admin/help/messages');
        return response.data.data || [];
    },
    updateHelpMessageStatus: async (id: string, status: string, adminNotes?: string): Promise<any> => {
        const response = await api.patch<ApiResponse<any>>(`/admin/help/messages/${id}/status`, { status, adminNotes });
        return response.data.data;
    },
    getBanks: async (): Promise<any[]> => {
        const response = await api.get<ApiResponse<any[]>>('/banks');
        return response.data.data || [];
    },
    verifyAccount: async (bankCode: string, accountNumber: string): Promise<any> => {
        const response = await api.get<ApiResponse<any>>('/banks/verify', {
            params: { bankCode, accountNumber }
        });
        return response.data.data;
    },
    getAuditLogs: async (params?: any): Promise<{ logs: any[]; pagination: any }> => {
        const response = await api.get<ApiResponse<any>>('/admin/audit-logs', { params });
        return response.data.data;
    },
    getNotifications: async (): Promise<any[]> => {
        const response = await api.get<ApiResponse<any[]>>('/admin/notifications');
        return response.data.data || [];
    },
    markAllNotificationsRead: async (): Promise<void> => {
        await api.patch('/admin/notifications/read-all');
    },
    markNotificationRead: async (id: string): Promise<void> => {
        await api.patch(`/admin/notifications/${id}/read`);
    },
};

export const authApi = {
    login: async (credentials: any): Promise<any> => {
        const response = await api.post<ApiResponse<any>>('/admin/login', credentials);
        return response.data.data;
    },
};

export default api;
