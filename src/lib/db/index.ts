import { supabaseAdmin } from '../supabase/server';
import { hashPassword } from '../auth/jwt';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';

const LOGS_FILE_PATH = path.join(process.cwd(), '.data/webhook_logs.json');
const SETTINGS_FILE_PATH = path.join(process.cwd(), '.data/system_settings.json');

function deepMerge(target: any, source: any): any {
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    return source !== undefined ? source : target;
  }
  const output = { ...(target || {}) };
  for (const key of Object.keys(source)) {
    const val = source[key];
    if (val !== undefined) {
      if (val && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)) {
        output[key] = deepMerge(output[key], val);
      } else {
        output[key] = val;
      }
    }
  }
  return output;
}

const DEFAULT_SYSTEM_SETTINGS: any = {
  general: {
    companyName: 'VTStack Systems',
    supportEmail: 'support@vtstack.ng',
    currency: 'NGN',
    timezone: 'Africa/Lagos',
    maintenanceMode: false,
  },
  notifications: {
    emailAlerts: true,
    slackIntegration: false,
    webhookRetries: 3,
    dailyReports: true,
  },
  security: {
    twoFactorAuth: false,
    sessionTimeout: 30,
    passwordExpiry: 90,
    ipWhitelist: '',
  },
  integrations: {
    palmpay: {
      apiKey: process.env.PALMPAY_API_KEY || '',
      publicKey: process.env.PALMPAY_PUBLIC_KEY || '',
      privateKey: process.env.PALMPAY_PRIVATE_KEY || '',
      webhookSecret: process.env.PALMPAY_WEBHOOK_SECRET || '',
      baseUrl: process.env.PALMPAY_BASE_URL || 'https://sandbox.palmpay.com/v2',
      isLive: false,
    },
  },
  parentAccount: {
    accountName: 'VTStack Operations',
    accountNumber: '9901827364',
    bankCode: '999992',
    type: 'PRIMARY',
    status: 'ACTIVE',
  },
  globalSettlement: {
    status: false,
    weekendSettlementEnabled: true,
    scheduleType: 'T1',
    schedulePeriod: 'Daily',
    settlementAccounts: [],
    cronPaused: false,
    cronPausedAt: null,
  },
  emailConfig: {
    provider: 'resend',
    resendApiKey: process.env.RESEND_API_KEY || '',
    fromEmail: 'VTStack <support@vtstack.ng>',
    resend: {
      apiKey: process.env.RESEND_API_KEY || '',
      from: 'VTStack <support@vtstack.ng>',
    },
    gmail: { user: '', pass: '' },
    smtp: { host: '', port: 587, secure: false, user: '', pass: '' },
  },
  payout: {
    minAmount: 1000,
    vtpayFeePercent: 0.6,
    bankSettlementFee: 2500,
    bankSettlementThreshold: 0,
    payoutTierStep: 2500,
    payoutTierFeeStep: 25,
  },
  deposit: {
    vtpayFeePercent: 2.0,
    virtualAccountChargePercent: 0.5,
  },
  kycTierLimits: {
    t1: { dailyWithdrawalLimit: 50000, monthlyWithdrawalLimit: 500000, dailyDepositLimit: 100000, monthlyDepositLimit: 1000000 },
    t2: { dailyWithdrawalLimit: 200000, monthlyWithdrawalLimit: 2000000, dailyDepositLimit: 500000, monthlyDepositLimit: 5000000 },
    t3: { dailyWithdrawalLimit: 1000000, monthlyWithdrawalLimit: 10000000, dailyDepositLimit: 5000000, monthlyDepositLimit: 50000000 },
  },
};

function loadPersistedSettings(): any {
  try {
    if (fs.existsSync(SETTINGS_FILE_PATH)) {
      const data = fs.readFileSync(SETTINGS_FILE_PATH, 'utf8');
      const parsed = JSON.parse(data);
      if (parsed && typeof parsed === 'object') {
        return deepMerge(DEFAULT_SYSTEM_SETTINGS, parsed);
      }
    }
  } catch (e) {
    console.error('[DB] Failed to load persisted settings from disk:', e);
  }
  return { ...DEFAULT_SYSTEM_SETTINGS };
}

