import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import db from '@/lib/db';
import { hashPassword } from '@/lib/auth/jwt';
import { sendOtpEmail, sendWelcomeEmail } from '@/lib/email/resend';

export async function POST(req: NextRequest) {
  try {
    const { email, password, firstName, lastName, fullName, phone, businessName } = await req.json();

    let fName = firstName;
    let lName = lastName;
    if (fullName && (!firstName || !lastName)) {
      const parts = fullName.trim().split(' ');
      fName = parts[0];
      lName = parts.slice(1).join(' ') || '';
    }

    if (!email || !password || !fName || !phone) {
      return NextResponse.json({ success: false, message: 'Missing required fields' }, { status: 400 });
    }

    const cleanEmail = email.toLowerCase().trim();
    const cleanPassword = typeof password === 'string' ? password.trim() : password;

    if (typeof cleanPassword !== 'string' || cleanPassword.length < 8) {
      return NextResponse.json({ success: false, message: 'Password must be at least 8 characters long' }, { status: 400 });
    }

    const existing = await db.users.findByEmail(cleanEmail);
    if (existing) {
      return NextResponse.json({ success: false, message: 'User with this email already exists' }, { status: 409 });
    }

    const passwordHash = await hashPassword(cleanPassword);
    const verificationToken = crypto.randomInt(100000, 1000000).toString();

    const user = await db.users.create({
      email: cleanEmail,
      passwordHash,
      firstName: fName,
      lastName: lName,
      fullName: fullName || `${fName} ${lName}`.trim(),
      phone: phone.trim(),
      businessName: businessName?.trim(),
      kycLevel: 0,
      status: 'active',
      verificationToken,
      resetPasswordOtp: verificationToken,
      resetPasswordOtpExpires: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      isEmailVerified: false,
    });

    // Send verification OTP email & Welcome email via Resend
    try {
      await sendOtpEmail(user.email, verificationToken);
    } catch (emailErr) {
      console.error('[Registration] Failed to send OTP email:', emailErr);
    }

    try {
      const displayName = user.firstName || user.fullName || user.businessName || 'Valued Partner';
      await sendWelcomeEmail(user.email, displayName);
    } catch (welcomeErr) {
      console.error('[Registration] Failed to send Welcome email:', welcomeErr);
    }

    // Create wallet
    await db.wallets.create({
      userId: user.id,
      balance: 0,
      clearedBalance: 0,
      lockedBalance: 0,
      currency: 'NGN',
    });

    return NextResponse.json({
      success: true,
      message: 'User registered successfully. Please check your email for the verification OTP.',
      data: {
        requiresVerification: true,
        user: {
          id: user.id,
          _id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          fullName: user.fullName,
          phone: user.phone,
          kycLevel: user.kycLevel,
          kyc_status: user.kyc_status,
          status: user.status,
          role: user.role,
          isEmailVerified: user.isEmailVerified,
        },
      },
    }, { status: 201 });
  } catch (error: any) {
    console.error('Registration error:', error);
    return NextResponse.json({ success: false, message: 'Registration failed' }, { status: 500 });
  }
}
