import crypto from 'node:crypto';
import { promisify } from 'node:util';
import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { and, eq, gt } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { sessions, users } from '../db/schema.ts';
import { adminAuth } from './firebase-admin.ts';
import {
  CURRENCY_CODES,
  getDefaultPermissionsForRole,
  hasModulePermission,
  normalizeExchangeRates,
  normalizePermissions,
  SCHEMA_LIMITS,
  USER_ROLES,
  type CurrencyCode,
  type ExchangeRateMap,
  type PermissionMap,
  type RbacModuleKey,
  type UserRole,
  type UserStatus,
} from '../types/crm.ts';

const scryptAsync = promisify(crypto.scrypt);
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const VALID_ROLES = new Set<string>(USER_ROLES.map((r) => r.role));

export function resolveRole(raw: unknown): UserRole {
  return typeof raw === 'string' && VALID_ROLES.has(raw) ? (raw as UserRole) : 'Super Admin';
}

const VALID_CURRENCIES = new Set<string>(CURRENCY_CODES);

export function resolveCurrency(raw: unknown): CurrencyCode {
  return typeof raw === 'string' && VALID_CURRENCIES.has(raw) ? (raw as CurrencyCode) : 'USD';
}

export interface AuthenticatedUser {
  id: number;
  workspaceId: number;
  email: string;
  displayName: string;
  role: UserRole;
  department: string;
  status: UserStatus;
  currency: CurrencyCode;
  exchangeRates: ExchangeRateMap;
  permissions: PermissionMap;
  seededSampleData: boolean;
}

export interface AuthRequest extends Request {
  user?: AuthenticatedUser;
  sessionTokenHash?: string;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${salt}:${derivedKey.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedKey = (await scryptAsync(password, salt, 64)) as Buffer;
  if (keyBuf.length !== derivedKey.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedKey);
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export async function createSession(userId: number): Promise<string> {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  try {
    await db.insert(sessions).values({
      tokenHash,
      userId,
      expiresAt,
    });
    return rawToken;
  } catch (error) {
    console.error('Failed to create session:', error);
    throw new Error('Authentication service unavailable. Please try again later.', { cause: error });
  }
}

export async function revokeSession(tokenHash: string): Promise<void> {
  try {
    await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  } catch (error) {
    console.error('Failed to revoke session:', error);
    throw new Error('Failed to sign out. Please try again.', { cause: error });
  }
}

export async function revokeAllUserSessions(userId: number): Promise<void> {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

function toAuthenticatedUser(row: {
  id: number;
  workspaceOwnerId: number | null;
  email: string;
  displayName: string;
  role: string;
  department: string;
  status: string;
  permissions: unknown;
  currency: string;
  exchangeRates: unknown;
  seededSampleData: boolean;
}): AuthenticatedUser {
  const role = resolveRole(row.role);
  return {
    id: row.id,
    workspaceId: row.workspaceOwnerId ?? row.id,
    email: row.email,
    displayName: row.displayName,
    role,
    department: row.department || 'General',
    status: row.status === 'Inactive' ? 'Inactive' : 'Active',
    currency: resolveCurrency(row.currency),
    exchangeRates: normalizeExchangeRates(row.exchangeRates),
    permissions: normalizePermissions(row.permissions, role),
    seededSampleData: row.seededSampleData,
  };
}

function isLikelyJwt(token: string): boolean {
  const parts = token.split('.');
  return parts.length === 3 && parts.every((p) => p.length > 0);
}

async function syncFirebaseUser(decoded: DecodedIdToken): Promise<AuthenticatedUser> {
  const uid = decoded.uid;
  const email = (decoded.email ?? `${uid}@users.meridian.local`).trim().toLowerCase().slice(0, SCHEMA_LIMITS.emailMax);
  const fallbackName = email.split('@')[0] || 'Workspace User';
  const displayName = (typeof decoded.name === 'string' && decoded.name.trim() ? decoded.name.trim() : fallbackName).slice(
    0,
    SCHEMA_LIMITS.displayNameMax
  );

  try {
    // 1. Check if this Firebase UID already exists
    const byUid = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (byUid[0]) {
      return toAuthenticatedUser(byUid[0]);
    }

    // 2. If email is verified and already exists in users, link the Firebase UID to that workspace user
    if (decoded.email_verified && decoded.email) {
      const byEmail = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (byEmail[0]) {
        if (!byEmail[0].uid) {
          const [linked] = await db
            .update(users)
            .set({ uid, updatedAt: new Date() })
            .where(eq(users.id, byEmail[0].id))
            .returning();
          return toAuthenticatedUser(linked ?? byEmail[0]);
        }
        return toAuthenticatedUser(byEmail[0]);
      }
    }

    // 3. Atomic upsert for brand-new Firebase user
    const defaultPerms = getDefaultPermissionsForRole('Super Admin');
    const [upserted] = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName,
        passwordHash: '',
        role: 'Super Admin',
        department: 'Executive & Admin',
        status: 'Active',
        permissions: defaultPerms,
        currency: 'USD',
        seededSampleData: false,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, displayName, updatedAt: new Date() },
      })
      .returning();

    return toAuthenticatedUser(upserted);
  } catch (error) {
    console.error('Database Firebase user sync failed:', error);
    throw new Error('Unable to synchronize account. Please try again later.', { cause: error });
  }
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const rawToken = authHeader.slice('Bearer '.length).trim();
  if (!rawToken || rawToken.length > 4096) {
    res.status(401).json({ error: 'Invalid session token.' });
    return;
  }

