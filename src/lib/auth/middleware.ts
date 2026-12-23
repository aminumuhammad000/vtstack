import { NextRequest } from 'next/server';
import { verifyToken, extractBearerToken } from './jwt';
import db, { DbUser } from '../db';

export async function getAuthenticatedUser(req: NextRequest): Promise<DbUser | null> {
  // 1. Check for API key in custom headers
  const apiKeyHeader = req.headers.get('x-api-key') || req.headers.get('api-key');
  if (apiKeyHeader) {
    const user = await db.users.findByApiKey(apiKeyHeader);
    if (user) return user;
  }

  // 2. Check Authorization header
  const authHeader = req.headers.get('authorization');
  let token = extractBearerToken(authHeader);

  // 3. Fallback to cookies if Authorization header is missing
  if (!token) {
    token =
      req.cookies.get('token')?.value ||
      req.cookies.get('auth_token')?.value ||
      req.cookies.get('authToken')?.value ||
      req.cookies.get('admin_token')?.value ||
      null;
  }

  if (!token) return null;

  // 4. If token is an API key prefix (e.g., vtp_live_, vtp_test_, sk_live_)
  if (token.startsWith('vtp_') || token.startsWith('sk_')) {
    const user = await db.users.findByApiKey(token);
    if (user) return user;
  }

  // 5. Otherwise verify as JWT token
  const payload = verifyToken(token);
  if (!payload || !payload.userId) return null;

  let user = await db.users.findById(payload.userId);
  if (user) return user;

  // Retry once on transient database lookup timeout/hiccup
  user = await db.users.findById(payload.userId);
  if (user) return user;

  // Fallback: search by email from token payload
  if (payload.email) {
    const userByEmail = await db.users.findByEmail(payload.email);
    if (userByEmail) return userByEmail;
  }

  return null;
}

async function checkAdminIpWhitelist(req: NextRequest): Promise<boolean> {
  try {
    const settings = await db.systemSettings.get();
    const whitelist = settings?.security?.ipWhitelist;
    if (whitelist && typeof whitelist === 'string' && whitelist.trim()) {
      const allowedIps = whitelist
        .split(',')
        .map((ip: string) => ip.trim())
        .filter(Boolean);
      if (allowedIps.length > 0) {
        const clientIp =
          req.headers.get('x-real-ip')?.trim() ||
          req.headers.get('cf-connecting-ip')?.trim() ||
          req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
          '';
        const isLocal = clientIp === '127.0.0.1' || clientIp === '::1' || clientIp === 'localhost';
        if (!clientIp || (!isLocal && !allowedIps.includes(clientIp))) {
          console.warn(`[Security] Blocked admin access from unauthorized IP: ${clientIp || '(missing)'}`);
          return false;
        }
      }
    }
  } catch {
    // Pass through if error reading settings
  }
  return true;
}

export async function requireAdmin(req: NextRequest): Promise<DbUser | null> {
  const user = await getAuthenticatedUser(req);
  if (!user || (user.role !== 'admin' && user.role !== 'subadmin') || user.status !== 'active') {
    return null;
  }

  if (!(await checkAdminIpWhitelist(req))) {
    return null;
  }

  return user;
}

export async function requireSuperAdmin(req: NextRequest): Promise<DbUser | null> {
  const user = await getAuthenticatedUser(req);
  if (!user || user.role !== 'admin' || user.status !== 'active') {
    return null;
  }

  if (!(await checkAdminIpWhitelist(req))) {
    return null;
  }

  return user;
}
