import { NextRequest, NextResponse } from 'next/server';
import { logSecurityEvent } from '@/lib/audit';
import {
  createAdminSession,
  ensureAdminAccount,
  SESSION_COOKIE,
  verifyPassword,
} from '@/lib/auth';
import { getDb } from '@/lib/mongodb';
import {
  checkMemoryRateLimit,
  getClientIp,
  loginSchema,
  verifySameOrigin,
} from '@/lib/security';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Forbidden origin.' }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rate = checkMemoryRateLimit(`login:${ip}`, 15, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many login attempts. Please wait a minute and try again.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } }
    );
  }

  try {
    const raw = await request.json();
    const parsed = loginSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid credentials.' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const { password, remember } = parsed.data;

    const db = await getDb();
    const attemptsCol = db.collection('login_attempts');
    const lockKey = `${email}:${ip}`;
    const lockDoc = await attemptsCol.findOne({ key: lockKey });

    if (lockDoc?.lockedUntil && new Date(lockDoc.lockedUntil) > new Date()) {
      await logSecurityEvent({
        action: 'LOGIN_LOCKED',
        actor: email,
        ip,
        success: false,
        details: 'Account temporarily locked due to repeated failed attempts.',
      });
      return NextResponse.json(
        {
          error:
            'Account temporarily locked due to repeated failed attempts. Try again in 15 minutes.',
        },
        { status: 423 }
      );
    }

    const admin = await ensureAdminAccount();
    const valid = admin
      ? email === admin.email && verifyPassword(password, admin.passwordHash)
      : false;

    if (!valid) {
      const nextCount = (lockDoc?.count || 0) + 1;
      const shouldLock = nextCount >= MAX_FAILED_ATTEMPTS;
      await attemptsCol.updateOne(
        { key: lockKey },
        {
          $set: {
            key: lockKey,
            count: shouldLock ? 0 : nextCount,
            lockedUntil: shouldLock ? new Date(Date.now() + LOCKOUT_MS) : null,
            updatedAt: new Date(),
          },
        },
        { upsert: true }
      );

      await logSecurityEvent({
        action: 'LOGIN_FAILED',
        actor: email,
        ip,
        success: false,
        details: shouldLock ? 'Triggered 15-minute lockout' : `Attempt ${nextCount}`,
      });

      return NextResponse.json(
        {
          error: shouldLock
            ? 'Too many failed attempts. Account locked for 15 minutes.'
            : 'Invalid email address or password.',
        },
        { status: shouldLock ? 423 : 401 }
      );
    }

    await attemptsCol.deleteOne({ key: lockKey });

    const { token, maxAgeSec } = await createAdminSession(
      email,
      remember,
      ip,
      request.headers.get('user-agent') || ''
    );

    await logSecurityEvent({
      action: 'LOGIN_SUCCESS',
      actor: email,
      ip,
      success: true,
    });

    const response = NextResponse.json(
      { ok: true, email },
      { headers: { 'Cache-Control': 'no-store' } }
    );
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      ...(remember ? { maxAge: maxAgeSec } : {}),
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: 'Unable to process sign in.' },
      { status: 400 }
    );
  }
}
