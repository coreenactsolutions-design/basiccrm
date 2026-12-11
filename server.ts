import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import { users } from './src/db/schema.ts';
import {
  createSession,
  hashPassword,
  requireAdminDelete,
  requireAuth,
  requirePermission,
  resolveCurrency,
  resolveRole,
  revokeSession,
  verifyPassword,
  type AuthRequest,
} from './src/lib/authServer.ts';
import {
  completeActivityRecord,
  ConflictError,
  createActivityRecord,
  createCompanyRecord,
  createContactRecord,
  createDealRecord,
  createProductRecord,
  createQuoteRecord,
  createTicketRecord,
  deleteActivityRecord,
  deleteCompanyRecord,
  deleteContactRecord,
  deleteDealRecord,
  deleteProductRecord,
  deleteQuoteRecord,
  deleteTicketRecord,
  getWorkspaceData,
  getWorkspaceExchangeRates,
  moveDealStageRecord,
  NotFoundError,
  seedSampleWorkspace,
  updateActivityRecord,
  updateCompanyRecord,
  updateContactRecord,
  updateCurrencyPreference,
  updateDealBantRecord,
  updateDealRecord,
  updateProductRecord,
  updateQuoteRecord,
  updateQuoteStatusRecord,
  updateTicketRecord,
  updateTicketStatusRecord,
  updateWorkspaceExchangeRates,
  ValidationError,
} from './src/db/crmRepo.ts';
import {
  approveBomRecord,
  createMasterRecord,
  createWorkspaceUser,
  deleteMasterRecord,
  deleteWorkspaceUser,
  listAllMasters,
  listAuditLogs,
  listWorkspaceUsers,
  recordAuditLog,
  seedSampleMasters,
  updateMasterRecord,
  updateUserPermissions,
  updateWorkspaceUser,
} from './src/db/erpMastersRepo.ts';
import {
  EMAIL_REGEX,
  getDefaultPermissionsForRole,
  hasModulePermission,
  normalizeExchangeRates,
  normalizePermissions,
  SCHEMA_LIMITS,
  type MasterEntityKey,
  type RbacModuleKey,
} from './src/types/crm.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '512kb' }));

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// In-memory rate limiter for auth endpoints
const authRateMap = new Map<string, { count: number; resetAt: number }>();
const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_MAX_ATTEMPTS = 30;

function checkAuthRateLimit(req: Request, res: Response): boolean {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const entry = authRateMap.get(key);
  if (!entry || entry.resetAt <= now) {
    authRateMap.set(key, { count: 1, resetAt: now + AUTH_WINDOW_MS });
    return true;
  }
  if (entry.count >= AUTH_MAX_ATTEMPTS) {
    res.status(429).json({ error: 'Too many authentication attempts. Please wait a few minutes and try again.' });
    return false;
  }
  entry.count += 1;
  return true;
}

function parseIdParam(raw: string | undefined): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError('Invalid record identifier.');
  }
  return id;
}

const VALID_MASTER_KINDS: Record<MasterEntityKey, RbacModuleKey> = {
  branches: 'masters',
  departments: 'masters',
  suppliers: 'procurement',
  warehouses: 'inventory',
  workCentres: 'manufacturing',
  boms: 'manufacturing',
  accounts: 'finance',
  slaPolicies: 'support',
};

function parseMasterKind(raw: string | undefined): MasterEntityKey {
  if (raw && raw in VALID_MASTER_KINDS) {
    return raw as MasterEntityKey;
  }
  throw new ValidationError('Unsupported master data category.');
}

function handleRouteError(res: Response, error: unknown, fallbackMessage: string) {
  if (error instanceof ValidationError) {
    res.status(400).json({ error: error.message });
    return;
  }
  if (error instanceof NotFoundError) {
    res.status(404).json({ error: error.message });
    return;
  }
  if (error instanceof ConflictError) {
    res.status(409).json({ error: error.message });
    return;
  }
  console.error(fallbackMessage, error);
  res.status(500).json({ error: fallbackMessage });
}

function formatUserResponse(u: {
  id: number;
  email: string;
  displayName: string;
  role: string;
  department: string;
  status: string;
  currency: string;
  exchangeRates?: unknown;
  permissions: unknown;
  seededSampleData: boolean;
}) {
  const role = resolveRole(u.role);
  return {
    id: String(u.id),
    email: u.email,
    displayName: u.displayName,
    role,
    department: u.department || 'Executive & Admin',
    status: u.status === 'Inactive' ? 'Inactive' : 'Active',
    currency: resolveCurrency(u.currency),
    exchangeRates: normalizeExchangeRates(u.exchangeRates),
    permissions: normalizePermissions(u.permissions, role),
    seededSampleData: u.seededSampleData,
  };
}

