import { and, desc, eq, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  auditLogs,
  masterAccounts,
  masterBoms,
  masterBranches,
  masterDepartments,
  masterSlaPolicies,
  masterSuppliers,
  masterWarehouses,
  masterWorkCentres,
  users,
} from './schema.ts';
import {
  ACCOUNT_GROUPS,
  BILLING_TERMS,
  BOM_APPROVAL_STATUSES,
  BOM_ISSUE_METHODS,
  COSTING_METHODS,
  DATE_REGEX,
  EMAIL_REGEX,
  REPORTING_SECTIONS,
  SCHEMA_LIMITS,
  SLA_COVERAGE_WINDOWS,
  SUPPLIER_CATEGORIES,
  TAX_CLASSIFICATIONS,
  TICKET_PRIORITIES,
  USER_ROLES,
  WAREHOUSE_TYPES,
  getDefaultPermissionsForRole,
  normalizePermissions,
  type AccountGroup,
  type AuditLogEntry,
  type BalanceType,
  type BillingTerms,
  type BomApprovalStatus,
  type BomComponent,
  type CostingMethod,
  type CurrencyCode,
  type ManagedUser,
  type MasterAccount,
  type MasterBom,
  type MasterBranch,
  type MasterDepartment,
  type MasterEntityKey,
  type MasterSlaPolicy,
  type MasterStatus,
  type MasterSupplier,
  type MasterWarehouse,
  type MasterWorkCentre,
  type ReportingSection,
  type SlaCoverageWindow,
  type SupplierCategory,
  type TaxClassification,
  type TicketPriority,
  type UserRole,
  type UserStatus,
  type WarehouseType,
} from '../types/crm.ts';
import {
  hashPassword,
  resolveCurrency,
  resolveRole,
  revokeAllUserSessions,
  type AuthenticatedUser,
} from '../lib/authServer.ts';
import { ConflictError, NotFoundError, ValidationError } from './crmRepo.ts';

function clip(val: unknown, max: number): string {
  return typeof val === 'string' ? val.trim().slice(0, max) : '';
}

function clampNum(val: unknown, min: number, max: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function pickEnum<T extends string>(val: unknown, allowed: readonly T[], fallback: T): T {
  return typeof val === 'string' && (allowed as readonly string[]).includes(val)
    ? (val as T)
    : fallback;
}

function sanitizeStatus(val: unknown): MasterStatus {
  return val === 'Inactive' ? 'Inactive' : 'Active';
}

function sanitizeDate(val: unknown): string {
  const s = clip(val, SCHEMA_LIMITS.dateMax);
  return DATE_REGEX.test(s) ? s : '';
}

function sanitizeBomComponents(val: unknown): BomComponent[] {
  if (!Array.isArray(val)) return [];
  const out: BomComponent[] = [];
  for (let i = 0; i < Math.min(val.length, 40); i++) {
    const raw = val[i] as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object') continue;
    const itemName = clip(raw['itemName'], 120);
    if (!itemName) continue;
    out.push({
      id: clip(raw['id'], 48) || `comp-${i + 1}`,
      itemCode: clip(raw['itemCode'], SCHEMA_LIMITS.codeMax),
      itemName,
      quantity: Math.round(clampNum(raw['quantity'], 0.001, 1000000) * 1000) / 1000,
      uom: clip(raw['uom'], 24) || 'Nos',
      scrapPct: Math.round(clampNum(raw['scrapPct'], 0, 100) * 100) / 100,
      issueMethod: pickEnum(raw['issueMethod'], BOM_ISSUE_METHODS, 'Manual'),
    });
  }
  return out;
}

// ============================================================================
// Audit Trail Logging
// ============================================================================

export async function recordAuditLog(
  actor: Pick<AuthenticatedUser, 'workspaceId' | 'displayName' | 'email' | 'role'>,
  entry: {
    module: string;
    entityType: string;
    recordLabel: string;
    action: string;
    details?: string;
  }
): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      ownerId: actor.workspaceId,
      actorName: clip(actor.displayName, 120) || 'User',
      actorEmail: clip(actor.email, 254),
      actorRole: clip(actor.role, 60),
      module: clip(entry.module, 60),
      entityType: clip(entry.entityType, 60),
      recordLabel: clip(entry.recordLabel, 160),
      action: clip(entry.action, 40),
      details: clip(entry.details ?? '', 400),
    });
  } catch (err) {
    console.error('Audit log insert failed:', err);
  }
}

export async function listAuditLogs(workspaceId: number, limit = 150): Promise<AuditLogEntry[]> {
  const rows = await db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.ownerId, workspaceId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(Math.min(Math.max(limit, 1), 300));

  return rows.map((r) => ({
    id: String(r.id),
    ownerId: String(r.ownerId),
    actorName: r.actorName,
    actorEmail: r.actorEmail,
    actorRole: r.actorRole,
    module: r.module,
    entityType: r.entityType,
    recordLabel: r.recordLabel,
    action: r.action,
    details: r.details,
    createdAt: r.createdAt.toISOString(),
  }));
}

// ============================================================================
// Users & RBAC Matrix Management
// ============================================================================

function mapManagedUser(
  r: {
    id: number;
    displayName: string;
    email: string;
    role: string;
    department: string;
    status: string;
    currency: string;
    permissions: unknown;
    workspaceOwnerId: number | null;
    createdAt: Date;
  },
  workspaceId: number
): ManagedUser {
  const role = resolveRole(r.role);
  return {
    id: String(r.id),
    displayName: r.displayName,
    email: r.email,
    role,
    department: r.department || 'General',
    status: r.status === 'Inactive' ? 'Inactive' : 'Active',
    currency: resolveCurrency(r.currency),
    permissions: normalizePermissions(r.permissions, role),
    isPrimaryAdmin: r.id === workspaceId && r.workspaceOwnerId === null,
    createdAt: r.createdAt.toISOString(),
  };
}

