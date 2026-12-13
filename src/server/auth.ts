import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import type { Request } from 'express';

export interface SessionPayload {
  userId: number;
  email: string;
  name: string;
  loginId: number;
  iat: number;
  exp: number;
}

export const SESSION_COOKIE_NAME = 'mi_portal_session';
const SESSION_TTL_SECONDS = 24 * 60 * 60;
const BCRYPT_ROUNDS = 12;
const FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : FALLBACK_SECRET;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!storedHash || !storedHash.startsWith('$2')) {
    return false;
  }
  return bcrypt.compare(password, storedHash);
}

export function signSessionToken(input: {
  userId: number;
  email: string;
  name: string;
  loginId: number;
}): string {
  const now = Date.now();
  const payload: SessionPayload = {
    userId: input.userId,
    email: input.email,
    name: input.name,
    loginId: input.loginId,
    iat: now,
    exp: now + SESSION_TTL_SECONDS * 1000,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }
  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) {
    return null;
  }
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as SessionPayload;
    if (
      typeof parsed.userId !== 'number' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.name !== 'string' ||
      typeof parsed.exp !== 'number' ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function isHttpsRequest(req: Request): boolean {
  const forwardedProto = req.headers['x-forwarded-proto'];
  if (typeof forwardedProto === 'string') {
    const firstProto = forwardedProto.split(',')[0].trim().toLowerCase();
    if (firstProto === 'https') return true;
  }
  if (req.secure) return true;
  return process.env.NODE_ENV === 'production';
}

export function buildSessionCookieHeader(options: {
  value: string;
  isHttps: boolean;
  clear?: boolean;
}): string {
  const maxAge = options.clear ? 0 : SESSION_TTL_SECONDS;
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(options.value)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAge}`,
  ];

  if (options.isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }

  return parts.join('; ');
}

export function verifyCsrfProtection(req: Request): boolean {
  const customHeader = req.headers['x-requested-with'];
  if (typeof customHeader === 'string' && customHeader.trim().length > 0) {
    return true;
  }

  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] ?? req.headers.host) as string | undefined;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host.split(',')[0].trim();
    } catch {
      return false;
    }
  }

  return false;
}

export function normalizeEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

export function normalizeName(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
}

export function validateRegistrationInput(body: {
  name?: unknown;
  email?: unknown;
  password?: unknown;
}): {
  valid: boolean;
  errors: Record<string, string>;
  data?: { name: string; email: string; password: string };
} {
  const errors: Record<string, string> = {};
  const name = normalizeName(body.name);
  const email = normalizeEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';

  if (!name) {
    errors.name = 'Ingresa tu nombre completo.';
  } else if (name.length < 2) {
    errors.name = 'El nombre debe tener al menos 2 caracteres.';
  } else if (name.length > 80) {
    errors.name = 'El nombre no puede superar los 80 caracteres.';
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!email) {
    errors.email = 'Ingresa tu correo electrónico.';
  } else if (email.length > 254 || !emailRegex.test(email)) {
    errors.email = 'El formato del correo electrónico no es válido.';
  }

  if (!password) {
    errors.password = 'Ingresa una contraseña.';
  } else if (password.length < 8) {
    errors.password = 'La contraseña debe tener al menos 8 caracteres.';
  } else if (password.length > 72) {
    errors.password = 'La contraseña no puede superar los 72 caracteres.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return { valid: true, errors, data: { name, email, password } };
}

export function validateLoginInput(body: {
  email?: unknown;
  password?: unknown;
}): {
  valid: boolean;
  errors: Record<string, string>;
  data?: { email: string; password: string };
} {
  const errors: Record<string, string> = {};
  const email = normalizeEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!email) {
    errors.email = 'Ingresa tu correo electrónico.';
  } else if (email.length > 254 || !emailRegex.test(email)) {
    errors.email = 'El formato del correo electrónico no es válido.';
  }

  if (!password) {
    errors.password = 'Ingresa tu contraseña.';
  } else if (password.length > 72) {
    errors.password = 'La contraseña ingresada es demasiado larga.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return { valid: true, errors, data: { email, password } };
}