// ============================================================================
// Health Check & Authentication Routes (PostgreSQL-Backed Accounts & Sessions)
// ============================================================================

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.post('/api/auth/register', async (req, res) => {
  if (!checkAuthRateLimit(req, res)) return;
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const displayName =
      typeof body['displayName'] === 'string'
        ? body['displayName'].trim().slice(0, SCHEMA_LIMITS.displayNameMax)
        : '';
    const email =
      typeof body['email'] === 'string'
        ? body['email'].trim().toLowerCase().slice(0, SCHEMA_LIMITS.emailMax)
        : '';
    const password = typeof body['password'] === 'string' ? body['password'] : '';

    if (!displayName) {
      res.status(400).json({ error: 'Full name is required.' });
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing[0]) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await hashPassword(password);
    const defaultPerms = getDefaultPermissionsForRole('Super Admin');
    const [createdUser] = await db
      .insert(users)
      .values({
        email,
        displayName,
        passwordHash,
        role: 'Super Admin',
        department: 'Executive & Admin',
        status: 'Active',
        permissions: defaultPerms,
        currency: 'USD',
        seededSampleData: false,
      })
      .returning();

    const token = await createSession(createdUser.id);

    res.status(201).json({
      token,
      user: formatUserResponse(createdUser),
    });
  } catch (error) {
    handleRouteError(res, error, 'Unable to create account. Please try again later.');
  }
});

app.post('/api/auth/login', async (req, res) => {
  if (!checkAuthRateLimit(req, res)) return;
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const email =
      typeof body['email'] === 'string'
        ? body['email'].trim().toLowerCase().slice(0, SCHEMA_LIMITS.emailMax)
        : '';
    const password = typeof body['password'] === 'string' ? body['password'] : '';

    if (!EMAIL_REGEX.test(email) || !password || password.length > 128) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!userRow) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const valid = await verifyPassword(password, userRow.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (userRow.status === 'Inactive') {
      res.status(403).json({ error: 'This account is inactive. Please contact your Super Admin.' });
      return;
    }

    const token = await createSession(userRow.id);
    res.json({
      token,
      user: formatUserResponse(userRow),
    });
  } catch (error) {
    handleRouteError(res, error, 'Unable to sign in. Please try again later.');
  }
});

app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
  const u = req.user!;
  res.json({
    user: {
      id: String(u.id),
      email: u.email,
      displayName: u.displayName,
      role: u.role,
      department: u.department,
      status: u.status,
      currency: u.currency,
      exchangeRates: u.exchangeRates,
      permissions: u.permissions,
      seededSampleData: u.seededSampleData,
    },
  });
});

app.post('/api/auth/logout', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (req.sessionTokenHash) {
      await revokeSession(req.sessionTokenHash);
    }
    res.json({ ok: true });
  } catch (error) {
    handleRouteError(res, error, 'Unable to sign out.');
  }
});

app.patch('/api/user/currency', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const currency = await updateCurrencyPreference(req.user!.id, body['currency']);
    res.json({ currency });
  } catch (error) {
    handleRouteError(res, error, 'Unable to update currency preference.');
  }
});

