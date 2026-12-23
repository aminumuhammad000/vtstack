export interface BlogPost {
  slug: string;
  title: string;
  excerpt: string;
  category: 'Payments & APIs' | 'Virtual Accounts' | 'KYC & Verification' | 'Developer & Webhooks' | 'Payouts & Settlements' | 'Security & Setup';
  readTime: string;
  publishedAt: string;
  author: {
    name: string;
    role: string;
    avatar: string;
  };
  tags: string[];
  content: string;
}

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: 'how-to-integrate-payment-apis-into-your-website-or-mobile-app',
    title: 'How to Integrate Payment APIs Into Your Website or Mobile App',
    excerpt: 'Learn how payment API integration works, the step-by-step setup process, webhook verification, important security practices, and how developers in Nigeria can use VTStack to build payment-enabled apps.',
    category: 'Payments & APIs',
    readTime: '8 min read',
    publishedAt: 'December 22, 2026',
    author: {
      name: 'Aminu Muhammad',
      role: 'Founder & Technical Lead',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80'
    },
    tags: ['Payment APIs', 'Nigeria Payments', 'Webhooks', 'Virtual Accounts', 'Security', 'Developers'],
    content: `
Modern websites and mobile applications need reliable payment systems to operate effectively. Whether you are building an e-commerce platform, a fintech application, a subscription service or a digital marketplace, providing customers with a convenient way to make payments is essential.

Payment APIs make this possible by allowing developers to connect their applications to payment infrastructure without building an entire payment processing system from scratch.

In this guide, we will explain how payment API integration works, the steps involved, important security practices and how developers can use payment infrastructure such as VTStack to build payment-enabled applications.

## What Is a Payment API?

A Payment API (Application Programming Interface) is a set of endpoints and communication rules that allows your website or mobile application to interact with a payment service.

Instead of developing your own banking infrastructure, you connect your application to an existing payment provider through API requests.

For example, when a customer makes a payment on an online shopping platform, the application communicates with the payment provider to process or record the transaction and receive its status.

Payment APIs can support different operations, including:

- Accepting customer payments.
- Creating dedicated virtual bank accounts.
- Checking transaction statuses.
- Receiving payment notifications.
- Verifying bank account details.
- Processing payouts and transfers.

The available features depend on the payment provider and its API capabilities.

## How Does Payment API Integration Work?

A typical payment integration involves three major components:

**1. Frontend Application**

This is the interface customers interact with. It could be a website built with React or a mobile application developed with Flutter or React Native.

**2. Backend Server**

The backend handles sensitive operations, communicates with the payment provider, processes transaction information and updates your application database.

**3. Payment Provider**

The payment provider supplies the infrastructure and API endpoints required to perform payment-related operations.

### Understanding the Payment Flow

A typical integration follows this process:

1. A customer initiates a payment or requests a funding account.
2. The frontend sends the request to your backend.
3. Your backend authenticates with the payment provider.
4. The provider processes the request and returns a response.
5. Your backend stores the relevant transaction information.
6. A webhook notifies your backend when the payment event occurs.
7. Your application verifies the event and updates the customer's transaction status or wallet balance.

This architecture helps separate customer-facing operations from sensitive financial processes.

## Step-by-Step: How to Integrate a Payment API

### Step 1: Choose a Payment API Provider

Before writing any integration code, choose a payment provider that supports the operations your application requires.

Consider the following factors:

- API documentation and developer experience.
- Supported payment methods.
- Transaction fees.
- Webhook support.
- Security and authentication.
- Transaction monitoring.
- Technical support.
- Availability of testing or sandbox environments.

For Nigerian applications, consider providers that support the local banking and payment infrastructure required by your business.

### Step 2: Create an Account and Obtain API Credentials

After selecting your payment provider, register an account and access its developer dashboard.

Most payment platforms provide API credentials that identify and authorize your application.

These credentials may include:

- Public API keys.
- Secret API keys.
- Test credentials.
- Live production credentials.
- Webhook configuration details.

For VTStack, developers can generate API keys from the Developer section of the dashboard.

> **Important:** Never expose secret API keys in frontend JavaScript, mobile application source code or public GitHub repositories.

Store sensitive credentials securely on your backend using environment variables or a dedicated secrets manager.

### Step 3: Configure Your Backend

Your backend acts as the communication layer between your application and the payment provider.

For example, if you are building a Node.js application, you can use Axios or the built-in Fetch API to send HTTP requests.

A simplified example:

\`\`\`javascript
const response = await fetch(
  "https://api.vtstack.ng/api/virtual-accounts",
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.VTSTACK_API_KEY
    },
    body: JSON.stringify({
      firstName: "Hassan",
      lastName: "Ibrahim",
      email: "hassan@example.com",
      phone: "08012345678",
      bvn: "CUSTOMER_BVN",
      reference: "customer_102"
    })
  }
);

const result = await response.json();

if (!response.ok) {
  throw new Error(result.message || "Account creation failed");
}

console.log(result);
\`\`\`

This example demonstrates how a backend can request a dedicated virtual account through VTStack.

In a real application, validate customer information, handle API errors and store the returned account information securely.

Never use example customer credentials as real customer information.

### Step 4: Handle API Responses

When your backend sends a request, the payment provider returns a response.

Your application must interpret the response correctly.

For example, a successful virtual account creation may return:

- Account number.
- Account name.
- Bank name.
- Account status.
- Transaction or account reference.

Your backend can then save these details and make the account information available to the customer.

Always handle unsuccessful responses, network errors and invalid requests. Do not assume that every API request will succeed.

### Step 5: Configure Webhooks

Webhooks are one of the most important parts of payment API integration.

A webhook is an automatic notification sent from a payment provider to your backend when a particular event occurs.

For example, when a customer transfers money into a dedicated virtual account, the payment infrastructure can notify your application that a deposit has occurred.

Without properly configured webhooks, your application may not receive automatic payment notifications.

To implement webhooks:

1. Create a backend endpoint to receive webhook requests.
2. Configure the endpoint URL in your payment provider's dashboard.
3. Implement the provider's required signature verification method.
4. Validate the incoming event.
5. Check whether the transaction has already been processed.
6. Update your database only after successful verification.
7. Return the appropriate HTTP response.

For example, your webhook endpoint could be:

\`\`\`text
https://yourdomain.com/api/webhooks/vtstack
\`\`\`

The endpoint must be publicly accessible over HTTPS in production.

### Step 6: Verify Transactions Before Updating Wallet Balances

One common mistake developers make is crediting customer wallets immediately after receiving a payment notification without verifying the transaction.

This can create serious security and financial problems.

Before updating a customer's wallet balance, your backend should:

- Verify the webhook signature according to the provider's documentation.
- Confirm that the transaction status is successful.
- Validate the transaction reference.
- Confirm the amount and currency.
- Ensure the transaction belongs to the correct customer.
- Check that the transaction has not already been processed.

Never rely on frontend responses or customer screenshots as proof of payment.

### Step 7: Test Your Integration

Before launching your application, thoroughly test the integration.

Important test scenarios include:

- Successful account creation.
- Invalid customer information.
- Missing API credentials.
- Failed API requests.
- Delayed webhook notifications.
- Duplicate webhook notifications.
- Network interruptions.
- Incorrect transaction references.
- Failed or reversed transactions.

Use test credentials and sandbox facilities where supported. Do not experiment with live customer funds.

### Step 8: Deploy to Production

Once testing is complete, prepare your integration for production.

Before going live:

- Replace test credentials with production credentials.
- Confirm that secret keys are stored securely.
- Ensure webhook endpoints use HTTPS.
- Enable appropriate logging and monitoring.
- Implement duplicate transaction protection.
- Configure error handling.
- Test a controlled live transaction.

Monitor your integration after deployment to identify unexpected errors and payment delays.

## Important Security Practices for Payment API Integration

Security should be considered throughout the development process, not added after deployment.

Here are some important practices:

**1. Protect API Credentials**

Never expose secret API keys in browser code, mobile applications or public repositories.

**2. Verify Webhook Signatures**

Always follow the payment provider's documented signature verification process to establish the authenticity of incoming webhook events.

**3. Implement Idempotency**

Idempotency prevents the same transaction from being processed more than once.

For example, if your server receives the same successful deposit notification twice, it should not credit the customer's wallet twice.

Use unique transaction references and database constraints to prevent duplicate processing.

**4. Maintain Transaction Records**

Store transaction references, amounts, statuses, timestamps and relevant customer information for reconciliation and auditing.

**5. Validate All Incoming Requests**

Do not trust information received directly from frontend applications. Validate sensitive operations on your backend.

## How VTStack Helps Developers Integrate Payment Infrastructure

Developers building fintech applications, digital platforms and VTU businesses need payment infrastructure that can support their operations.

VTStack provides API-based infrastructure for developers and businesses that need to manage virtual accounts, payment collections and other financial operations.

With VTStack, developers can access features such as:

- **Dedicated Virtual Accounts:** Create dedicated PalmPay virtual accounts for customers.
- **Payment Notifications:** Receive transaction notifications through webhooks.
- **Bank Verification:** Verify recipient bank account details before initiating transfers.
- **Developer API Access:** Connect your backend applications to VTStack through API requests.
- **Payment Infrastructure:** Build customer funding and transaction workflows without developing the underlying banking integration from scratch.

Whether you are developing a VTU platform, a fintech application or a digital business, VTStack provides infrastructure that can help simplify payment-related development.

## Common Mistakes to Avoid When Integrating Payment APIs

Even experienced developers can encounter problems during payment integration.

Avoid these common mistakes:

1. Exposing secret API credentials in frontend code.
2. Failing to verify webhook signatures.
3. Crediting wallets without validating transactions.
4. Ignoring duplicate webhook notifications.
5. Failing to handle API errors and network timeouts.
6. Using test credentials in production.
7. Failing to maintain transaction records.
8. Assuming that a successful API response always means the final transaction has been completed.

Following proper development and security practices can significantly improve the reliability of your payment integration.

## Conclusion

Integrating a payment API into your website or mobile application does not have to be complicated.

By choosing the right payment provider, securing your API credentials, implementing backend communication, configuring webhooks and validating transactions, you can build a reliable payment experience for your customers.

The most important thing is to build your integration with security, accuracy and reliability in mind.

If you are developing a fintech application, VTU platform, online marketplace or another digital product, explore the VTStack developer infrastructure and see how its APIs can support your payment operations.

**Ready to build?**

Visit https://vtstack.ng to get started.

Explore the developer documentation: https://vtstack.ng/api-docs
    `
  },
  {
    slug: 'how-to-generate-real-palmpay-virtual-accounts',
    title: 'Complete Guide: How to Generate Real PalmPay Virtual Accounts on VTStack',
    excerpt: 'Learn how to generate real PalmPay dedicated virtual bank accounts for your customers, why an 11-digit BVN is mandatory, and how funds automatically credit your wallet upon transfer.',
    category: 'Virtual Accounts',
    readTime: '6 min read',
    publishedAt: 'November 15, 2026',
    author: {
      name: 'Aminu Muhammad',
      role: 'Founder & Technical Lead',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80'
    },
    tags: ['Virtual Accounts', 'PalmPay', 'NUBAN', 'Collections', 'BVN'],
    content: `
Virtual Accounts are the backbone of modern automated collections in Nigeria. Instead of sharing a single corporate bank account and asking customers to upload payment receipts, VTStack issues real, dedicated PalmPay NUBAN account numbers mapped directly to your user accounts.

When a customer transfers money from any Nigerian bank app such as GTBank, Access Bank, Zenith Bank, Kuda, or OPay to their dedicated PalmPay account, the payment is verified via instant webhook and credited directly to your VTStack wallet.

## 1. Why Real Virtual Accounts Require BVN or NIN Verification

In compliance with the Central Bank of Nigeria (CBN) Tier-1 banking regulations and PalmPay's compliance framework:

- Real NUBAN Accounts: VTStack strictly interfaces with PalmPay's live V2 banking gateway (/api/v2/virtual/account/label/create) to generate genuine 10-digit NUBAN accounts.
- Identity Verification: An 11-digit Bank Verification Number (BVN) or National Identity Number (NIN) matching the customer's legal name is mandatory.
- Instant Activation: Real virtual accounts are generated instantly once the identity details pass verification.

> Important Note: Fake or placeholder BVNs (such as 12345678901) will be rejected by the PalmPay gateway. Always ensure the BVN or NIN matches the customer's real name.

## 2. Step-by-Step: Generating a Virtual Account on the Dashboard

Follow these simple steps to generate your first collection account:

### Step 1: Sign In and Navigate to Virtual Accounts
1. Log in to your account at https://vtstack.ng/login
2. From the user sidebar, click on Virtual Accounts.
3. You will see your existing active collection accounts and summary statistics.

### Step 2: Open Account Creation
1. Click the "Create Virtual Account" button at the top right of the page.
2. The account creation modal will appear.

### Step 3: Enter Legal Details
Provide the following information:
- Customer / Account Name: Enter the full legal name (for example, Aminu Muhammad).
- Email Address: The customer's active email for transaction receipts.
- Account Alias: A friendly label (for example, Main Store Collection or Client Deposits).
- Identity Verification: Enter the 11-digit BVN or National Identity Number.

### Step 4: Submit and Confirm
1. Click "Generate Real Account".
2. VTStack encrypts and transmits the request directly to PalmPay's banking infrastructure.
3. Within 1 to 3 seconds, your real PalmPay NUBAN (10 digits), Account Name, and Bank Name (PalmPay) will be created and displayed on your dashboard.

## 3. How Bank Transfers Credit Your Wallet

Once your account is created, you can accept live customer payments:

1. Customer Transfer: The customer opens any Nigerian mobile banking app, selects PalmPay as the destination bank, and enters their 10-digit virtual account number.
2. Account Name Resolution: The bank app displays the resolved account name (for example, VTStack - Aminu Muhammad).
3. PalmPay Instant Webhook: When the transfer is completed, PalmPay dispatches a cryptographically signed webhook to https://vtstack.ng/api/webhooks/palmpay.
4. Signature Verification: VTStack verifies the incoming RSA-SHA1 digital signature using PalmPay's platform public key.
5. Instant Wallet Credit: Your wallet balance is credited in real time.
6. Transaction Ledger: A detailed transaction receipt is saved, and you receive an instant in-app notification.

## 4. Generating Virtual Accounts via API (For Developers)

If you are building an automated platform or mobile app, you can create virtual accounts programmatically:

\`\`\`bash
curl -X POST https://vtstack.ng/api/virtual-accounts \\
  -H "Authorization: Bearer vtp_live_YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "customerName": "Aminu Muhammad",
    "email": "customer@example.com",
    "bvn": "12345678901",
    "alias": "Primary Checkout"
  }'
\`\`\`

### Example JSON Response:
\`\`\`json
{
  "success": true,
  "message": "Real PalmPay virtual account created successfully.",
  "data": {
    "accountNumber": "9901827364",
    "accountName": "VTStack - Aminu Muhammad",
    "bankName": "PalmPay",
    "bankType": "palmpay",
    "reference": "VA-1794768981",
    "status": "active"
  }
}
\`\`\`

## 5. Troubleshooting Common Issues

- Error: BVN must be exactly 11 digits: Double-check that your BVN contains exactly 11 numeric characters without spaces or dashes.
- Error: licenseNumber duplicate: This BVN or NIN has already been used to generate an active account.
- Transfer Not Showing: Transfers are credited within seconds. If there is a delay from the sending bank, check your Transactions tab or verify with the session ID.
    `
  },
  {
    slug: 'kyc-verification-tier1-to-tier3-guide',
    title: 'Step-by-Step KYC Verification: Upgrading from Tier 1 to Tier 3 on VTStack',
    excerpt: 'Understand VTStack KYC requirements, document formats, daily and monthly transaction limits, and how to verify your account for enterprise-scale payouts.',
    category: 'KYC & Verification',
    readTime: '5 min read',
    publishedAt: 'November 14, 2026',
    author: {
      name: 'Aminu Muhammad',
      role: 'Founder & Technical Lead',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80'
    },
    tags: ['KYC', 'Compliance', 'Tier Limits', 'NIN', 'CAC', 'Identity'],
    content: `
VTStack complies with Central Bank of Nigeria (CBN) Anti-Money Laundering (AML) and Combating the Financing of Terrorism (CFT) requirements. To protect your business and enable higher withdrawal and deposit limits, we offer a 3-tier verification structure.

## 1. Overview of KYC Tiers and Transaction Limits

- Tier 1 (Basic Account):
  Requires BVN, NIN, verified email, and phone number.
  Daily deposit limit: NGN 100,000.
  Daily withdrawal limit: NGN 50,000.
  Monthly transaction limit: NGN 1,000,000.

- Tier 2 (Verified Individual):
  Requires Tier 1 plus Government ID and a live selfie.
  Daily deposit limit: NGN 500,000.
  Daily withdrawal limit: NGN 200,000.
  Monthly transaction limit: NGN 5,000,000.

- Tier 3 (Enterprise / Registered Business):
  Requires Tier 2 plus Utility Bill and CAC Registration documents.
  Daily deposit limit: NGN 5,000,000.
  Daily withdrawal limit: NGN 1,000,000.
  Monthly transaction limit: Unlimited.

## 2. Completing Tier 1 Verification

Tier 1 is automatically completed upon registration:
1. Provide your full legal first name, last name, phone number, and email.
2. Verify your email with the 6-digit OTP sent to your inbox.
3. Submit your 11-digit BVN or NIN.

## 3. Upgrading to Tier 2 (Government ID and Selfie)

To increase your daily withdrawal limit to NGN 200,000:
1. Navigate to Settings and click Verification and KYC on your user dashboard.
2. Select Tier 2 Verification.
3. Upload Valid Government ID:
   Accepted documents include Nigerian International Passport, National Identity Management Commission (NIMC) Card or Slip, Driver's License, or INEC Voter Card.
   Format: Clear, readable JPG, PNG, or PDF under 5MB.
4. Live Selfie: Take a clear front-facing photo in good lighting.
5. Our automated compliance service verifies the document. Most submissions are approved within 15 to 30 minutes.

## 4. Upgrading to Tier 3 (Corporate / Enterprise)

For registered companies, fintechs, and high-volume merchants:
1. Under Verification and KYC, click Upgrade to Tier 3.
2. Business Registration (CAC):
   Provide your Registered Company (RC) or Business Name (BN) number.
   Upload your CAC Certificate of Incorporation and Status Report.
3. Proof of Address:
   Upload a recent electricity bill, water bill, or bank statement dated within the last 3 months.
4. Submit for review. Our compliance team approves Tier 3 applications within 24 hours.
    `
  },
  {
    slug: 'developer-integration-api-keys-and-webhooks',
    title: 'Developer Integration Guide: API Keys, Webhooks, and Idempotency',
    excerpt: 'Integrate VTStack into your custom application. Master API key authentication, webhook signature verification with RSA-SHA1, and duplicate transfer protection.',
    category: 'Developer & Webhooks',
    readTime: '8 min read',
    publishedAt: 'November 12, 2026',
    author: {
      name: 'Aminu Muhammad',
      role: 'Founder & Technical Lead',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80'
    },
    tags: ['API Keys', 'Webhooks', 'RSA-SHA1', 'Node.js', 'Python', 'Idempotency'],
    content: `
VTStack provides a modern RESTful API designed for fintech builders, e-commerce stores, and digital platforms. This guide explains how to authenticate requests, set up webhook listeners, and verify incoming transfer signatures.

## 1. Generating Your API Keys

VTStack provides dual-environment API keys:
- Test Keys (vtp_test_...): For local development and sandbox simulations.
- Live Keys (vtp_live_...): For real financial transactions in production.

### How to get your keys:
1. Go to Dashboard, click Developer, then select API Keys.
2. Click Generate New Key Pair.
3. Copy your live and test keys and store them securely in your environment variables (.env). Never commit API keys to public repositories.

## 2. Authenticating API Requests

Pass your API key in the Authorization header as a Bearer token or via the x-api-key header:

\`\`\`http
GET /api/wallet HTTP/1.1
Host: vtstack.ng
Authorization: Bearer vtp_live_YOUR_SECRET_KEY
Content-Type: application/json
\`\`\`

## 3. Configuring Webhooks

When a customer pays into a virtual account or a payout completes, VTStack pushes an instant notification to your webhook URL.

### Setting your Webhook URL:
1. Go to Dashboard, click Developer, then select Webhook Settings.
2. Enter your HTTPS endpoint (for example, https://api.yourdomain.com/webhooks/vtstack).
3. Click Save and Test Endpoint. Our system will send a test ping to verify reachability.

## 4. Verifying Incoming Webhook Signatures

To ensure incoming notifications genuinely originate from VTStack and PalmPay, verify the digital signature sent in the Signature header.

### Algorithm Standard:
1. Sort all non-empty payload keys in ASCII alphabetical order.
2. Join keys and values in format key1=val1&key2=val2.
3. Compute uppercase MD5 hash of the concatenated string.
4. Verify using RSA-SHA1 with the platform public key.

### Node.js Verification Example:
\`\`\`javascript
const crypto = require('crypto');

function verifySignature(payload, signature, publicKey) {
  const sortedKeys = Object.keys(payload).sort();
  const strA = sortedKeys
    .filter(k => k !== 'signature' && payload[k] !== undefined)
    .map(k => \`\${k}=\${String(payload[k]).trim()}\`)
    .join('&');

  const md5Hash = crypto.createHash('md5').update(strA).digest('hex').toUpperCase();

  const verifier = crypto.createVerify('RSA-SHA1');
  verifier.update(md5Hash);
  return verifier.verify(publicKey, signature, 'base64');
}
\`\`\`

## 5. Idempotency and Replay Protection

Always store the orderNo or reference in your database with a unique constraint. If your server receives a duplicate webhook notification with an already-processed reference, immediately acknowledge with HTTP 200 success without crediting the customer a second time.
    `
  },
  {
    slug: 'how-to-request-and-automate-payouts-and-settlements',
    title: 'How to Request and Automate Payouts and Daily Bank Settlements',
    excerpt: 'Step-by-step tutorial on adding settlement bank accounts, setting a 4-digit transaction PIN, configuring automatic T+1 settlements, and sending bulk payouts.',
    category: 'Payouts & Settlements',
    readTime: '5 min read',
    publishedAt: 'November 10, 2026',
    author: {
      name: 'Aminu Muhammad',
      role: 'Founder & Technical Lead',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80'
    },
    tags: ['Payouts', 'Settlements', 'Banking', 'PIN', 'Automation'],
    content: `
Collecting customer payments is only half of the journey. Withdrawing your funds smoothly to your commercial bank account is equally important. VTStack provides instant manual payouts as well as fully automated daily settlements.

## 1. Setting Up Your 4-Digit Transaction PIN

For security, every payout requires authorization with a confidential 4-digit Transaction PIN:
1. In your dashboard, go to Settings and select Security.
2. Click Set Transaction PIN.
3. Enter a 4-digit numeric code and confirm your password.
4. Your PIN is securely hashed using bcrypt and stored with bank-grade encryption.

## 2. Requesting Payout Access

For new merchants, payout access is granted upon basic KYC completion:
1. Navigate to Payouts in your dashboard.
2. Click Request Payout Access.
3. State your business purpose and expected daily volume.
4. Approvals are typically completed within a few hours.

## 3. Adding and Verifying Destination Bank Accounts

1. Under Payouts, click Saved Accounts, then click Add Bank Account.
2. Select your commercial bank such as Access Bank, GTBank, FirstBank, Zenith, Kuda, or PalmPay.
3. Enter your 10-digit NUBAN account number.
4. VTStack automatically queries the CBN NIBSS directory to resolve the legal account name. Confirm and save.

## 4. Automating Daily Settlements

If you prefer automatic daily transfers to your bank account without logging in every day:
1. Go to Settings and select Settlements.
2. Toggle on Automated Daily Settlement.
3. Select your preferred primary settlement bank account.
4. Choose your settlement schedule: Daily at midnight or Twice Daily.
5. All cleared funds above your minimum retention balance will automatically transfer to your bank.
    `
  },
  {
    slug: 'securing-your-vtstack-account-pin-2fa-and-ip-whitelist',
    title: 'Securing Your VTStack Account: 2FA, Transaction PINs, and IP Whitelisting',
    excerpt: 'Best security practices to protect your merchant wallet, prevent unauthorized payouts, and whitelist server IPs for API operations.',
    category: 'Security & Setup',
    readTime: '4 min read',
    publishedAt: 'November 08, 2026',
    author: {
      name: 'Aminu Muhammad',
      role: 'Founder & Technical Lead',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80'
    },
    tags: ['Security', '2FA', 'IP Whitelist', 'PIN', 'Authentication'],
    content: `
Financial infrastructure demands uncompromising security. VTStack incorporates multi-layered defense mechanisms to safeguard your business funds.

## 1. Enable Two-Factor Authentication (2FA)

Add a second layer of verification for all logins:
1. Go to Settings, select Security, and choose Two-Factor Authentication.
2. Scan the QR code using Google Authenticator, Authy, or 1Password.
3. Enter the 6-digit verification code to confirm activation.

## 2. API Server IP Whitelisting

If you are executing payouts or withdrawals via API, you can restrict API requests to only originate from your server's static IP address:
1. Go to Developer, then select Security and Whitelisting.
2. Add your production server IPv4 address (for example, 16.171.175.110).
3. Any API payout attempt originating from an unrecognized IP address will be blocked immediately with HTTP 403 Forbidden.

## 3. Dedicated Transaction PIN

Never share your 4-digit PIN with team members. If you need team access, assign sub-admin roles with view-only or accountant permissions rather than sharing master credentials.
    `
  },
  {
    slug: 'frequently-asked-questions-and-support-guide',
    title: 'Frequently Asked Questions and Merchant Support Guide',
    excerpt: 'Clear answers to common merchant questions regarding PalmPay virtual accounts, wallet clearance dates, transaction fees, and live merchant support.',
    category: 'Security & Setup',
    readTime: '4 min read',
    publishedAt: 'November 05, 2026',
    author: {
      name: 'Aminu Muhammad',
      role: 'Founder & Technical Lead',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80'
    },
    tags: ['FAQ', 'Support', 'Troubleshooting', 'Merchant Guide'],
    content: `
Have questions about fees, accounts, or verification? Here are quick answers to the most common merchant inquiries:

## 1. What banks are issued for Virtual Accounts?
VTStack partners directly with PalmPay to issue dedicated 10-digit NUBAN virtual accounts. Customers can transfer to your PalmPay virtual account from any bank in Nigeria.

## 2. What is the fee for virtual account collections?
Standard collection fees range between 0.5% and 1.0% capped at competitive rates. There are no monthly maintenance fees or hidden charges.

## 3. When do deposited funds become available?
Virtual account deposits credit your wallet in real time. Depending on your KYC tier and risk settings, funds are instantly cleared for outgoing payouts or settled on your configured daily schedule.

## 4. Why did my virtual account creation fail?
Common causes:
1. The 11-digit BVN or NIN does not match the legal customer name entered.
2. The BVN or NIN has already been registered for an active virtual account.
3. PalmPay business configuration is pending.

## 5. How do I contact official merchant support?
You can reach our dedicated support desk directly:
- Email Support: support@vtstack.ng
- Phone and WhatsApp: +2349100336631 / 08024230597
- Dashboard: Submit a ticket directly under Help and Support.
    `
  }
];
