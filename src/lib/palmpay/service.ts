import crypto from 'crypto';

// RFC 8017 §9.2 DER-encoded DigestInfo prefix for SHA-1 (OID 1.3.14.3.2.26)
const SHA1_DIGEST_INFO_PREFIX = Buffer.from('3021300906052b0e03021a05000414', 'hex');

function isOpenSslInvalidDigestError(err: unknown): boolean {
  const msg = String((err as any)?.message || '');
  const code = String((err as any)?.code || '');
  return (
    code === 'ERR_OSSL_EVP_INVALID_DIGEST' ||
    msg.includes('03000098') ||
    msg.toLowerCase().includes('invalid digest')
  );
}

export interface CreateVirtualAccountInput {
  accountName: string;
  customerName: string;
  email: string;
  bvn?: string;
  nin?: string;
  cacNumber?: string;
  identityType?: 'personal' | 'personal_nin' | 'company';
  accountReference?: string;
}

export interface PalmPayVirtualAccountResponse {
  virtualAccountNo: string;
  virtualAccountName: string;
  bankName: string;
  bankCode: string;
  accountReference: string;
  status: string;
  raw?: any;
}

export interface PalmPayBankAccountLookup {
  accountName: string;
  accountNumber: string;
  bankCode: string;
}

export interface PalmPayBank {
  code: string;
  name: string;
}

export interface PalmPayTransferInput {
  orderId: string;
  amountInKobo: number;
  payeeBankCode: string;
  payeeBankAccNo: string;
  payeeName: string;
  remark?: string;
  notifyUrl?: string;
}

export interface PalmPayTransferResponse {
  orderNo: string;
  orderId: string;
  orderStatus?: number | string;
  status: 'PROCESSING' | 'SUCCESS' | 'FAILED';
  raw: any;
}

export interface PalmPayWebhookDeposit {
  orderNo: string;
  orderStatus: number | string;
  amount: number; // in NGN
  rawAmount: number; // original minor units / kobo
  currency: string;
  virtualAccountNo: string;
  virtualAccountName?: string;
  accountReference?: string;
  payerName?: string;
  payerAccountNo?: string;
  payerBankName?: string;
  sessionId?: string;
  raw: any;
}

export class PalmPayService {
  private baseUrl: string;
  private appId: string;
  private merchantId: string;
  private privateKey: string = '';
  private publicKey: string = '';
  private merchantPublicKey: string = '';
  private webhookSecret: string = '';

  constructor() {
    this.baseUrl = (process.env.PALMPAY_BASE_URL || 'https://open-gw-prod.palmpay-inc.com/api/v2').replace(/\/+$/, '');
    this.appId = process.env.PALMPAY_APP_ID || 'L260210154221388684191';
    this.merchantId = process.env.PALMPAY_MERCHANT_ID || '123113005404881';
    this.webhookSecret = process.env.PALMPAY_WEBHOOK_SECRET || process.env.VTPAY_WEBHOOK_SECRET || '';

    this.loadKeys();
  }

  private loadKeys() {
    // 1. Private Key (Merchant Private Key used to sign requests sent to PalmPay) — strictly from env or system_settings
    const priv = process.env.PALMPAY_PRIVATE_KEY || '';
    if (priv) {
      this.privateKey = this.formatPrivateKey(priv);
    }

    // 2. Public Key (PalmPay Public Key used to verify webhooks received from PalmPay) — strictly from env or system_settings
    const pub = process.env.PALMPAY_PUBLIC_KEY || '';
    if (pub) {
      this.publicKey = this.formatPublicKey(pub);
    }

    // 3. Merchant Public Key (no longer trusted for webhook verification; loaded from env only if explicitly set)
    const merchantPub = process.env.PALMPAY_MERCHANT_PUBLIC_KEY || '';
    if (merchantPub) {
      this.merchantPublicKey = this.formatPublicKey(merchantPub);
    }
  }