app.patch('/api/user/exchange-rates', requireAuth, async (req: AuthRequest, res) => {
  try {
    const u = req.user!;
    const canEditRates =
      hasModulePermission(u, 'finance', 'manage') ||
      hasModulePermission(u, 'masters', 'manage') ||
      hasModulePermission(u, 'commercial', 'manage') ||
      hasModulePermission(u, 'admin', 'manage');
    if (!canEditRates) {
      res.status(403).json({ error: 'You do not have permission to modify workspace exchange rates.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const exchangeRates = await updateWorkspaceExchangeRates(u.workspaceId, body['exchangeRates']);
    void recordAuditLog(u, {
      module: 'finance',
      entityType: 'Exchange Rates',
      recordLabel: 'Multi-Currency FX Table',
      action: 'Updated',
      details: `USD=1, INR=${exchangeRates.INR}, EUR=${exchangeRates.EUR}, GBP=${exchangeRates.GBP}`,
    });
    res.json({ exchangeRates });
  } catch (error) {
    handleRouteError(res, error, 'Unable to update workspace exchange rates.');
  }
});

// ============================================================================
// Workspace & Seeding Routes (Scoped to Organization Workspace)
// ============================================================================

app.get('/api/workspace', requireAuth, async (req: AuthRequest, res) => {
  try {
    const workspaceId = req.user!.workspaceId;
    const [crmData, masters, exchangeRates] = await Promise.all([
      getWorkspaceData(workspaceId),
      listAllMasters(workspaceId),
      getWorkspaceExchangeRates(workspaceId),
    ]);
    res.json({ ...crmData, masters, exchangeRates });
  } catch (error) {
    handleRouteError(res, error, 'Unable to load workspace data.');
  }
});

app.post('/api/workspace/seed', requireAuth, requirePermission('masters', 'manage'), async (req: AuthRequest, res) => {
  try {
    const workspaceId = req.user!.workspaceId;
    const [crmData, masters] = await Promise.all([
      seedSampleWorkspace(workspaceId),
      seedSampleMasters(req.user!),
    ]);
    res.json({ ...crmData, masters });
  } catch (error) {
    handleRouteError(res, error, 'Unable to load sample data.');
  }
});

// ============================================================================
// Users & RBAC Matrix Routes (Super Admin / Admin Permission Enforced)
// ============================================================================

app.get('/api/users', requireAuth, requirePermission('admin', 'view'), async (req: AuthRequest, res) => {
  try {
    const list = await listWorkspaceUsers(req.user!.workspaceId);
    res.json({ users: list });
  } catch (error) {
    handleRouteError(res, error, 'Unable to load users.');
  }
});

app.post('/api/users', requireAuth, requirePermission('admin', 'manage'), async (req: AuthRequest, res) => {
  try {
    const created = await createWorkspaceUser(req.user!, (req.body ?? {}) as Record<string, unknown>);
    res.status(201).json({ user: created });
  } catch (error) {
    handleRouteError(res, error, 'Unable to create user.');
  }
});

app.put('/api/users/:id', requireAuth, requirePermission('admin', 'manage'), async (req: AuthRequest, res) => {
  try {
    const targetId = parseIdParam(req.params['id']);
    const updated = await updateWorkspaceUser(req.user!, targetId, (req.body ?? {}) as Record<string, unknown>);
    res.json({ user: updated });
  } catch (error) {
    handleRouteError(res, error, 'Unable to update user.');
  }
});

app.patch('/api/users/:id/permissions', requireAuth, requirePermission('admin', 'manage'), async (req: AuthRequest, res) => {
  try {
    const targetId = parseIdParam(req.params['id']);
    const updated = await updateUserPermissions(req.user!, targetId, (req.body ?? {}) as Record<string, unknown>);
    res.json({ user: updated });
  } catch (error) {
    handleRouteError(res, error, 'Unable to update user permissions.');
  }
});

app.delete('/api/users/:id', requireAuth, requirePermission('admin', 'manage'), async (req: AuthRequest, res) => {
  try {
    const targetId = parseIdParam(req.params['id']);
    await deleteWorkspaceUser(req.user!, targetId);
    res.json({ ok: true });
  } catch (error) {
    handleRouteError(res, error, 'Unable to delete user.');
  }
});

// ============================================================================
// Master Data Control Centre Routes (All 8 ERP Masters + Full CRUD)
// ============================================================================

app.get('/api/masters', requireAuth, async (req: AuthRequest, res) => {
  try {
    const masters = await listAllMasters(req.user!.workspaceId);
    res.json({ masters });
  } catch (error) {
    handleRouteError(res, error, 'Unable to load master data.');
  }
});

app.post('/api/masters/seed', requireAuth, requirePermission('masters', 'manage'), async (req: AuthRequest, res) => {
  try {
    const masters = await seedSampleMasters(req.user!);
    res.json({ masters });
  } catch (error) {
    handleRouteError(res, error, 'Unable to seed sample master data.');
  }
});

app.post('/api/masters/:kind', requireAuth, async (req: AuthRequest, res) => {
  try {
    const kind = parseMasterKind(req.params['kind']);
    const requiredMod = VALID_MASTER_KINDS[kind];
    const u = req.user!;
    const allowed =
      u.role === 'Super Admin' ||
      u.permissions.masters?.manage ||
      u.permissions[requiredMod]?.manage;
    if (!allowed) {
      res.status(403).json({ error: `Manage permission for ${requiredMod} or Master Data is required.` });
      return;
    }
    const record = await createMasterRecord(u, kind, (req.body ?? {}) as Record<string, unknown>);
    res.status(201).json({ record });
  } catch (error) {
    handleRouteError(res, error, 'Unable to create master record.');
  }
});

app.put('/api/masters/:kind/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const kind = parseMasterKind(req.params['kind']);
    const id = parseIdParam(req.params['id']);
    const requiredMod = VALID_MASTER_KINDS[kind];
    const u = req.user!;
    const allowed =
      u.role === 'Super Admin' ||
      u.permissions.masters?.manage ||
      u.permissions[requiredMod]?.manage;
    if (!allowed) {
      res.status(403).json({ error: `Manage permission for ${requiredMod} or Master Data is required.` });
      return;
    }
    const record = await updateMasterRecord(u, kind, id, (req.body ?? {}) as Record<string, unknown>);
    res.json({ record });
  } catch (error) {
    handleRouteError(res, error, 'Unable to update master record.');
  }
});

app.patch('/api/masters/boms/:id/approve', requireAuth, requirePermission('manufacturing', 'manage'), async (req: AuthRequest, res) => {
  try {
    const id = parseIdParam(req.params['id']);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const record = await approveBomRecord(req.user!, id, body['approvalStatus']);
    res.json({ record });
  } catch (error) {
    handleRouteError(res, error, 'Unable to update BOM approval status.');
  }
});

app.delete('/api/masters/:kind/:id', requireAuth, requireAdminDelete, async (req: AuthRequest, res) => {
  try {
    const kind = parseMasterKind(req.params['kind']);
    const id = parseIdParam(req.params['id']);
    await deleteMasterRecord(req.user!, kind, id);
    res.json({ ok: true });
  } catch (error) {
    handleRouteError(res, error, 'Unable to delete master record.');
  }
});

// ============================================================================
// Audit Trail Route
// ============================================================================

app.get('/api/audit-logs', requireAuth, requirePermission('analytics', 'view'), async (req: AuthRequest, res) => {
  try {
    const logs = await listAuditLogs(req.user!.workspaceId);
    res.json({ logs });
  } catch (error) {
    handleRouteError(res, error, 'Unable to load audit trail.');
  }
});

// ============================================================================
// CRM, Commercial & Support Entity Routes (RBAC-Enforced & Audited)
// ============================================================================

// Companies (Customer Master)
app.post('/api/companies', requireAuth, requirePermission('crm', 'manage'), async (req: AuthRequest, res) => {
  try {
    const company = await createCompanyRecord(req.user!.workspaceId, (req.body ?? {}) as Record<string, unknown>);
    await recordAuditLog(req.user!, { module: 'CRM', entityType: 'Company', recordLabel: company.name, action: 'Created' });
    res.status(201).json({ company });
  } catch (error) {
    handleRouteError(res, error, 'Unable to create company.');
  }
});

app.put('/api/companies/:id', requireAuth, requirePermission('crm', 'manage'), async (req: AuthRequest, res) => {
  try {
    const companyId = parseIdParam(req.params['id']);
    const company = await updateCompanyRecord(req.user!.workspaceId, companyId, (req.body ?? {}) as Record<string, unknown>);
    await recordAuditLog(req.user!, { module: 'CRM', entityType: 'Company', recordLabel: company.name, action: 'Updated' });
    res.json({ company });
  } catch (error) {
    handleRouteError(res, error, 'Unable to update company.');
  }
});

app.delete('/api/companies/:id', requireAuth, requirePermission('crm', 'manage'), async (req: AuthRequest, res) => {
  try {
    const companyId = parseIdParam(req.params['id']);
    await deleteCompanyRecord(req.user!.workspaceId, companyId);
    await recordAuditLog(req.user!, { module: 'CRM', entityType: 'Company', recordLabel: `#${companyId}`, action: 'Deleted' });
    res.json({ ok: true });
  } catch (error) {
    handleRouteError(res, error, 'Unable to delete company.');
  }
});

// Contacts
app.post('/api/contacts', requireAuth, requirePermission('crm', 'manage'), async (req: AuthRequest, res) => {
  try {
    const contact = await createContactRecord(req.user!.workspaceId, (req.body ?? {}) as Record<string, unknown>);
    await recordAuditLog(req.user!, { module: 'CRM', entityType: 'Contact', recordLabel: `${contact.firstName} ${contact.lastName}`, action: 'Created' });
    res.status(201).json({ contact });
  } catch (error) {
    handleRouteError(res, error, 'Unable to create contact.');
  }
});

app.put('/api/contacts/:id', requireAuth, requirePermission('crm', 'manage'), async (req: AuthRequest, res) => {
  try {
    const contactId = parseIdParam(req.params['id']);
    const contact = await updateContactRecord(req.user!.workspaceId, contactId, (req.body ?? {}) as Record<string, unknown>);
    await recordAuditLog(req.user!, { module: 'CRM', entityType: 'Contact', recordLabel: `${contact.firstName} ${contact.lastName}`, action: 'Updated' });
    res.json({ contact });
  } catch (error) {
    handleRouteError(res, error, 'Unable to update contact.');
  }
});

app.delete('/api/contacts/:id', requireAuth, requirePermission('crm', 'manage'), async (req: AuthRequest, res) => {
  try {
    const contactId = parseIdParam(req.params['id']);
    await deleteContactRecord(req.user!.workspaceId, contactId);
    await recordAuditLog(req.user!, { module: 'CRM', entityType: 'Contact', recordLabel: `#${contactId}`, action: 'Deleted' });
    res.json({ ok: true });
  } catch (error) {
    handleRouteError(res, error, 'Unable to delete contact.');
  }
});

// Deals
app.post('/api/deals', requireAuth, requirePermission('crm', 'manage'), async (req: AuthRequest, res) => {
  try {
    const deal = await createDealRecord(req.user!.workspaceId, (req.body ?? {}) as Record<string, unknown>);
    await recordAuditLog(req.user!, { module: 'CRM', entityType: 'Deal', recordLabel: deal.title, action: 'Created' });
    res.status(201).json({ deal });
  } catch (error) {
    handleRouteError(res, error, 'Unable to create deal.');
  }
});

app.put('/api/deals/:id', requireAuth, requirePermission('crm', 'manage'), async (req: AuthRequest, res) => {
  try {
    const dealId = parseIdParam(req.params['id']);
    const deal = await updateDealRecord(req.user!.workspaceId, dealId, (req.body ?? {}) as Record<string, unknown>);
    await recordAuditLog(req.user!, { module: 'CRM', entityType: 'Deal', recordLabel: deal.title, action: 'Updated' });
    res.json({ deal });
  } catch (error) {
    handleRouteError(res, error, 'Unable to update deal.');
  }
});

app.patch('/api/deals/:id/stage', requireAuth, requirePermission('crm', 'manage'), async (req: AuthRequest, res) => {
  try {
    const dealId = parseIdParam(req.params['id']);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const deal = await moveDealStageRecord(req.user!.workspaceId, dealId, body['stage']);
    await recordAuditLog(req.user!, { module: 'CRM', entityType: 'Deal', recordLabel: deal.title, action: 'Stage Changed', details: `Moved to ${deal.stage}` });
    res.json({ deal });
  } catch (error) {
    handleRouteError(res, error, 'Unable to move deal stage.');
  }
});

app.patch('/api/deals/:id/bant', requireAuth, requirePermission('crm', 'manage'), async (req: AuthRequest, res) => {
  try {
    const dealId = parseIdParam(req.params['id']);
    const deal = await updateDealBantRecord(req.user!.workspaceId, dealId, (req.body ?? {}) as Record<string, unknown>);
    res.json({ deal });
  } catch (error) {
    handleRouteError(res, error, 'Unable to update deal qualification.');
  }
});

app.delete('/api/deals/:id', requireAuth, requirePermission('crm', 'manage'), async (req: AuthRequest, res) => {
  try {
    const dealId = parseIdParam(req.params['id']);
    await deleteDealRecord(req.user!.workspaceId, dealId);
    await recordAuditLog(req.user!, { module: 'CRM', entityType: 'Deal', recordLabel: `#${dealId}`, action: 'Deleted' });
    res.json({ ok: true });
  } catch (error) {
    handleRouteError(res, error, 'Unable to delete deal.');
  }
});

// Activities
app.post('/api/activities', requireAuth, requirePermission('dashboard', 'manage'), async (req: AuthRequest, res) => {
  try {
    const activity = await createActivityRecord(req.user!.workspaceId, (req.body ?? {}) as Record<string, unknown>);
    await recordAuditLog(req.user!, { module: 'Workspace', entityType: 'Activity', recordLabel: activity.subject, action: 'Created' });
    res.status(201).json({ activity });
  } catch (error) {
    handleRouteError(res, error, 'Unable to create activity.');
  }
});

app.put('/api/activities/:id', requireAuth, requirePermission('dashboard', 'manage'), async (req: AuthRequest, res) => {
  try {
    const activityId = parseIdParam(req.params['id']);
    const activity = await updateActivityRecord(req.user!.workspaceId, activityId, (req.body ?? {}) as Record<string, unknown>);
    res.json({ activity });
  } catch (error) {
    handleRouteError(res, error, 'Unable to update activity.');
  }
});

app.patch('/api/activities/:id/complete', requireAuth, requirePermission('dashboard', 'manage'), async (req: AuthRequest, res) => {
  try {
    const activityId = parseIdParam(req.params['id']);
    const activity = await completeActivityRecord(req.user!.workspaceId, activityId);
    await recordAuditLog(req.user!, { module: 'Workspace', entityType: 'Activity', recordLabel: activity.subject, action: 'Completed' });
    res.json({ activity });
  } catch (error) {
    handleRouteError(res, error, 'Unable to complete activity.');
  }
});

app.delete('/api/activities/:id', requireAuth, requirePermission('dashboard', 'manage'), async (req: AuthRequest, res) => {
  try {
    const activityId = parseIdParam(req.params['id']);
    await deleteActivityRecord(req.user!.workspaceId, activityId);
    res.json({ ok: true });
  } catch (error) {
    handleRouteError(res, error, 'Unable to delete activity.');
  }
});

// Products & Pricebook
app.post('/api/products', requireAuth, requirePermission('commercial', 'manage'), async (req: AuthRequest, res) => {
  try {
    const product = await createProductRecord(req.user!.workspaceId, (req.body ?? {}) as Record<string, unknown>);
    await recordAuditLog(req.user!, { module: 'Commercial', entityType: 'Product', recordLabel: `${product.sku} · ${product.name}`, action: 'Created' });
    res.status(201).json({ product });
  } catch (error) {
    handleRouteError(res, error, 'Unable to create product.');
  }
});

app.put('/api/products/:id', requireAuth, requirePermission('commercial', 'manage'), async (req: AuthRequest, res) => {
  try {
    const productId = parseIdParam(req.params['id']);
    const product = await updateProductRecord(req.user!.workspaceId, productId, (req.body ?? {}) as Record<string, unknown>);
    await recordAuditLog(req.user!, { module: 'Commercial', entityType: 'Product', recordLabel: `${product.sku} · ${product.name}`, action: 'Updated' });
    res.json({ product });
  } catch (error) {
    handleRouteError(res, error, 'Unable to update product.');
  }
});

app.delete('/api/products/:id', requireAuth, requirePermission('commercial', 'manage'), async (req: AuthRequest, res) => {
  try {
    const productId = parseIdParam(req.params['id']);
    await deleteProductRecord(req.user!.workspaceId, productId);
    await recordAuditLog(req.user!, { module: 'Commercial', entityType: 'Product', recordLabel: `#${productId}`, action: 'Deleted' });
    res.json({ ok: true });
  } catch (error) {
    handleRouteError(res, error, 'Unable to delete product.');
  }
});

// Quotes & Proposals
app.post('/api/quotes', requireAuth, requirePermission('commercial', 'manage'), async (req: AuthRequest, res) => {
  try {
    const quote = await createQuoteRecord(req.user!.workspaceId, (req.body ?? {}) as Record<string, unknown>);
    await recordAuditLog(req.user!, { module: 'Commercial', entityType: 'Quote', recordLabel: `${quote.quoteNumber} · ${quote.title}`, action: 'Created' });
    res.status(201).json({ quote });
  } catch (error) {
    handleRouteError(res, error, 'Unable to create quote.');
  }
});

app.put('/api/quotes/:id', requireAuth, requirePermission('commercial', 'manage'), async (req: AuthRequest, res) => {
  try {
    const quoteId = parseIdParam(req.params['id']);
    const quote = await updateQuoteRecord(req.user!.workspaceId, quoteId, (req.body ?? {}) as Record<string, unknown>);
    await recordAuditLog(req.user!, { module: 'Commercial', entityType: 'Quote', recordLabel: `${quote.quoteNumber} · ${quote.title}`, action: 'Updated' });
    res.json({ quote });
  } catch (error) {
    handleRouteError(res, error, 'Unable to update quote.');
  }
});

app.patch('/api/quotes/:id/status', requireAuth, requirePermission('commercial', 'manage'), async (req: AuthRequest, res) => {
  try {
    const quoteId = parseIdParam(req.params['id']);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const quote = await updateQuoteStatusRecord(req.user!.workspaceId, quoteId, body['status']);
    await recordAuditLog(req.user!, { module: 'Commercial', entityType: 'Quote', recordLabel: quote.quoteNumber, action: 'Status Changed', details: `Marked ${quote.status}` });
    res.json({ quote });
  } catch (error) {
    handleRouteError(res, error, 'Unable to update quote status.');
  }
});

app.delete('/api/quotes/:id', requireAuth, requirePermission('commercial', 'manage'), async (req: AuthRequest, res) => {
  try {
    const quoteId = parseIdParam(req.params['id']);
    await deleteQuoteRecord(req.user!.workspaceId, quoteId);
    await recordAuditLog(req.user!, { module: 'Commercial', entityType: 'Quote', recordLabel: `#${quoteId}`, action: 'Deleted' });
    res.json({ ok: true });
  } catch (error) {
    handleRouteError(res, error, 'Unable to delete quote.');
  }
});

// Support Tickets / Account Cases
app.post('/api/tickets', requireAuth, requirePermission('support', 'manage'), async (req: AuthRequest, res) => {
  try {
    const ticket = await createTicketRecord(req.user!.workspaceId, (req.body ?? {}) as Record<string, unknown>);
    await recordAuditLog(req.user!, { module: 'Support', entityType: 'Case', recordLabel: `${ticket.ticketNumber} · ${ticket.subject}`, action: 'Created' });
    res.status(201).json({ ticket });
  } catch (error) {
    handleRouteError(res, error, 'Unable to create ticket.');
  }
});

app.put('/api/tickets/:id', requireAuth, requirePermission('support', 'manage'), async (req: AuthRequest, res) => {
  try {
    const ticketId = parseIdParam(req.params['id']);
    const ticket = await updateTicketRecord(req.user!.workspaceId, ticketId, (req.body ?? {}) as Record<string, unknown>);
    await recordAuditLog(req.user!, { module: 'Support', entityType: 'Case', recordLabel: `${ticket.ticketNumber} · ${ticket.subject}`, action: 'Updated' });
    res.json({ ticket });
  } catch (error) {
    handleRouteError(res, error, 'Unable to update ticket.');
  }
});

app.patch('/api/tickets/:id/status', requireAuth, requirePermission('support', 'manage'), async (req: AuthRequest, res) => {
  try {
    const ticketId = parseIdParam(req.params['id']);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const ticket = await updateTicketStatusRecord(req.user!.workspaceId, ticketId, body['status']);
    await recordAuditLog(req.user!, { module: 'Support', entityType: 'Case', recordLabel: ticket.ticketNumber, action: 'Status Changed', details: `Marked ${ticket.status}` });
    res.json({ ticket });
  } catch (error) {
    handleRouteError(res, error, 'Unable to update ticket status.');
  }
});

app.delete('/api/tickets/:id', requireAuth, requirePermission('support', 'manage'), async (req: AuthRequest, res) => {
  try {
    const ticketId = parseIdParam(req.params['id']);
    await deleteTicketRecord(req.user!.workspaceId, ticketId);
    await recordAuditLog(req.user!, { module: 'Support', entityType: 'Case', recordLabel: `#${ticketId}`, action: 'Deleted' });
    res.json({ ok: true });
  } catch (error) {
    handleRouteError(res, error, 'Unable to delete ticket.');
  }
});

// Catch unknown /api routes cleanly
app.use('/api', (req, res) => {
  res.status(404).json({ error: `API endpoint not found (${req.method} ${req.originalUrl}).` });
});

async function startServer() {
  const port = Number(process.env['PORT']) || 3000;
  const isProd = process.env['NODE_ENV'] === 'production';
  const distDir = path.resolve(__dirname, 'dist');
  const distIndex = path.join(distDir, 'index.html');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distIndex)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(distIndex);
    });
  } else {
    app.get('*', (_req, res) => {
      res.status(503).send('Application bundle not built yet. Run npm run build.');
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Meridian CRM server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
