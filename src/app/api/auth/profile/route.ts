import { NextRequest, NextResponse } from 'next/server';
import db, { DbUser } from '@/lib/db';
import { getAuthenticatedUser } from '@/lib/auth/middleware';
import { validateOutboundWebhookUrl } from '@/lib/security/urlValidation';

const ALLOWED_PROFILE_FIELDS = [
  'firstName',
  'lastName',
  'fullName',
  'phone',
  'businessName',
  'businessAddress',
  'businessPhone',
  'state',
  'lga',
  'address',
  'profilePicture',
  'webhookUrl',
  'webhookActive',
  'savedBankDetails',
] as const;

function sanitizeProfile(user: DbUser) {
  return {
    id: user.id,
    _id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    fullName: user.fullName,
    phone: user.phone,
    businessName: user.businessName,
    kycLevel: user.kycLevel,
    kyc_status: user.kyc_status,
    kyc_tier: user.kyc_tier,
    isPayoutEnabled: user.isPayoutEnabled,
    payoutRequestStatus: user.payoutRequestStatus,
    status: user.status,
    role: user.role,
    webhookActive: user.webhookActive,
    webhookUrl: user.webhookUrl,
    profilePicture: user.profilePicture,
    transactionPinSet: user.transactionPinSet,
    state: user.state,
    lga: user.lga,
    address: user.address,
    bvn: user.bvn,
    nin: user.nin,
    identityType: user.identityType,
    idCardPath: user.idCardPath,
    selfiePath: user.selfiePath,
    utilityBillPath: user.utilityBillPath,
    businessAddress: user.businessAddress,
    businessPhone: user.businessPhone,
    rcNumber: user.rcNumber,
    cacDocumentPath: user.cacDocumentPath,
    payoutIpWhitelist: user.payoutIpWhitelist,
    payoutRequestReason: user.payoutRequestReason,
  };
}

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    return NextResponse.json({
      success: true,
      data: sanitizeProfile(user),
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: 'Error retrieving profile' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, message: 'Invalid request body' }, { status: 400 });
    }

    const safeUpdates: Partial<DbUser> = {};
    for (const field of ALLOWED_PROFILE_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(body, field) && (body as any)[field] !== undefined) {
        (safeUpdates as any)[field] = (body as any)[field];
      }
    }

    if (Object.keys(safeUpdates).length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No editable fields provided',
        data: sanitizeProfile(user),
      });
    }

    if (Object.prototype.hasOwnProperty.call(safeUpdates, 'profilePicture')) {
      const pic = safeUpdates.profilePicture;
      if (pic === null || pic === '') {
        safeUpdates.profilePicture = '' as any;
      } else if (typeof pic === 'string') {
        const trimmedPic = pic.trim();
        const isSafeDataImage = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(trimmedPic);
        const isSafeUrl = trimmedPic.startsWith('https://') || trimmedPic.startsWith('http://') || trimmedPic.startsWith('/');
        if ((!isSafeDataImage && !isSafeUrl) || trimmedPic.length > 3 * 1024 * 1024) {
          return NextResponse.json(
            { success: false, message: 'Invalid profile image. Please upload a JPEG, PNG, WebP, or GIF image.' },
            { status: 400 }
          );
        }
        safeUpdates.profilePicture = trimmedPic;
      } else {
        return NextResponse.json({ success: false, message: 'Invalid profile image value' }, { status: 400 });
      }
    }

    if (typeof safeUpdates.webhookUrl === 'string' && safeUpdates.webhookUrl.trim()) {
      const trimmedWebhook = safeUpdates.webhookUrl.trim();
      const urlCheck = await validateOutboundWebhookUrl(trimmedWebhook);
      if (!urlCheck.valid) {
        return NextResponse.json(
          { success: false, message: urlCheck.reason || 'Invalid or unsafe webhook URL' },
          { status: 400 }
        );
      }
      safeUpdates.webhookUrl = trimmedWebhook;
    }

    const updated = await db.users.update(user.id, safeUpdates);
    if (!updated) {
      return NextResponse.json({ success: false, message: 'Error updating profile' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: 'Profile updated successfully',
      data: sanitizeProfile(updated),
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: 'Error updating profile' }, { status: 500 });
  }
}
