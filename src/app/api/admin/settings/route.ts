import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';
import { requireAdmin, requireSuperAdmin } from '@/lib/auth/middleware';

const SECRET_MASK = '********';

function maskSecret(val: unknown): unknown {
  if (typeof val === 'string' && val.trim().length > 0) {
    return SECRET_MASK;
  }
  return val;
}

function maskSettings(settings: any): any {
  if (!settings || typeof settings !== 'object') return settings;
  const clone = JSON.parse(JSON.stringify(settings));

  if (clone.integrations?.palmpay) {
    if (clone.integrations.palmpay.privateKey) clone.integrations.palmpay.privateKey = maskSecret(clone.integrations.palmpay.privateKey);
    if (clone.integrations.palmpay.webhookSecret) clone.integrations.palmpay.webhookSecret = maskSecret(clone.integrations.palmpay.webhookSecret);
  }
  if (clone.emailConfig) {
    if (clone.emailConfig.resendApiKey) clone.emailConfig.resendApiKey = maskSecret(clone.emailConfig.resendApiKey);
    if (clone.emailConfig.resend?.apiKey) clone.emailConfig.resend.apiKey = maskSecret(clone.emailConfig.resend.apiKey);
    if (clone.emailConfig.gmail?.pass) clone.emailConfig.gmail.pass = maskSecret(clone.emailConfig.gmail.pass);
    if (clone.emailConfig.smtp?.pass) clone.emailConfig.smtp.pass = maskSecret(clone.emailConfig.smtp.pass);
  }
  return clone;
}

function stripMaskedSecrets(obj: any): any {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj;
  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === SECRET_MASK) continue;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      result[key] = stripMaskedSecrets(value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

export async function GET(req: NextRequest) {
  try {
    const admin = await requireAdmin(req);
    if (!admin) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const settings = await db.systemSettings.get();
    return NextResponse.json({ success: true, data: maskSettings(settings) });
  } catch (error) {
    return NextResponse.json({ success: false, message: 'Failed to fetch settings' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireSuperAdmin(req);
    if (!admin) {
      return NextResponse.json(
        { success: false, message: 'Forbidden: Super admin privileges required' },
        { status: 403 }
      );
    }

    const data = await req.json().catch(() => null);
    if (!data || typeof data !== 'object') {
      return NextResponse.json({ success: false, message: 'Invalid settings payload' }, { status: 400 });
    }

    const cleaned = stripMaskedSecrets(data);
    const updated = await db.systemSettings.update(cleaned);
    return NextResponse.json({
      success: true,
      message: 'Settings updated successfully',
      data: maskSettings(updated),
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: 'Failed to update settings' }, { status: 500 });
  }
}
