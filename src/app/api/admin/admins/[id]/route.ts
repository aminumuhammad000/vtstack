import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';
import { requireAdmin, requireSuperAdmin } from '@/lib/auth/middleware';
import { hashPassword } from '@/lib/auth/jwt';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin(req);
    if (!admin) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const { id } = await params;
    const target = await db.users.findById(id);
    if (!target || (target.role !== 'admin' && target.role !== 'subadmin')) {
      return NextResponse.json({ success: false, message: 'Admin not found' }, { status: 404 });
    }

    const canSeeKeys = admin.role === 'admin' || admin.id === target.id;

    return NextResponse.json({
      success: true,
      data: {
        _id: target.id,
        id: target.id,
        email: target.email,
        firstName: target.firstName,
        lastName: target.lastName,
        phone: target.phone,
        status: target.status,
        role: target.role,
        ...(canSeeKeys
          ? {
              apiKey: target.apiKey || target.liveApiKey,
              liveApiKey: target.liveApiKey,
              testApiKey: target.testApiKey,
            }
          : {}),
        createdAt: target.createdAt,
        updatedAt: target.updatedAt,
      },
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: 'Failed to fetch admin' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireSuperAdmin(req);
    if (!admin) {
      return NextResponse.json(
        { success: false, message: 'Forbidden: Super admin privileges required' },
        { status: 403 }
      );
    }

    const { id } = await params;
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, message: 'Invalid request body' }, { status: 400 });
    }

    const updates: any = {};
    if (body.firstName) updates.firstName = body.firstName;
    if (body.lastName) updates.lastName = body.lastName;
    if (body.phone) updates.phone = body.phone;
    if (body.role === 'admin' || body.role === 'subadmin') updates.role = body.role;
    if (body.status === 'active' || body.status === 'suspended' || body.status === 'inactive') updates.status = body.status;
    if (body.password) {
      if (typeof body.password !== 'string' || body.password.length < 8) {
        return NextResponse.json(
          { success: false, message: 'Password must be at least 8 characters long' },
          { status: 400 }
        );
      }
      updates.passwordHash = await hashPassword(body.password);
    }
    if (body.liveApiKey) {
      updates.liveApiKey = body.liveApiKey;
      updates.apiKey = body.liveApiKey;
    }
    if (body.testApiKey) updates.testApiKey = body.testApiKey;

    const updated = await db.users.update(id, updates);
    if (!updated) return NextResponse.json({ success: false, message: 'Admin not found' }, { status: 404 });

    return NextResponse.json({
      success: true,
      message: 'Admin updated successfully',
      data: {
        _id: updated.id,
        id: updated.id,
        email: updated.email,
        firstName: updated.firstName,
        lastName: updated.lastName,
        phone: updated.phone,
        status: updated.status,
        role: updated.role,
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt,
      },
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: 'Failed to update admin' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireSuperAdmin(req);
    if (!admin) {
      return NextResponse.json(
        { success: false, message: 'Forbidden: Super admin privileges required' },
        { status: 403 }
      );
    }

    const { id } = await params;
    if (id === admin.id) {
      return NextResponse.json(
        { success: false, message: 'You cannot delete your own admin account' },
        { status: 400 }
      );
    }

    await db.users.delete(id);
    return NextResponse.json({ success: true, message: 'Admin deleted successfully' });
  } catch (error) {
    return NextResponse.json({ success: false, message: 'Failed to delete admin' }, { status: 500 });
  }
}