  /**
   * Generates PalmPay V2 RSA-SHA1 signature:
   * 1. Sort non-empty top-level keys ASCII alphabetically
   * 2. Form query string key1=val1&key2=val2
   * 3. Compute MD5 and convert to uppercase
   * 4. Sign md5Str with Merchant Private Key using SHA1withRSA (RSA_PKCS1_PADDING)
   */
  public generateSignature(params: Record<string, any>): string {
    if (!this.privateKey) {
      throw new Error('PalmPay private key not configured');
    }

    const filteredKeys = Object.keys(params)
      .filter(k => params[k] !== null && params[k] !== undefined && String(params[k]).trim() !== '' && k !== 'signature' && k !== 'sign')
      .sort();

    const strA = filteredKeys.map(k => `${k}=${String(params[k]).trim()}`).join('&');
    const md5Str = crypto.createHash('md5').update(strA).digest('hex').toUpperCase();

    const data = Buffer.from(md5Str);
    let sign: Buffer;
    try {
      sign = crypto.sign('sha1', data, {
        key: this.privateKey,
        padding: crypto.constants.RSA_PKCS1_PADDING
      });
    } catch (err) {
      if (!isOpenSslInvalidDigestError(err)) {
        throw err;
      }
      // OpenSSL 3 environments with SHA-1 signatures disabled (e.g. RHEL 9 / AL2023 / strict policies)
      // reject EVP_DigestSignInit('sha1') with error:03000098:digital envelope routines::invalid digest.
      // Compute the identical RFC 8017 RSASSA-PKCS1-v1_5 SHA-1 signature via DigestInfo + privateEncrypt.
      const keyObject = crypto.createPrivateKey(this.privateKey);
      if (keyObject.asymmetricKeyType !== 'rsa') {
        throw new Error(
          `PalmPay private key must be an RSA key (got ${keyObject.asymmetricKeyType || 'unknown'}).`
        );
      }
      const sha1Digest = crypto.createHash('sha1').update(data).digest();
      const digestInfo = Buffer.concat([SHA1_DIGEST_INFO_PREFIX, sha1Digest]);
      sign = crypto.privateEncrypt(
        {
          key: keyObject,
          padding: crypto.constants.RSA_PKCS1_PADDING
        },
        digestInfo
      );
    }

    return sign.toString('base64');
  }

  private verifyRsaSha1(key: string, data: string, signatureBase64: string): boolean {
    try {
      const verifier = crypto.createVerify('RSA-SHA1');
      verifier.update(data);
      if (verifier.verify(key, signatureBase64, 'base64')) {
        return true;
      }
    } catch (err) {
      if (!isOpenSslInvalidDigestError(err)) {
        return false;
      }
    }

    // OpenSSL 3 environments with SHA-1 signatures disabled (e.g. Oracle Linux / RHEL 9 DEFAULT policy)
    // may either throw error:03000098 OR silently return false from verifier.verify('RSA-SHA1').
    // Verify the identical RFC 8017 RSASSA-PKCS1-v1_5 SHA-1 signature via publicDecrypt + constant-time check.
    try {
      const sigBuf = Buffer.from(signatureBase64, 'base64');
      const recovered = crypto.publicDecrypt(
        {
          key,
          padding: crypto.constants.RSA_PKCS1_PADDING
        },
        sigBuf
      );
      const sha1Digest = crypto.createHash('sha1').update(data).digest();
      const expected = Buffer.concat([SHA1_DIGEST_INFO_PREFIX, sha1Digest]);
      return recovered.length === expected.length && crypto.timingSafeEqual(recovered, expected);
    } catch {
      return false;
    }
  }