  // Path A: Firebase ID token (JWT)
  if (isLikelyJwt(rawToken)) {
    try {
      const decoded = await adminAuth.verifyIdToken(rawToken);
      const authUser = await syncFirebaseUser(decoded);
      if (authUser.status === 'Inactive') {
        res.status(403).json({ error: 'Your user account has been deactivated. Contact your Super Admin.' });
        return;
      }
      req.user = authUser;
      next();
      return;
    } catch (error) {
      const code = typeof error === 'object' && error !== null && 'code' in error ? String((error as { code?: unknown }).code) : '';
      if (code.startsWith('auth/')) {
        res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
        return;
      }
      console.error('Firebase token verification failed:', error);
      res.status(500).json({ error: 'Unable to verify session. Please try again later.' });
      return;
    }
  }

  // Path B: PostgreSQL opaque session token (email/password & RBAC accounts)
  if (rawToken.length > 256) {
    res.status(401).json({ error: 'Invalid session token.' });
    return;
  }

  const tokenHash = hashSessionToken(rawToken);

  try {
    const rows = await db
      .select({
        id: users.id,
        workspaceOwnerId: users.workspaceOwnerId,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        department: users.department,
        status: users.status,
        permissions: users.permissions,
        currency: users.currency,
        exchangeRates: users.exchangeRates,
        seededSampleData: users.seededSampleData,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date())))
      .limit(1);

    const row = rows[0];
    if (!row) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }

    if (row.status === 'Inactive') {
      res.status(403).json({ error: 'Your user account has been deactivated. Contact your Super Admin.' });
      return;
    }

    req.user = toAuthenticatedUser(row);
    req.sessionTokenHash = tokenHash;
    next();
  } catch (error) {
    console.error('Session verification failed:', error);
    res.status(500).json({ error: 'Unable to verify session. Please try again later.' });
  }
}

export function requirePermission(moduleKey: RbacModuleKey, level: 'view' | 'manage' = 'view') {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const user = req.user;
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (
      hasModulePermission(
        { role: user.role, permissions: user.permissions },
        moduleKey,
        level
      )
    ) {
      next();
      return;
    }
    res.status(403).json({
      error: `Access denied. ${level === 'manage' ? 'Manage' : 'View'} permission for ${moduleKey} is required.`,
    });
  };
}

export function requireAdminDelete(req: AuthRequest, res: Response, next: NextFunction): void {
  const user = req.user;
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (user.role === 'Super Admin' || user.permissions.admin?.manage) {
    next();
    return;
  }
  res.status(403).json({
    error: 'Admin-only deletion protects referenced masters. Deactivate the record or contact your Super Admin.',
  });
}
