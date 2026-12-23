'use client';

import React from 'react';
import Link from 'next/link';
import { Navbar } from '@/components/public/Navbar';
import { Footer } from '@/components/public/Footer';

export const Privacy: React.FC = () => {
    return (
        <div className="min-h-screen bg-white font-sans text-gray-900 selection:bg-primary-100 selection:text-primary-900">
            <Navbar />

            <header className="relative pt-32 pb-16 lg:pt-44 lg:pb-24 overflow-hidden bg-gray-50 border-b border-gray-100">
                <div className="absolute inset-0 z-0">
                    <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-primary-100/40 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2"></div>
                    <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-primary-50/60 rounded-full blur-[100px] translate-y-1/2 -translate-x-1/3"></div>
                </div>

                <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
                    <h1 className="text-4xl lg:text-5xl font-black text-gray-900 mb-4 tracking-tight">Privacy Policy</h1>
                    <p className="text-lg text-gray-600 font-medium">Last updated: December 22, 2026</p>
                </div>
            </header>

            <main className="py-16 lg:py-24 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="prose prose-lg prose-primary max-w-none text-gray-600 space-y-10 leading-relaxed">
                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">1. Introduction</h2>
                        <p>
                            VTStack (<strong>vtstack.ng</strong>), powered by VTfree, is committed to protecting the privacy and security of your personal and business data in line with applicable Nigerian laws, including the Nigeria Data Protection Act (NDPA). This Privacy Policy explains what data we collect, why we collect it, how we use and share it, and the rights available to you when using our website, merchant dashboard, virtual accounts, payouts, and APIs.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">2. Information We Collect</h2>
                        <p>Depending on the features you use, we collect the following categories of data:</p>
                        <ul className="list-disc pl-6 space-y-3 mt-3">
                            <li>
                                <strong>Account &amp; Profile Information:</strong> First name, last name, full name, email address, phone number, profile picture, hashed password, email verification status, and temporary one-time passcodes (OTPs) used for verification and password resets.
                            </li>
                            <li>
                                <strong>Identity &amp; KYC Verification Data:</strong> Bank Verification Number (BVN), National Identity Number (NIN), identity type, residential address (street address, state, LGA), government-issued ID card images, selfie photographs, and utility bills or proof of address submitted for Tier 1–2 verification and virtual account issuance.
                            </li>
                            <li>
                                <strong>Business / KYB Information:</strong> Business name, business address, business phone number, RC/CAC registration number, CAC documents, and payout access request justifications submitted when upgrading to a business account or requesting payouts.
                            </li>
                            <li>
                                <strong>Financial, Virtual Account &amp; Transaction Data:</strong> Dedicated PalmPay virtual account numbers, account names, aliases, and references; wallet balances (total, cleared, and locked); saved bank accounts/payout destinations; transaction records (deposits, transfers, withdrawals, payouts, refunds, fees, settlements, and adjustments); and hashed transaction PINs and payout secret keys (never stored in plain text).
                            </li>
                            <li>
                                <strong>Sender / Payer Information (Inbound Deposits):</strong> When a customer transfers funds into a virtual account issued through VTStack, we receive and store available transfer metadata from PalmPay—including payer account name, payer account number, payer bank name, session ID, order number, and gross/net amounts—for reconciliation, fraud monitoring, and merchant webhook notifications.
                            </li>
                            <li>
                                <strong>Developer, API &amp; Security Configuration:</strong> Live and test API keys, configured webhook URLs and activation status, webhook delivery logs, signatures, and payloads, payout IP whitelists, and configured daily/hourly payout limits.
                            </li>
                            <li>
                                <strong>Technical, Audit &amp; Communications Data:</strong> IP addresses, request metadata and timestamps, audit logs, in-app notifications, email notifications, support tickets, dispute records, and messages sent through our help or contact channels.
                            </li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">3. How We Use Your Information</h2>
                        <p>We use the data we collect to:</p>
                        <ul className="list-disc pl-6 space-y-2 mt-3">
                            <li>Create, authenticate, secure, and administer your VTStack merchant or admin account.</li>
                            <li>Verify your identity and business details (KYC/KYB) and comply with AML/CTF and banking partner regulations.</li>
                            <li>Generate and manage real dedicated PalmPay virtual accounts and process inbound deposits, fee calculations, wallet credits, payouts, and bank settlements.</li>
                            <li>Deliver real-time webhook notifications and maintain accurate transaction ledgers and receipts.</li>
                            <li>Send essential transactional communications such as welcome emails, OTP verification codes, password reset codes, KYC status updates, deposit/payout alerts, and support responses.</li>
                            <li>Enforce security controls including transaction PINs, payout secret key signatures, IP whitelisting, duplicate-transaction prevention, and fraud/risk monitoring.</li>
                            <li>Respond to disputes, chargebacks, customer inquiries, technical issues, and legal or regulatory requests.</li>
                            <li>Maintain database backups, audit trails, and overall platform reliability.</li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">4. Inbound Transfer Sender Data</h2>
                        <p>
                            When payments are sent to a virtual account on VTStack, payer information provided by the banking network (such as the sender&apos;s name, bank, and account number) is stored with the transaction record and shared with the relevant merchant through the dashboard and webhook payload so they can confirm and reconcile customer payments. VTStack does not automatically reject deposits based solely on sender name differences, but retains sender metadata to support dispute resolution, fraud prevention, and lawful compliance checks.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">5. How We Share Your Information</h2>
                        <p>We do <strong>not</strong> sell your personal data. We share data only where necessary to operate VTStack or comply with the law:</p>
                        <ul className="list-disc pl-6 space-y-2 mt-3">
                            <li><strong>Banking &amp; Payment Partners (PalmPay):</strong> Account names, email addresses, BVN/NIN/CAC numbers, and payout destination details are shared with PalmPay to generate real virtual accounts, verify bank accounts, process deposits, and execute payouts.</li>
                            <li><strong>Cloud Infrastructure &amp; Database Providers (Supabase):</strong> Stores encrypted/protected application records, account data, transaction logs, and uploaded KYC documents.</li>
                            <li><strong>Email Delivery Providers (Resend):</strong> Receives recipient email addresses and transactional email content solely to deliver OTPs, welcome emails, KYC updates, and security/payment alerts.</li>
                            <li><strong>Merchant Webhook Endpoints:</strong> When a merchant configures a webhook URL, transaction and deposit event details (including sender metadata) for that merchant&apos;s virtual accounts are dispatched to their specified endpoint.</li>
                            <li><strong>Legal &amp; Regulatory Authorities:</strong> We may disclose information when required by law, court order, or lawful request from regulators, banking partners, or law enforcement (such as fraud or AML/CTF investigations).</li>
                            <li><strong>Platform Operations (VTfree):</strong> Shared within our core infrastructure team strictly as needed to support, secure, and maintain the VTStack service.</li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">6. Cookies &amp; Browser Storage</h2>
                        <p>
                            VTStack uses essential cookies (such as <code className="bg-gray-100 px-1.5 py-0.5 rounded text-sm">token</code> / <code className="bg-gray-100 px-1.5 py-0.5 rounded text-sm">auth_token</code>) and browser <code className="bg-gray-100 px-1.5 py-0.5 rounded text-sm">localStorage</code> solely to maintain authenticated sessions and secure API calls between your browser and our platform. We do not use these storage mechanisms to sell or broker third-party behavioral advertising data.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">7. Data Security &amp; Retention</h2>
                        <p>
                            We apply technical and organizational safeguards designed to protect your data from unauthorized access, alteration, loss, or misuse—including HTTPS/TLS encryption in transit, hashed storage of passwords, transaction PINs, and payout secret keys, cryptographic webhook signature verification, optional IP whitelisting, role-based access controls, audit logging, and regular backups.
                        </p>
                        <p className="mt-3">
                            We retain your personal, KYC/KYB, transaction, and audit data for as long as your account remains active and for any additional period required by Nigerian financial, tax, anti-money-laundering, or dispute-resolution laws. When data is no longer required, it is securely deleted or anonymized.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">8. Your Data Rights</h2>
                        <p>Subject to applicable law and mandatory financial record-retention obligations, you have the right to:</p>
                        <ul className="list-disc pl-6 space-y-2 mt-3">
                            <li>Request access to the personal information we hold about you.</li>
                            <li>Correct or update inaccurate profile, contact, or business details through your account settings or by contacting support.</li>
                            <li>Request deletion of your account or restriction of certain processing, where not overridden by legal/AML retention duties.</li>
                            <li>Lodge a complaint with the Nigeria Data Protection Commission (NDPC) if you believe your data rights have been infringed.</li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">9. Changes to This Policy</h2>
                        <p>
                            We may update this Privacy Policy periodically to reflect new features, regulatory requirements, or operational changes. Any updates will be published on this page with a revised &ldquo;Last updated&rdquo; date.
                        </p>
                    </section>

                    <section className="bg-gray-50 border border-gray-200 rounded-2xl p-6 sm:p-8">
                        <h2 className="text-2xl font-bold text-gray-900 mb-3">10. Contact Us</h2>
                        <p className="mb-3">
                            For privacy inquiries, data access/correction requests, or security concerns, please contact us:
                        </p>
                        <ul className="space-y-1.5 text-sm sm:text-base">
                            <li><strong>Email:</strong> <a href="mailto:support@vtstack.ng" className="text-primary-600 font-semibold hover:underline">support@vtstack.ng</a></li>
                            <li><strong>Phone / WhatsApp:</strong> <a href="tel:+2349100336631" className="text-primary-600 font-semibold hover:underline">+2349100336631</a> (<a href="https://wa.me/2349100336631" target="_blank" rel="noopener noreferrer" className="text-green-600 font-semibold hover:underline">WhatsApp</a>) / <a href="https://wa.me/2348024230597" target="_blank" rel="noopener noreferrer" className="text-primary-600 font-semibold hover:underline">08024230597</a></li>
                            <li><strong>Location:</strong> Lagos, Nigeria</li>
                        </ul>
                        <p className="mt-4 text-sm">
                            See also our <Link href="/terms" className="text-primary-600 font-semibold hover:underline">Terms of Service</Link> and <Link href="/contact" className="text-primary-600 font-semibold hover:underline">Contact Page</Link>.
                        </p>
                    </section>
                </div>
            </main>

            <Footer />
        </div>
    );
};
