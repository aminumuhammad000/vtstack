import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import db from '@/lib/db';
import { requireAdmin, requireSuperAdmin } from '@/lib/auth/middleware';
import { hashPassword } from '@/lib/auth/jwt';

export async function GET(req: NextRequest) {
  try {
    const admin = await requireAdmin(req);
    if (!admin) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const isSuper = admin.role === 'admin';
    const admins = await db.users.findAdmins();
    const sanitized = admins.map(a => ({
      _id: a.id,
      id: a.id,
      email: a.email,
      firstName: a.firstName,
      lastName: a.lastName,
      first_name: a.firstName,
      last_name: a.lastName,
      phone: a.phone,
      status: a.status,
      role: a.role,
      ...(isSuper || a.id === admin.id
        ? {
            apiKey: a.apiKey || a.liveApiKey,
            liveApiKey: a.liveApiKey,
            testApiKey: a.testApiKey,
          }
        : {}),
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
    }));

    return NextResponse.json({ success: true, data: sanitized });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: 'Failed to get admins' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const currentAdmin = await requireSuperAdmin(req);
    if (!currentAdmin) {
      return NextResponse.json(
        { success: false, message: 'Forbidden: Super admin privileges required' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, message: 'Invalid request body' }, { status: 400 });
    }

    const { email, password, firstName, lastName, phone, role, liveApiKey: customLiveKey, testApiKey: customTestKey } = body as any;

    if (!email || typeof email !== 'string') {
      return NextResponse.json({ success: false, message: 'Valid email is required' }, { status: 400 });
    }
    if (!password || typeof password !== 'string' || password.length < 8) {
      return NextResponse.json(
        { success: false, message: 'A password of at least 8 characters is required' },
        { status: 400 }
      );
    }
    const targetRole = role === 'admin' || role === 'subadmin' ? role : 'subadmin';

    const existing = await db.users.findByEmail(email);
    if (existing) {
      return NextResponse.json({ success: false, message: 'Email already exists' }, { status: 400 });
    }

    const randomSuffix = crypto.randomBytes(16).toString('hex');
    const liveApiKey = customLiveKey || `vtp_live_admin_${randomSuffix}`;
    const testApiKey = customTestKey || `vtp_test_admin_${randomSuffix}`;

    const passwordHash = await hashPassword(password);
    const newAdmin = await db.users.create({
      email: email.toLowerCase().trim(),
      passwordHash,
      firstName: firstName || '',
      lastName: lastName || '',
      fullName: `${firstName || ''} ${lastName || ''}`.trim(),
      phone: phone || '',
      role: targetRole,
      status: 'active',
      kycLevel: 3,
      kyc_status: 'verified',
      kyc_tier: 't3',
      isPayoutEnabled: true,
      apiKey: liveApiKey,
      liveApiKey,
      testApiKey,
    });

    return NextResponse.json({
      success: true,
      message: 'Admin created successfully with API key configured',
      data: {
        _id: newAdmin.id,
        id: newAdmin.id,
        email: newAdmin.email,
        firstName: newAdmin.firstName,
        lastName: newAdmin.lastName,
        phone: newAdmin.phone,
        status: newAdmin.status,
        role: newAdmin.role,
        apiKey: newAdmin.apiKey,
        liveApiKey: newAdmin.liveApiKey,
        testApiKey: newAdmin.testApiKey,
        createdAt: newAdmin.createdAt,
        updatedAt: newAdmin.updatedAt,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: 'Failed to create admin' }, { status: 500 });
  }
}
