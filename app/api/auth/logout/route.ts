import { NextRequest, NextResponse } from 'next/server';
import { logSecurityEvent } from '@/lib/audit';
import { revokeCurrentSession, SESSION_COOKIE } from '@/lib/auth';
import { getClientIp, verifySameOrigin } from '@/lib/security';

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Forbidden origin.' }, { status: 403 });
  }

  const email = await revokeCurrentSession();
  await logSecurityEvent({
    action: 'LOGOUT',
    actor: email || 'unknown',
    ip: getClientIp(request),
    success: true,
  });

  const response = NextResponse.json(
    { ok: true },
    { headers: { 'Cache-Control': 'no-store' } }
  );
  response.cookies.set(SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}