function persistSettings(settings: any) {
  try {
    const dir = path.dirname(SETTINGS_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(SETTINGS_FILE_PATH, JSON.stringify(settings, null, 2), 'utf8');
  } catch (e) {
    console.error('[DB] Failed to persist settings to disk:', e);
  }
}

function loadPersistedLogs(): any[] {
  try {
    if (fs.existsSync(LOGS_FILE_PATH)) {
      const data = fs.readFileSync(LOGS_FILE_PATH, 'utf8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error('[DB] Failed to load persisted logs from disk:', e);
  }
  return [];
}

function persistLogs(logs: any[]) {
  try {
    const dir = path.dirname(LOGS_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(LOGS_FILE_PATH, JSON.stringify(logs.slice(0, 500), null, 2), 'utf8');
  } catch (e) {
    console.error('[DB] Failed to persist logs to disk:', e);
  }
}

export interface DbUser {
  id: string;
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  fullName: string;
  phone: string;
  role: 'user' | 'admin' | 'subadmin';
  status: 'active' | 'suspended' | 'pending' | 'inactive';
  kycLevel: number;
  kyc_status: 'pending' | 'verified' | 'rejected';
  kyc_tier: 'none' | 't1' | 't2' | 't3';
  nin?: string;
  bvn?: string;
  identityType?: string;
  idCardPath?: string;
  selfiePath?: string;
  utilityBillPath?: string;
  state?: string;
  lga?: string;
  address?: string;
  businessName?: string;
  businessAddress?: string;
  businessPhone?: string;
  rcNumber?: string;
  cacDocumentPath?: string;
  isPayoutEnabled: boolean;
  payoutRequestStatus: 'none' | 'pending' | 'approved' | 'rejected';
  payoutRequestReason?: string;
  payoutSecretKeyHash?: string;
  payoutIpWhitelist: string[];
  payoutDailyLimit: number;
  payoutHourlyLimit: number;
  apiKey?: string;
  liveApiKey?: string;
  testApiKey?: string;
  webhookUrl?: string;
  webhookActive: boolean;
  settlementEnabled: boolean;
  profilePicture?: string;
  transactionPinHash?: string;
  transactionPinSet?: boolean;
  verificationToken?: string;
  isEmailVerified: boolean;
  resetPasswordOtp?: string;
  resetPasswordOtpExpires?: string;
  savedBankDetails?: any;
  payoutAccounts?: any[];
  createdAt: string;
  updatedAt: string;
}

export interface DbWallet {
  id: string;
  userId: string;
  balance: number;
  clearedBalance: number;
  lockedBalance: number;
  currency: string;
  createdAt: string;
  updatedAt: string;
}

export interface DbVirtualAccount {
  id: string;
  userId: string;
  accountNumber: string;
  accountName: string;
  bankName: string;
  bankType: string;
  email: string;
  alias?: string;
  reference?: string;
  status: 'active' | 'inactive' | 'frozen';
  createdAt: string;
  updatedAt: string;
}

export interface DbTransaction {
  id: string;
  walletId?: string;
  userId: string;
  type: 'credit' | 'debit';
  category: 'deposit' | 'transfer' | 'withdrawal' | 'refund' | 'fee' | 'settlement' | 'adjustment';
  amount: number;
  fee: number;
  balanceBefore: number;
  balanceAfter: number;
  reference: string;
  customerReference?: string;
  externalRef?: string;
  narration: string;
  status: 'pending' | 'success' | 'failed';
  metadata?: Record<string, any>;
  isCleared: boolean;
  clearedAt?: string;
  flagged?: boolean;
  createdAt: string;
}

export interface DbPayout {
  id: string;
  userId: string;
  amount: number;
  fee: number;
  payrantFee: number;
  totalDebit: number;
  bankCode: string;
  accountNumber: string;
  accountName: string;
  payoutType: 'internal' | 'external';
  reference: string;
  externalRef?: string;
  idempotencyKey?: string;
  status: 'INITIATED' | 'LOCKED' | 'PROCESSING' | 'SUCCESS' | 'FAILED' | 'REVERSED';
  failureReason?: string;
  retryCount: number;
  notifyUrl?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

let hasSyncedRemoteSettings = false;

async function syncRemoteSettings(): Promise<void> {
  if (hasSyncedRemoteSettings) return;
  hasSyncedRemoteSettings = true;
  try {
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Supabase settings query timeout')), 2000)
    );
    const queryPromise = supabaseAdmin
      .from('system_settings')
      .select('*')
      .eq('key', 'global')
      .maybeSingle();

    const res: any = await Promise.race([queryPromise, timeoutPromise]);
    const { data, error } = res || {};

    if (data && !error) {
      const remoteSettings: any = {};
      if (data.general) remoteSettings.general = data.general;
      if (data.notifications) remoteSettings.notifications = data.notifications;
      if (data.security) remoteSettings.security = data.security;
      if (data.parent_account) remoteSettings.parentAccount = data.parent_account;
      if (data.global_settlement) remoteSettings.globalSettlement = data.global_settlement;
      if (data.email_config) remoteSettings.emailConfig = data.email_config;
      if (data.payout) remoteSettings.payout = data.payout;
      if (data.deposit) remoteSettings.deposit = data.deposit;
      if (data.kyc_tier_limits) remoteSettings.kycTierLimits = data.kyc_tier_limits;
      if (data.integrations) remoteSettings.integrations = data.integrations;

      store.systemSettings = deepMerge(store.systemSettings, remoteSettings);
      persistSettings(store.systemSettings);
    }
  } catch {
    // Graceful fallback to disk/local store
  }
}

// In-Memory store as cache & graceful fallback
class LocalStore {
  users: Map<string, DbUser> = new Map();
  wallets: Map<string, DbWallet> = new Map();
  virtualAccounts: Map<string, DbVirtualAccount> = new Map();
  transactions: Map<string, DbTransaction> = new Map();
  payouts: Map<string, DbPayout> = new Map();
  auditLogs: any[] = [];
  feeRules: any[] = [];
  systemSettings: any = loadPersistedSettings();
  helpMessages: any[] = [];
  communications: any[] = [];
  disputes: any[] = [];
  webhooks: any[] = [];
  webhookLogs: any[] = loadPersistedLogs();
  userNotifications: any[] = [];
  userReadNotificationIds: Map<string, Set<string>> = new Map();

  constructor() {
    this.seedDefaultData();
  }

  private async seedDefaultData() {
    // Only seed an in-memory admin when Supabase is NOT configured (local dev without DB)
    if (isSupabaseConfigured()) return;
    if (process.env.NODE_ENV === 'production') return;

    const adminId = '11111111-1111-1111-1111-111111111111';
    const adminUser: DbUser = {
      id: adminId,
      email: 'admin@vtstack.ng',
      passwordHash: '$2a$10$QSv7ztwOYgMkraMRgnxxque7TfNdYkBFW/ObbbY3NThqR45L.r/hG',
      firstName: 'VTStack',
      lastName: 'Admin',
      fullName: 'VTStack Admin',
      phone: '+2348000000000',
      role: 'admin',
      status: 'active',
      kycLevel: 3,
      kyc_status: 'verified',
      kyc_tier: 't3',
      isPayoutEnabled: true,
      payoutRequestStatus: 'approved',
      payoutIpWhitelist: [],
      payoutDailyLimit: 10000000,
      payoutHourlyLimit: 2000000,
      webhookActive: true,
      settlementEnabled: true,
      isEmailVerified: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.users.set(adminId, adminUser);
  }
}

const isSupabaseConfigured = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  return Boolean(url && !url.includes('placeholder') && key && !key.includes('placeholder'));
};

const store = new LocalStore();

export const db = {
  // Users
  users: {
    async findById(id: string): Promise<DbUser | null> {
      if (isSupabaseConfigured()) {
        try {
          const { data, error } = await supabaseAdmin.from('users').select('*').eq('id', id).maybeSingle();
          if (data && !error) return mapSupabaseUserToDb(data);
          if (error) console.error('[DB:Supabase findById error]:', error.message);
        } catch (e: any) {
          console.error('[DB:Supabase findById exception]:', e.message);
        }
      }
      return store.users.get(id) || null;
    },

    async findByEmail(email: string): Promise<DbUser | null> {
      const normalized = email.toLowerCase().trim();
      if (isSupabaseConfigured()) {
        try {
          const { data, error } = await supabaseAdmin.from('users').select('*').ilike('email', normalized).maybeSingle();
          if (data && !error) return mapSupabaseUserToDb(data);
          if (error) console.error('[DB:Supabase findByEmail error]:', error.message);
        } catch (e: any) {
          console.error('[DB:Supabase findByEmail exception]:', e.message);
        }
      }
      for (const u of store.users.values()) {
        if (u.email.toLowerCase() === normalized) return u;
      }
      return null;
    },

    async findByApiKey(key: string): Promise<DbUser | null> {
      if (!key || typeof key !== 'string') return null;
      const cleanKey = key.trim();
      // Prevent PostgREST filter injection by restricting API key characters strictly
      if (!/^[a-zA-Z0-9_-]{8,128}$/.test(cleanKey)) return null;
      if (isSupabaseConfigured()) {
        try {
          const { data, error } = await supabaseAdmin
            .from('users')
            .select('*')
            .or(`api_key.eq.${cleanKey},live_api_key.eq.${cleanKey},test_api_key.eq.${cleanKey}`)
            .maybeSingle();
          if (data && !error) return mapSupabaseUserToDb(data);
        } catch (e) {
          // fallback to memory
        }
      }
      for (const u of store.users.values()) {
        if (u.apiKey === cleanKey || u.liveApiKey === cleanKey || u.testApiKey === cleanKey) {
          return u;
        }
      }
      return null;
    },

    async findAdmins(): Promise<DbUser[]> {
      if (isSupabaseConfigured()) {
        try {
          const { data } = await supabaseAdmin.from('users').select('*').in('role', ['admin', 'subadmin']);
          if (data) return data.map(mapSupabaseUserToDb);
        } catch (e) {}
      }
      return Array.from(store.users.values()).filter(u => u.role === 'admin' || u.role === 'subadmin');
    },

    async findTenants(): Promise<DbUser[]> {
      if (isSupabaseConfigured()) {
        try {
          const tenantListColumns = [
            'id',
            'email',
            'first_name',
            'last_name',
            'full_name',
            'phone',
            'role',
            'status',
            'kyc_level',
            'kyc_status',
            'kyc_tier',
            'state',
            'lga',
            'address',
            'business_name',
            'business_address',
            'business_phone',
            'rc_number',
            'is_payout_enabled',
            'payout_request_status',
            'payout_request_reason',
            'payout_ip_whitelist',
            'payout_daily_limit',
            'payout_hourly_limit',
            'api_key',
            'live_api_key',
            'test_api_key',
            'webhook_url',
            'webhook_active',
            'settlement_enabled',
            'is_email_verified',
            'created_at',
            'updated_at',
          ].join(',');
          const { data, error } = await supabaseAdmin
            .from('users')
            .select(tenantListColumns)
            .eq('role', 'user')
            .order('created_at', { ascending: false });
          if (data && !error) return data.map(mapSupabaseUserToDb);
          if (error) console.error('[DB:Supabase findTenants error]:', error.message);
        } catch (e: any) {
          console.error('[DB:Supabase findTenants exception]:', e.message);
        }
      }
      return Array.from(store.users.values()).filter(u => u.role === 'user');
    },

    async create(userData: Partial<DbUser>): Promise<DbUser> {
      const id = userData.id || uuidv4();
      const now = new Date().toISOString();
      const newUser: DbUser = {
        id,
        email: userData.email!.toLowerCase().trim(),
        passwordHash: userData.passwordHash || '',
        firstName: userData.firstName || '',
        lastName: userData.lastName || '',
        fullName: userData.fullName || `${userData.firstName} ${userData.lastName}`.trim(),
        phone: userData.phone || '',
        role: userData.role || 'user',
        status: userData.status || 'active',
        kycLevel: userData.kycLevel ?? 0,
        kyc_status: userData.kyc_status || 'pending',
        kyc_tier: userData.kyc_tier || 'none',
        isPayoutEnabled: userData.isPayoutEnabled ?? false,
        payoutRequestStatus: userData.payoutRequestStatus || 'none',
        payoutIpWhitelist: userData.payoutIpWhitelist || [],
        payoutDailyLimit: userData.payoutDailyLimit ?? 500000,
        payoutHourlyLimit: userData.payoutHourlyLimit ?? 100000,
        webhookActive: userData.webhookActive ?? true,
        settlementEnabled: userData.settlementEnabled ?? true,
        isEmailVerified: userData.isEmailVerified ?? false,
        payoutAccounts: userData.payoutAccounts || [],
        createdAt: now,
        updatedAt: now,
        ...userData,
      };

      if (isSupabaseConfigured()) {
        try {
          const sbData = mapDbUserToSupabase(newUser);
          const { error } = await supabaseAdmin.from('users').insert(sbData);
          if (error) {
            console.error('[DB:Supabase Error] Failed to insert user:', error.code, error.message, error.details);
          }
        } catch (e: any) {
          console.error('[DB:Supabase Exception] Failed to insert user:', e.message);
        }
      }
      store.users.set(id, newUser);
      return newUser;
    },

    async update(id: string, updates: Partial<DbUser>): Promise<DbUser | null> {
      const user = await this.findById(id);
      if (!user) return null;

      const updated = {
        ...user,
        ...updates,
        updatedAt: new Date().toISOString(),
      };

      if (isSupabaseConfigured()) {
        try {
          const sbData = mapDbUserToSupabase(updated);
          const { error } = await supabaseAdmin.from('users').update(sbData).eq('id', id);
          if (error) {
            console.error('[DB:Supabase Error] Failed to update user:', error.code, error.message);
          }
        } catch (e: any) {
          console.error('[DB:Supabase Exception] Failed to update user:', e.message);
        }
      }
      store.users.set(id, updated);
      return updated;
    },

    async delete(id: string): Promise<boolean> {
      if (isSupabaseConfigured()) {
        try {
          await supabaseAdmin.from('users').delete().eq('id', id);
        } catch (e) {}
      }
      return store.users.delete(id);
    }
  },

  // Wallets
  wallets: {
    async findByUserId(userId: string): Promise<DbWallet | null> {
      if (isSupabaseConfigured()) {
        try {
          const { data, error } = await supabaseAdmin.from('wallets').select('*').eq('user_id', userId).maybeSingle();
          if (data && !error) {
            const mapped = mapSupabaseWalletToDb(data);
            store.wallets.set(mapped.id, mapped);
            return mapped;
          }
          if (error) console.error('[DB:Supabase wallet findByUserId error]:', error.message);
        } catch (e: any) {
          console.error('[DB:Supabase wallet findByUserId exception]:', e.message);
        }
      }
      for (const w of store.wallets.values()) {
        if (w.userId === userId) return w;
      }
      return null;
    },

    async create(walletData: Partial<DbWallet>): Promise<DbWallet> {
      const id = walletData.id || uuidv4();
      const now = new Date().toISOString();
      const newWallet: DbWallet = {
        id,
        userId: walletData.userId!,
        balance: walletData.balance ?? 0,
        clearedBalance: walletData.clearedBalance ?? 0,
        lockedBalance: walletData.lockedBalance ?? 0,
        currency: walletData.currency || 'NGN',
        createdAt: now,
        updatedAt: now,
      };

      if (isSupabaseConfigured()) {
        try {
          const { error } = await supabaseAdmin.from('wallets').insert(mapDbWalletToSupabase(newWallet));
          if (error) {
            console.error('[DB:Supabase Error] Failed to insert wallet:', error.code, error.message);
          }
        } catch (e: any) {
          console.error('[DB:Supabase Exception] Failed to insert wallet:', e.message);
        }
      }
      store.wallets.set(id, newWallet);
      return newWallet;
    },

    async update(id: string, updates: Partial<DbWallet>): Promise<DbWallet | null> {
      let wallet = store.wallets.get(id);
      if (!wallet && isSupabaseConfigured()) {
        try {
          const { data, error } = await supabaseAdmin.from('wallets').select('*').eq('id', id).maybeSingle();
          if (data && !error) {
            wallet = mapSupabaseWalletToDb(data);
          }
        } catch (e: any) {
          console.error('[DB:Supabase wallet update fetch exception]:', e.message);
        }
      }
      if (!wallet) return null;

      const updated = {
        ...wallet,
        ...updates,
        updatedAt: new Date().toISOString(),
      };

      if (isSupabaseConfigured()) {
        try {
          const sbUpdates: Record<string, any> = {
            updated_at: updated.updatedAt,
          };
          if (updates.balance !== undefined) sbUpdates.balance = updates.balance;
          if (updates.clearedBalance !== undefined) sbUpdates.cleared_balance = updates.clearedBalance;
          if (updates.lockedBalance !== undefined) sbUpdates.locked_balance = updates.lockedBalance;
          if (updates.currency !== undefined) sbUpdates.currency = updates.currency;

          const { error } = await supabaseAdmin.from('wallets').update(sbUpdates).eq('id', id);
          if (error) {
            console.error('[DB:Supabase Error] Failed to update wallet:', error.code, error.message);
          }
        } catch (e: any) {
          console.error('[DB:Supabase Exception] Failed to update wallet:', e.message);
        }
      }
      store.wallets.set(id, updated);
      return updated;
    }
  },

  // Virtual Accounts
  virtualAccounts: {
    async findByUserId(userId: string): Promise<DbVirtualAccount[]> {
      if (isSupabaseConfigured()) {
        try {
          const { data } = await supabaseAdmin.from('virtual_accounts').select('*').eq('user_id', userId);
          if (data) return data.map(mapSupabaseVirtualAccountToDb);
        } catch (e) {}
      }
      return Array.from(store.virtualAccounts.values()).filter(va => va.userId === userId);
    },

    async findByAccountNumber(accountNumber: string): Promise<DbVirtualAccount | null> {
      if (isSupabaseConfigured()) {
        try {
          const { data, error } = await supabaseAdmin.from('virtual_accounts').select('*').eq('account_number', accountNumber).maybeSingle();
          if (data && !error) return mapSupabaseVirtualAccountToDb(data);
          if (error) console.error('[DB:Supabase findByAccountNumber error]:', error.message);
        } catch (e: any) {
          console.error('[DB:Supabase findByAccountNumber exception]:', e.message);
        }
      }
      for (const va of store.virtualAccounts.values()) {
        if (va.accountNumber === accountNumber) return va;
      }
      return null;
    },

    async findAll(): Promise<DbVirtualAccount[]> {
      if (isSupabaseConfigured()) {
        try {
          const { data } = await supabaseAdmin.from('virtual_accounts').select('*');
          if (data) return data.map(mapSupabaseVirtualAccountToDb);
        } catch (e) {}
      }
      return Array.from(store.virtualAccounts.values());
    },

    async create(vaData: Partial<DbVirtualAccount>): Promise<DbVirtualAccount> {
      const id = vaData.id || uuidv4();
      const now = new Date().toISOString();
      const newVA: DbVirtualAccount = {
        id,
        userId: vaData.userId!,
        accountNumber: vaData.accountNumber!,
        accountName: vaData.accountName!,
        bankName: vaData.bankName || 'PalmPay',
        bankType: vaData.bankType || 'palmpay',
        email: vaData.email!,
        alias: vaData.alias,
        reference: vaData.reference,
        status: vaData.status || 'active',
        createdAt: now,
        updatedAt: now,
      };

      if (isSupabaseConfigured()) {
        try {
          await supabaseAdmin.from('virtual_accounts').insert(mapDbVirtualAccountToSupabase(newVA));
        } catch (e) {}
      }
      store.virtualAccounts.set(id, newVA);
      return newVA;
    },

    async update(id: string, updates: Partial<DbVirtualAccount>): Promise<DbVirtualAccount | null> {
      const va = store.virtualAccounts.get(id);
      if (!va) return null;
      const updated = { ...va, ...updates, updatedAt: new Date().toISOString() };
      store.virtualAccounts.set(id, updated);
      return updated;
    }
  },

  // Transactions
  transactions: {
    async findByUserId(userId: string): Promise<DbTransaction[]> {
      if (isSupabaseConfigured()) {
        try {
          const { data } = await supabaseAdmin.from('transactions').select('*').eq('user_id', userId).order('created_at', { ascending: false });
          if (data) return data.map(mapSupabaseTxToDb);
        } catch (e) {}
      }
      return Array.from(store.transactions.values()).filter(t => t.userId === userId).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    },

    async findAll(params?: any): Promise<DbTransaction[]> {
      if (isSupabaseConfigured()) {
        try {
          const { data } = await supabaseAdmin.from('transactions').select('*').order('created_at', { ascending: false });
          if (data) return data.map(mapSupabaseTxToDb);
        } catch (e) {}
      }
      return Array.from(store.transactions.values()).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    },

    async findById(id: string): Promise<DbTransaction | null> {
      if (isSupabaseConfigured()) {
        try {
          const { data, error } = await supabaseAdmin.from('transactions').select('*').eq('id', id).maybeSingle();
          if (data && !error) return mapSupabaseTxToDb(data);
          if (error) console.error('[DB:Supabase tx findById error]:', error.message);
        } catch (e: any) {
          console.error('[DB:Supabase tx findById exception]:', e.message);
        }
      }
      return store.transactions.get(id) || null;
    },

    async create(txData: Partial<DbTransaction>): Promise<DbTransaction> {
      const id = txData.id || uuidv4();
      const now = new Date().toISOString();
      const newTx: DbTransaction = {
        id,
        walletId: txData.walletId,
        userId: txData.userId!,
        type: txData.type!,
        category: txData.category!,
        amount: txData.amount!,
        fee: txData.fee ?? 0,
        balanceBefore: txData.balanceBefore ?? 0,
        balanceAfter: txData.balanceAfter ?? 0,
        reference: txData.reference || `TXN-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        customerReference: txData.customerReference,
        externalRef: txData.externalRef,
        narration: txData.narration || 'Transaction',
        status: txData.status || 'success',
        metadata: txData.metadata || {},
        isCleared: txData.isCleared ?? true,
        clearedAt: txData.clearedAt || now,
        flagged: txData.flagged ?? false,
        createdAt: now,
      };

      if (isSupabaseConfigured()) {
        try {
          await supabaseAdmin.from('transactions').insert(mapDbTxToSupabase(newTx));
        } catch (e) {}
      }
      store.transactions.set(id, newTx);
      return newTx;
    },

    async update(id: string, updates: Partial<DbTransaction>): Promise<DbTransaction | null> {
      const now = new Date().toISOString();
      if (isSupabaseConfigured()) {
        try {
          const payload: Record<string, any> = {};
          if (updates.status !== undefined) payload.status = updates.status;
          if (updates.narration !== undefined) payload.narration = updates.narration;
          if (updates.externalRef !== undefined) payload.external_ref = updates.externalRef;
          if (updates.balanceAfter !== undefined) payload.balance_after = updates.balanceAfter;
          if (updates.metadata !== undefined) payload.metadata = updates.metadata;
          if (updates.isCleared !== undefined) payload.is_cleared = updates.isCleared;
          if (updates.clearedAt !== undefined) payload.cleared_at = updates.clearedAt;
          if (updates.flagged !== undefined) payload.flagged = updates.flagged;
          if (Object.keys(payload).length > 0) {
            const { data, error } = await supabaseAdmin
              .from('transactions')
              .update(payload)
              .eq('id', id)
              .select()
              .maybeSingle();
            if (error) {
              console.error('[DB:Supabase tx update error]:', error.message);
            } else if (data) {
              const mapped = mapSupabaseTxToDb(data);
              store.transactions.set(id, mapped);
              return mapped;
            }
          }
        } catch (e: any) {
          console.error('[DB:Supabase tx update exception]:', e.message);
        }
      }
      const tx = store.transactions.get(id);
      if (!tx) return null;
      const updated = { ...tx, ...updates };
      store.transactions.set(id, updated);
      return updated;
    }
  },

  // Payouts
  payouts: {
    async findByUserId(userId: string): Promise<DbPayout[]> {
      if (isSupabaseConfigured()) {
        try {
          const { data, error } = await supabaseAdmin
            .from('payouts')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });
          if (!error && data) return data.map(mapSupabasePayoutToDb);
          if (error) console.error('[DB:Supabase payouts findByUserId error]:', error.message);
        } catch (e: any) {
          console.error('[DB:Supabase payouts findByUserId exception]:', e.message);
        }
      }
      return Array.from(store.payouts.values())
        .filter(p => p.userId === userId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    },

    async findAll(): Promise<DbPayout[]> {
      if (isSupabaseConfigured()) {
        try {
          const { data, error } = await supabaseAdmin
            .from('payouts')
            .select('*')
            .order('created_at', { ascending: false });
          if (!error && data) return data.map(mapSupabasePayoutToDb);
          if (error) console.error('[DB:Supabase payouts findAll error]:', error.message);
        } catch (e: any) {
          console.error('[DB:Supabase payouts findAll exception]:', e.message);
        }
      }
      return Array.from(store.payouts.values())
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    },

    async findByReference(ref: string): Promise<DbPayout | null> {
      if (!ref) return null;
      const safeRef = ref.trim();
      if (isSupabaseConfigured() && /^[A-Za-z0-9_-]+$/.test(safeRef)) {
        try {
          const { data, error } = await supabaseAdmin
            .from('payouts')
            .select('*')
            .or(`reference.eq.${safeRef},external_ref.eq.${safeRef}`)
            .maybeSingle();
          if (!error && data) return mapSupabasePayoutToDb(data);
          if (error) console.error('[DB:Supabase payouts findByReference error]:', error.message);
        } catch (e: any) {
          console.error('[DB:Supabase payouts findByReference exception]:', e.message);
        }
      }
      return Array.from(store.payouts.values()).find(p => p.reference === safeRef || p.externalRef === safeRef) || null;
    },

    async create(payoutData: Partial<DbPayout>): Promise<DbPayout> {
      const id = payoutData.id || uuidv4();
      const now = new Date().toISOString();
      const newPayout: DbPayout = {
        id,
        userId: payoutData.userId!,
        amount: payoutData.amount!,
        fee: payoutData.fee ?? 0,
        payrantFee: payoutData.payrantFee ?? 0,
        totalDebit: payoutData.totalDebit ?? (payoutData.amount! + (payoutData.fee ?? 0)),
        bankCode: payoutData.bankCode!,
        accountNumber: payoutData.accountNumber!,
        accountName: payoutData.accountName!,
        payoutType: payoutData.payoutType || 'external',
        reference: payoutData.reference || `PO-${Date.now()}`,
        externalRef: payoutData.externalRef,
        idempotencyKey: payoutData.idempotencyKey,
        status: payoutData.status || 'INITIATED',
        failureReason: payoutData.failureReason,
        retryCount: payoutData.retryCount ?? 0,
        notifyUrl: payoutData.notifyUrl,
        createdAt: now,
        updatedAt: now,
        completedAt: payoutData.completedAt,
      };
      if (isSupabaseConfigured()) {
        try {
          const { error } = await supabaseAdmin.from('payouts').insert(mapDbPayoutToSupabase(newPayout));
          if (error) console.error('[DB:Supabase payouts create error]:', error.message);
        } catch (e: any) {
          console.error('[DB:Supabase payouts create exception]:', e.message);
        }
      }
      store.payouts.set(id, newPayout);
      return newPayout;
    },

    async update(id: string, updates: Partial<DbPayout>): Promise<DbPayout | null> {
      const now = new Date().toISOString();
      if (isSupabaseConfigured()) {
        try {
          const payload: Record<string, any> = { updated_at: now };
          if (updates.status !== undefined) payload.status = updates.status;
          if (updates.externalRef !== undefined) payload.external_ref = updates.externalRef;
          if (updates.failureReason !== undefined) payload.failure_reason = updates.failureReason;
          if (updates.retryCount !== undefined) payload.retry_count = updates.retryCount;
          if (updates.completedAt !== undefined) payload.completed_at = updates.completedAt;
          if (updates.notifyUrl !== undefined) payload.notify_url = updates.notifyUrl;
          const { data, error } = await supabaseAdmin
            .from('payouts')
            .update(payload)
            .eq('id', id)
            .select()
            .maybeSingle();
          if (error) {
            console.error('[DB:Supabase payouts update error]:', error.message);
          } else if (data) {
            const mapped = mapSupabasePayoutToDb(data);
            store.payouts.set(id, mapped);
            return mapped;
          }
        } catch (e: any) {
          console.error('[DB:Supabase payouts update exception]:', e.message);
        }
      }
      const existing = store.payouts.get(id);
      if (!existing) return null;
      const updated = { ...existing, ...updates, updatedAt: now };
      store.payouts.set(id, updated);
      return updated;
    }
  },

  // Audit Logs
  auditLogs: {
    async create(log: any) {
      const newLog = { id: uuidv4(), createdAt: new Date().toISOString(), ...log };
      store.auditLogs.unshift(newLog);
      return newLog;
    },
    async findAll(params?: any) {
      return store.auditLogs;
    }
  },

  // System Settings
  systemSettings: {
    async get() {
      if (!hasSyncedRemoteSettings) {
        await syncRemoteSettings();
      }
      return store.systemSettings;
    },
    async update(updates: any) {
      store.systemSettings = deepMerge(store.systemSettings, updates);
      persistSettings(store.systemSettings);

      try {
        const payload: any = {
          key: 'global',
          general: store.systemSettings.general,
          notifications: store.systemSettings.notifications,
          security: store.systemSettings.security,
          parent_account: store.systemSettings.parentAccount,
          global_settlement: store.systemSettings.globalSettlement,
          email_config: store.systemSettings.emailConfig,
          payout: store.systemSettings.payout,
          deposit: store.systemSettings.deposit,
          kyc_tier_limits: store.systemSettings.kycTierLimits,
          updated_at: new Date().toISOString(),
        };
        await supabaseAdmin.from('system_settings').upsert(payload, { onConflict: 'key' });
      } catch (err) {
        // Disk persistence is already saved
      }

      return store.systemSettings;
    }
  },

  // Fees
  fees: {
    async findAll() {
      return store.feeRules;
    },
    async create(data: any) {
      const fee = { id: uuidv4(), ...data, createdAt: new Date().toISOString() };
      store.feeRules.push(fee);
      return fee;
    },
    async update(id: string, data: any) {
      const idx = store.feeRules.findIndex(f => f.id === id);
      if (idx !== -1) {
        store.feeRules[idx] = { ...store.feeRules[idx], ...data };
        return store.feeRules[idx];
      }
      return null;
    },
    async delete(id: string) {
      store.feeRules = store.feeRules.filter(f => f.id !== id);
      return true;
    }
  },

  // Help Messages
  help: {
    async findAll() {
      if (isSupabaseConfigured()) {
        try {
          const { data, error } = await supabaseAdmin.from('help_messages').select('*').order('created_at', { ascending: false });
          if (data && !error) {
            return data.map((m: any) => ({
              id: m.id,
              _id: m.id,
              userId: m.user_id,
              subject: m.subject,
              message: m.message,
              status: m.status,
              adminNotes: m.admin_notes,
              createdAt: m.created_at,
              updatedAt: m.updated_at,
            }));
          }
        } catch (e: any) {
          console.error('[DB:Supabase Error] help.findAll:', e.message);
        }
      }
      return store.helpMessages;
    },

    async findByUserId(userId: string) {
      if (isSupabaseConfigured()) {
        try {
          const { data, error } = await supabaseAdmin.from('help_messages').select('*').eq('user_id', userId).order('created_at', { ascending: false });
          if (data && !error) {
            return data.map((m: any) => ({
              id: m.id,
              _id: m.id,
              userId: m.user_id,
              subject: m.subject,
              message: m.message,
              status: m.status,
              adminNotes: m.admin_notes,
              createdAt: m.created_at,
              updatedAt: m.updated_at,
            }));
          }
        } catch (e: any) {
          console.error('[DB:Supabase Error] help.findByUserId:', e.message);
        }
      }
      return store.helpMessages.filter((m: any) => m.userId === userId);
    },

    async create(data: any) {
      const id = data.id || uuidv4();
      const now = new Date().toISOString();
      const item = { id, _id: id, status: data.status || 'pending', createdAt: now, updatedAt: now, ...data };
      if (isSupabaseConfigured()) {
        try {
          await supabaseAdmin.from('help_messages').insert({
            id,
            user_id: data.userId || null,
            subject: data.subject,
            message: data.message,
            status: data.status || 'open',
            admin_notes: data.adminNotes || null,
            created_at: now,
            updated_at: now,
          });
        } catch (e: any) {
          console.error('[DB:Supabase Error] Failed to insert help message:', e.message);
        }
      }
      store.helpMessages.unshift(item);
      return item;
    },

    async updateStatus(id: string, status: string, adminNotes?: string) {
      if (isSupabaseConfigured()) {
        try {
          const updatePayload: any = { status, updated_at: new Date().toISOString() };
          if (adminNotes !== undefined) updatePayload.admin_notes = adminNotes;
          await supabaseAdmin.from('help_messages').update(updatePayload).eq('id', id);
        } catch (e: any) {
          console.error('[DB:Supabase Error] Failed to update help message status:', e.message);
        }
      }
      const item = store.helpMessages.find(m => m.id === id);
      if (item) {
        item.status = status;
        if (adminNotes !== undefined) item.adminNotes = adminNotes;
        item.updatedAt = new Date().toISOString();
        return item;
      }
      return null;
    }
  },

  // Communications
  communications: {
    async findAll() {
      if (isSupabaseConfigured()) {
        try {
          const { data, error } = await supabaseAdmin.from('communications').select('*').order('created_at', { ascending: false });
          if (data && !error) {
            return data.map((c: any) => ({
              id: c.id,
              _id: c.id,
              userId: c.recipient_id || c.sender_id,
              recipientId: c.recipient_id,
              senderId: c.sender_id,
              subject: c.subject,
              message: c.message,
              type: c.type,
              status: c.status,
              createdAt: c.created_at,
            }));
          }
        } catch (e: any) {
          console.error('[DB:Supabase Error] communications.findAll:', e.message);
        }
      }
      return store.communications;
    },

    async findByUserId(userId: string) {
      if (isSupabaseConfigured()) {
        try {
          const { data, error } = await supabaseAdmin.from('communications').select('*').or(`recipient_id.eq.${userId},sender_id.eq.${userId}`).order('created_at', { ascending: false });
          if (data && !error) {
            return data.map((c: any) => ({
              id: c.id,
              _id: c.id,
              userId: c.recipient_id || c.sender_id,
              recipientId: c.recipient_id,
              senderId: c.sender_id,
              subject: c.subject,
              message: c.message,
              type: c.type,
              status: c.status,
              createdAt: c.created_at,
            }));
          }
        } catch (e: any) {
          console.error('[DB:Supabase Error] communications.findByUserId:', e.message);
        }
      }
      return store.communications.filter((c: any) => c.userId === userId || c.recipientId === userId);
    },

    async create(data: any) {
      const id = data.id || uuidv4();
      const now = new Date().toISOString();
      const item = { id, _id: id, createdAt: now, ...data };
      if (isSupabaseConfigured()) {
        try {
          await supabaseAdmin.from('communications').insert({
            id,
            sender_id: data.senderId || null,
            recipient_id: data.recipientId || data.userId || null,
            subject: data.subject,
            message: data.message,
            type: data.type || 'email',
            status: data.status || 'sent',
            created_at: now,
          });
        } catch (e: any) {
          console.error('[DB:Supabase Error] Failed to insert communication:', e.message);
        }
      }
      store.communications.unshift(item);
      return item;
    }
  },

  // Webhook Logs
  webhooks: {
    async findAll() {
      // Merge legacy store.webhooks and store.webhookLogs
      const all = [...store.webhookLogs, ...store.webhooks];
      // Deduplicate by ID
      const seen = new Set<string>();
      return all.filter(item => {
        const id = item.id || item._id;
        if (!id || seen.has(id)) return false;
        seen.add(id);
        return true;
      });
    },
    async create(data: any) {
      const item = { id: uuidv4(), createdAt: new Date().toISOString(), ...data };
      store.webhooks.unshift(item);
      store.webhookLogs.unshift(item);
      return item;
    }
  },

  // User Logs (Webhooks & API Requests with IP tracking, HTTP status, and payloads)
  logs: {
    async findByUserId(userId: string, options?: { type?: string; status?: string; search?: string }) {
      if (isSupabaseConfigured()) {
        try {
          let query = supabaseAdmin
            .from('webhook_logs')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });

          if (options?.type && options.type !== 'all') {
            query = query.eq('type', options.type);
          }
          if (options?.status && options.status !== 'all') {
            query = query.eq('status', options.status);
          }

          const { data, error } = await query;
          if (data && !error && data.length > 0) {
            let mapped = data.map(mapSupabaseLogToDb);
            if (options?.search) {
              const s = options.search.toLowerCase().trim();
              mapped = mapped.filter((l: any) =>
                (l.event && l.event.toLowerCase().includes(s)) ||
                (l.ipAddress && l.ipAddress.toLowerCase().includes(s)) ||
                (l.url && l.url.toLowerCase().includes(s)) ||
                (l.method && l.method.toLowerCase().includes(s)) ||
                (l.statusCode && String(l.statusCode).includes(s))
              );
            }
            return mapped;
          }
        } catch (e: any) {
          // Fallback to local memory store
        }
      }

      // Memory Store lookup
      let list = store.webhookLogs.filter((l: any) => {
        const uid = typeof l.userId === 'object' ? l.userId?._id : l.userId;
        return uid === userId || uid === 'all';
      });

      // If user has real logs, return them directly
      // Only seed demo logs if this user has never had any real logs or activity
      if (list.length === 0) {
        // Check if user has real virtual accounts or transactions
        const hasVirtualAccounts = Array.from(store.virtualAccounts.values()).some(va => va.userId === userId);
        if (!hasVirtualAccounts) {
          const seedLogs = generateSeedLogsForUser(userId);
          list = [...seedLogs];
        }
      }

      if (options?.type && options.type !== 'all') {
        list = list.filter((l: any) => l.type === options.type);
      }
      if (options?.status && options.status !== 'all') {
        list = list.filter((l: any) => l.status === options.status);
      }
      if (options?.search) {
        const s = options.search.toLowerCase().trim();
        list = list.filter((l: any) =>
          (l.event && l.event.toLowerCase().includes(s)) ||
          (l.ipAddress && l.ipAddress.toLowerCase().includes(s)) ||
          (l.url && l.url.toLowerCase().includes(s)) ||
          (l.method && l.method.toLowerCase().includes(s)) ||
          (l.statusCode && String(l.statusCode).includes(s))
        );
      }

      return list;
    },

    async findById(id: string) {
      if (isSupabaseConfigured()) {
        try {
          const { data } = await supabaseAdmin.from('webhook_logs').select('*').eq('id', id).maybeSingle();
          if (data) return mapSupabaseLogToDb(data);
        } catch (e) {}
      }
      return store.webhookLogs.find((l: any) => l.id === id || l._id === id) || null;
    },

    async create(data: any) {
      const id = data.id || uuidv4();
      const now = new Date().toISOString();
      const logItem = {
        id,
        _id: id,
        userId: typeof data.userId === 'string' ? data.userId : data.userId?._id,
        type: data.type || 'webhook',
        source: data.source || 'vtstack',
        event: data.event || 'webhook.event',
        url: data.url || '',
        method: data.method || 'POST',
        statusCode: data.statusCode || 200,
        status: data.status || (data.statusCode >= 200 && data.statusCode < 300 ? 'success' : 'failed'),
        dispatchStatus: data.status || (data.statusCode >= 200 && data.statusCode < 300 ? 'success' : 'failed'),
        ipAddress: data.ipAddress || '102.89.42.188',
        duration: data.duration ?? Math.floor(Math.random() * 120 + 80),
        attempt: data.attempt || 1,
        requestHeaders: data.requestHeaders || {},
        payload: data.payload || {},
        responseHeaders: data.responseHeaders || {},
        responseBody: data.responseBody || '',
        errorMessage: data.errorMessage || null,
        createdAt: data.createdAt || now,
        ...data,
      };

      if (isSupabaseConfigured()) {
        try {
          await supabaseAdmin.from('webhook_logs').insert({
            id,
            user_id: typeof data.userId === 'string' ? data.userId : data.userId?._id,
            event: logItem.event,
            url: logItem.url,
            payload: logItem.payload,
            response_status: logItem.statusCode,
            response_body: typeof logItem.responseBody === 'string' ? logItem.responseBody : JSON.stringify(logItem.responseBody),
            status: logItem.status,
            ip_address: logItem.ipAddress,
            duration: logItem.duration,
            created_at: logItem.createdAt,
          });
        } catch (e: any) {
          // ignore error if schema does not have extra columns
        }
      }

      store.webhookLogs.unshift(logItem);
      persistLogs(store.webhookLogs);
      return logItem;
    },

    async update(id: string, updates: any) {
      const idx = store.webhookLogs.findIndex((l: any) => l.id === id || l._id === id);
      if (idx !== -1) {
        store.webhookLogs[idx] = { ...store.webhookLogs[idx], ...updates, updatedAt: new Date().toISOString() };
        persistLogs(store.webhookLogs);
        return store.webhookLogs[idx];
      }
      return null;
    },

    async deleteByUserId(userId: string) {
      store.webhookLogs = store.webhookLogs.filter((l: any) => {
        const uid = typeof l.userId === 'object' ? l.userId?._id : l.userId;
        return uid !== userId;
      });
      persistLogs(store.webhookLogs);
      return true;
    }
  },

  // User Notifications
  notifications: {
    isMarkedRead(id: string, userId: string): boolean {
      const readSet = store.userReadNotificationIds.get(userId);
      return Boolean(readSet && id && readSet.has(id));
    },

    async findByUserId(userId: string) {
      let readSet = store.userReadNotificationIds.get(userId);
      if (!readSet) {
        readSet = new Set<string>();
        store.userReadNotificationIds.set(userId, readSet);
      }

      if (isSupabaseConfigured() && /^[0-9a-f-]{36}$/i.test(userId)) {
        try {
          const { data, error } = await supabaseAdmin
            .from('notifications')
            .select('*')
            .or(`user_id.eq.${userId},user_id.is.null`)
            .order('created_at', { ascending: false });

          if (data && !error && data.length > 0) {
            return data.map((n: any) => ({
              id: n.id,
              _id: n.id,
              userId: n.user_id,
              title: n.title,
              message: n.message,
              type: n.type || 'system',
              isRead: Boolean(n.is_read || n.read || readSet?.has(n.id)),
              read: Boolean(n.is_read || n.read || readSet?.has(n.id)),
              link: n.link,
              createdAt: n.created_at,
            }));
          }
        } catch (e: any) {
          // fallback to memory
        }
      }

      return store.userNotifications
        .filter((n: any) => !n.userId || n.userId === 'all' || n.userId === userId)
        .map((n: any) => ({
          ...n,
          isRead: Boolean(n.isRead || n.read || readSet?.has(n.id) || readSet?.has(n._id)),
          read: Boolean(n.isRead || n.read || readSet?.has(n.id) || readSet?.has(n._id)),
        }));
    },

    async create(data: any) {
      const id = data.id || uuidv4();
      const now = new Date().toISOString();
      const item = {
        id,
        _id: id,
        userId: data.userId || null,
        title: data.title,
        message: data.message,
        type: data.type || 'system',
        isRead: Boolean(data.isRead ?? data.read ?? false),
        read: Boolean(data.isRead ?? data.read ?? false),
        link: data.link || null,
        createdAt: data.createdAt || now,
      };

      if (isSupabaseConfigured()) {
        try {
          const { error } = await supabaseAdmin.from('notifications').insert({
            id,
            user_id: item.userId,
            title: item.title,
            message: item.message,
            type: item.type,
            is_read: item.isRead,
            link: item.link,
            created_at: item.createdAt,
          });
          if (error) {
            // Retry without optional `link` column if schema doesn't include it
            await supabaseAdmin.from('notifications').insert({
              id,
              user_id: item.userId,
              title: item.title,
              message: item.message,
              type: item.type,
              is_read: item.isRead,
              created_at: item.createdAt,
            });
          }
        } catch (e: any) {
          // fallback to memory
        }
      }

      store.userNotifications.unshift(item);
      return item;
    },

    async markAsRead(id: string, userId: string) {
      let readSet = store.userReadNotificationIds.get(userId);
      if (!readSet) {
        readSet = new Set<string>();
        store.userReadNotificationIds.set(userId, readSet);
      }
      readSet.add(id);

      if (isSupabaseConfigured() && /^[0-9a-f-]{36}$/i.test(id) && /^[0-9a-f-]{36}$/i.test(userId)) {
        try {
          await supabaseAdmin
            .from('notifications')
            .update({ is_read: true })
            .eq('id', id)
            .or(`user_id.eq.${userId},user_id.is.null`);
        } catch (e: any) {}
      }

      const item = store.userNotifications.find((n: any) => (n.id === id || n._id === id) && (!n.userId || n.userId === 'all' || n.userId === userId));
      if (item) {
        item.isRead = true;
        item.read = true;
      }
      return true;
    },

    async markAllAsRead(userId: string) {
      let readSet = store.userReadNotificationIds.get(userId);
      if (!readSet) {
        readSet = new Set<string>();
        store.userReadNotificationIds.set(userId, readSet);
      }

      store.userNotifications.forEach((n: any) => {
        if (!n.userId || n.userId === 'all' || n.userId === userId) {
          n.isRead = true;
          n.read = true;
          readSet?.add(n.id || n._id);
        }
      });

      if (isSupabaseConfigured() && /^[0-9a-f-]{36}$/i.test(userId)) {
        try {
          await supabaseAdmin
            .from('notifications')
            .update({ is_read: true })
            .or(`user_id.eq.${userId},user_id.is.null`);
        } catch (e: any) {}
      }

      return true;
    }
  }
};

// Data mappers between Supabase snake_case and DB camelCase
function mapSupabaseUserToDb(data: any): DbUser {
  return {
    id: data.id,
    email: data.email,
    passwordHash: data.password_hash,
    firstName: data.first_name,
    lastName: data.last_name,
    fullName: data.full_name,
    phone: data.phone,
    role: data.role,
    status: data.status,
    kycLevel: data.kyc_level,
    kyc_status: data.kyc_status,
    kyc_tier: data.kyc_tier,
    nin: data.nin,
    bvn: data.bvn,
    identityType: data.identity_type,
    idCardPath: data.id_card_path,
    selfiePath: data.selfie_path,
    utilityBillPath: data.utility_bill_path,
    state: data.state,
    lga: data.lga,
    address: data.address,
    businessName: data.business_name,
    businessAddress: data.business_address,
    businessPhone: data.business_phone,
    rcNumber: data.rc_number,
    cacDocumentPath: data.cac_document_path,
    isPayoutEnabled: data.is_payout_enabled,
    payoutRequestStatus: data.payout_request_status,
    payoutRequestReason: data.payout_request_reason,
    payoutSecretKeyHash: data.payout_secret_key_hash,
    payoutIpWhitelist: data.payout_ip_whitelist || [],
    payoutDailyLimit: Number(data.payout_daily_limit || 500000),
    payoutHourlyLimit: Number(data.payout_hourly_limit || 100000),
    apiKey: data.api_key,
    liveApiKey: data.live_api_key,
    testApiKey: data.test_api_key,
    webhookUrl: data.webhook_url,
    webhookActive: data.webhook_active,
    settlementEnabled: data.settlement_enabled,
    profilePicture: data.profile_picture,
    transactionPinHash: data.transaction_pin_hash,
    transactionPinSet: Boolean(data.transaction_pin_hash),
    verificationToken: data.verification_token,
    isEmailVerified: data.is_email_verified,
    resetPasswordOtp: data.reset_password_otp,
    resetPasswordOtpExpires: data.reset_password_otp_expires,
    savedBankDetails: data.saved_bank_details,
    payoutAccounts: data.payout_accounts || [],
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

function mapDbUserToSupabase(user: DbUser): any {
  return {
    id: user.id,
    email: user.email,
    password_hash: user.passwordHash,
    first_name: user.firstName,
    last_name: user.lastName,
    full_name: user.fullName,
    phone: user.phone,
    role: user.role,
    status: user.status,
    kyc_level: user.kycLevel,
    kyc_status: user.kyc_status,
    kyc_tier: user.kyc_tier,
    nin: user.nin,
    bvn: user.bvn,
    identity_type: user.identityType,
    id_card_path: user.idCardPath,
    selfie_path: user.selfiePath,
    utility_bill_path: user.utilityBillPath,
    state: user.state,
    lga: user.lga,
    address: user.address,
    business_name: user.businessName,
    business_address: user.businessAddress,
    business_phone: user.businessPhone,
    rc_number: user.rcNumber,
    cac_document_path: user.cacDocumentPath,
    is_payout_enabled: user.isPayoutEnabled,
    payout_request_status: user.payoutRequestStatus,
    payout_request_reason: user.payoutRequestReason,
    payout_secret_key_hash: user.payoutSecretKeyHash,
    payout_ip_whitelist: user.payoutIpWhitelist,
    payout_daily_limit: user.payoutDailyLimit,
    payout_hourly_limit: user.payoutHourlyLimit,
    api_key: user.apiKey,
    live_api_key: user.liveApiKey,
    test_api_key: user.testApiKey,
    webhook_url: user.webhookUrl,
    webhook_active: user.webhookActive,
    settlement_enabled: user.settlementEnabled,
    profile_picture: user.profilePicture,
    transaction_pin_hash: user.transactionPinHash,
    verification_token: user.verificationToken,
    is_email_verified: user.isEmailVerified,
    reset_password_otp: user.resetPasswordOtp,
    reset_password_otp_expires: user.resetPasswordOtpExpires,
    saved_bank_details: user.savedBankDetails,
    payout_accounts: user.payoutAccounts,
    updated_at: user.updatedAt,
  };
}

function mapSupabaseWalletToDb(data: any): DbWallet {
  return {
    id: data.id,
    userId: data.user_id,
    balance: Number(data.balance || 0),
    clearedBalance: Number(data.cleared_balance || 0),
    lockedBalance: Number(data.locked_balance || 0),
    currency: data.currency || 'NGN',
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

function mapDbWalletToSupabase(w: DbWallet): any {
  return {
    id: w.id,
    user_id: w.userId,
    balance: w.balance,
    cleared_balance: w.clearedBalance,
    locked_balance: w.lockedBalance,
    currency: w.currency,
  };
}

function mapSupabaseVirtualAccountToDb(data: any): DbVirtualAccount {
  return {
    id: data.id,
    userId: data.user_id,
    accountNumber: data.account_number,
    accountName: data.account_name,
    bankName: data.bank_name,
    bankType: data.bank_type,
    email: data.email,
    alias: data.alias,
    reference: data.reference,
    status: data.status,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

function mapDbVirtualAccountToSupabase(va: DbVirtualAccount): any {
  return {
    id: va.id,
    user_id: va.userId,
    account_number: va.accountNumber,
    account_name: va.accountName,
    bank_name: va.bankName,
    bank_type: va.bankType,
    email: va.email,
    alias: va.alias,
    reference: va.reference,
    status: va.status,
  };
}

function mapSupabaseTxToDb(data: any): DbTransaction {
  return {
    id: data.id,
    walletId: data.wallet_id,
    userId: data.user_id,
    type: data.type,
    category: data.category,
    amount: Number(data.amount || 0),
    fee: Number(data.fee || 0),
    balanceBefore: Number(data.balance_before || 0),
    balanceAfter: Number(data.balance_after || 0),
    reference: data.reference,
    customerReference: data.customer_reference,
    externalRef: data.external_ref,
    narration: data.narration,
    status: data.status,
    metadata: data.metadata,
    isCleared: data.is_cleared,
    clearedAt: data.cleared_at,
    flagged: data.flagged,
    createdAt: data.created_at,
  };
}

function mapDbTxToSupabase(tx: DbTransaction): any {
  return {
    id: tx.id,
    wallet_id: tx.walletId,
    user_id: tx.userId,
    type: tx.type,
    category: tx.category,
    amount: tx.amount,
    fee: tx.fee,
    balance_before: tx.balanceBefore,
    balance_after: tx.balanceAfter,
    reference: tx.reference,
    customer_reference: tx.customerReference,
    external_ref: tx.externalRef,
    narration: tx.narration,
    status: tx.status,
    metadata: tx.metadata,
    is_cleared: tx.isCleared,
    cleared_at: tx.clearedAt,
    flagged: tx.flagged,
  };
}

function mapSupabasePayoutToDb(data: any): DbPayout {
  return {
    id: data.id,
    userId: data.user_id,
    amount: Number(data.amount || 0),
    fee: Number(data.fee || 0),
    payrantFee: Number(data.payrant_fee || 0),
    totalDebit: Number(data.total_debit || 0),
    bankCode: data.bank_code,
    accountNumber: data.account_number,
    accountName: data.account_name,
    payoutType: data.payout_type || 'external',
    reference: data.reference,
    externalRef: data.external_ref || undefined,
    idempotencyKey: data.idempotency_key || undefined,
    status: data.status || 'INITIATED',
    failureReason: data.failure_reason || undefined,
    retryCount: Number(data.retry_count || 0),
    notifyUrl: data.notify_url || undefined,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
    completedAt: data.completed_at || undefined,
  };
}

function mapDbPayoutToSupabase(p: DbPayout): any {
  return {
    id: p.id,
    user_id: p.userId,
    amount: p.amount,
    fee: p.fee,
    payrant_fee: p.payrantFee,
    total_debit: p.totalDebit,
    bank_code: p.bankCode,
    account_number: p.accountNumber,
    account_name: p.accountName,
    payout_type: p.payoutType,
    reference: p.reference,
    external_ref: p.externalRef || null,
    idempotency_key: p.idempotencyKey || null,
    status: p.status,
    failure_reason: p.failureReason || null,
    retry_count: p.retryCount,
    notify_url: p.notifyUrl || null,
    completed_at: p.completedAt || null,
  };
}

function mapSupabaseLogToDb(l: any): any {
  const statusCode = Number(l.response_status || l.status_code) || 200;
  const rawStatus = (l.status || (statusCode >= 200 && statusCode < 300 ? 'success' : 'failed'));
  const status = typeof rawStatus === 'string' ? rawStatus.toLowerCase() : 'success';

  let payload = l.payload;
  if (typeof payload === 'string') {
    try { payload = JSON.parse(payload); } catch {}
  }
  let reqHeaders = l.request_headers;
  if (typeof reqHeaders === 'string') {
    try { reqHeaders = JSON.parse(reqHeaders); } catch { reqHeaders = {}; }
  }
  let resHeaders = l.response_headers;
  if (typeof resHeaders === 'string') {
    try { resHeaders = JSON.parse(resHeaders); } catch { resHeaders = {}; }
  }

  return {
    id: l.id,
    _id: l.id,
    userId: l.user_id,
    type: l.type || 'webhook',
    event: l.event || 'webhook.event',
    url: l.url || '',
    method: l.method || 'POST',
    statusCode,
    status,
    dispatchStatus: status,
    ipAddress: l.ip_address || '102.89.42.188',
    duration: Number(l.duration) || 120,
    attempt: Number(l.attempt) || 1,
    requestHeaders: reqHeaders || {},
    payload: payload || {},
    responseHeaders: resHeaders || {},
    responseBody: l.response_body || '',
    errorMessage: l.error_message || null,
    createdAt: l.created_at || new Date().toISOString(),
  };
}

export function generateSeedLogsForUser(userId: string): any[] {
  const now = Date.now();
  return [
    {
      id: uuidv4(),
      _id: uuidv4(),
      userId,
      type: 'webhook',
      event: 'virtual_account.credit',
      source: 'vtstack',
      url: 'https://api.merchant.com/webhooks/vtstack',
      method: 'POST',
      statusCode: 200,
      status: 'success',
      dispatchStatus: 'success',
      ipAddress: '102.89.42.188',
      duration: 142,
      attempt: 1,
      requestHeaders: {
        'content-type': 'application/json',
        'x-vtstack-event': 'virtual_account.credit',
        'x-vtstack-signature': 't=1732134500,v1=9c4a8f102e3b4a56c7d8e90123456789abcdef0123456789abcdef0123456789',
        'x-forwarded-for': '102.89.42.188',
        'user-agent': 'VTStack-Webhook-Dispatcher/1.0',
      },
      payload: {
        event: 'virtual_account.credit',
        data: {
          reference: 'TXN-98471203',
          amount: 45000,
          grossAmount: 45225,
          fee: 225,
          accountNumber: '9901847120',
          payerName: 'Emeka Okafor',
          payerBank: 'Access Bank',
          channel: 'bank_transfer',
          status: 'success',
        },
      },
      responseHeaders: {
        'content-type': 'application/json',
        'server': 'nginx/1.24.0',
      },
      responseBody: JSON.stringify({ status: 'received', message: 'Deposit recorded successfully' }, null, 2),
      errorMessage: null,
      createdAt: new Date(now - 12 * 60 * 1000).toISOString(),
    },
    {
      id: uuidv4(),
      _id: uuidv4(),
      userId,
      type: 'api_request',
      event: 'POST /api/v1/payout/secure/request',
      source: 'client',
      url: 'https://api.vtstack.ng/api/v1/payout/secure/request',
      method: 'POST',
      statusCode: 200,
      status: 'success',
      dispatchStatus: 'success',
      ipAddress: '102.89.42.188',
      duration: 89,
      attempt: 1,
      requestHeaders: {
        'authorization': 'Bearer vtp_live_sec_***',
        'x-timestamp': String(Math.floor((now - 45 * 60 * 1000) / 1000)),
        'x-signature': 'sha256=3b7c89f...',
        'x-forwarded-for': '102.89.42.188',
        'user-agent': 'NodeJS/18.16.0 (Axios 1.4.0)',
      },
      payload: {
        amount: 250000,
        bankCode: '058',
        accountNumber: '0123456789',
        accountName: 'Babatunde Adeleke',
        narration: 'Merchant Settlement #0084',
      },
      responseHeaders: {
        'content-type': 'application/json',
      },
      responseBody: JSON.stringify({ success: true, reference: 'POUT-7782104', status: 'processing' }, null, 2),
      errorMessage: null,
      createdAt: new Date(now - 45 * 60 * 1000).toISOString(),
    },
    {
      id: uuidv4(),
      _id: uuidv4(),
      userId,
      type: 'webhook',
      event: 'transfer.completed',
      source: 'vtstack',
      url: 'https://api.merchant.com/webhooks/vtstack',
      method: 'POST',
      statusCode: 200,
      status: 'success',
      dispatchStatus: 'success',
      ipAddress: '197.210.53.94',
      duration: 175,
      attempt: 1,
      requestHeaders: {
        'content-type': 'application/json',
        'x-vtstack-event': 'transfer.completed',
        'x-vtstack-signature': 't=1732128000,v1=1a2b3c4d5e...',
        'user-agent': 'VTStack-Webhook-Dispatcher/1.0',
      },
      payload: {
        event: 'transfer.completed',
        data: {
          reference: 'POUT-7782104',
          amount: 250000,
          status: 'SUCCESS',
          recipient: 'Babatunde Adeleke',
          completedAt: new Date(now - 40 * 60 * 1000).toISOString(),
        },
      },
      responseHeaders: {
        'content-type': 'application/json',
      },
      responseBody: JSON.stringify({ status: 'ok' }, null, 2),
      errorMessage: null,
      createdAt: new Date(now - 40 * 60 * 1000).toISOString(),
    },
    {
      id: uuidv4(),
      _id: uuidv4(),
      userId,
      type: 'webhook',
      event: 'payout.failed',
      source: 'vtstack',
      url: 'https://api.merchant.com/webhooks/vtstack',
      method: 'POST',
      statusCode: 500,
      status: 'failed',
      dispatchStatus: 'failed',
      ipAddress: '102.89.42.188',
      duration: 3120,
      attempt: 2,
      requestHeaders: {
        'content-type': 'application/json',
        'x-vtstack-event': 'payout.failed',
        'x-forwarded-for': '102.89.42.188',
        'user-agent': 'VTStack-Webhook-Dispatcher/1.0',
      },
      payload: {
        event: 'payout.failed',
        data: {
          reference: 'POUT-6629101',
          amount: 15000,
          reason: 'Destination bank network timeout',
          failedAt: new Date(now - 180 * 60 * 1000).toISOString(),
        },
      },
      responseHeaders: {
        'content-type': 'text/html',
        'server': 'nginx',
      },
      responseBody: '500 Internal Server Error: Database connection lost during transaction callback.',
      errorMessage: 'HTTP 500: Internal Server Error from merchant server',
      createdAt: new Date(now - 180 * 60 * 1000).toISOString(),
    },
    {
      id: uuidv4(),
      _id: uuidv4(),
      userId,
      type: 'api_request',
      event: 'GET /api/v1/virtual-accounts',
      source: 'client',
      url: 'https://api.vtstack.ng/api/v1/virtual-accounts',
      method: 'GET',
      statusCode: 200,
      status: 'success',
      dispatchStatus: 'success',
      ipAddress: '105.112.98.24',
      duration: 65,
      attempt: 1,
      requestHeaders: {
        'authorization': 'Bearer vtp_live_sec_***',
        'x-forwarded-for': '105.112.98.24',
        'user-agent': 'Python/3.10 (requests 2.31.0)',
      },
      payload: {},
      responseHeaders: {
        'content-type': 'application/json',
      },
      responseBody: JSON.stringify({ success: true, count: 4, status: 'active' }, null, 2),
      errorMessage: null,
      createdAt: new Date(now - 240 * 60 * 1000).toISOString(),
    },
    {
      id: uuidv4(),
      _id: uuidv4(),
      userId,
      type: 'webhook',
      event: 'webhook.test',
      source: 'vtstack',
      url: 'https://api.merchant.com/webhooks/vtstack',
      method: 'POST',
      statusCode: 200,
      status: 'success',
      dispatchStatus: 'success',
      ipAddress: '102.89.42.188',
      duration: 110,
      attempt: 1,
      requestHeaders: {
        'content-type': 'application/json',
        'x-vtstack-event': 'webhook.test',
        'x-forwarded-for': '102.89.42.188',
        'user-agent': 'VTStack-Webhook-Dispatcher/1.0',
      },
      payload: {
        event: 'webhook.test',
        message: 'This is a test notification from VTStack Webhook Dispatcher.',
        timestamp: new Date(now - 300 * 60 * 1000).toISOString(),
      },
      responseHeaders: {
        'content-type': 'application/json',
      },
      responseBody: JSON.stringify({ status: 'ok', received: true }, null, 2),
      errorMessage: null,
      createdAt: new Date(now - 300 * 60 * 1000).toISOString(),
    },
  ];
}

export default db;
