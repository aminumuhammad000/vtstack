import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';
import { getAuthenticatedUser } from '@/lib/auth/middleware';
import { sendAdminHelpNotificationEmail } from '@/lib/email/resend';

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

  // 1. User's sent help tickets
  const helpMsgs = await db.help.findByUserId(user.id);
  const formattedHelp = (helpMsgs || []).map((m: any) => ({
    _id: m.id || m._id,
    id: m.id || m._id,
    subject: m.subject,
    message: m.message,
    status: m.status || 'pending',
    direction: 'sent',
    sender: 'You',
    adminReply: m.adminNotes || m.admin_notes || undefined,
    createdAt: m.createdAt || m.created_at || new Date().toISOString(),
  }));

  // 2. Communications sent to this user by admin
  const comms = await db.communications.findByUserId(user.id);
  const formattedComms = (comms || []).map((c: any) => ({
    _id: c.id || c._id,
    id: c.id || c._id,
    subject: c.subject,
    message: c.message,
    status: 'resolved',
    direction: 'received',
    sender: 'VTStack Support',
    createdAt: c.createdAt || c.created_at || new Date().toISOString(),
  }));

  // Combine and sort by date descending
  const allMessages = [...formattedHelp, ...formattedComms].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return NextResponse.json({ success: true, data: allMessages });
}

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const subject = typeof body?.subject === 'string' ? body.subject.trim() : '';
  const message = typeof body?.message === 'string' ? body.message.trim() : '';

  if (!subject || !message) {
    return NextResponse.json(
      { success: false, message: 'Subject and message are required' },
      { status: 400 }
    );
  }

  const msg = await db.help.create({
    userId: user.id,
    email: user.email,
    subject,
    message,
    status: 'pending',
  });

  // Notify all active admins and subadmins via their registered email addresses
  try {
    const admins = await db.users.findAdmins();
    const adminEmails = (admins || [])
      .filter(a => a.status === 'active' && typeof a.email === 'string' && a.email.trim())
      .map(a => a.email.trim());

    if (adminEmails.length > 0) {
      const displayName = user.fullName || `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.businessName || 'User';
      const emailResult = await sendAdminHelpNotificationEmail(adminEmails, {
        userName: displayName,
        userEmail: user.email,
        subject,
        message,
        ticketId: msg?.id || msg?._id,
      });
      if (!emailResult?.success) {
        console.error('[Help:POST] Failed to notify admins by email:', emailResult?.error);
      }
    }
  } catch (err) {
    console.error('[Help:POST] Exception while notifying admins by email:', err);
  }

  return NextResponse.json({ success: true, message: 'Support ticket submitted', data: msg });
}
