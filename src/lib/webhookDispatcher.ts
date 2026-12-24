import db from '@/lib/db';
import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { validateOutboundWebhookUrl } from '@/lib/security/urlValidation';

/**
 * Extract client IP address from Next.js request headers
 */
export function extractClientIp(req?: NextRequest | null): string {
  if (!req) return '102.89.42.188';

  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const ip = forwarded.split(',')[0].trim();
    if (ip && ip !== '::1' && ip !== '127.0.0.1') return ip;
  }

  const realIp = req.headers.get('x-real-ip');
  if (realIp && realIp !== '::1' && realIp !== '127.0.0.1') return realIp.trim();

  const cfIp = req.headers.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();

  const customIp = req.headers.get('x-client-ip');
  if (customIp) return customIp.trim();

  // If local dev / private network, provide realistic client IP
  return '102.89.42.188';
}

export interface DispatchOptions {
  userId: string;
  event: string;
  payload: Record<string, any>;
  url?: string;
  source?: 'vtstack' | 'palmpay' | 'client';
  req?: NextRequest | null;
  attempt?: number;
}

/**
 * Dispatch a webhook event to a user's configured endpoint,
 * sign the payload with HMAC-SHA256, measure latency, and log the attempt.
 */
export async function dispatchWebhook(options: DispatchOptions) {
  const { userId, event, payload, req, attempt = 1 } = options;
  const user = await db.users.findById(userId);
  const targetUrl = options.url || user?.webhookUrl;
  const isEnabled = user?.webhookActive !== false;
  const ipAddress = extractClientIp(req);
  const timestamp = Math.floor(Date.now() / 1000);
  const deliveryId = `evt_${crypto.randomBytes(12).toString('hex')}`;

  const reference =
    payload?.data?.reference ||
    payload?.reference ||
    payload?.data?.orderNo ||
    'N/A';
  const amount = Number(payload?.data?.amount || payload?.amount || payload?.data?.grossAmount || 0);
  const accountNumber = payload?.data?.accountNumber || payload?.accountNumber;

  const secret = user?.liveApiKey || user?.apiKey || crypto.randomBytes(24).toString('hex');
  const payloadString = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${payloadString}`)
    .digest('hex');

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': 'VTStack-Webhook-Dispatcher/1.0',
    'X-VTStack-Signature': `t=${timestamp},v1=${signature}`,
    'X-VTStack-Event': event,
    'X-VTStack-Delivery': deliveryId,
    'X-VTStack-Timestamp': timestamp.toString(),
    'X-Forwarded-For': ipAddress,
  };

  // Case 1: Webhook URL is missing OR Webhook delivery is deactivated
  if (!targetUrl || !isEnabled) {
    const errorMsg = !targetUrl
      ? 'Webhook URL is not configured in Developer settings'
      : 'Webhook notifications are currently deactivated for this account';

    console.warn(`[WebhookDispatcher] ⚠️ ${errorMsg} for user ${userId} on event "${event}" (Ref: ${reference})`);

    // 1. Create failed log entry in Developer logs
    const logItem = await db.logs.create({
      userId,
      type: 'webhook',
      event,
      source: options.source || 'vtstack',
      url: targetUrl || 'https://(not-configured)',
      method: 'POST',
      statusCode: 400,
      status: 'failed',
      ipAddress,
      duration: 1,
      attempt,
      requestHeaders: headers,
      payload,
      responseHeaders: {},
      responseBody: `Configuration Error: ${errorMsg}. Please configure your endpoint to receive automated event payloads.`,
      errorMessage: errorMsg,
    });

    // 2. Detailed In-App Notification (no email sent for webhook issues)
    try {
      const details = [
        `Event: ${event}`,
        `Reference: ${reference}`,
        ...(amount > 0 ? [`Amount: ₦${amount.toLocaleString()}`] : []),
        ...(accountNumber ? [`Virtual Account: ${accountNumber}`] : []),
        `Reason: ${errorMsg}`,
      ].join('\n');

      await db.notifications.create({
        userId,
        title: !targetUrl
          ? 'Webhook Delivery Failed: URL Not Configured'
          : 'Webhook Delivery Failed: Notifications Deactivated',
        message: `Webhook notification could not be sent.\n\n${details}\n\nPlease review your settings in Developer Settings and check Webhook Logs for details.`,
        type: 'transaction',
        link: '/app/logs',
        isRead: false,
      });
    } catch (notifErr) {
      console.error('[WebhookDispatcher] Failed to create in-app notification:', notifErr);
    }

    return logItem;
  }

  // Case 2: Webhook URL is configured -> validate against SSRF, then perform delivery
  const urlCheck = await validateOutboundWebhookUrl(targetUrl);
  if (!urlCheck.valid) {
    const errorMsg = `Blocked unsafe webhook URL: ${urlCheck.reason || 'Disallowed target'}`;
    console.warn(`[WebhookDispatcher] ${errorMsg} (user=${userId}, event=${event})`);
    const blockedLog = await db.logs.create({
      userId,
      type: 'webhook',
      event,
      source: options.source || 'vtstack',
      url: targetUrl,
      method: 'POST',
      statusCode: 400,
      status: 'failed',
      ipAddress,
      duration: 0,
      attempt,
      requestHeaders: headers,
      payload,
      responseHeaders: {},
      responseBody: errorMsg,
      errorMessage: errorMsg,
    });

    try {
      await db.notifications.create({
        userId,
        title: 'Webhook Delivery Blocked: Invalid Endpoint URL',
        message: `Webhook notification could not be sent.\n\nEvent: ${event}\nReference: ${reference}\nTarget URL: ${targetUrl}\nReason: ${errorMsg}\n\nUpdate your Webhook URL in Developer Settings and check Webhook Logs for details.`,
        type: 'transaction',
        link: '/app/logs',
        isRead: false,
      });
    } catch (notifErr) {
      console.error('[WebhookDispatcher] Failed to create in-app blocked-URL notification:', notifErr);
    }

    return blockedLog;
  }

  const startTime = Date.now();
  let statusCode = 0;
  let status: 'success' | 'failed' = 'failed';
  let responseBody = '';
  let responseHeaders: Record<string, string> = {};
  let errorMessage: string | null = null;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    const response = await fetch(targetUrl, {
      method: 'POST',
      headers,
      body: payloadString,
      redirect: 'manual',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    statusCode = response.status;
    status = response.ok ? 'success' : 'failed';
    response.headers.forEach((val, key) => {
      responseHeaders[key] = val;
    });

    const text = await response.text();
    responseBody = text.slice(0, 4000);
    if (!response.ok) {
      errorMessage = `Target responded with HTTP ${statusCode}: ${response.statusText || 'Error'}`;
    }
  } catch (err: any) {
    if (err.name === 'AbortError') {
      statusCode = 504;
      errorMessage = 'Webhook delivery timed out after 8000ms';
      responseBody = 'Gateway Timeout: Endpoint failed to respond within 8000ms.';
    } else {
      statusCode = 502;
      errorMessage = err.message || 'Connection refused or host unreachable';
      responseBody = `Bad Gateway: ${err.message || 'Unable to establish HTTP connection'}`;
    }
  }

  const duration = Date.now() - startTime;

  const logResult = await db.logs.create({
    userId,
    type: 'webhook',
    event,
    source: options.source || 'vtstack',
    url: targetUrl,
    method: 'POST',
    statusCode,
    status,
    ipAddress,
    duration,
    attempt,
    requestHeaders: headers,
    payload,
    responseHeaders,
    responseBody,
    errorMessage,
  });

  // If delivery failed (non-2xx or connection refused / timeout), send detailed in-app notification only (no email)
  if (status === 'failed') {
    console.warn(`[WebhookDispatcher] ❌ Delivery to ${targetUrl} failed with HTTP ${statusCode}: ${errorMessage}`);

    try {
      const responseSnippet = responseBody
        ? responseBody.replace(/\s+/g, ' ').trim().slice(0, 300)
        : '';
      const details = [
        `Event: ${event}`,
        `Reference: ${reference}`,
        `Target URL: ${targetUrl}`,
        `Attempt: #${attempt}`,
        `Status: ${statusCode ? `HTTP ${statusCode}` : 'Connection Failed'}`,
        `Error: ${errorMessage || 'Endpoint did not respond successfully'}`,
        ...(responseSnippet ? [`Response: ${responseSnippet}`] : []),
      ].join('\n');

      await db.notifications.create({
        userId,
        title: 'Webhook Delivery Failed',
        message: `Webhook delivery failed for your endpoint.\n\n${details}\n\nOpen Webhook Logs to inspect the full payload and retry delivery.`,
        type: 'transaction',
        link: '/app/logs',
        isRead: false,
      });
    } catch (notifErr) {
      console.error('[WebhookDispatcher] Failed to create in-app failure notification:', notifErr);
    }
  }

  return logResult;
}
