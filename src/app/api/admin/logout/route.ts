import { NextResponse } from 'next/server';

export async function POST() {
  const response = NextResponse.json({ success: true, message: 'Logged out successfully' });
  const isProd = process.env.NODE_ENV === 'production';

  for (const name of ['authToken', 'admin_token']) {
    response.cookies.set(name, '', {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });
  }

  return response;
}
