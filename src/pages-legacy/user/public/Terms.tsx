'use client';

import React from 'react';
import Link from 'next/link';
import { Navbar } from '@/components/public/Navbar';
import { Footer } from '@/components/public/Footer';

export const Terms: React.FC = () => {
    return (
        <div className="min-h-screen bg-white font-sans text-gray-900 selection:bg-primary-100 selection:text-primary-900">
            <Navbar />

            <header className="relative pt-32 pb-16 lg:pt-44 lg:pb-24 overflow-hidden bg-gray-50 border-b border-gray-100">
                <div className="absolute inset-0 z-0">
                    <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-primary-100/40 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2"></div>
                    <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-primary-50/60 rounded-full blur-[100px] translate-y-1/2 -translate-x-1/3"></div>
                </div>

                <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
                    <h1 className="text-4xl lg:text-5xl font-black text-gray-900 mb-4 tracking-tight">Terms of Service</h1>
                    <p className="text-lg text-gray-600 font-medium">Last updated: December 22, 2026</p>
                </div>
            </header>

            <main className="py-16 lg:py-24 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="prose prose-lg prose-primary max-w-none text-gray-600 space-y-10 leading-relaxed">
                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">1. Acceptance of Terms</h2>
                        <p>
                            Welcome to VTStack (<strong>vtstack.ng</strong>), a payment infrastructure platform powered by VTfree. By registering for an account, accessing our dashboard, calling our APIs, or using any VTStack service, you agree to be bound by these Terms of Service, our{' '}
                            <Link href="/privacy" className="text-primary-600 font-semibold hover:underline">Privacy Policy</Link>, and all applicable laws and regulations of the Federal Republic of Nigeria.
                        </p>
                        <p className="mt-3">
                            To use VTStack, you must be at least 18 years old or a duly registered business entity acting through an authorized representative. If you do not agree to these terms, you must not access or use our services.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">2. Services Provided</h2>
                        <p>VTStack provides financial technology and developer infrastructure, including:</p>
                        <ul className="list-disc pl-6 space-y-2 mt-3">
                            <li>Provisioning of dedicated virtual bank accounts powered by our banking partner (PalmPay) for collecting NGN transfers.</li>
                            <li>Automated inbound deposit confirmation, wallet crediting, fee calculation, and transaction ledger management.</li>
                            <li>Automated payouts, bank account verification, and wallet-to-bank settlements (subject to KYC/business approval and configured limits).</li>
                            <li>Developer tools including live and test API keys, real-time webhook notifications, API documentation, and request/audit logs.</li>
                            <li>Merchant and administrative dashboards for monitoring transactions, disputes, risk controls, and account settings.</li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">3. Account Registration &amp; Security</h2>
                        <p>You agree to provide accurate, complete, and up-to-date information when creating and maintaining your account. You are solely responsible for safeguarding:</p>
                        <ul className="list-disc pl-6 space-y-2 mt-3">
                            <li>Your login credentials (email, password, and OTP verification codes).</li>
                            <li>Your transaction PIN, payout secret keys, and live/test API keys.</li>
                            <li>Any IP whitelist entries and webhook endpoints configured on your account.</li>
                        </ul>
                        <p className="mt-3">
                            All actions taken using your valid credentials, API keys, or payout secret keys are deemed authorized by you. Notify us immediately at{' '}
                            <a href="mailto:support@vtstack.ng" className="text-primary-600 font-semibold hover:underline">support@vtstack.ng</a> if you suspect unauthorized access or key exposure. VTStack is not liable for losses arising from compromised credentials caused by negligence on your side.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">4. KYC / KYB Verification &amp; Compliance</h2>
                        <p>
                            To comply with Nigerian financial regulations and our banking partner requirements, access to certain features—including real virtual account creation, higher transaction limits, and automated payouts—requires identity verification (KYC/KYB):
                        </p>
                        <ul className="list-disc pl-6 space-y-2 mt-3">
                            <li><strong>Virtual Account Creation:</strong> Generating a dedicated PalmPay virtual account requires a valid 11-digit BVN, NIN, or CAC number matching the legal name of the account holder. Placeholder, synthetic, or mismatched identity numbers will be rejected.</li>
                            <li><strong>Individual Tiers (Tier 1–2):</strong> May require your residential address (state, LGA, street address), BVN/NIN, government-issued ID card, selfie photograph, and utility bill.</li>
                            <li><strong>Business Upgrade &amp; Payout Access (Tier 3):</strong> May require your registered business name, business address, business phone number, RC/CAC number, CAC documents, and supporting proof of address.</li>
                        </ul>
                        <p className="mt-3">
                            VTStack reserves the right to review, approve, reject, or request additional documentation for any verification submission at any time.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">5. Virtual Accounts, Inbound Deposits &amp; Sender Name Policy</h2>
                        <p>
                            When customers transfer funds to a dedicated virtual account issued through VTStack (whether created via the dashboard or our API), the following policy applies:
                        </p>
                        <ul className="list-disc pl-6 space-y-2 mt-3">
                            <li><strong>Account-Based Crediting:</strong> Deposits are matched and credited to the merchant wallet based on the recipient virtual account number (or account reference) upon receipt of a valid, signature-verified success notification from PalmPay.</li>
                            <li><strong>No Automated Sender Name-Matching Threshold:</strong> VTStack does <strong>not</strong> require the sender&apos;s bank account name to match the merchant&apos;s registered business or account name before crediting a deposit, and does <strong>not</strong> apply a minimum name-matching percentage threshold (such as 40%) in its automated deposit flow. Legitimate payments made from personal or third-party bank accounts are accepted automatically.</li>
                            <li><strong>Sender Metadata:</strong> For reconciliation, security, and merchant records, VTStack records available sender details (payer name, payer account number, payer bank name, and session ID) and includes them in your dashboard and <code className="bg-gray-100 px-1.5 py-0.5 rounded text-sm">virtual_account.credit</code> webhook payload.</li>
                            <li><strong>No Sender Whitelist Required:</strong> Because VTStack does not block deposits based on sender name mismatches, a separate customer name whitelist is not required for standard collections. (API server IP whitelisting is available separately to secure API and payout requests.)</li>
                            <li><strong>Compliance &amp; Upstream Bank Reviews:</strong> While VTStack does not hold deposits solely due to sender name differences, transactions flagged upstream by PalmPay, the sending bank, or for suspected fraud, chargebacks, money laundering, or regulatory review may be delayed, held, reversed, or investigated.</li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">6. Fees, Payouts &amp; Settlements</h2>
                        <ul className="list-disc pl-6 space-y-2">
                            <li><strong>Transaction Fees:</strong> Applicable deposit and payout fees are disclosed on our pricing page and/or configured on your merchant account. Deposit fees are deducted automatically from the gross deposit amount before your wallet is credited with the net amount.</li>
                            <li><strong>Payout Eligibility &amp; Limits:</strong> Outgoing payouts require approved payout access and are subject to configured daily/hourly payout limits, transaction PIN or signed API authentication, and optional IP whitelisting.</li>
                            <li><strong>Accuracy of Recipient Details:</strong> You are responsible for verifying destination bank codes and account numbers before initiating a payout. VTStack cannot reverse completed transfers sent to erroneous accounts entered by you or your systems.</li>
                            <li><strong>Settlements:</strong> Funds marked as cleared in your wallet are eligible for withdrawal or settlement according to your account&apos;s settlement configuration and applicable banking rails.</li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">7. API Usage &amp; Webhooks</h2>
                        <p>If you integrate VTStack via our APIs, you agree to:</p>
                        <ul className="list-disc pl-6 space-y-2 mt-3">
                            <li>Use test API keys exclusively for development/testing and protect live API keys and payout secret keys in secure server-side environments.</li>
                            <li>Maintain a valid, reachable webhook endpoint to receive transaction notifications, verify webhook authenticity, and handle events idempotently using the transaction reference.</li>
                            <li>Respect rate limits and refrain from probing, reverse engineering, scraping, or attempting to bypass authentication or security checks on our platform.</li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">8. Prohibited Activities</h2>
                        <p>You may not use VTStack for or in connection with:</p>
                        <ul className="list-disc pl-6 space-y-2 mt-3">
                            <li>Fraud, phishing, impersonation, scams, Ponzi/pyramid schemes, or deceptive business practices.</li>
                            <li>Money laundering, terrorist financing, sanctions evasion, or processing funds from illegal sources.</li>
                            <li>Submitting falsified KYC/KYB documents, stolen identities, or fake BVN/NIN information.</li>
                            <li>Illegal goods or services under Nigerian law or the policies of our banking partners.</li>
                            <li>Unauthorized access, interference with platform infrastructure, or circumvention of transaction limits, fees, or risk controls.</li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">9. Suspensions, Holds &amp; Termination</h2>
                        <p>
                            We may temporarily suspend or permanently terminate your account, deactivate virtual accounts, disable payouts, or place holds on funds where reasonably necessary to investigate suspected fraud, disputes, chargebacks, AML/CTF risks, Terms violations, or directives from PalmPay, regulators, or law enforcement. Where legally permitted, we will notify you via email or your dashboard with the reason and next steps.
                        </p>
                        <p className="mt-3">
                            You may request closure of your account at any time by contacting{' '}
                            <a href="mailto:support@vtstack.ng" className="text-primary-600 font-semibold hover:underline">support@vtstack.ng</a>, subject to clearing any pending obligations, disputes, or mandatory regulatory retention requirements.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">10. Disputes, Chargebacks &amp; Refunds</h2>
                        <p>
                            Merchants are responsible for resolving disputes with their own customers regarding goods or services sold. If a bank, PalmPay, or regulatory authority initiates a fraud claim, reversal, or chargeback affecting a deposit credited to your wallet, you agree to cooperate promptly with our investigation and provide supporting documentation. VTStack may deduct confirmed reversals or disputed amounts from your wallet balance.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">11. Third-Party Services &amp; Availability</h2>
                        <p>
                            VTStack relies on third-party infrastructure providers—including PalmPay, interbank settlement networks, cloud database/storage hosting, and email delivery providers—to deliver its services. While we strive for high availability, we do not guarantee uninterrupted or error-free operation during third-party outages, bank downtime, or scheduled maintenance.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">12. Limitation of Liability &amp; Indemnification</h2>
                        <p>
                            To the maximum extent permitted by applicable law, VTStack, VTfree, and their partners shall not be liable for any indirect, incidental, consequential, special, or punitive damages, including loss of profits, data, or business interruption, arising from your use or inability to use the platform. You agree to indemnify and hold VTStack harmless from any claims, losses, fines, or liabilities arising out of your breach of these Terms, unlawful use of the platform, or disputes with your customers.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">13. Changes to These Terms &amp; Governing Law</h2>
                        <p>
                            We may update these Terms from time to time. Changes take effect when posted on this page with an updated &ldquo;Last updated&rdquo; date. Continued use of VTStack after updates constitutes acceptance of the revised Terms. These Terms are governed by the laws of the Federal Republic of Nigeria.
                        </p>
                    </section>

                    <section className="bg-gray-50 border border-gray-200 rounded-2xl p-6 sm:p-8">
                        <h2 className="text-2xl font-bold text-gray-900 mb-3">14. Contact Us</h2>
                        <p className="mb-3">
                            If you have questions about these Terms of Service, deposit rules, or compliance requirements, please contact us:
                        </p>
                        <ul className="space-y-1.5 text-sm sm:text-base">
                            <li><strong>Email:</strong> <a href="mailto:support@vtstack.ng" className="text-primary-600 font-semibold hover:underline">support@vtstack.ng</a></li>
                            <li><strong>Phone / WhatsApp:</strong> <a href="tel:+2349100336631" className="text-primary-600 font-semibold hover:underline">+2349100336631</a> (<a href="https://wa.me/2349100336631" target="_blank" rel="noopener noreferrer" className="text-green-600 font-semibold hover:underline">WhatsApp</a>) / <a href="https://wa.me/2348024230597" target="_blank" rel="noopener noreferrer" className="text-primary-600 font-semibold hover:underline">08024230597</a></li>
                            <li><strong>Location:</strong> Lagos, Nigeria</li>
                        </ul>
                        <p className="mt-4 text-sm">
                            See also our <Link href="/privacy" className="text-primary-600 font-semibold hover:underline">Privacy Policy</Link> and <Link href="/contact" className="text-primary-600 font-semibold hover:underline">Contact Page</Link>.
                        </p>
                    </section>
                </div>
            </main>

            <Footer />
        </div>
    );
};
