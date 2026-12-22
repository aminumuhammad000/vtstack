import { DbUser } from '@/lib/db';

export function isValidPin(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}$/.test(value);
}

export function serializeUserProfile(user: DbUser) {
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
    transactionPinSet: Boolean(user.transactionPinHash || user.transactionPinSet),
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