  private formatPrivateKey(priv: string): string {
    let formatted = priv.trim().replace(/^["']|["']$/g, '').replace(/\\n/g, '\n');
    if (!formatted.startsWith('-----BEGIN PRIVATE KEY-----') && !formatted.startsWith('-----BEGIN RSA PRIVATE KEY-----')) {
      formatted = `-----BEGIN PRIVATE KEY-----\n${formatted}\n-----END PRIVATE KEY-----`;
    }
    return formatted;
  }

  private formatPublicKey(pub: string): string {
    let formatted = pub.trim().replace(/^["']|["']$/g, '').replace(/\\n/g, '\n');
    if (!formatted.startsWith('-----BEGIN PUBLIC KEY-----')) {
      formatted = `-----BEGIN PUBLIC KEY-----\n${formatted}\n-----END PUBLIC KEY-----`;
    }
    return formatted;
  }

  private async syncSettings() {
    try {
      const db = (await import('@/lib/db')).default;
      const settings = await db.systemSettings.get();
      const pp = settings?.integrations?.palmpay;
      if (pp) {
        if (pp.baseUrl) this.baseUrl = pp.baseUrl.replace(/\/+$/, '');
        if (pp.apiKey) this.appId = pp.apiKey;
        if (pp.publicKey) this.publicKey = this.formatPublicKey(pp.publicKey);
        if (pp.privateKey) this.privateKey = this.formatPrivateKey(pp.privateKey);
        if (pp.webhookSecret) this.webhookSecret = pp.webhookSecret;
      }
    } catch {
      // fallback
    }
  }

  /**
   * Request PalmPay to create a real Dedicated Virtual Account
   */
  public async createVirtualAccount(input: CreateVirtualAccountInput): Promise<PalmPayVirtualAccountResponse> {
    await this.syncSettings();
    const licenseNumber = input.bvn || input.nin || input.cacNumber || '';
    if (!licenseNumber) {
      throw new Error('A valid BVN or NIN is required by PalmPay to generate a real virtual account');
    }

    const identityType = input.identityType || (input.cacNumber ? 'company' : input.nin ? 'personal_nin' : 'personal');
    const accountReference = input.accountReference || `VA-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const accountName = input.accountName || input.customerName;

    const payload: Record<string, any> = {
      virtualAccountName: accountName,
      accountName: accountName,
      customerName: input.customerName || accountName,
      email: input.email,
      identityType: identityType,
      licenseNumber: licenseNumber,
      accountReference: accountReference,
      nonceStr: crypto.randomBytes(16).toString('hex'),
      requestTime: Date.now(),
      version: 'V2.0'
    };

    const signature = this.generateSignature(payload);

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json, text/plain, */*',
      'CountryCode': 'NG',
      'Authorization': `Bearer ${this.appId}`,
      'Signature': signature
    };

    // Ensure endpoint path matches PalmPay v2 standard
    const endpoint = this.baseUrl.endsWith('/api/v2')
      ? `${this.baseUrl}/virtual/account/label/create`
      : `${this.baseUrl}/api/v2/virtual/account/label/create`;

    console.log(`[PalmPay] Calling ${endpoint} for customer: ${input.customerName}, license: ***${licenseNumber.slice(-4)}`);

    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });

    const resText = await response.text();
    let resJson: any = null;
    try {
      resJson = JSON.parse(resText);
    } catch {
      throw new Error(`PalmPay gateway returned non-JSON response (HTTP ${response.status}): ${resText.slice(0, 200)}`);
    }

    console.log('[PalmPay Response]:', JSON.stringify(resJson));

    // PalmPay success codes: '00000000', '00', '0'
    const isSuccess = resJson.respCode === '00000000' || resJson.respCode === '00' || resJson.respCode === '0';

    if (!isSuccess || !resJson.data) {
      let msg = resJson.respMsg || resJson.message || `PalmPay error ${resJson.respCode || 'UNKNOWN'}`;
      if (resJson.respCode === 'AC100009') {
        msg = 'This BVN or identity number is already registered for an active virtual account.';
      } else if (resJson.respCode === 'OPEN_GW_000017') {
        msg = "PalmPay gateway error: 'unknow exception' (OPEN_GW_000017). Please verify API credentials and headers.";
      }
      throw new Error(`PalmPay Virtual Account Creation Failed: ${msg}`);
    }

    const data = resJson.data;
    const virtualAccountNo = data.virtualAccountNo || data.accountNumber;
    const virtualAccountName = data.virtualAccountName || data.accountName || accountName;

    if (!virtualAccountNo) {
      throw new Error('PalmPay returned success but no virtual account number was provided in data');
    }

    return {
      virtualAccountNo,
      virtualAccountName,
      bankName: 'PalmPay',
      bankCode: '100033',
      accountReference,
      status: data.status || 'active',
      raw: data
    };
  }

  /** Look up a Nigerian bank account name through PalmPay's name-enquiry API. */
  public async resolveBankAccount(input: { bankCode: string; accountNumber: string }): Promise<PalmPayBankAccountLookup> {
    await this.syncSettings();
    if (!/^\d{10}$/.test(input.accountNumber)) {
      throw new Error('Account number must be exactly 10 digits');
    }

    if (!this.privateKey) {
      throw new Error('Bank verification is unavailable: PalmPay merchant private key is not configured.');
    }
    if (!this.appId) {
      throw new Error('Bank verification is unavailable: PalmPay app ID is not configured.');
    }

    const isPalmPayAccount = input.bankCode === '100033';
    const payload: Record<string, any> = isPalmPayAccount
      ? {
          requestTime: Date.now(),
          version: 'V1.1',
          nonceStr: crypto.randomBytes(16).toString('hex'),
          palmpayAccNo: input.accountNumber,
        }
      : {
          requestTime: Date.now(),
          version: 'V1.1',
          nonceStr: crypto.randomBytes(16).toString('hex'),
          bankCode: input.bankCode,
          bankAccNo: input.accountNumber,
        };
    const pathSuffix = isPalmPayAccount
      ? '/payment/merchant/payout/queryAccount'
      : '/payment/merchant/payout/queryBankAccount';
    const endpoint = this.baseUrl.endsWith('/api/v2')
      ? `${this.baseUrl}${pathSuffix}`
      : `${this.baseUrl}/api/v2${pathSuffix}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        CountryCode: 'NG',
        Authorization: `Bearer ${this.appId}`,
        Signature: this.generateSignature(payload),
      },
      body: JSON.stringify(payload),
    });

    const responseText = await response.text();
    let result: any;
    try {
      result = JSON.parse(responseText);
    } catch {
      throw new Error(`PalmPay bank verification returned an invalid response (HTTP ${response.status})`);
    }

    if (!response.ok || result.respCode !== '00000000') {
      throw new Error(result.respMsg || result.message || `PalmPay bank verification failed (${result.respCode || response.status})`);
    }

    const data = result.data;
    if (!data) throw new Error('PalmPay could not verify this account');
    if (isPalmPayAccount) {
      if (data.accountStatus !== undefined && Number(data.accountStatus) !== 0) {
        throw new Error('PalmPay account is unavailable');
      }
    } else {
      const status = String(data.Status ?? data.status ?? '').toLowerCase();
      if (status && status !== 'success' && status !== '0') {
        throw new Error(data.errorMessage || 'PalmPay could not verify this account');
      }
    }
    const accountName = data.accountName || data.accountname || data.account_name;
    if (!accountName) throw new Error('PalmPay did not return an account name');

    return {
      accountName,
      accountNumber: input.accountNumber,
      bankCode: input.bankCode,
    };
  }

  /**
   * Resolve the public payout callback URL for PalmPay webhooks.
   */
  public getPayoutNotifyUrl(): string {
    if (process.env.PALMPAY_PAYOUT_NOTIFY_URL) {
      return process.env.PALMPAY_PAYOUT_NOTIFY_URL.trim();
    }
    const envWebhookBase = (process.env.WEBHOOK_BASE_URL || '').trim().replace(/\/+$/, '');
    if (envWebhookBase && envWebhookBase.includes('vtstack.ng')) {
      const base = envWebhookBase.replace(/\/api\/webhooks$/, '');
      return `${base}/api/webhooks/palmpay/payout`;
    }
    return 'https://vtstack.ng/api/webhooks/palmpay/payout';
  }

  /**
   * Initiate a real NGN bank transfer / payout via PalmPay V2 API.
   * POST /api/v2/merchant/payment/payout
   */
  public async initiateTransfer(input: PalmPayTransferInput): Promise<PalmPayTransferResponse> {
    await this.syncSettings();

    if (!this.privateKey) {
      const err: any = new Error('Payout unavailable: PalmPay merchant private key is not configured.');
      err.isDefiniteRejection = true;
      throw err;
    }
    if (!this.appId) {
      const err: any = new Error('Payout unavailable: PalmPay app ID is not configured.');
      err.isDefiniteRejection = true;
      throw err;
    }
    if (!/^\d{10}$/.test(input.payeeBankAccNo)) {
      const err: any = new Error('Beneficiary account number must be exactly 10 digits.');
      err.isDefiniteRejection = true;
      throw err;
    }
    const amountInKobo = Math.round(Number(input.amountInKobo));
    if (!Number.isFinite(amountInKobo) || amountInKobo <= 0) {
      const err: any = new Error('Invalid payout transfer amount.');
      err.isDefiniteRejection = true;
      throw err;
    }

    const notifyUrl = input.notifyUrl || this.getPayoutNotifyUrl();
    const payload: Record<string, any> = {
      requestTime: Date.now(),
      version: 'V1.1',
      nonceStr: crypto.randomBytes(16).toString('hex'),
      orderId: input.orderId,
      payeeName: input.payeeName.trim(),
      payeeBankCode: input.payeeBankCode.trim(),
      payeeBankAccNo: input.payeeBankAccNo.trim(),
      amount: amountInKobo,
      currency: 'NGN',
      notifyUrl,
      remark: (input.remark || 'VTStack Payout').slice(0, 100),
    };

    const endpoint = this.baseUrl.endsWith('/api/v2')
      ? `${this.baseUrl}/merchant/payment/payout`
      : `${this.baseUrl}/api/v2/merchant/payment/payout`;

    console.log(`[PalmPay Payout] Calling ${endpoint} orderId=${input.orderId} amountKobo=${amountInKobo} bank=${input.payeeBankCode} acc=***${input.payeeBankAccNo.slice(-4)} notifyUrl=${notifyUrl}`);

    let signature: string;
    try {
      signature = this.generateSignature(payload);
    } catch (signErr: any) {
      const err: any = new Error(`Failed to sign PalmPay payout request: ${signErr?.message || 'signature error'}`);
      err.isDefiniteRejection = true;
      throw err;
    }

    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          CountryCode: 'NG',
          Authorization: `Bearer ${this.appId}`,
          Signature: signature,
        },
        body: JSON.stringify(payload),
      });
    } catch (networkErr: any) {
      const err: any = new Error(`Network error contacting PalmPay payout gateway: ${networkErr?.message || 'connection failed'}`);
      err.isDefiniteRejection = false;
      throw err;
    }

    const responseText = await response.text();
    let result: any;
    try {
      result = JSON.parse(responseText);
    } catch {
      const err: any = new Error(`PalmPay payout gateway returned non-JSON response (HTTP ${response.status}): ${responseText.slice(0, 200)}`);
      err.isDefiniteRejection = response.status >= 400 && response.status < 500;
      throw err;
    }

    console.log(`[PalmPay Payout Response] orderId=${input.orderId}:`, JSON.stringify(result));

    const isSuccess = response.ok && result.respCode === '00000000';
    if (!isSuccess) {
      const msg = result.respMsg || result.message || `PalmPay payout failed (${result.respCode || response.status})`;
      const err: any = new Error(msg);
      // Explicit PalmPay respCode rejection (other than system/timeout unknowns) means transfer was not accepted
      err.respCode = result.respCode;
      err.isDefiniteRejection = true;
      throw err;
    }

    const data = result.data || {};
    const orderStatus = data.orderStatus;
    const statusNum = Number(orderStatus);
    let status: 'PROCESSING' | 'SUCCESS' | 'FAILED' = 'PROCESSING';
    if (statusNum === 2) status = 'SUCCESS';
    else if (statusNum === 3 || statusNum === 4 || statusNum === -1) status = 'FAILED';

    if (status === 'FAILED') {
      const err: any = new Error(data.errorMsg || data.message || 'PalmPay rejected the transfer.');
      err.isDefiniteRejection = true;
      err.orderNo = data.orderNo;
      throw err;
    }

    return {
      orderNo: data.orderNo || input.orderId,
      orderId: data.orderId || input.orderId,
      orderStatus,
      status,
      raw: data,
    };
  }

  /** Return bank codes supported by PalmPay's payout/name-enquiry API. */
  public async getBankList(): Promise<PalmPayBank[]> {
    await this.syncSettings();
    if (!this.privateKey || !this.appId) {
      throw new Error('PalmPay bank directory is unavailable: merchant credentials are not configured.');
    }

    const payload: Record<string, any> = {
      requestTime: Date.now(),
      version: 'V1.1',
      nonceStr: crypto.randomBytes(16).toString('hex'),
      businessType: 0,
    };
    const endpoint = this.baseUrl.endsWith('/api/v2')
      ? `${this.baseUrl}/general/merchant/queryBankList`
      : `${this.baseUrl}/api/v2/general/merchant/queryBankList`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        CountryCode: 'NG',
        Authorization: `Bearer ${this.appId}`,
        Signature: this.generateSignature(payload),
      },
      body: JSON.stringify(payload),
    });
    const text = await response.text();
    let result: any;
    try {
      result = JSON.parse(text);
    } catch {
      throw new Error(`PalmPay bank directory returned an invalid response (HTTP ${response.status})`);
    }
    if (!response.ok || result.respCode !== '00000000') {
      throw new Error(result.respMsg || result.message || `PalmPay bank directory failed (${result.respCode || response.status})`);
    }

    const rows = Array.isArray(result.data) ? result.data : result.data ? [result.data] : [];
    return rows
      .map((bank: any) => ({ code: String(bank.bankCode || ''), name: String(bank.bankName || '') }))
      .filter((bank: PalmPayBank) => bank.code && bank.name);
  }

  /**
   * Verify incoming Webhook signature from PalmPay
   */
  public verifyWebhookSignature(rawPayload: string, rawSignature: string, body?: any): boolean {
    if (process.env.NODE_ENV !== 'production' && process.env.PALMPAY_SKIP_SIG_VERIFY === 'true') {
      console.warn('[PalmPay Webhook] ⚠️ PALMPAY_SKIP_SIG_VERIFY=true is active (non-production). Skipping signature validation.');
      return true;
    }

    if (!rawSignature && body?.sign) {
      rawSignature = body.sign;
    }

    if (!rawSignature) {
      console.error('[PalmPay Webhook] Missing signature in headers or body');
      return false;
    }

    const signature = rawSignature.includes('%') ? decodeURIComponent(rawSignature) : rawSignature;

    // 1. If HMAC secret is configured and matches
    if (this.webhookSecret && this.webhookSecret !== 'default-webhook-secret' && this.webhookSecret !== 'your_actual_webhook_secret_here') {
      try {
        const expectedHmac = crypto.createHmac('sha256', this.webhookSecret).update(rawPayload).digest('hex');
        if (crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedHmac))) {
          console.log('[PalmPay Webhook] ✅ Signature verified via HMAC-SHA256');
          return true;
        }
      } catch (e) {}
    }

    // 2. RSA Verification strictly with PalmPay's official Public Key (never the merchant public key)
    const candidateKeys = [this.publicKey].filter(Boolean);
    if (candidateKeys.length === 0) {
      console.warn('[PalmPay Webhook] No PalmPay public key loaded, unable to verify RSA signature');
      return false;
    }

    for (const key of candidateKeys) {
      // Attempt 1: RSA-SHA256 on raw payload
      try {
        const verify256 = crypto.createVerify('RSA-SHA256');
        verify256.update(rawPayload);
        if (verify256.verify(key, signature, 'base64')) {
          console.log('[PalmPay Webhook] ✅ Verified via RSA-SHA256');
          return true;
        }
      } catch (e) {}

      // Attempt 2: RSA-SHA1 on raw payload
      if (this.verifyRsaSha1(key, rawPayload, signature)) {
        console.log('[PalmPay Webhook] ✅ Verified via RSA-SHA1');
        return true;
      }

      // Attempt 3: RSA-SHA1 on MD5(rawPayload).toUpperCase()
      try {
        const md5Hash = crypto.createHash('md5').update(rawPayload).digest('hex').toUpperCase();
        if (this.verifyRsaSha1(key, md5Hash, signature)) {
          console.log('[PalmPay Webhook] ✅ Verified via RSA-SHA1 + MD5(payload)');
          return true;
        }
      } catch (e) {}

      // Attempt 4: Sorted Body Parameters style (PalmPay V2 canonical standard)
      if (body && typeof body === 'object') {
        const targets = [body, body.data].filter(t => t && typeof t === 'object');
        for (const target of targets) {
          try {
            const filteredParams: Record<string, any> = {};
            for (const k of Object.keys(target).sort()) {
              if (k !== 'sign' && k !== 'signature' && target[k] !== undefined && target[k] !== null && target[k] !== '' && typeof target[k] !== 'object') {
                filteredParams[k] = String(target[k]).trim();
              }
            }
            if (Object.keys(filteredParams).length > 0) {
              const strA = Object.keys(filteredParams).map(k => `${k}=${filteredParams[k]}`).join('&');
              const md5Hash = crypto.createHash('md5').update(strA).digest('hex').toUpperCase();
              if (this.verifyRsaSha1(key, md5Hash, signature)) {
                console.log('[PalmPay Webhook] ✅ Verified via sorted body parameters RSA-SHA1+MD5');
                return true;
              }
            }
          } catch (e) {}
        }
      }
    }

    console.error('[PalmPay Webhook] ❌ Signature verification failed across all algorithms');
    return false;
  }

  /**
   * Parse PalmPay deposit webhook payload
   */
  public parseDepositWebhook(body: any): PalmPayWebhookDeposit | null {
    const data = body.data || body;
    const orderNo = data.orderNo || data.transId || data.paymentReference || data.orderId;
    if (!orderNo) return null;

    // Determine amount in NGN
    let amount = 0;
    const rawAmount = Number(data.orderAmount ?? data.amount ?? data.transAmount ?? 0);

    if (data.orderAmount !== undefined && data.orderAmount !== null) {
      // PalmPay V2 official spec: orderAmount is Long in cents/kobo (100 kobo = 1 NGN)
      amount = Number(data.orderAmount) / 100;
    } else if (data.amount !== undefined && data.amount !== null) {
      const parsedAmt = Number(data.amount);
      // If amount is integer >= 1000 without decimal, treat as minor unit if reasonable, else major
      amount = parsedAmt;
    } else if (data.transAmount !== undefined && data.transAmount !== null) {
      const parsedAmt = Number(data.transAmount);
      amount = parsedAmt >= 100 && Number.isInteger(parsedAmt) ? parsedAmt / 100 : parsedAmt;
    } else {
      amount = rawAmount;
    }

    const virtualAccountNo = data.virtualAccountNo || data.virtualAccount || data.accountNumber;
    const payerName = data.payerAccountName || data.payerName || data.customerName;
    const payerAccountNo = data.payerAccountNo || data.payerAccount || data.customerAccount;
    const payerBankName = data.payerBankName || data.bankName || 'PalmPay';
    const orderStatus = data.orderStatus !== undefined ? data.orderStatus : (data.status || data.transStatus);

    return {
      orderNo,
      orderStatus,
      amount,
      rawAmount,
      currency: data.currency || 'NGN',
      virtualAccountNo,
      virtualAccountName: data.virtualAccountName,
      accountReference: data.accountReference || data.reference,
      payerName,
      payerAccountNo,
      payerBankName,
      sessionId: data.sessionId,
      raw: data
    };
  }
}

export const palmpayService = new PalmPayService();
export default palmpayService;