export async function listWorkspaceUsers(workspaceId: number): Promise<ManagedUser[]> {
  const rows = await db
    .select({
      id: users.id,
      displayName: users.displayName,
      email: users.email,
      role: users.role,
      department: users.department,
      status: users.status,
      currency: users.currency,
      permissions: users.permissions,
      workspaceOwnerId: users.workspaceOwnerId,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(or(eq(users.id, workspaceId), eq(users.workspaceOwnerId, workspaceId)))
    .orderBy(users.id);

  return rows.map((r) => mapManagedUser(r, workspaceId));
}

export async function createWorkspaceUser(
  actor: AuthenticatedUser,
  body: Record<string, unknown>
): Promise<ManagedUser> {
  const displayName = clip(body['displayName'], SCHEMA_LIMITS.displayNameMax);
  const email = clip(body['email'], SCHEMA_LIMITS.emailMax).toLowerCase();
  const password = typeof body['password'] === 'string' ? body['password'] : '';
  const roleNames = USER_ROLES.map((r) => r.role);
  const role = pickEnum<UserRole>(body['role'], roleNames, 'Sales Executive');
  const department = clip(body['department'], SCHEMA_LIMITS.departmentMax) || 'Operations';
  const status: UserStatus = body['status'] === 'Inactive' ? 'Inactive' : 'Active';
  const permissions = normalizePermissions(body['permissions'] ?? getDefaultPermissionsForRole(role), role);

  if (!displayName) throw new ValidationError('Full name is required.');
  if (!EMAIL_REGEX.test(email)) throw new ValidationError('Valid work email is required.');
  if (password.length < 8 || password.length > 128) {
    throw new ValidationError('Initial password must be between 8 and 128 characters.');
  }

  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing[0]) {
    throw new ConflictError('A user with this email address already exists.');
  }

  const passwordHash = await hashPassword(password);
  const [created] = await db
    .insert(users)
    .values({
      email,
      displayName,
      passwordHash,
      role,
      department,
      status,
      workspaceOwnerId: actor.workspaceId,
      permissions,
      currency: actor.currency,
      seededSampleData: true,
    })
    .returning({
      id: users.id,
      displayName: users.displayName,
      email: users.email,
      role: users.role,
      department: users.department,
      status: users.status,
      currency: users.currency,
      permissions: users.permissions,
      workspaceOwnerId: users.workspaceOwnerId,
      createdAt: users.createdAt,
    });

  await recordAuditLog(actor, {
    module: 'Admin',
    entityType: 'User',
    recordLabel: `${created.displayName} (${created.email})`,
    action: 'Created',
    details: `Assigned role ${role} in ${department} (${status})`,
  });

  return mapManagedUser(created, actor.workspaceId);
}

export async function updateWorkspaceUser(
  actor: AuthenticatedUser,
  targetUserId: number,
  body: Record<string, unknown>
): Promise<ManagedUser> {
  const [existing] = await db
    .select()
    .from(users)
    .where(
      and(
        eq(users.id, targetUserId),
        or(eq(users.id, actor.workspaceId), eq(users.workspaceOwnerId, actor.workspaceId))
      )
    )
    .limit(1);

  if (!existing) throw new NotFoundError('User not found in this workspace.');

  const isPrimary = existing.id === actor.workspaceId && existing.workspaceOwnerId === null;
  const displayName = clip(body['displayName'], SCHEMA_LIMITS.displayNameMax) || existing.displayName;
  const email = clip(body['email'], SCHEMA_LIMITS.emailMax).toLowerCase() || existing.email;
  const roleNames = USER_ROLES.map((r) => r.role);
  const requestedRole = pickEnum<UserRole>(body['role'], roleNames, resolveRole(existing.role));
  const department = clip(body['department'], SCHEMA_LIMITS.departmentMax) || existing.department;
  const requestedStatus: UserStatus = body['status'] === 'Inactive' ? 'Inactive' : 'Active';

  if (!EMAIL_REGEX.test(email)) throw new ValidationError('Valid email address is required.');

  if (isPrimary && requestedRole !== 'Super Admin') {
    throw new ValidationError('The primary workspace Super Admin role cannot be downgraded.');
  }
  if (existing.id === actor.id && requestedStatus === 'Inactive') {
    throw new ValidationError('You cannot deactivate your own active session account.');
  }

  if (email !== existing.email) {
    const dup = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (dup[0] && dup[0].id !== existing.id) {
      throw new ConflictError('Another account already uses this email address.');
    }
  }

  const permissions = normalizePermissions(body['permissions'] ?? existing.permissions, requestedRole);

  let nextPasswordHash = existing.passwordHash;
  if (typeof body['password'] === 'string' && body['password'].length > 0) {
    if (body['password'].length < 8 || body['password'].length > 128) {
      throw new ValidationError('New password must be between 8 and 128 characters.');
    }
    nextPasswordHash = await hashPassword(body['password']);
  }

  const [updated] = await db
    .update(users)
    .set({
      displayName,
      email,
      role: requestedRole,
      department,
      status: requestedStatus,
      permissions,
      passwordHash: nextPasswordHash,
      updatedAt: new Date(),
    })
    .where(eq(users.id, targetUserId))
    .returning({
      id: users.id,
      displayName: users.displayName,
      email: users.email,
      role: users.role,
      department: users.department,
      status: users.status,
      currency: users.currency,
      permissions: users.permissions,
      workspaceOwnerId: users.workspaceOwnerId,
      createdAt: users.createdAt,
    });

  if (requestedStatus === 'Inactive') {
    await revokeAllUserSessions(targetUserId);
  }

  await recordAuditLog(actor, {
    module: 'Admin',
    entityType: 'User',
    recordLabel: `${updated.displayName} (${updated.email})`,
    action: 'Updated',
    details: `Role: ${requestedRole} · Dept: ${department} · Status: ${requestedStatus}`,
  });

  return mapManagedUser(updated, actor.workspaceId);
}

export async function updateUserPermissions(
  actor: AuthenticatedUser,
  targetUserId: number,
  body: Record<string, unknown>
): Promise<ManagedUser> {
  const [existing] = await db
    .select()
    .from(users)
    .where(
      and(
        eq(users.id, targetUserId),
        or(eq(users.id, actor.workspaceId), eq(users.workspaceOwnerId, actor.workspaceId))
      )
    )
    .limit(1);

  if (!existing) throw new NotFoundError('User not found in this workspace.');
  const role = resolveRole(existing.role);
  if (role === 'Super Admin') {
    throw new ValidationError('Super Admin retains full access across all modules.');
  }

  const permissions = normalizePermissions(body['permissions'], role);
  const [updated] = await db
    .update(users)
    .set({ permissions, updatedAt: new Date() })
    .where(eq(users.id, targetUserId))
    .returning({
      id: users.id,
      displayName: users.displayName,
      email: users.email,
      role: users.role,
      department: users.department,
      status: users.status,
      currency: users.currency,
      permissions: users.permissions,
      workspaceOwnerId: users.workspaceOwnerId,
      createdAt: users.createdAt,
    });

  await recordAuditLog(actor, {
    module: 'Admin',
    entityType: 'RBAC Matrix',
    recordLabel: `${updated.displayName} (${updated.role})`,
    action: 'Permissions Updated',
    details: 'Updated module View/Manage switches',
  });

  return mapManagedUser(updated, actor.workspaceId);
}

export async function deleteWorkspaceUser(actor: AuthenticatedUser, targetUserId: number): Promise<void> {
  if (targetUserId === actor.id) {
    throw new ValidationError('You cannot delete your own active account.');
  }
  if (targetUserId === actor.workspaceId) {
    throw new ValidationError('The primary workspace Super Admin cannot be deleted.');
  }

  const [existing] = await db
    .select({ id: users.id, displayName: users.displayName, email: users.email })
    .from(users)
    .where(and(eq(users.id, targetUserId), eq(users.workspaceOwnerId, actor.workspaceId)))
    .limit(1);

  if (!existing) throw new NotFoundError('User not found in this workspace.');

  await db.delete(users).where(eq(users.id, targetUserId));

  await recordAuditLog(actor, {
    module: 'Admin',
    entityType: 'User',
    recordLabel: `${existing.displayName} (${existing.email})`,
    action: 'Deleted',
    details: 'Removed user and revoked sessions',
  });
}

// ============================================================================
// Master Data Mappers
// ============================================================================

function mapBranch(r: typeof masterBranches.$inferSelect): MasterBranch {
  return {
    id: String(r.id),
    ownerId: String(r.ownerId),
    code: r.code,
    legalName: r.legalName,
    branchName: r.branchName,
    gstin: r.gstin,
    pan: r.pan,
    state: r.state,
    city: r.city,
    address: r.address,
    phone: r.phone,
    email: r.email,
    currency: resolveCurrency(r.currency),
    fiscalYearStart: r.fiscalYearStart,
    isHeadOffice: r.isHeadOffice,
    status: sanitizeStatus(r.status),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function mapDepartment(r: typeof masterDepartments.$inferSelect): MasterDepartment {
  return {
    id: String(r.id),
    ownerId: String(r.ownerId),
    code: r.code,
    name: r.name,
    branchName: r.branchName,
    costCenterCode: r.costCenterCode,
    departmentHead: r.departmentHead,
    reportingContext: r.reportingContext,
    approvalLimit: Number(r.approvalLimit),
    status: sanitizeStatus(r.status),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function mapSupplier(r: typeof masterSuppliers.$inferSelect): MasterSupplier {
  return {
    id: String(r.id),
    ownerId: String(r.ownerId),
    code: r.code,
    name: r.name,
    category: r.category as SupplierCategory,
    gstin: r.gstin,
    pan: r.pan,
    tdsSection: r.tdsSection,
    paymentTerms: r.paymentTerms as BillingTerms,
    state: r.state,
    city: r.city,
    address: r.address,
    contactPerson: r.contactPerson,
    email: r.email,
    phone: r.phone,
    bankDetails: r.bankDetails,
    status: sanitizeStatus(r.status),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function mapWarehouse(r: typeof masterWarehouses.$inferSelect): MasterWarehouse {
  return {
    id: String(r.id),
    ownerId: String(r.ownerId),
    code: r.code,
    name: r.name,
    branchName: r.branchName,
    warehouseType: r.warehouseType as WarehouseType,
    costingMethod: r.costingMethod as CostingMethod,
    capacity: Number(r.capacity),
    capacityUnit: r.capacityUnit,
    binHierarchy: r.binHierarchy,
    managerName: r.managerName,
    status: sanitizeStatus(r.status),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function mapWorkCentre(r: typeof masterWorkCentres.$inferSelect): MasterWorkCentre {
  return {
    id: String(r.id),
    ownerId: String(r.ownerId),
    code: r.code,
    name: r.name,
    plant: r.plant,
    capacityPerHour: Number(r.capacityPerHour),
    efficiencyPct: Number(r.efficiencyPct),
    labourRate: Number(r.labourRate),
    machineRate: Number(r.machineRate),
    overheadRate: Number(r.overheadRate),
    shiftHours: Number(r.shiftHours),
    status: sanitizeStatus(r.status),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function mapBom(r: typeof masterBoms.$inferSelect): MasterBom {
  return {
    id: String(r.id),
    ownerId: String(r.ownerId),
    bomCode: r.bomCode,
    finishedItemCode: r.finishedItemCode,
    finishedItemName: r.finishedItemName,
    version: r.version,
    baseQuantity: Number(r.baseQuantity),
    yieldPct: Number(r.yieldPct),
    effectiveFrom: r.effectiveFrom,
    approvalStatus: r.approvalStatus as BomApprovalStatus,
    components: Array.isArray(r.components) ? r.components : [],
    notes: r.notes,
    status: sanitizeStatus(r.status),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function mapAccount(r: typeof masterAccounts.$inferSelect): MasterAccount {
  return {
    id: String(r.id),
    ownerId: String(r.ownerId),
    ledgerCode: r.ledgerCode,
    accountName: r.accountName,
    accountGroup: r.accountGroup as AccountGroup,
    reportingSection: r.reportingSection as ReportingSection,
    subType: r.subType,
    taxClassification: r.taxClassification as TaxClassification,
    openingBalance: Number(r.openingBalance),
    balanceType: (r.balanceType === 'Cr' ? 'Cr' : 'Dr') as BalanceType,
    status: sanitizeStatus(r.status),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function mapSlaPolicy(r: typeof masterSlaPolicies.$inferSelect): MasterSlaPolicy {
  return {
    id: String(r.id),
    ownerId: String(r.ownerId),
    code: r.code,
    name: r.name,
    priorityScope: r.priorityScope as TicketPriority | 'all',
    firstResponseHours: Number(r.firstResponseHours),
    resolutionHours: Number(r.resolutionHours),
    allottedAmcHours: Number(r.allottedAmcHours),
    escalationOwner: r.escalationOwner,
    coverageWindow: r.coverageWindow as SlaCoverageWindow,
    status: sanitizeStatus(r.status),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

// ============================================================================
// Master Data Bundle Read
// ============================================================================

export interface MastersBundle {
  branches: MasterBranch[];
  departments: MasterDepartment[];
  suppliers: MasterSupplier[];
  warehouses: MasterWarehouse[];
  workCentres: MasterWorkCentre[];
  boms: MasterBom[];
  accounts: MasterAccount[];
  slaPolicies: MasterSlaPolicy[];
}

export async function listAllMasters(workspaceId: number): Promise<MastersBundle> {
  const [branches, departments, suppliers, warehouses, workCentres, boms, accounts, slaPolicies] =
    await Promise.all([
      db.select().from(masterBranches).where(eq(masterBranches.ownerId, workspaceId)).orderBy(desc(masterBranches.createdAt)),
      db.select().from(masterDepartments).where(eq(masterDepartments.ownerId, workspaceId)).orderBy(desc(masterDepartments.createdAt)),
      db.select().from(masterSuppliers).where(eq(masterSuppliers.ownerId, workspaceId)).orderBy(desc(masterSuppliers.createdAt)),
      db.select().from(masterWarehouses).where(eq(masterWarehouses.ownerId, workspaceId)).orderBy(desc(masterWarehouses.createdAt)),
      db.select().from(masterWorkCentres).where(eq(masterWorkCentres.ownerId, workspaceId)).orderBy(desc(masterWorkCentres.createdAt)),
      db.select().from(masterBoms).where(eq(masterBoms.ownerId, workspaceId)).orderBy(desc(masterBoms.createdAt)),
      db.select().from(masterAccounts).where(eq(masterAccounts.ownerId, workspaceId)).orderBy(masterAccounts.ledgerCode),
      db.select().from(masterSlaPolicies).where(eq(masterSlaPolicies.ownerId, workspaceId)).orderBy(desc(masterSlaPolicies.createdAt)),
    ]);

  return {
    branches: branches.map(mapBranch),
    departments: departments.map(mapDepartment),
    suppliers: suppliers.map(mapSupplier),
    warehouses: warehouses.map(mapWarehouse),
    workCentres: workCentres.map(mapWorkCentre),
    boms: boms.map(mapBom),
    accounts: accounts.map(mapAccount),
    slaPolicies: slaPolicies.map(mapSlaPolicy),
  };
}

// ============================================================================
// Master Data Create / Update / Delete / Status / BOM Approve
// ============================================================================

export async function createMasterRecord(
  actor: AuthenticatedUser,
  kind: MasterEntityKey,
  body: Record<string, unknown>
) {
  const ownerId = actor.workspaceId;

  switch (kind) {
    case 'branches': {
      const code = clip(body['code'], SCHEMA_LIMITS.codeMax).toUpperCase();
      const legalName = clip(body['legalName'], 140);
      const branchName = clip(body['branchName'], 120);
      if (!code || !legalName || !branchName) {
        throw new ValidationError('Branch code, legal name, and branch name are required.');
      }
      const [row] = await db
        .insert(masterBranches)
        .values({
          ownerId,
          code,
          legalName,
          branchName,
          gstin: clip(body['gstin'], 30).toUpperCase(),
          pan: clip(body['pan'], 20).toUpperCase(),
          state: clip(body['state'], 80),
          city: clip(body['city'], 80),
          address: clip(body['address'], 240),
          phone: clip(body['phone'], 40),
          email: clip(body['email'], 160),
          currency: resolveCurrency(body['currency']),
          fiscalYearStart: clip(body['fiscalYearStart'], 30) || 'April',
          isHeadOffice: Boolean(body['isHeadOffice']),
          status: sanitizeStatus(body['status']),
        })
        .returning();
      await recordAuditLog(actor, {
        module: 'Master Data',
        entityType: 'Company / Branch',
        recordLabel: `${row.code} · ${row.branchName}`,
        action: 'Created',
        details: `${row.legalName} (${row.state || row.city || 'HQ'})`,
      });
      return mapBranch(row);
    }

    case 'departments': {
      const code = clip(body['code'], SCHEMA_LIMITS.codeMax).toUpperCase();
      const name = clip(body['name'], 120);
      if (!code || !name) throw new ValidationError('Department code and name are required.');
      const [row] = await db
        .insert(masterDepartments)
        .values({
          ownerId,
          code,
          name,
          branchName: clip(body['branchName'], 120),
          costCenterCode: clip(body['costCenterCode'], 48).toUpperCase(),
          departmentHead: clip(body['departmentHead'], 100),
          reportingContext: clip(body['reportingContext'], 160),
          approvalLimit: clampNum(body['approvalLimit'], 0, SCHEMA_LIMITS.dealValueMax),
          status: sanitizeStatus(body['status']),
        })
        .returning();
      await recordAuditLog(actor, {
        module: 'Master Data',
        entityType: 'Department',
        recordLabel: `${row.code} · ${row.name}`,
        action: 'Created',
        details: `Head: ${row.departmentHead || 'Unassigned'} · CC: ${row.costCenterCode || '—'}`,
      });
      return mapDepartment(row);
    }

    case 'suppliers': {
      const code = clip(body['code'], SCHEMA_LIMITS.codeMax).toUpperCase();
      const name = clip(body['name'], 140);
      if (!code || !name) throw new ValidationError('Supplier code and legal name are required.');
      const [row] = await db
        .insert(masterSuppliers)
        .values({
          ownerId,
          code,
          name,
          category: pickEnum(body['category'], SUPPLIER_CATEGORIES, 'Raw Material'),
          gstin: clip(body['gstin'], 30).toUpperCase(),
          pan: clip(body['pan'], 20).toUpperCase(),
          tdsSection: clip(body['tdsSection'], 48) || 'Exempt',
          paymentTerms: pickEnum(body['paymentTerms'], BILLING_TERMS, 'Net 30'),
          state: clip(body['state'], 80),
          city: clip(body['city'], 80),
          address: clip(body['address'], 240),
          contactPerson: clip(body['contactPerson'], 100),
          email: clip(body['email'], 160),
          phone: clip(body['phone'], 40),
          bankDetails: clip(body['bankDetails'], 180),
          status: sanitizeStatus(body['status']),
        })
        .returning();
      await recordAuditLog(actor, {
        module: 'Master Data',
        entityType: 'Supplier',
        recordLabel: `${row.code} · ${row.name}`,
        action: 'Created',
        details: `${row.category} · ${row.paymentTerms} · TDS ${row.tdsSection}`,
      });
      return mapSupplier(row);
    }

    case 'warehouses': {
      const code = clip(body['code'], SCHEMA_LIMITS.codeMax).toUpperCase();
      const name = clip(body['name'], 140);
      if (!code || !name) throw new ValidationError('Warehouse code and name are required.');
      const [row] = await db
        .insert(masterWarehouses)
        .values({
          ownerId,
          code,
          name,
          branchName: clip(body['branchName'], 120),
          warehouseType: pickEnum(body['warehouseType'], WAREHOUSE_TYPES, 'Main Store'),
          costingMethod: pickEnum(body['costingMethod'], COSTING_METHODS, 'Weighted Average'),
          capacity: clampNum(body['capacity'], 0, 100000000),
          capacityUnit: clip(body['capacityUnit'], 40) || 'Pallets',
          binHierarchy: clip(body['binHierarchy'], 240),
          managerName: clip(body['managerName'], 100),
          status: sanitizeStatus(body['status']),
        })
        .returning();
      await recordAuditLog(actor, {
        module: 'Master Data',
        entityType: 'Warehouse',
        recordLabel: `${row.code} · ${row.name}`,
        action: 'Created',
        details: `${row.warehouseType} · ${row.costingMethod}`,
      });
      return mapWarehouse(row);
    }

    case 'workCentres': {
      const code = clip(body['code'], SCHEMA_LIMITS.codeMax).toUpperCase();
      const name = clip(body['name'], 140);
      if (!code || !name) throw new ValidationError('Work centre code and name are required.');
      const [row] = await db
        .insert(masterWorkCentres)
        .values({
          ownerId,
          code,
          name,
          plant: clip(body['plant'], 120),
          capacityPerHour: clampNum(body['capacityPerHour'], 0, 1000000),
          efficiencyPct: clampNum(body['efficiencyPct'], 1, 200),
          labourRate: clampNum(body['labourRate'], 0, 1000000),
          machineRate: clampNum(body['machineRate'], 0, 1000000),
          overheadRate: clampNum(body['overheadRate'], 0, 1000000),
          shiftHours: clampNum(body['shiftHours'], 1, 24),
          status: sanitizeStatus(body['status']),
        })
        .returning();
      await recordAuditLog(actor, {
        module: 'Master Data',
        entityType: 'Work Centre',
        recordLabel: `${row.code} · ${row.name}`,
        action: 'Created',
        details: `Plant: ${row.plant || 'Main'} · ${row.capacityPerHour}/hr @ ${row.efficiencyPct}%`,
      });
      return mapWorkCentre(row);
    }

    case 'boms': {
      const bomCode = clip(body['bomCode'], SCHEMA_LIMITS.codeMax).toUpperCase();
      const finishedItemName = clip(body['finishedItemName'], 140);
      if (!bomCode || !finishedItemName) {
        throw new ValidationError('BOM code and finished item name are required.');
      }
      const components = sanitizeBomComponents(body['components']);
      const [row] = await db
        .insert(masterBoms)
        .values({
          ownerId,
          bomCode,
          finishedItemCode: clip(body['finishedItemCode'], SCHEMA_LIMITS.skuMax).toUpperCase(),
          finishedItemName,
          version: clip(body['version'], 24) || 'v1.0',
          baseQuantity: clampNum(body['baseQuantity'], 0.01, 1000000),
          yieldPct: clampNum(body['yieldPct'], 1, 100),
          effectiveFrom: sanitizeDate(body['effectiveFrom']),
          approvalStatus: pickEnum(body['approvalStatus'], BOM_APPROVAL_STATUSES, 'Draft'),
          components,
          notes: clip(body['notes'], 1000),
          status: sanitizeStatus(body['status']),
        })
        .returning();
      await recordAuditLog(actor, {
        module: 'Master Data',
        entityType: 'Production BOM',
        recordLabel: `${row.bomCode} (${row.version}) · ${row.finishedItemName}`,
        action: 'Created',
        details: `${components.length} components · ${row.approvalStatus}`,
      });
      return mapBom(row);
    }

    case 'accounts': {
      const ledgerCode = clip(body['ledgerCode'], SCHEMA_LIMITS.codeMax).toUpperCase();
      const accountName = clip(body['accountName'], 140);
      if (!ledgerCode || !accountName) {
        throw new ValidationError('Ledger code and account name are required.');
      }
      const [row] = await db
        .insert(masterAccounts)
        .values({
          ownerId,
          ledgerCode,
          accountName,
          accountGroup: pickEnum(body['accountGroup'], ACCOUNT_GROUPS, 'Assets'),
          reportingSection: pickEnum(body['reportingSection'], REPORTING_SECTIONS, 'Balance Sheet'),
          subType: clip(body['subType'], 80) || 'Current Asset',
          taxClassification: pickEnum(body['taxClassification'], TAX_CLASSIFICATIONS, 'None'),
          openingBalance: clampNum(body['openingBalance'], 0, SCHEMA_LIMITS.annualRevenueMax),
          balanceType: body['balanceType'] === 'Cr' ? 'Cr' : 'Dr',
          status: sanitizeStatus(body['status']),
        })
        .returning();
      await recordAuditLog(actor, {
        module: 'Master Data',
        entityType: 'Chart of Accounts',
        recordLabel: `${row.ledgerCode} · ${row.accountName}`,
        action: 'Created',
        details: `${row.accountGroup} (${row.reportingSection})`,
      });
      return mapAccount(row);
    }

    case 'slaPolicies': {
      const code = clip(body['code'], SCHEMA_LIMITS.codeMax).toUpperCase();
      const name = clip(body['name'], 140);
      if (!code || !name) throw new ValidationError('SLA policy code and name are required.');
      const allowedScopes: (TicketPriority | 'all')[] = ['all', ...TICKET_PRIORITIES];
      const [row] = await db
        .insert(masterSlaPolicies)
        .values({
          ownerId,
          code,
          name,
          priorityScope: pickEnum(body['priorityScope'], allowedScopes, 'all'),
          firstResponseHours: clampNum(body['firstResponseHours'], 0.25, 720),
          resolutionHours: clampNum(body['resolutionHours'], 0.5, 2160),
          allottedAmcHours: clampNum(body['allottedAmcHours'], 0, 100000),
          escalationOwner: clip(body['escalationOwner'], 100),
          coverageWindow: pickEnum(body['coverageWindow'], SLA_COVERAGE_WINDOWS, 'Business Hours (9-6)'),
          status: sanitizeStatus(body['status']),
        })
        .returning();
      await recordAuditLog(actor, {
        module: 'Master Data',
        entityType: 'SLA / AMC Policy',
        recordLabel: `${row.code} · ${row.name}`,
        action: 'Created',
        details: `Response ${row.firstResponseHours}h / Resolve ${row.resolutionHours}h`,
      });
      return mapSlaPolicy(row);
    }
  }
}

export async function updateMasterRecord(
  actor: AuthenticatedUser,
  kind: MasterEntityKey,
  id: number,
  body: Record<string, unknown>
) {
  const ownerId = actor.workspaceId;

  switch (kind) {
    case 'branches': {
      const code = clip(body['code'], SCHEMA_LIMITS.codeMax).toUpperCase();
      const legalName = clip(body['legalName'], 140);
      const branchName = clip(body['branchName'], 120);
      if (!code || !legalName || !branchName) {
        throw new ValidationError('Branch code, legal name, and branch name are required.');
      }
      const [row] = await db
        .update(masterBranches)
        .set({
          code,
          legalName,
          branchName,
          gstin: clip(body['gstin'], 30).toUpperCase(),
          pan: clip(body['pan'], 20).toUpperCase(),
          state: clip(body['state'], 80),
          city: clip(body['city'], 80),
          address: clip(body['address'], 240),
          phone: clip(body['phone'], 40),
          email: clip(body['email'], 160),
          currency: resolveCurrency(body['currency']),
          fiscalYearStart: clip(body['fiscalYearStart'], 30) || 'April',
          isHeadOffice: Boolean(body['isHeadOffice']),
          status: sanitizeStatus(body['status']),
          updatedAt: new Date(),
        })
        .where(and(eq(masterBranches.id, id), eq(masterBranches.ownerId, ownerId)))
        .returning();
      if (!row) throw new NotFoundError('Branch record not found.');
      await recordAuditLog(actor, {
        module: 'Master Data',
        entityType: 'Company / Branch',
        recordLabel: `${row.code} · ${row.branchName}`,
        action: 'Updated',
        details: `Status: ${row.status}`,
      });
      return mapBranch(row);
    }

    case 'departments': {
      const code = clip(body['code'], SCHEMA_LIMITS.codeMax).toUpperCase();
      const name = clip(body['name'], 120);
      if (!code || !name) throw new ValidationError('Department code and name are required.');
      const [row] = await db
        .update(masterDepartments)
        .set({
          code,
          name,
          branchName: clip(body['branchName'], 120),
          costCenterCode: clip(body['costCenterCode'], 48).toUpperCase(),
          departmentHead: clip(body['departmentHead'], 100),
          reportingContext: clip(body['reportingContext'], 160),
          approvalLimit: clampNum(body['approvalLimit'], 0, SCHEMA_LIMITS.dealValueMax),
          status: sanitizeStatus(body['status']),
          updatedAt: new Date(),
        })
        .where(and(eq(masterDepartments.id, id), eq(masterDepartments.ownerId, ownerId)))
        .returning();
      if (!row) throw new NotFoundError('Department record not found.');
      await recordAuditLog(actor, {
        module: 'Master Data',
        entityType: 'Department',
        recordLabel: `${row.code} · ${row.name}`,
        action: 'Updated',
        details: `Status: ${row.status}`,
      });
      return mapDepartment(row);
    }

    case 'suppliers': {
      const code = clip(body['code'], SCHEMA_LIMITS.codeMax).toUpperCase();
      const name = clip(body['name'], 140);
      if (!code || !name) throw new ValidationError('Supplier code and legal name are required.');
      const [row] = await db
        .update(masterSuppliers)
        .set({
          code,
          name,
          category: pickEnum(body['category'], SUPPLIER_CATEGORIES, 'Raw Material'),
          gstin: clip(body['gstin'], 30).toUpperCase(),
          pan: clip(body['pan'], 20).toUpperCase(),
          tdsSection: clip(body['tdsSection'], 48) || 'Exempt',
          paymentTerms: pickEnum(body['paymentTerms'], BILLING_TERMS, 'Net 30'),
          state: clip(body['state'], 80),
          city: clip(body['city'], 80),
          address: clip(body['address'], 240),
          contactPerson: clip(body['contactPerson'], 100),
          email: clip(body['email'], 160),
          phone: clip(body['phone'], 40),
          bankDetails: clip(body['bankDetails'], 180),
          status: sanitizeStatus(body['status']),
          updatedAt: new Date(),
        })
        .where(and(eq(masterSuppliers.id, id), eq(masterSuppliers.ownerId, ownerId)))
        .returning();
      if (!row) throw new NotFoundError('Supplier record not found.');
      await recordAuditLog(actor, {
        module: 'Master Data',
        entityType: 'Supplier',
        recordLabel: `${row.code} · ${row.name}`,
        action: 'Updated',
        details: `Status: ${row.status}`,
      });
      return mapSupplier(row);
    }

    case 'warehouses': {
      const code = clip(body['code'], SCHEMA_LIMITS.codeMax).toUpperCase();
      const name = clip(body['name'], 140);
      if (!code || !name) throw new ValidationError('Warehouse code and name are required.');
      const [row] = await db
        .update(masterWarehouses)
        .set({
          code,
          name,
          branchName: clip(body['branchName'], 120),
          warehouseType: pickEnum(body['warehouseType'], WAREHOUSE_TYPES, 'Main Store'),
          costingMethod: pickEnum(body['costingMethod'], COSTING_METHODS, 'Weighted Average'),
          capacity: clampNum(body['capacity'], 0, 100000000),
          capacityUnit: clip(body['capacityUnit'], 40) || 'Pallets',
          binHierarchy: clip(body['binHierarchy'], 240),
          managerName: clip(body['managerName'], 100),
          status: sanitizeStatus(body['status']),
          updatedAt: new Date(),
        })
        .where(and(eq(masterWarehouses.id, id), eq(masterWarehouses.ownerId, ownerId)))
        .returning();
      if (!row) throw new NotFoundError('Warehouse record not found.');
      await recordAuditLog(actor, {
        module: 'Master Data',
        entityType: 'Warehouse',
        recordLabel: `${row.code} · ${row.name}`,
        action: 'Updated',
        details: `Status: ${row.status}`,
      });
      return mapWarehouse(row);
    }

    case 'workCentres': {
      const code = clip(body['code'], SCHEMA_LIMITS.codeMax).toUpperCase();
      const name = clip(body['name'], 140);
      if (!code || !name) throw new ValidationError('Work centre code and name are required.');
      const [row] = await db
        .update(masterWorkCentres)
        .set({
          code,
          name,
          plant: clip(body['plant'], 120),
          capacityPerHour: clampNum(body['capacityPerHour'], 0, 1000000),
          efficiencyPct: clampNum(body['efficiencyPct'], 1, 200),
          labourRate: clampNum(body['labourRate'], 0, 1000000),
          machineRate: clampNum(body['machineRate'], 0, 1000000),
          overheadRate: clampNum(body['overheadRate'], 0, 1000000),
          shiftHours: clampNum(body['shiftHours'], 1, 24),
          status: sanitizeStatus(body['status']),
          updatedAt: new Date(),
        })
        .where(and(eq(masterWorkCentres.id, id), eq(masterWorkCentres.ownerId, ownerId)))
        .returning();
      if (!row) throw new NotFoundError('Work centre record not found.');
      await recordAuditLog(actor, {
        module: 'Master Data',
        entityType: 'Work Centre',
        recordLabel: `${row.code} · ${row.name}`,
        action: 'Updated',
        details: `Status: ${row.status}`,
      });
      return mapWorkCentre(row);
    }

    case 'boms': {
      const bomCode = clip(body['bomCode'], SCHEMA_LIMITS.codeMax).toUpperCase();
      const finishedItemName = clip(body['finishedItemName'], 140);
      if (!bomCode || !finishedItemName) {
        throw new ValidationError('BOM code and finished item name are required.');
      }
      const components = sanitizeBomComponents(body['components']);
      const [row] = await db
        .update(masterBoms)
        .set({
          bomCode,
          finishedItemCode: clip(body['finishedItemCode'], SCHEMA_LIMITS.skuMax).toUpperCase(),
          finishedItemName,
          version: clip(body['version'], 24) || 'v1.0',
          baseQuantity: clampNum(body['baseQuantity'], 0.01, 1000000),
          yieldPct: clampNum(body['yieldPct'], 1, 100),
          effectiveFrom: sanitizeDate(body['effectiveFrom']),
          approvalStatus: pickEnum(body['approvalStatus'], BOM_APPROVAL_STATUSES, 'Draft'),
          components,
          notes: clip(body['notes'], 1000),
          status: sanitizeStatus(body['status']),
          updatedAt: new Date(),
        })
        .where(and(eq(masterBoms.id, id), eq(masterBoms.ownerId, ownerId)))
        .returning();
      if (!row) throw new NotFoundError('BOM record not found.');
      await recordAuditLog(actor, {
        module: 'Master Data',
        entityType: 'Production BOM',
        recordLabel: `${row.bomCode} (${row.version}) · ${row.finishedItemName}`,
        action: 'Updated',
        details: `${components.length} components · ${row.approvalStatus}`,
      });
      return mapBom(row);
    }

    case 'accounts': {
      const ledgerCode = clip(body['ledgerCode'], SCHEMA_LIMITS.codeMax).toUpperCase();
      const accountName = clip(body['accountName'], 140);
      if (!ledgerCode || !accountName) {
        throw new ValidationError('Ledger code and account name are required.');
      }
      const [row] = await db
        .update(masterAccounts)
        .set({
          ledgerCode,
          accountName,
          accountGroup: pickEnum(body['accountGroup'], ACCOUNT_GROUPS, 'Assets'),
          reportingSection: pickEnum(body['reportingSection'], REPORTING_SECTIONS, 'Balance Sheet'),
          subType: clip(body['subType'], 80) || 'Current Asset',
          taxClassification: pickEnum(body['taxClassification'], TAX_CLASSIFICATIONS, 'None'),
          openingBalance: clampNum(body['openingBalance'], 0, SCHEMA_LIMITS.annualRevenueMax),
          balanceType: body['balanceType'] === 'Cr' ? 'Cr' : 'Dr',
          status: sanitizeStatus(body['status']),
          updatedAt: new Date(),
        })
        .where(and(eq(masterAccounts.id, id), eq(masterAccounts.ownerId, ownerId)))
        .returning();
      if (!row) throw new NotFoundError('Account ledger record not found.');
      await recordAuditLog(actor, {
        module: 'Master Data',
        entityType: 'Chart of Accounts',
        recordLabel: `${row.ledgerCode} · ${row.accountName}`,
        action: 'Updated',
        details: `${row.accountGroup} · Status: ${row.status}`,
      });
      return mapAccount(row);
    }

    case 'slaPolicies': {
      const code = clip(body['code'], SCHEMA_LIMITS.codeMax).toUpperCase();
      const name = clip(body['name'], 140);
      if (!code || !name) throw new ValidationError('SLA policy code and name are required.');
      const allowedScopes: (TicketPriority | 'all')[] = ['all', ...TICKET_PRIORITIES];
      const [row] = await db
        .update(masterSlaPolicies)
        .set({
          code,
          name,
          priorityScope: pickEnum(body['priorityScope'], allowedScopes, 'all'),
          firstResponseHours: clampNum(body['firstResponseHours'], 0.25, 720),
          resolutionHours: clampNum(body['resolutionHours'], 0.5, 2160),
          allottedAmcHours: clampNum(body['allottedAmcHours'], 0, 100000),
          escalationOwner: clip(body['escalationOwner'], 100),
          coverageWindow: pickEnum(body['coverageWindow'], SLA_COVERAGE_WINDOWS, 'Business Hours (9-6)'),
          status: sanitizeStatus(body['status']),
          updatedAt: new Date(),
        })
        .where(and(eq(masterSlaPolicies.id, id), eq(masterSlaPolicies.ownerId, ownerId)))
        .returning();
      if (!row) throw new NotFoundError('SLA policy not found.');
      await recordAuditLog(actor, {
        module: 'Master Data',
        entityType: 'SLA / AMC Policy',
        recordLabel: `${row.code} · ${row.name}`,
        action: 'Updated',
        details: `Status: ${row.status}`,
      });
      return mapSlaPolicy(row);
    }
  }
}

export async function approveBomRecord(
  actor: AuthenticatedUser,
  id: number,
  rawStatus: unknown
): Promise<MasterBom> {
  const approvalStatus = pickEnum(rawStatus, BOM_APPROVAL_STATUSES, 'Approved');
  const [row] = await db
    .update(masterBoms)
    .set({ approvalStatus, updatedAt: new Date() })
    .where(and(eq(masterBoms.id, id), eq(masterBoms.ownerId, actor.workspaceId)))
    .returning();
  if (!row) throw new NotFoundError('BOM record not found.');
  await recordAuditLog(actor, {
    module: 'Manufacturing',
    entityType: 'Production BOM',
    recordLabel: `${row.bomCode} (${row.version}) · ${row.finishedItemName}`,
    action: `Marked ${approvalStatus}`,
    details: 'BOM approval governance update',
  });
  return mapBom(row);
}

export async function deleteMasterRecord(
  actor: AuthenticatedUser,
  kind: MasterEntityKey,
  id: number
): Promise<void> {
  const ownerId = actor.workspaceId;
  let label = `#${id}`;

  switch (kind) {
    case 'branches': {
      const [row] = await db
        .delete(masterBranches)
        .where(and(eq(masterBranches.id, id), eq(masterBranches.ownerId, ownerId)))
        .returning({ code: masterBranches.code, name: masterBranches.branchName });
      if (!row) throw new NotFoundError('Branch record not found.');
      label = `${row.code} · ${row.name}`;
      break;
    }
    case 'departments': {
      const [row] = await db
        .delete(masterDepartments)
        .where(and(eq(masterDepartments.id, id), eq(masterDepartments.ownerId, ownerId)))
        .returning({ code: masterDepartments.code, name: masterDepartments.name });
      if (!row) throw new NotFoundError('Department record not found.');
      label = `${row.code} · ${row.name}`;
      break;
    }
    case 'suppliers': {
      const [row] = await db
        .delete(masterSuppliers)
        .where(and(eq(masterSuppliers.id, id), eq(masterSuppliers.ownerId, ownerId)))
        .returning({ code: masterSuppliers.code, name: masterSuppliers.name });
      if (!row) throw new NotFoundError('Supplier record not found.');
      label = `${row.code} · ${row.name}`;
      break;
    }
    case 'warehouses': {
      const [row] = await db
        .delete(masterWarehouses)
        .where(and(eq(masterWarehouses.id, id), eq(masterWarehouses.ownerId, ownerId)))
        .returning({ code: masterWarehouses.code, name: masterWarehouses.name });
      if (!row) throw new NotFoundError('Warehouse record not found.');
      label = `${row.code} · ${row.name}`;
      break;
    }
    case 'workCentres': {
      const [row] = await db
        .delete(masterWorkCentres)
        .where(and(eq(masterWorkCentres.id, id), eq(masterWorkCentres.ownerId, ownerId)))
        .returning({ code: masterWorkCentres.code, name: masterWorkCentres.name });
      if (!row) throw new NotFoundError('Work centre record not found.');
      label = `${row.code} · ${row.name}`;
      break;
    }
    case 'boms': {
      const [row] = await db
        .delete(masterBoms)
        .where(and(eq(masterBoms.id, id), eq(masterBoms.ownerId, ownerId)))
        .returning({ code: masterBoms.bomCode, name: masterBoms.finishedItemName });
      if (!row) throw new NotFoundError('BOM record not found.');
      label = `${row.code} · ${row.name}`;
      break;
    }
    case 'accounts': {
      const [row] = await db
        .delete(masterAccounts)
        .where(and(eq(masterAccounts.id, id), eq(masterAccounts.ownerId, ownerId)))
        .returning({ code: masterAccounts.ledgerCode, name: masterAccounts.accountName });
      if (!row) throw new NotFoundError('Account ledger not found.');
      label = `${row.code} · ${row.name}`;
      break;
    }
    case 'slaPolicies': {
      const [row] = await db
        .delete(masterSlaPolicies)
        .where(and(eq(masterSlaPolicies.id, id), eq(masterSlaPolicies.ownerId, ownerId)))
        .returning({ code: masterSlaPolicies.code, name: masterSlaPolicies.name });
      if (!row) throw new NotFoundError('SLA policy not found.');
      label = `${row.code} · ${row.name}`;
      break;
    }
  }

  await recordAuditLog(actor, {
    module: 'Master Data',
    entityType: kind,
    recordLabel: label,
    action: 'Deleted',
    details: 'Admin-authorised master deletion',
  });
}

// ============================================================================
// Sample Master Data Seeding (Section 3.1 Dependency Order)
// ============================================================================

export async function seedSampleMasters(actor: AuthenticatedUser): Promise<MastersBundle> {
  const ownerId = actor.workspaceId;
  const existing = await listAllMasters(ownerId);

  if (existing.branches.length === 0) {
    await db.insert(masterBranches).values([
      {
        ownerId,
        code: 'BR-HQ-01',
        legalName: 'Coreenact Industrial Systems Pvt. Ltd.',
        branchName: 'Bengaluru Corporate HQ',
        gstin: '29AABCC4921M1Z4',
        pan: 'AABCC4921M',
        state: 'Karnataka',
        city: 'Bengaluru',
        address: '42 Industrial Estate, Peenya Phase II, Bengaluru 560058',
        phone: '+91 80 4120 8800',
        email: 'hq@coreenact.example',
        currency: 'USD',
        fiscalYearStart: 'April',
        isHeadOffice: true,
        status: 'Active',
      },
      {
        ownerId,
        code: 'BR-PNQ-02',
        legalName: 'Coreenact Industrial Systems Pvt. Ltd.',
        branchName: 'Pune Manufacturing Plant',
        gstin: '27AABCC4921M1Z8',
        pan: 'AABCC4921M',
        state: 'Maharashtra',
        city: 'Pune',
        address: 'Plot B-14, Chakan MIDC Phase III, Pune 410501',
        phone: '+91 20 6712 4400',
        email: 'pune-plant@coreenact.example',
        currency: 'USD',
        fiscalYearStart: 'April',
        isHeadOffice: false,
        status: 'Active',
      },
    ]);
  }

  if (existing.departments.length === 0) {
    await db.insert(masterDepartments).values([
      {
        ownerId,
        code: 'DEPT-SLS',
        name: 'Enterprise Sales & Revenue',
        branchName: 'Bengaluru Corporate HQ',
        costCenterCode: 'CC-100',
        departmentHead: 'Rohan Deshmukh',
        reportingContext: 'Order-to-Cash & Pipeline Forecasting',
        approvalLimit: 250000,
        status: 'Active',
      },
      {
        ownerId,
        code: 'DEPT-MFG',
        name: 'Production & Quality Assurance',
        branchName: 'Pune Manufacturing Plant',
        costCenterCode: 'CC-210',
        departmentHead: 'Kavita Nair',
        reportingContext: 'Plan-to-Produce, BOM & Shop Floor',
        approvalLimit: 150000,
        status: 'Active',
      },
      {
        ownerId,
        code: 'DEPT-FIN',
        name: 'Finance, Taxation & Audit',
        branchName: 'Bengaluru Corporate HQ',
        costCenterCode: 'CC-300',
        departmentHead: 'Siddharth Kulkarni',
        reportingContext: 'GL Vouchers, GST/TDS & Period Closing',
        approvalLimit: 500000,
        status: 'Active',
      },
      {
        ownerId,
        code: 'DEPT-SUP',
        name: 'Customer Support & AMC',
        branchName: 'Bengaluru Corporate HQ',
        costCenterCode: 'CC-400',
        departmentHead: 'Ananya Menon',
        reportingContext: 'Post-Sales SLA & Maintenance Contracts',
        approvalLimit: 50000,
        status: 'Active',
      },
    ]);
  }

  if (existing.suppliers.length === 0) {
    await db.insert(masterSuppliers).values([
      {
        ownerId,
        code: 'SUP-001',
        name: 'Bharat Precision Alloys Ltd.',
        category: 'Raw Material',
        gstin: '27AAACB8821K1Z2',
        pan: 'AAACB8821K',
        tdsSection: '194Q (Goods)',
        paymentTerms: 'Net 30',
        state: 'Maharashtra',
        city: 'Pune',
        address: 'Sector 7, Bhosari MIDC, Pune 411026',
        contactPerson: 'Vikram Joshi',
        email: 'supply@bharatalloys.example',
        phone: '+91 20 2712 9100',
        bankDetails: 'HDFC Bank · A/C 50200044112209 · IFSC HDFC0000104',
        status: 'Active',
      },
      {
        ownerId,
        code: 'SUP-002',
        name: 'Kaveri Industrial Electronics',
        category: 'Component',
        gstin: '29AABCK7741D1Z9',
        pan: 'AABCK7741D',
        tdsSection: '194Q (Goods)',
        paymentTerms: 'Net 45',
        state: 'Karnataka',
        city: 'Bengaluru',
        address: 'Electronic City Phase I, Bengaluru 560100',
        contactPerson: 'Meera Krishnan',
        email: 'orders@kaverielectronics.example',
        phone: '+91 80 2852 3300',
        bankDetails: 'ICICI Bank · A/C 004705009182 · IFSC ICIC0000047',
        status: 'Active',
      },
      {
        ownerId,
        code: 'SUP-003',
        name: 'Deccan Freight & Logistics LLP',
        category: 'Logistics',
        gstin: '29AABCD1190R1Z1',
        pan: 'AABCD1190R',
        tdsSection: '194C (Contractors)',
        paymentTerms: 'Net 15',
        state: 'Karnataka',
        city: 'Bengaluru',
        address: 'Nelamangala Logistics Hub, NH-48',
        contactPerson: 'Arjun Shetty',
        email: 'dispatch@deccanfreight.example',
        phone: '+91 80 2772 5520',
        bankDetails: 'Axis Bank · A/C 919020045128901 · IFSC UTIB0000009',
        status: 'Active',
      },
    ]);
  }

  if (existing.warehouses.length === 0) {
    await db.insert(masterWarehouses).values([
      {
        ownerId,
        code: 'WH-RM-01',
        name: 'Pune Raw Material Main Store',
        branchName: 'Pune Manufacturing Plant',
        warehouseType: 'Raw Material',
        costingMethod: 'Weighted Average',
        capacity: 1200,
        capacityUnit: 'Pallets',
        binHierarchy: 'Zone-A → Aisle-01..06 → Rack-R1..R4 → Shelf-S1..S3 → Bin-01..12',
        managerName: 'Prakash Sawant',
        status: 'Active',
      },
      {
        ownerId,
        code: 'WH-FG-02',
        name: 'Finished Goods & Dispatch Hub',
        branchName: 'Pune Manufacturing Plant',
        warehouseType: 'Finished Goods',
        costingMethod: 'FIFO',
        capacity: 800,
        capacityUnit: 'Pallets',
        binHierarchy: 'Zone-F → Aisle-01..04 → Rack-D1..D3 → Bin-01..10',
        managerName: 'Nikhil Patil',
        status: 'Active',
      },
      {
        ownerId,
        code: 'WH-QH-03',
        name: 'Quality Hold & Quarantine Bay',
        branchName: 'Pune Manufacturing Plant',
        warehouseType: 'Quarantine',
        costingMethod: 'Weighted Average',
        capacity: 150,
        capacityUnit: 'Pallets',
        binHierarchy: 'Zone-Q → Inspection-Bay-01..03 → Hold-Bin-A/B',
        managerName: 'Kavita Nair',
        status: 'Active',
      },
    ]);
  }

  if (existing.workCentres.length === 0) {
    await db.insert(masterWorkCentres).values([
      {
        ownerId,
        code: 'WC-CNC-01',
        name: '5-Axis CNC Machining Line',
        plant: 'Pune Manufacturing Plant',
        capacityPerHour: 18,
        efficiencyPct: 92,
        labourRate: 28,
        machineRate: 65,
        overheadRate: 22,
        shiftHours: 16,
        status: 'Active',
      },
      {
        ownerId,
        code: 'WC-ASM-02',
        name: 'Control Panel Final Assembly',
        plant: 'Pune Manufacturing Plant',
        capacityPerHour: 12,
        efficiencyPct: 95,
        labourRate: 24,
        machineRate: 18,
        overheadRate: 15,
        shiftHours: 8,
        status: 'Active',
      },
    ]);
  }

  if (existing.boms.length === 0) {
    await db.insert(masterBoms).values([
      {
        ownerId,
        bomCode: 'BOM-CTL-200',
        finishedItemCode: 'FG-CTL-200',
        finishedItemName: 'Meridian Industrial Telemetry Controller v2',
        version: 'v2.1',
        baseQuantity: 1,
        yieldPct: 98.5,
        effectiveFrom: '2026-04-01',
        approvalStatus: 'Approved',
        components: [
          { id: 'c-1', itemCode: 'RM-ALU-04', itemName: 'CNC Milled Anodized Enclosure', quantity: 1, uom: 'Nos', scrapPct: 2, issueMethod: 'Manual' },
          { id: 'c-2', itemCode: 'EL-PCB-88', itemName: 'Main Telemetry Logic Board', quantity: 1, uom: 'Nos', scrapPct: 1, issueMethod: 'Backflush' },
          { id: 'c-3', itemCode: 'EL-PWR-24', itemName: '24V Industrial Power Supply Module', quantity: 1, uom: 'Nos', scrapPct: 0.5, issueMethod: 'Backflush' },
          { id: 'c-4', itemCode: 'RM-HAR-12', itemName: 'Shielded Sensor Wire Harness', quantity: 2, uom: 'Sets', scrapPct: 1.5, issueMethod: 'Manual' },
        ],
        notes: 'Approved production BOM for Q2–Q4 customer shipments.',
        status: 'Active',
      },
      {
        ownerId,
        bomCode: 'BOM-EDG-500',
        finishedItemCode: 'FG-EDG-500',
        finishedItemName: 'Edge Gateway Sensor Hub Pro',
        version: 'v1.0',
        baseQuantity: 1,
        yieldPct: 99,
        effectiveFrom: '2026-09-01',
        approvalStatus: 'Draft',
        components: [
          { id: 'c-5', itemCode: 'RM-ALU-09', itemName: 'IP67 Weatherproof Housing', quantity: 1, uom: 'Nos', scrapPct: 1.5, issueMethod: 'Manual' },
          { id: 'c-6', itemCode: 'EL-RF-05', itemName: 'Dual-Band Industrial RF Module', quantity: 1, uom: 'Nos', scrapPct: 1, issueMethod: 'Backflush' },
        ],
        notes: 'Pending QA & Production Planner approval prior to release.',
        status: 'Active',
      },
    ]);
  }

  if (existing.accounts.length === 0) {
    await db.insert(masterAccounts).values([
      {
        ownerId,
        ledgerCode: '1100',
        accountName: 'HDFC Operating Bank Account',
        accountGroup: 'Assets',
        reportingSection: 'Balance Sheet',
        subType: 'Bank & Cash',
        taxClassification: 'None',
        openingBalance: 485000,
        balanceType: 'Dr',
        status: 'Active',
      },
      {
        ownerId,
        ledgerCode: '1210',
        accountName: 'Raw Material Inventory',
        accountGroup: 'Assets',
        reportingSection: 'Balance Sheet',
        subType: 'Inventory',
        taxClassification: 'None',
        openingBalance: 215000,
        balanceType: 'Dr',
        status: 'Active',
      },
      {
        ownerId,
        ledgerCode: '1220',
        accountName: 'Work in Progress (WIP)',
        accountGroup: 'Assets',
        reportingSection: 'Balance Sheet',
        subType: 'WIP',
        taxClassification: 'None',
        openingBalance: 64000,
        balanceType: 'Dr',
        status: 'Active',
      },
      {
        ownerId,
        ledgerCode: '1230',
        accountName: 'Finished Goods – Quality Hold',
        accountGroup: 'Assets',
        reportingSection: 'Balance Sheet',
        subType: 'Inventory',
        taxClassification: 'None',
        openingBalance: 32000,
        balanceType: 'Dr',
        status: 'Active',
      },
      {
        ownerId,
        ledgerCode: '2110',
        accountName: 'Output CGST / SGST / IGST Payable',
        accountGroup: 'Liabilities',
        reportingSection: 'Balance Sheet',
        subType: 'Statutory Tax',
        taxClassification: 'Output GST',
        openingBalance: 18400,
        balanceType: 'Cr',
        status: 'Active',
      },
      {
        ownerId,
        ledgerCode: '2120',
        accountName: 'TDS Payable (194C / 194J / 194Q)',
        accountGroup: 'Liabilities',
        reportingSection: 'Balance Sheet',
        subType: 'Statutory Tax',
        taxClassification: 'TDS',
        openingBalance: 6200,
        balanceType: 'Cr',
        status: 'Active',
      },
      {
        ownerId,
        ledgerCode: '4100',
        accountName: 'Product & Subscription Sales Revenue',
        accountGroup: 'Revenue',
        reportingSection: 'Profit & Loss',
        subType: 'Operating Revenue',
        taxClassification: 'Output GST',
        openingBalance: 0,
        balanceType: 'Cr',
        status: 'Active',
      },
      {
        ownerId,
        ledgerCode: '5100',
        accountName: 'Production Variance & Conversion Cost',
        accountGroup: 'Direct Expense',
        reportingSection: 'Profit & Loss',
        subType: 'COGS',
        taxClassification: 'None',
        openingBalance: 0,
        balanceType: 'Dr',
        status: 'Active',
      },
    ]);
  }

  if (existing.slaPolicies.length === 0) {
    await db.insert(masterSlaPolicies).values([
      {
        ownerId,
        code: 'SLA-ENT-24',
        name: 'Enterprise 24x7 Priority AMC',
        priorityScope: 'urgent',
        firstResponseHours: 1,
        resolutionHours: 4,
        allottedAmcHours: 240,
        escalationOwner: 'Ananya Menon',
        coverageWindow: '24x7',
        status: 'Active',
      },
      {
        ownerId,
        code: 'SLA-STD-BH',
        name: 'Standard Commercial Support SLA',
        priorityScope: 'medium',
        firstResponseHours: 4,
        resolutionHours: 24,
        allottedAmcHours: 80,
        escalationOwner: 'Support Desk L2',
        coverageWindow: 'Business Hours (9-6)',
        status: 'Active',
      },
    ]);
  }

  await recordAuditLog(actor, {
    module: 'Master Data',
    entityType: 'Master Data Control',
    recordLabel: 'All 8 Master Data Tables',
    action: 'Seeded',
    details: 'Populated dependency-ordered sample master data records',
  });

  return listAllMasters(ownerId);
}
