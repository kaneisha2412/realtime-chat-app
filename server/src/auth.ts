import type { NextFunction, Request, Response } from 'express';
import { compare, hash } from 'bcryptjs';
import { parse } from 'cookie';
import { SignJWT, jwtVerify } from 'jose';

import { config } from './config.js';
import { db } from './db.js';
import { AppError } from './errors.js';

const key = new TextEncoder().encode(config.JWT_SECRET);
export const SESSION_COOKIE = 'relay_session';

export async function hashPassword(password: string) {
  return hash(password, 12);
}

export async function verifyPassword(password: string, digest: string) {
  return compare(password, digest);
}

export async function createSessionToken(userId: string, expiresIn: string | number | Date = '7d') {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(key);
}

export async function readSessionToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, key);
    return typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}

export function sessionCookie(token: string, maxAgeSeconds = 7 * 24 * 60 * 60) {
  const secure = config.COOKIE_SECURE === 'true' ? '; Secure' : '';
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}

export function clearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

function requestToken(request: Request) {
  const bearer = request.headers.authorization?.startsWith('Bearer ')
    ? request.headers.authorization.slice(7)
    : undefined;
  return bearer ?? parse(request.headers.cookie ?? '')[SESSION_COOKIE];
}

export async function requireAuth(request: Request, _response: Response, next: NextFunction) {
  try {
    const token = requestToken(request);
    const userId = token ? await readSessionToken(token) : null;
    if (!userId) throw new AppError('Sign in to continue.', 401, 'UNAUTHORIZED');

    const user = await db.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError('Your session is no longer valid.', 401, 'UNAUTHORIZED');
    if (user.isGuest && user.guestExpiresAt && user.guestExpiresAt <= new Date()) {
      throw new AppError('This guest workspace has expired. Open a new guest workspace to continue.', 401, 'GUEST_EXPIRED');
    }
    request.user = {
      id: user.id,
      email: user.email,
      username: user.username,
      displayName: user.displayName,
      isGuest: user.isGuest
    };
    next();
  } catch (error) {
    next(error);
  }
}

export async function socketUser(cookieHeader?: string, bearer?: unknown) {
  const token = typeof bearer === 'string' ? bearer : parse(cookieHeader ?? '')[SESSION_COOKIE];
  const userId = token ? await readSessionToken(token) : null;
  if (!userId) return null;
  const user = await db.user.findUnique({ where: { id: userId } });
  if (user?.isGuest && user.guestExpiresAt && user.guestExpiresAt <= new Date()) return null;
  return user;
}
