import crypto from 'crypto';
import { cookies } from 'next/headers';
import { getDb } from './mongodb';

export const SESSION_COOKIE = 'ev_admin_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours default
const REMEMBER_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days when "Remember me" checked

function getSecret(): string {
  const secret = process.env.ADMIN_AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('ADMIN_AUTH_SECRET must be configured with >= 16 chars.');
  }
  return secret;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexHash] = parts;
  const expected = Buffer.from(hexHash, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

interface SessionPayload {
  jti: string;
  email: string;
  role: 'admin';
  exp: number;
}

function signPayload(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySignedToken(token?: string): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expected = crypto
    .createHmac('sha256', getSecret())
    .update(encoded)
    .digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SessionPayload;
    if (
      !parsed?.jti ||
      !parsed?.email ||
      parsed.role !== 'admin' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function ensureAdminAccount(): Promise<{
  email: string;
  passwordHash: string;
  role: 'admin';
} | null> {
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!envEmail) return null;

  const db = await getDb();
  const admins = db.collection('admins');
  const existing = await admins.findOne({ email: envEmail });
  if (existing?.passwordHash) {
    return {
      email: String(existing.email),
      passwordHash: String(existing.passwordHash),
      role: 'admin',
    };
  }

  const rawPassword = process.env.ADMIN_PASSWORD;
  const presetHash = process.env.ADMIN_PASSWORD_HASH;
  const passwordHash =
    presetHash && presetHash.startsWith('scrypt$')
      ? presetHash
      : rawPassword
        ? hashPassword(rawPassword)
        : null;

  if (!passwordHash) return null;

  await admins.updateOne(
    { email: envEmail },
    {
      $setOnInsert: {
        email: envEmail,
        passwordHash,
        role: 'admin',
        createdAt: new Date().toISOString(),
      },
    },
    { upsert: true }
  );

  return { email: envEmail, passwordHash, role: 'admin' };
}

export async function createAdminSession(
  email: string,
  remember: boolean,
  ip: string,
  userAgent: string
): Promise<{ token: string; maxAgeSec: number }> {
  const ttlMs = remember ? REMEMBER_TTL_MS : SESSION_TTL_MS;
  const jti = crypto.randomBytes(32).toString('hex');
  const exp = Date.now() + ttlMs;

  const db = await getDb();
  const sessions = db.collection('sessions');
  await sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await sessions.insertOne({
    jti,
    email,
    role: 'admin',
    ip,
    userAgent: userAgent.slice(0, 200),
    revoked: false,
    createdAt: new Date(),
    expiresAt: new Date(exp),
  });

  const token = signPayload({ jti, email, role: 'admin', exp });
  return { token, maxAgeSec: Math.floor(ttlMs / 1000) };
}

export async function revokeCurrentSession(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const payload = verifySignedToken(token);
  if (!payload) return null;
  try {
    const db = await getDb();
    await db
      .collection('sessions')
      .updateOne({ jti: payload.jti }, { $set: { revoked: true } });
    return payload.email;
  } catch {
    return payload.email;
  }
}

export async function getAdminSession(): Promise<{
  email: string;
  role: 'admin';
  jti: string;
} | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const payload = verifySignedToken(token);
  if (!payload) return null;

  try {
    const db = await getDb();
    const doc = await db.collection('sessions').findOne({
      jti: payload.jti,
      revoked: false,
      expiresAt: { $gt: new Date() },
    });
    if (!doc) return null;
    return { email: payload.email, role: 'admin', jti: payload.jti };
  } catch {
    return null;
  }
}
