import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { activities, companies, contacts, deals, products, quotes, tickets, users } from './schema.ts';
import {
  ACCOUNT_HEALTH_LEVELS,
  ACCOUNT_TIERS,
  ACTIVITY_DIRECTIONS,
  ACTIVITY_OUTCOMES,
  ACTIVITY_TYPES,
  BILLING_CYCLES,
  BILLING_TERMS,
  BUYING_ROLES,
  COMPANY_SIZES,
  COMPANY_STATUSES,
  CONTACT_SENIORITIES,
  CONTACT_STATUSES,
  DATE_REGEX,
  DEAL_STAGES,
  DEAL_TYPES,
  EMAIL_REGEX,
  FORECAST_CATEGORIES,
  LEAD_SOURCES,
  LIFECYCLE_STAGES,
  PREFERRED_CHANNELS,
  PRIORITY_LEVELS,
  PRODUCT_CATEGORIES,
  PRODUCT_ITEM_TYPES,
  QUOTE_STATUSES,
  SCHEMA_LIMITS,
  STAGE_MAP,
  TICKET_CATEGORIES,
  TICKET_CHANNELS,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  TIME_REGEX,
  computeQuoteTotals,
  toSafeHttpUrl,
  type AccountHealth,
  type AccountTier,
  type ActivityDirection,
  type ActivityOutcome,
  type ActivityStatus,
  type ActivityType,
  type BillingCycle,
  type BillingTerms,
  type BuyingRole,
  type CompanySize,
  type CompanyStatus,
  type ContactSeniority,
  type ContactStatus,
  CURRENCY_CODES,
  normalizeExchangeRates,
  type CurrencyCode,
  type ExchangeRateMap,
  type DealStage,
  type DealType,
  type ForecastCategory,
  type LeadSource,
  type LifecycleStage,
  type PreferredChannel,
  type PriorityLevel,
  type ProductCategory,
  type ProductItemType,
  type QuoteLineItem,
  type QuoteStatus,
  type TicketCategory,
  type TicketChannel,
  type TicketPriority,
  type TicketStatus,
} from '../types/crm.ts';

function clip(val: unknown, max: number): string {
  return typeof val === 'string' ? val.trim().slice(0, max) : '';
}

function sanitizeUrl(val: unknown, max: number): string {
  const raw = clip(val, max);
  if (!raw) return '';
  return toSafeHttpUrl(raw);
}

function clampNum(val: unknown, min: number, max: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function parseOptionalIntId(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
}

function parseOptionalYear(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = Math.round(Number(val));
  if (!Number.isFinite(n) || n < 1800 || n > 2100) return null;
  return n;
}

function sanitizeDate(val: unknown): string {
  const str = clip(val, SCHEMA_LIMITS.dateMax);
  return DATE_REGEX.test(str) ? str : '';
}

function sanitizeTime(val: unknown): string {
  const str = clip(val, SCHEMA_LIMITS.timeMax);
  return TIME_REGEX.test(str) ? str : '';
}

function sanitizeTags(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === 'string')
    .map((t) => t.trim().slice(0, SCHEMA_LIMITS.tagItemMaxLength))
    .filter((t) => t.length > 0)
    .slice(0, SCHEMA_LIMITS.tagsMaxCount);
}

function sanitizeLineItems(val: unknown): QuoteLineItem[] {
  if (!Array.isArray(val)) return [];
  const items: QuoteLineItem[] = [];
  for (let i = 0; i < Math.min(val.length, SCHEMA_LIMITS.quoteLineItemsMax); i++) {
    const raw = val[i] as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object') continue;
    const name = clip(raw['name'], SCHEMA_LIMITS.productNameMax);
    if (!name) continue;
    const quantity = Math.max(1, Math.round(clampNum(raw['quantity'], 1, 100000)));
    const unitPrice = Math.round(clampNum(raw['unitPrice'], 0, SCHEMA_LIMITS.dealValueMax) * 100) / 100;
    const discountPercent = Math.round(clampNum(raw['discountPercent'], 0, 100) * 100) / 100;
    const gross = quantity * unitPrice;
    const total = Math.round(gross * (1 - discountPercent / 100) * 100) / 100;
    items.push({
      id: clip(raw['id'], 64) || `li-${i + 1}`,
      productId: clip(raw['productId'], 64),
      sku: clip(raw['sku'], SCHEMA_LIMITS.skuMax),
      name,
      quantity,
      unitPrice,
      discountPercent,
      total,
    });
  }
  return items;
}

function pickEnum<T extends string>(val: unknown, allowed: readonly T[], fallback: T): T {
  return typeof val === 'string' && (allowed as readonly string[]).includes(val)
    ? (val as T)
    : fallback;
}

export class ValidationError extends Error {
  statusCode = 400;
}

export class NotFoundError extends Error {
  statusCode = 404;
}

export class ConflictError extends Error {
  statusCode = 409;
}

function dbFail(context: string, error: unknown): never {
  if (
    error instanceof ValidationError ||
    error instanceof NotFoundError ||
    error instanceof ConflictError
  ) {
    throw error;
  }
  console.error(`Database error (${context}):`, error);
  throw new Error('Database operation failed. Please try again later.', { cause: error });
}

// ============================================================================
// Row Mappers
// ============================================================================

function mapCompany(r: typeof companies.$inferSelect) {
  return {
    id: String(r.id),
    ownerId: String(r.ownerId),
    name: r.name,
    industry: r.industry,
    website: r.website,
    domain: r.domain,
    phone: r.phone,
    linkedinUrl: r.linkedinUrl,
    size: r.size as CompanySize,
    employeeCount: r.employeeCount,
    foundedYear: r.foundedYear,
    accountTier: r.accountTier as AccountTier,
    annualRevenue: Number(r.annualRevenue),
    mrr: Number(r.mrr),
    arr: Number(r.arr),
    billingTerms: r.billingTerms as BillingTerms,
    taxId: r.taxId,
    accountOwner: r.accountOwner,
    healthStatus: r.healthStatus as AccountHealth,
    renewalDate: r.renewalDate,
    location: r.location,
    streetAddress: r.streetAddress,
    city: r.city,
    stateRegion: r.stateRegion,
    country: r.country,
    postalCode: r.postalCode,
    status: r.status as CompanyStatus,
    tags: Array.isArray(r.tags) ? r.tags : [],
    notes: r.notes,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function mapContact(r: typeof contacts.$inferSelect) {
  return {
    id: String(r.id),
    ownerId: String(r.ownerId),
    companyId: r.companyId ? String(r.companyId) : '',
    companyName: r.companyName,
    firstName: r.firstName,
    lastName: r.lastName,
    email: r.email,
    phone: r.phone,
    mobilePhone: r.mobilePhone,
    jobTitle: r.jobTitle,
    department: r.department,
    seniority: r.seniority as ContactSeniority,
    buyingRole: r.buyingRole as BuyingRole,
    lifecycleStage: r.lifecycleStage as LifecycleStage,
    leadScore: r.leadScore,
    linkedinUrl: r.linkedinUrl,
    location: r.location,
    timezone: r.timezone,
    preferredChannel: r.preferredChannel as PreferredChannel,
    doNotContact: r.doNotContact,
    lastContactedAt: r.lastContactedAt,
    reportsTo: r.reportsTo,
    status: r.status as ContactStatus,
    leadSource: r.leadSource as LeadSource,
    tags: Array.isArray(r.tags) ? r.tags : [],
    notes: r.notes,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function mapDeal(r: typeof deals.$inferSelect) {
  return {
    id: String(r.id),
    ownerId: String(r.ownerId),
    title: r.title,
    companyId: r.companyId ? String(r.companyId) : '',
    companyName: r.companyName,
    contactId: r.contactId ? String(r.contactId) : '',
    contactName: r.contactName,
    value: Number(r.value),
    recurringValue: Number(r.recurringValue),
    oneTimeValue: Number(r.oneTimeValue),
    discountPercent: Number(r.discountPercent),
    contractTermMonths: r.contractTermMonths,
    stage: r.stage as DealStage,
    dealType: r.dealType as DealType,
    forecastCategory: r.forecastCategory as ForecastCategory,
    leadSource: r.leadSource as LeadSource,
    probability: r.probability,
    expectedCloseDate: r.expectedCloseDate,
    priority: r.priority as PriorityLevel,
    nextStep: r.nextStep,
    nextStepDate: r.nextStepDate,
    competitor: r.competitor,
    lossReason: r.lossReason,
    decisionCriteria: r.decisionCriteria,
    painPoints: r.painPoints,
    championName: r.championName,
    budgetConfirmed: r.budgetConfirmed,
    authorityConfirmed: r.authorityConfirmed,
    needConfirmed: r.needConfirmed,
    timelineConfirmed: r.timelineConfirmed,
    tags: Array.isArray(r.tags) ? r.tags : [],
    notes: r.notes,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function mapActivity(r: typeof activities.$inferSelect) {
  return {
    id: String(r.id),
    ownerId: String(r.ownerId),
    type: r.type as ActivityType,
    subject: r.subject,
    description: r.description,
    status: r.status as ActivityStatus,
    priority: r.priority as PriorityLevel,
    dueDate: r.dueDate,
    dueTime: r.dueTime,
    durationMinutes: r.durationMinutes,
    direction: r.direction as ActivityDirection,
    outcome: r.outcome as ActivityOutcome,
    locationOrLink: r.locationOrLink,
    attendees: r.attendees,
    followUpDate: r.followUpDate,
    completedAt: r.completedAt,
    contactId: r.contactId ? String(r.contactId) : '',
    contactName: r.contactName,
    dealId: r.dealId ? String(r.dealId) : '',
    dealTitle: r.dealTitle,
    companyId: r.companyId ? String(r.companyId) : '',
    companyName: r.companyName,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function mapProduct(r: typeof products.$inferSelect) {
  return {
    id: String(r.id),
    ownerId: String(r.ownerId),
    sku: r.sku,
    name: r.name,
    category: r.category as ProductCategory,
    itemType: (r.itemType || 'Service') as ProductItemType,
    hsnSac: r.hsnSac || '',
    uom: r.uom || 'Nos',
    taxRate: Number(r.taxRate ?? 18),
    billingCycle: r.billingCycle as BillingCycle,
    unitPrice: Number(r.unitPrice),
    unitCost: Number(r.unitCost),
    unitLabel: r.unitLabel,
    active: r.active,
    taxable: r.taxable,
    description: r.description,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function mapQuote(r: typeof quotes.$inferSelect) {
  return {
    id: String(r.id),
    ownerId: String(r.ownerId),
    quoteNumber: r.quoteNumber,
    title: r.title,
    status: r.status as QuoteStatus,
    dealId: r.dealId ? String(r.dealId) : '',
    dealTitle: r.dealTitle,
    companyId: r.companyId ? String(r.companyId) : '',
    companyName: r.companyName,
    contactId: r.contactId ? String(r.contactId) : '',
    contactName: r.contactName,
    validUntil: r.validUntil,
    paymentTerms: r.paymentTerms as BillingTerms,
    billingFrequency: r.billingFrequency as BillingCycle,
    contractTermMonths: r.contractTermMonths,
    lineItems: Array.isArray(r.lineItems) ? r.lineItems : [],
    subtotal: Number(r.subtotal),
    discountTotal: Number(r.discountTotal),
    taxRate: Number(r.taxRate),
    taxAmount: Number(r.taxAmount),
    grandTotal: Number(r.grandTotal),
    termsAndConditions: r.termsAndConditions,
    notes: r.notes,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function mapTicket(r: typeof tickets.$inferSelect) {
  return {
    id: String(r.id),
    ownerId: String(r.ownerId),
    ticketNumber: r.ticketNumber,
    subject: r.subject,
    description: r.description,
    category: r.category as TicketCategory,
    priority: r.priority as TicketPriority,
    status: r.status as TicketStatus,
    channel: r.channel as TicketChannel,
    slaDueDate: r.slaDueDate,
    companyId: r.companyId ? String(r.companyId) : '',
    companyName: r.companyName,
    contactId: r.contactId ? String(r.contactId) : '',
    contactName: r.contactName,
    dealId: r.dealId ? String(r.dealId) : '',
    dealTitle: r.dealTitle,
    assignee: r.assignee,
    resolutionNotes: r.resolutionNotes,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

// ============================================================================
// Ownership Verification Helpers for Foreign Keys
// ============================================================================

async function resolveOwnedCompany(ownerId: number, rawCompanyId: unknown) {
  const cid = parseOptionalIntId(rawCompanyId);
  if (!cid) return { id: null as number | null, name: '' };
  const rows = await db
    .select({ id: companies.id, name: companies.name })
    .from(companies)
    .where(and(eq(companies.id, cid), eq(companies.ownerId, ownerId)))
    .limit(1);
  if (!rows[0]) throw new ValidationError('Selected company account was not found.');
  return rows[0];
}

async function resolveOwnedContact(ownerId: number, rawContactId: unknown) {
  const ctid = parseOptionalIntId(rawContactId);
  if (!ctid) return { id: null as number | null, name: '' };
  const rows = await db
    .select({ id: contacts.id, firstName: contacts.firstName, lastName: contacts.lastName })
    .from(contacts)
    .where(and(eq(contacts.id, ctid), eq(contacts.ownerId, ownerId)))
    .limit(1);
  if (!rows[0]) throw new ValidationError('Selected contact was not found.');
  return { id: rows[0].id, name: `${rows[0].firstName} ${rows[0].lastName}` };
}

async function resolveOwnedDeal(ownerId: number, rawDealId: unknown) {
  const did = parseOptionalIntId(rawDealId);
  if (!did) return { id: null as number | null, title: '' };
  const rows = await db
    .select({ id: deals.id, title: deals.title })
    .from(deals)
    .where(and(eq(deals.id, did), eq(deals.ownerId, ownerId)))
    .limit(1);
  if (!rows[0]) throw new ValidationError('Selected deal was not found.');
  return rows[0];
}

// ============================================================================
// Workspace Bootstrap & User Preferences
// ============================================================================

export async function getWorkspaceData(ownerId: number) {
  try {
    const [companyRows, contactRows, dealRows, activityRows, productRows, quoteRows, ticketRows] =
      await Promise.all([
        db.select().from(companies).where(eq(companies.ownerId, ownerId)).orderBy(desc(companies.updatedAt)),
        db.select().from(contacts).where(eq(contacts.ownerId, ownerId)).orderBy(desc(contacts.updatedAt)),
        db.select().from(deals).where(eq(deals.ownerId, ownerId)).orderBy(desc(deals.updatedAt)),
        db.select().from(activities).where(eq(activities.ownerId, ownerId)).orderBy(desc(activities.updatedAt)),
        db.select().from(products).where(eq(products.ownerId, ownerId)).orderBy(desc(products.updatedAt)),
        db.select().from(quotes).where(eq(quotes.ownerId, ownerId)).orderBy(desc(quotes.updatedAt)),
        db.select().from(tickets).where(eq(tickets.ownerId, ownerId)).orderBy(desc(tickets.updatedAt)),
      ]);

    return {
      companies: companyRows.map(mapCompany),
      contacts: contactRows.map(mapContact),
      deals: dealRows.map(mapDeal),
      activities: activityRows.map(mapActivity),
      products: productRows.map(mapProduct),
      quotes: quoteRows.map(mapQuote),
      tickets: ticketRows.map(mapTicket),
    };
  } catch (error) {
    dbFail('getWorkspaceData', error);
  }
}

export async function updateCurrencyPreference(userId: number, rawCurrency: unknown): Promise<CurrencyCode> {
  const currency = pickEnum<CurrencyCode>(rawCurrency, CURRENCY_CODES, 'USD');
  try {
    await db
      .update(users)
      .set({ currency, updatedAt: new Date() })
      .where(eq(users.id, userId));
    return currency;
  } catch (error) {
    dbFail('updateCurrencyPreference', error);
  }
}

export async function getWorkspaceExchangeRates(workspaceId: number): Promise<ExchangeRateMap> {
  try {
    const [row] = await db
      .select({ exchangeRates: users.exchangeRates })
      .from(users)
      .where(eq(users.id, workspaceId))
      .limit(1);
    return normalizeExchangeRates(row?.exchangeRates);
  } catch (error) {
    dbFail('getWorkspaceExchangeRates', error);
  }
}

export async function updateWorkspaceExchangeRates(
  workspaceId: number,
  rawRates: unknown
): Promise<ExchangeRateMap> {
  const normalized = normalizeExchangeRates(rawRates);
  try {
    await db
      .update(users)
      .set({ exchangeRates: normalized, updatedAt: new Date() })
      .where(eq(users.id, workspaceId));
    return normalized;
  } catch (error) {
    dbFail('updateWorkspaceExchangeRates', error);
  }
}

// ============================================================================
// Companies CRUD
// ============================================================================

function extractCompanyFields(body: Record<string, unknown>) {
  const name = clip(body['name'], SCHEMA_LIMITS.companyNameMax);
  if (!name) throw new ValidationError('Company name is required.');
  const industry = clip(body['industry'], SCHEMA_LIMITS.industryMax) || 'Technology';
  const city = clip(body['city'], SCHEMA_LIMITS.cityMax);
  const stateRegion = clip(body['stateRegion'], SCHEMA_LIMITS.stateMax);
  const country = clip(body['country'], SCHEMA_LIMITS.countryMax);
  const derivedLocation =
    clip(body['location'], SCHEMA_LIMITS.locationMax) ||
    [city, stateRegion, country].filter(Boolean).join(', ');
  const mrr = clampNum(body['mrr'], 0, SCHEMA_LIMITS.dealValueMax);
  const rawArr = body['arr'];
  const arr =
    rawArr !== undefined && rawArr !== '' && Number(rawArr) > 0
      ? clampNum(rawArr, 0, SCHEMA_LIMITS.annualRevenueMax)
      : Math.round(mrr * 12);

  return {
    name,
    industry,
    website: sanitizeUrl(body['website'], SCHEMA_LIMITS.websiteMax),
    domain: clip(body['domain'], SCHEMA_LIMITS.domainMax),
    phone: clip(body['phone'], SCHEMA_LIMITS.phoneMax),
    linkedinUrl: sanitizeUrl(body['linkedinUrl'], SCHEMA_LIMITS.websiteMax),
    size: pickEnum(body['size'], COMPANY_SIZES, '11-50'),
    employeeCount: Math.round(clampNum(body['employeeCount'], 0, SCHEMA_LIMITS.employeeCountMax)),
    foundedYear: parseOptionalYear(body['foundedYear']),
    accountTier: pickEnum(body['accountTier'], ACCOUNT_TIERS, 'Mid-Market'),
    annualRevenue: clampNum(body['annualRevenue'], 0, SCHEMA_LIMITS.annualRevenueMax),
    mrr,
    arr,
    billingTerms: pickEnum(body['billingTerms'], BILLING_TERMS, 'Net 30'),
    taxId: clip(body['taxId'], SCHEMA_LIMITS.taxIdMax),
    accountOwner: clip(body['accountOwner'], SCHEMA_LIMITS.ownerNameMax),
    healthStatus: pickEnum(body['healthStatus'], ACCOUNT_HEALTH_LEVELS, 'Healthy'),
    renewalDate: sanitizeDate(body['renewalDate']),
    location: derivedLocation,
    streetAddress: clip(body['streetAddress'], SCHEMA_LIMITS.addressMax),
    city,
    stateRegion,
    country,
    postalCode: clip(body['postalCode'], SCHEMA_LIMITS.postalMax),
    status: pickEnum(body['status'], COMPANY_STATUSES, 'Prospect'),
    tags: sanitizeTags(body['tags']),
    notes: clip(body['notes'], SCHEMA_LIMITS.notesMax),
  };
}

export async function createCompanyRecord(ownerId: number, body: Record<string, unknown>) {
  const fields = extractCompanyFields(body);
  try {
    const [created] = await db
      .insert(companies)
      .values({ ownerId, ...fields })
      .returning();
    return mapCompany(created);
  } catch (error) {
    dbFail('createCompanyRecord', error);
  }
}

export async function updateCompanyRecord(ownerId: number, companyId: number, body: Record<string, unknown>) {
  const fields = extractCompanyFields(body);
  try {
    const [updated] = await db
      .update(companies)
      .set({ ...fields, updatedAt: new Date() })
      .where(and(eq(companies.id, companyId), eq(companies.ownerId, ownerId)))
      .returning();

    if (!updated) throw new NotFoundError('Company account not found.');
    return mapCompany(updated);
  } catch (error) {
    dbFail('updateCompanyRecord', error);
  }
}

export async function deleteCompanyRecord(ownerId: number, companyId: number) {
  try {
    const deleted = await db
      .delete(companies)
      .where(and(eq(companies.id, companyId), eq(companies.ownerId, ownerId)))
      .returning({ id: companies.id });
    if (!deleted[0]) throw new NotFoundError('Company account not found.');
  } catch (error) {
    dbFail('deleteCompanyRecord', error);
  }
}

// ============================================================================
// Contacts CRUD
// ============================================================================

function extractContactFields(body: Record<string, unknown>) {
  const firstName = clip(body['firstName'], SCHEMA_LIMITS.firstNameMax);
  const lastName = clip(body['lastName'], SCHEMA_LIMITS.lastNameMax);
  const email = clip(body['email'], SCHEMA_LIMITS.emailMax).toLowerCase();

  if (!firstName || !lastName) throw new ValidationError('First and last name are required.');
  if (!EMAIL_REGEX.test(email)) throw new ValidationError('Please enter a valid email address.');

  return {
    firstName,
    lastName,
    email,
    phone: clip(body['phone'], SCHEMA_LIMITS.phoneMax),
    mobilePhone: clip(body['mobilePhone'], SCHEMA_LIMITS.phoneMax),
    jobTitle: clip(body['jobTitle'], SCHEMA_LIMITS.jobTitleMax),
    department: clip(body['department'], SCHEMA_LIMITS.departmentMax),
    seniority: pickEnum(body['seniority'], CONTACT_SENIORITIES, 'Manager'),
    buyingRole: pickEnum(body['buyingRole'], BUYING_ROLES, 'Influencer'),
    lifecycleStage: pickEnum(body['lifecycleStage'], LIFECYCLE_STAGES, 'Lead'),
    leadScore: Math.round(clampNum(body['leadScore'], 0, 100)),
    linkedinUrl: sanitizeUrl(body['linkedinUrl'], SCHEMA_LIMITS.websiteMax),
    location: clip(body['location'], SCHEMA_LIMITS.locationMax),
    timezone: clip(body['timezone'], SCHEMA_LIMITS.timezoneMax),
    preferredChannel: pickEnum(body['preferredChannel'], PREFERRED_CHANNELS, 'Email'),
    doNotContact: Boolean(body['doNotContact']),
    lastContactedAt: sanitizeDate(body['lastContactedAt']),
    reportsTo: clip(body['reportsTo'], SCHEMA_LIMITS.reportsToMax),
    status: pickEnum(body['status'], CONTACT_STATUSES, 'Lead'),
    leadSource: pickEnum(body['leadSource'], LEAD_SOURCES, 'Inbound'),
    tags: sanitizeTags(body['tags']),
    notes: clip(body['notes'], SCHEMA_LIMITS.notesMax),
  };
}

export async function createContactRecord(ownerId: number, body: Record<string, unknown>) {
  const fields = extractContactFields(body);
  try {
    const company = await resolveOwnedCompany(ownerId, body['companyId']);
    const [created] = await db
      .insert(contacts)
      .values({
        ownerId,
        companyId: company.id,
        companyName: company.name,
        ...fields,
      })
      .returning();
    return mapContact(created);
  } catch (error) {
    dbFail('createContactRecord', error);
  }
}

export async function updateContactRecord(ownerId: number, contactId: number, body: Record<string, unknown>) {
  const fields = extractContactFields(body);
  try {
    const company = await resolveOwnedCompany(ownerId, body['companyId']);
    const [updated] = await db
      .update(contacts)
      .set({
        companyId: company.id,
        companyName: company.name,
        ...fields,
        updatedAt: new Date(),
      })
      .where(and(eq(contacts.id, contactId), eq(contacts.ownerId, ownerId)))
      .returning();

    if (!updated) throw new NotFoundError('Contact not found.');
    return mapContact(updated);
  } catch (error) {
    dbFail('updateContactRecord', error);
  }
}

export async function deleteContactRecord(ownerId: number, contactId: number) {
  try {
    const deleted = await db
      .delete(contacts)
      .where(and(eq(contacts.id, contactId), eq(contacts.ownerId, ownerId)))
      .returning({ id: contacts.id });
    if (!deleted[0]) throw new NotFoundError('Contact not found.');
  } catch (error) {
    dbFail('deleteContactRecord', error);
  }
}

// ============================================================================
// Deals CRUD
// ============================================================================

const ALLOWED_STAGES = DEAL_STAGES.map((s) => s.id);

function extractDealFields(body: Record<string, unknown>, fallbackStage: DealStage = 'lead') {
  const title = clip(body['title'], SCHEMA_LIMITS.dealTitleMax);
  if (!title) throw new ValidationError('Deal title is required.');

  const stage = pickEnum<DealStage>(body['stage'], ALLOWED_STAGES, fallbackStage);
  const value = clampNum(body['value'], 0, SCHEMA_LIMITS.dealValueMax);
  const recurringValue = clampNum(body['recurringValue'], 0, SCHEMA_LIMITS.dealValueMax);
  const oneTimeValue = clampNum(body['oneTimeValue'], 0, SCHEMA_LIMITS.dealValueMax);

  return {
    title,
    value,
    recurringValue,
    oneTimeValue,
    discountPercent: Math.round(clampNum(body['discountPercent'], 0, 100) * 100) / 100,
    contractTermMonths: Math.max(1, Math.round(clampNum(body['contractTermMonths'], 1, 120))),
    stage,
    dealType: pickEnum(body['dealType'], DEAL_TYPES, 'New Business'),
    forecastCategory: pickEnum(body['forecastCategory'], FORECAST_CATEGORIES, STAGE_MAP[stage].defaultForecast),
    leadSource: pickEnum(body['leadSource'], LEAD_SOURCES, 'Inbound'),
    probability: Math.round(clampNum(body['probability'], 0, 100)),
    expectedCloseDate: sanitizeDate(body['expectedCloseDate']),
    priority: pickEnum(body['priority'], PRIORITY_LEVELS, 'medium'),
    nextStep: clip(body['nextStep'], SCHEMA_LIMITS.nextStepMax),
    nextStepDate: sanitizeDate(body['nextStepDate']),
    competitor: clip(body['competitor'], SCHEMA_LIMITS.competitorMax),
    lossReason: clip(body['lossReason'], SCHEMA_LIMITS.lossReasonMax),
    decisionCriteria: clip(body['decisionCriteria'], SCHEMA_LIMITS.meddpiccMax),
    painPoints: clip(body['painPoints'], SCHEMA_LIMITS.meddpiccMax),
    championName: clip(body['championName'], SCHEMA_LIMITS.contactNameMax),
    budgetConfirmed: Boolean(body['budgetConfirmed']),
    authorityConfirmed: Boolean(body['authorityConfirmed']),
    needConfirmed: Boolean(body['needConfirmed']),
    timelineConfirmed: Boolean(body['timelineConfirmed']),
    tags: sanitizeTags(body['tags']),
    notes: clip(body['notes'], SCHEMA_LIMITS.notesMax),
  };
}

export async function createDealRecord(ownerId: number, body: Record<string, unknown>) {
  const fields = extractDealFields(body, 'lead');
  try {
    const [company, contact] = await Promise.all([
      resolveOwnedCompany(ownerId, body['companyId']),
      resolveOwnedContact(ownerId, body['contactId']),
    ]);

    const [created] = await db
      .insert(deals)
      .values({
        ownerId,
        companyId: company.id,
        companyName: company.name,
        contactId: contact.id,
        contactName: contact.name,
        ...fields,
      })
      .returning();
    return mapDeal(created);
  } catch (error) {
    dbFail('createDealRecord', error);
  }
}

export async function updateDealRecord(ownerId: number, dealId: number, body: Record<string, unknown>) {
  try {
    const existingRows = await db
      .select()
      .from(deals)
      .where(and(eq(deals.id, dealId), eq(deals.ownerId, ownerId)))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) throw new NotFoundError('Deal not found.');
    if (STAGE_MAP[existing.stage as DealStage]?.isTerminal) {
      throw new ValidationError('Closed deals are finalized and cannot be edited.');
    }

    const fields = extractDealFields(body, existing.stage as DealStage);
    const [company, contact] = await Promise.all([
      resolveOwnedCompany(ownerId, body['companyId']),
      resolveOwnedContact(ownerId, body['contactId']),
    ]);

    const [updated] = await db
      .update(deals)
      .set({
        companyId: company.id,
        companyName: company.name,
        contactId: contact.id,
        contactName: contact.name,
        ...fields,
        updatedAt: new Date(),
      })
      .where(and(eq(deals.id, dealId), eq(deals.ownerId, ownerId)))
      .returning();
    return mapDeal(updated);
  } catch (error) {
    dbFail('updateDealRecord', error);
  }
}

export async function moveDealStageRecord(ownerId: number, dealId: number, rawStage: unknown) {
  const stage = pickEnum<DealStage>(rawStage, ALLOWED_STAGES, 'lead');

  try {
    const existingRows = await db
      .select()
      .from(deals)
      .where(and(eq(deals.id, dealId), eq(deals.ownerId, ownerId)))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) throw new NotFoundError('Deal not found.');
    if (STAGE_MAP[existing.stage as DealStage]?.isTerminal) {
      throw new ValidationError('Closed deals are finalized and cannot be moved.');
    }

    const [updated] = await db
      .update(deals)
      .set({
        stage,
        probability: STAGE_MAP[stage].defaultProbability,
        forecastCategory: STAGE_MAP[stage].defaultForecast,
        updatedAt: new Date(),
      })
      .where(and(eq(deals.id, dealId), eq(deals.ownerId, ownerId)))
      .returning();
    return mapDeal(updated);
  } catch (error) {
    dbFail('moveDealStageRecord', error);
  }
}

export async function updateDealBantRecord(ownerId: number, dealId: number, body: Record<string, unknown>) {
  try {
    const existingRows = await db
      .select()
      .from(deals)
      .where(and(eq(deals.id, dealId), eq(deals.ownerId, ownerId)))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) throw new NotFoundError('Deal not found.');
    if (STAGE_MAP[existing.stage as DealStage]?.isTerminal) {
      throw new ValidationError('Closed deals are finalized and cannot be edited.');
    }

    const [updated] = await db
      .update(deals)
      .set({
        budgetConfirmed:
          typeof body['budgetConfirmed'] === 'boolean' ? body['budgetConfirmed'] : existing.budgetConfirmed,
        authorityConfirmed:
          typeof body['authorityConfirmed'] === 'boolean' ? body['authorityConfirmed'] : existing.authorityConfirmed,
        needConfirmed:
          typeof body['needConfirmed'] === 'boolean' ? body['needConfirmed'] : existing.needConfirmed,
        timelineConfirmed:
          typeof body['timelineConfirmed'] === 'boolean' ? body['timelineConfirmed'] : existing.timelineConfirmed,
        updatedAt: new Date(),
      })
      .where(and(eq(deals.id, dealId), eq(deals.ownerId, ownerId)))
      .returning();
    return mapDeal(updated);
  } catch (error) {
    dbFail('updateDealBantRecord', error);
  }
}

export async function deleteDealRecord(ownerId: number, dealId: number) {
  try {
    const deleted = await db
      .delete(deals)
      .where(and(eq(deals.id, dealId), eq(deals.ownerId, ownerId)))
      .returning({ id: deals.id });
    if (!deleted[0]) throw new NotFoundError('Deal not found.');
  } catch (error) {
    dbFail('deleteDealRecord', error);
  }
}

// ============================================================================
// Activities CRUD
// ============================================================================

function extractActivityFields(body: Record<string, unknown>) {
  const subject = clip(body['subject'], SCHEMA_LIMITS.activitySubjectMax);
  if (!subject) throw new ValidationError('Activity subject is required.');
  const status = pickEnum<ActivityStatus>(body['status'], ['open', 'completed'] as const, 'open');
  const outcome = pickEnum(
    body['outcome'],
    ACTIVITY_OUTCOMES,
    status === 'completed' ? 'Completed' : 'Pending'
  );

  return {
    type: pickEnum(body['type'], ACTIVITY_TYPES, 'task'),
    subject,
    description: clip(body['description'], SCHEMA_LIMITS.notesMax),
    status,
    priority: pickEnum(body['priority'], PRIORITY_LEVELS, 'medium'),
    dueDate: sanitizeDate(body['dueDate']),
    dueTime: sanitizeTime(body['dueTime']),
    durationMinutes: Math.round(clampNum(body['durationMinutes'], 5, 480)),
    direction: pickEnum(body['direction'], ACTIVITY_DIRECTIONS, 'Outbound'),
    outcome,
    locationOrLink: clip(body['locationOrLink'], SCHEMA_LIMITS.locationLinkMax),
    attendees: clip(body['attendees'], SCHEMA_LIMITS.attendeesMax),
    followUpDate: sanitizeDate(body['followUpDate']),
    completedAt: status === 'completed' ? sanitizeDate(body['completedAt']) || new Date().toISOString().slice(0, 10) : '',
  };
}

export async function createActivityRecord(ownerId: number, body: Record<string, unknown>) {
  const fields = extractActivityFields(body);
  try {
    const [company, contact, deal] = await Promise.all([
      resolveOwnedCompany(ownerId, body['companyId']),
      resolveOwnedContact(ownerId, body['contactId']),
      resolveOwnedDeal(ownerId, body['dealId']),
    ]);

    const [created] = await db
      .insert(activities)
      .values({
        ownerId,
        ...fields,
        companyId: company.id,
        companyName: company.name,
        contactId: contact.id,
        contactName: contact.name,
        dealId: deal.id,
        dealTitle: deal.title,
      })
      .returning();
    return mapActivity(created);
  } catch (error) {
    dbFail('createActivityRecord', error);
  }
}

export async function updateActivityRecord(ownerId: number, activityId: number, body: Record<string, unknown>) {
  const fields = extractActivityFields(body);
  try {
    const existingRows = await db
      .select()
      .from(activities)
      .where(and(eq(activities.id, activityId), eq(activities.ownerId, ownerId)))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) throw new NotFoundError('Activity not found.');
    if (existing.status === 'completed') {
      throw new ValidationError('Completed activities cannot be edited.');
    }

    const [company, contact, deal] = await Promise.all([
      resolveOwnedCompany(ownerId, body['companyId']),
      resolveOwnedContact(ownerId, body['contactId']),
      resolveOwnedDeal(ownerId, body['dealId']),
    ]);

    const [updated] = await db
      .update(activities)
      .set({
        ...fields,
        companyId: company.id,
        companyName: company.name,
        contactId: contact.id,
        contactName: contact.name,
        dealId: deal.id,
        dealTitle: deal.title,
        updatedAt: new Date(),
      })
      .where(and(eq(activities.id, activityId), eq(activities.ownerId, ownerId)))
      .returning();
    return mapActivity(updated);
  } catch (error) {
    dbFail('updateActivityRecord', error);
  }
}

export async function completeActivityRecord(ownerId: number, activityId: number) {
  try {
    const existingRows = await db
      .select()
      .from(activities)
      .where(and(eq(activities.id, activityId), eq(activities.ownerId, ownerId)))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) throw new NotFoundError('Activity not found.');
    if (existing.status === 'completed') return mapActivity(existing);

    const [updated] = await db
      .update(activities)
      .set({
        status: 'completed',
        outcome: existing.outcome === 'Pending' ? 'Completed' : existing.outcome,
        completedAt: new Date().toISOString().slice(0, 10),
        updatedAt: new Date(),
      })
      .where(and(eq(activities.id, activityId), eq(activities.ownerId, ownerId)))
      .returning();
    return mapActivity(updated);
  } catch (error) {
    dbFail('completeActivityRecord', error);
  }
}

export async function deleteActivityRecord(ownerId: number, activityId: number) {
  try {
    const deleted = await db
      .delete(activities)
      .where(and(eq(activities.id, activityId), eq(activities.ownerId, ownerId)))
      .returning({ id: activities.id });
    if (!deleted[0]) throw new NotFoundError('Activity not found.');
  } catch (error) {
    dbFail('deleteActivityRecord', error);
  }
}

// ============================================================================
// Products & Pricebook CRUD
// ============================================================================

function extractProductFields(body: Record<string, unknown>) {
  const name = clip(body['name'], SCHEMA_LIMITS.productNameMax);
  const sku = clip(body['sku'], SCHEMA_LIMITS.skuMax).toUpperCase();
  if (!name) throw new ValidationError('Product name is required.');
  if (!sku) throw new ValidationError('Product SKU is required.');

  return {
    sku,
    name,
    category: pickEnum(body['category'], PRODUCT_CATEGORIES, 'Platform License'),
    itemType: pickEnum(body['itemType'], PRODUCT_ITEM_TYPES, 'Service'),
    hsnSac: clip(body['hsnSac'], 24),
    uom: clip(body['uom'], 24) || 'Nos',
    taxRate: Math.round(clampNum(body['taxRate'], 0, 100) * 100) / 100,
    billingCycle: pickEnum(body['billingCycle'], BILLING_CYCLES, 'Annual'),
    unitPrice: Math.round(clampNum(body['unitPrice'], 0, SCHEMA_LIMITS.dealValueMax) * 100) / 100,
    unitCost: Math.round(clampNum(body['unitCost'], 0, SCHEMA_LIMITS.dealValueMax) * 100) / 100,
    unitLabel: clip(body['unitLabel'], SCHEMA_LIMITS.unitLabelMax) || 'per unit',
    active: body['active'] === undefined ? true : Boolean(body['active']),
    taxable: body['taxable'] === undefined ? true : Boolean(body['taxable']),
    description: clip(body['description'], SCHEMA_LIMITS.notesMax),
  };
}

export async function createProductRecord(ownerId: number, body: Record<string, unknown>) {
  const fields = extractProductFields(body);
  try {
    const [created] = await db
      .insert(products)
      .values({ ownerId, ...fields })
      .returning();
    return mapProduct(created);
  } catch (error) {
    dbFail('createProductRecord', error);
  }
}

export async function updateProductRecord(ownerId: number, productId: number, body: Record<string, unknown>) {
  const fields = extractProductFields(body);
  try {
    const [updated] = await db
      .update(products)
      .set({ ...fields, updatedAt: new Date() })
      .where(and(eq(products.id, productId), eq(products.ownerId, ownerId)))
      .returning();
    if (!updated) throw new NotFoundError('Product not found.');
    return mapProduct(updated);
  } catch (error) {
    dbFail('updateProductRecord', error);
  }
}

export async function deleteProductRecord(ownerId: number, productId: number) {
  try {
    const deleted = await db
      .delete(products)
      .where(and(eq(products.id, productId), eq(products.ownerId, ownerId)))
      .returning({ id: products.id });
    if (!deleted[0]) throw new NotFoundError('Product not found.');
  } catch (error) {
    dbFail('deleteProductRecord', error);
  }
}

// ============================================================================
// Quotes & Proposals CRUD
// ============================================================================

function extractQuoteFields(body: Record<string, unknown>) {
  const title = clip(body['title'], SCHEMA_LIMITS.quoteTitleMax);
  if (!title) throw new ValidationError('Quote title is required.');
  const quoteNumber =
    clip(body['quoteNumber'], SCHEMA_LIMITS.quoteNumberMax) ||
    `Q-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 900))}`;
  const lineItems = sanitizeLineItems(body['lineItems']);
  const taxRate = Math.round(clampNum(body['taxRate'], 0, 50) * 100) / 100;
  const totals = computeQuoteTotals(lineItems, taxRate);

  return {
    quoteNumber,
    title,
    status: pickEnum(body['status'], QUOTE_STATUSES, 'Draft'),
    validUntil: sanitizeDate(body['validUntil']),
    paymentTerms: pickEnum(body['paymentTerms'], BILLING_TERMS, 'Net 30'),
    billingFrequency: pickEnum(body['billingFrequency'], BILLING_CYCLES, 'Annual'),
    contractTermMonths: Math.max(1, Math.round(clampNum(body['contractTermMonths'], 1, 120))),
    lineItems,
    subtotal: totals.subtotal,
    discountTotal: totals.discountTotal,
    taxRate,
    taxAmount: totals.taxAmount,
    grandTotal: totals.grandTotal,
    termsAndConditions: clip(body['termsAndConditions'], SCHEMA_LIMITS.notesMax),
    notes: clip(body['notes'], SCHEMA_LIMITS.notesMax),
  };
}

export async function createQuoteRecord(ownerId: number, body: Record<string, unknown>) {
  const fields = extractQuoteFields(body);
  try {
    const [company, contact, deal] = await Promise.all([
      resolveOwnedCompany(ownerId, body['companyId']),
      resolveOwnedContact(ownerId, body['contactId']),
      resolveOwnedDeal(ownerId, body['dealId']),
    ]);

    const [created] = await db
      .insert(quotes)
      .values({
        ownerId,
        ...fields,
        companyId: company.id,
        companyName: company.name,
        contactId: contact.id,
        contactName: contact.name,
        dealId: deal.id,
        dealTitle: deal.title,
      })
      .returning();
    return mapQuote(created);
  } catch (error) {
    dbFail('createQuoteRecord', error);
  }
}

export async function updateQuoteRecord(ownerId: number, quoteId: number, body: Record<string, unknown>) {
  const fields = extractQuoteFields(body);
  try {
    const [company, contact, deal] = await Promise.all([
      resolveOwnedCompany(ownerId, body['companyId']),
      resolveOwnedContact(ownerId, body['contactId']),
      resolveOwnedDeal(ownerId, body['dealId']),
    ]);

    const [updated] = await db
      .update(quotes)
      .set({
        ...fields,
        companyId: company.id,
        companyName: company.name,
        contactId: contact.id,
        contactName: contact.name,
        dealId: deal.id,
        dealTitle: deal.title,
        updatedAt: new Date(),
      })
      .where(and(eq(quotes.id, quoteId), eq(quotes.ownerId, ownerId)))
      .returning();
    if (!updated) throw new NotFoundError('Quote not found.');
    return mapQuote(updated);
  } catch (error) {
    dbFail('updateQuoteRecord', error);
  }
}

export async function updateQuoteStatusRecord(ownerId: number, quoteId: number, rawStatus: unknown) {
  const status = pickEnum<QuoteStatus>(rawStatus, QUOTE_STATUSES, 'Draft');
  try {
    const [updated] = await db
      .update(quotes)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(quotes.id, quoteId), eq(quotes.ownerId, ownerId)))
      .returning();
    if (!updated) throw new NotFoundError('Quote not found.');
    return mapQuote(updated);
  } catch (error) {
    dbFail('updateQuoteStatusRecord', error);
  }
}

export async function deleteQuoteRecord(ownerId: number, quoteId: number) {
  try {
    const deleted = await db
      .delete(quotes)
      .where(and(eq(quotes.id, quoteId), eq(quotes.ownerId, ownerId)))
      .returning({ id: quotes.id });
    if (!deleted[0]) throw new NotFoundError('Quote not found.');
  } catch (error) {
    dbFail('deleteQuoteRecord', error);
  }
}

// ============================================================================
// Support Tickets / Account Cases CRUD
// ============================================================================

function extractTicketFields(body: Record<string, unknown>) {
  const subject = clip(body['subject'], SCHEMA_LIMITS.ticketSubjectMax);
  if (!subject) throw new ValidationError('Ticket subject is required.');
  const ticketNumber =
    clip(body['ticketNumber'], SCHEMA_LIMITS.ticketNumberMax) ||
    `TCK-${String(Math.floor(1000 + Math.random() * 9000))}`;

  return {
    ticketNumber,
    subject,
    description: clip(body['description'], SCHEMA_LIMITS.notesMax),
    category: pickEnum(body['category'], TICKET_CATEGORIES, 'Technical Issue'),
    priority: pickEnum(body['priority'], TICKET_PRIORITIES, 'medium'),
    status: pickEnum(body['status'], TICKET_STATUSES, 'Open'),
    channel: pickEnum(body['channel'], TICKET_CHANNELS, 'Email'),
    slaDueDate: sanitizeDate(body['slaDueDate']),
    assignee: clip(body['assignee'], SCHEMA_LIMITS.ownerNameMax),
    resolutionNotes: clip(body['resolutionNotes'], SCHEMA_LIMITS.notesMax),
  };
}

export async function createTicketRecord(ownerId: number, body: Record<string, unknown>) {
  const fields = extractTicketFields(body);
  try {
    const [company, contact, deal] = await Promise.all([
      resolveOwnedCompany(ownerId, body['companyId']),
      resolveOwnedContact(ownerId, body['contactId']),
      resolveOwnedDeal(ownerId, body['dealId']),
    ]);

    const [created] = await db
      .insert(tickets)
      .values({
        ownerId,
        ...fields,
        companyId: company.id,
        companyName: company.name,
        contactId: contact.id,
        contactName: contact.name,
        dealId: deal.id,
        dealTitle: deal.title,
      })
      .returning();
    return mapTicket(created);
  } catch (error) {
    dbFail('createTicketRecord', error);
  }
}

export async function updateTicketRecord(ownerId: number, ticketId: number, body: Record<string, unknown>) {
  const fields = extractTicketFields(body);
  try {
    const [company, contact, deal] = await Promise.all([
      resolveOwnedCompany(ownerId, body['companyId']),
      resolveOwnedContact(ownerId, body['contactId']),
      resolveOwnedDeal(ownerId, body['dealId']),
    ]);

    const [updated] = await db
      .update(tickets)
      .set({
        ...fields,
        companyId: company.id,
        companyName: company.name,
        contactId: contact.id,
        contactName: contact.name,
        dealId: deal.id,
        dealTitle: deal.title,
        updatedAt: new Date(),
      })
      .where(and(eq(tickets.id, ticketId), eq(tickets.ownerId, ownerId)))
      .returning();
    if (!updated) throw new NotFoundError('Support ticket not found.');
    return mapTicket(updated);
  } catch (error) {
    dbFail('updateTicketRecord', error);
  }
}

export async function updateTicketStatusRecord(ownerId: number, ticketId: number, rawStatus: unknown) {
  const status = pickEnum<TicketStatus>(rawStatus, TICKET_STATUSES, 'Open');
  try {
    const [updated] = await db
      .update(tickets)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(tickets.id, ticketId), eq(tickets.ownerId, ownerId)))
      .returning();
    if (!updated) throw new NotFoundError('Support ticket not found.');
    return mapTicket(updated);
  } catch (error) {
    dbFail('updateTicketStatusRecord', error);
  }
}

export async function deleteTicketRecord(ownerId: number, ticketId: number) {
  try {
    const deleted = await db
      .delete(tickets)
      .where(and(eq(tickets.id, ticketId), eq(tickets.ownerId, ownerId)))
      .returning({ id: tickets.id });
    if (!deleted[0]) throw new NotFoundError('Support ticket not found.');
  } catch (error) {
    dbFail('deleteTicketRecord', error);
  }
}

// ============================================================================
// Extensive User-Triggered Sample Workspace Seeding (All 7 Entities)
// ============================================================================

function offsetDate(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export async function seedSampleWorkspace(ownerId: number) {
  try {
    const [userRow] = await db.select().from(users).where(eq(users.id, ownerId)).limit(1);
    if (!userRow) throw new NotFoundError('User account not found.');

    const existingWorkspace = await getWorkspaceData(ownerId);
    const hasCoreData = existingWorkspace.companies.length > 0 || existingWorkspace.deals.length > 0;
    const hasExtendedModules =
      existingWorkspace.products.length > 0 ||
      existingWorkspace.quotes.length > 0 ||
      existingWorkspace.tickets.length > 0;

    if (userRow.seededSampleData && hasCoreData && hasExtendedModules) {
      return existingWorkspace;
    }

    let c1Id: number | null = null;
    let c2Id: number | null = null;
    let c3Id: number | null = null;
    let c4Id: number | null = null;
    let c1Name = 'Northstar Logistics';
    let c2Name = 'Kestrel BioSystems';
    let c3Name = 'Helios Industrial Grid';
    let c4Name = 'Alder & Finch Capital';

    let ct1Id: number | null = null;
    let ct2Id: number | null = null;
    let ct3Id: number | null = null;
    let ct4Id: number | null = null;
    let d1Id: number | null = null;
    let d2Id: number | null = null;
    let d4Id: number | null = null;

    if (!hasCoreData) {
      const [c1, c2, c3, c4] = await db
        .insert(companies)
        .values([
          {
            ownerId,
            name: 'Northstar Logistics',
            industry: 'Supply Chain & Freight',
            website: 'https://northstarlogistics.example.com',
            domain: 'northstarlogistics.example.com',
            phone: '+1 (312) 555-0100',
            linkedinUrl: 'https://linkedin.com/company/northstar-logistics',
            size: '201-1000',
            employeeCount: 640,
            foundedYear: 2011,
            accountTier: 'Enterprise',
            annualRevenue: 48000000,
            mrr: 0,
            arr: 0,
            billingTerms: 'Net 45',
            taxId: 'US-36-4918204',
            accountOwner: userRow.displayName,
            healthStatus: 'Healthy',
            renewalDate: '',
            location: 'Chicago, IL, USA',
            streetAddress: '400 N Michigan Ave, Suite 1800',
            city: 'Chicago',
            stateRegion: 'IL',
            country: 'USA',
            postalCode: '60611',
            status: 'Prospect',
            tags: ['Target Account', 'Multi-Region', 'ERP Integration'],
            notes: 'Evaluating multi-region warehouse telemetry and dispatch automation across 14 Midwest hubs for Q2 rollout.',
          },
          {
            ownerId,
            name: 'Kestrel BioSystems',
            industry: 'Life Sciences',
            website: 'https://kestrelbio.example.com',
            domain: 'kestrelbio.example.com',
            phone: '+1 (617) 555-0190',
            linkedinUrl: 'https://linkedin.com/company/kestrel-biosystems',
            size: '51-200',
            employeeCount: 165,
            foundedYear: 2016,
            accountTier: 'Mid-Market',
            annualRevenue: 19500000,
            mrr: 6000,
            arr: 72000,
            billingTerms: 'Net 30',
            taxId: 'US-04-8821934',
            accountOwner: userRow.displayName,
            healthStatus: 'Expanding',
            renewalDate: offsetDate(360),
            location: 'Boston, MA, USA',
            streetAddress: '215 First Street, Floor 5',
            city: 'Boston',
            stateRegion: 'MA',
            country: 'USA',
            postalCode: '02142',
            status: 'Customer',
            tags: ['HIPAA', 'Expansion Ready', 'Referenceable'],
            notes: 'Current annual platform customer exploring clinical compliance expansion seats and audit trail add-on.',
          },
          {
            ownerId,
            name: 'Helios Industrial Grid',
            industry: 'Energy & Utilities',
            website: 'https://heliosgrid.example.com',
            domain: 'heliosgrid.example.com',
            phone: '+1 (713) 555-0133',
            linkedinUrl: 'https://linkedin.com/company/helios-industrial',
            size: '1000+',
            employeeCount: 2450,
            foundedYear: 2004,
            accountTier: 'Strategic',
            annualRevenue: 310000000,
            mrr: 14500,
            arr: 174000,
            billingTerms: 'Net 60',
            taxId: 'US-74-3019442',
            accountOwner: userRow.displayName,
            healthStatus: 'Needs Attention',
            renewalDate: offsetDate(75),
            location: 'Houston, TX, USA',
            streetAddress: '1200 Smith Street, Tower 2',
            city: 'Houston',
            stateRegion: 'TX',
            country: 'USA',
            postalCode: '77002',
            status: 'Customer',
            tags: ['Strategic', 'SOC2 Type II', 'Executive Sponsor'],
            notes: 'Deploying field telemetry to 3 new solar substations. SSO certificate rotation ticket needs rapid closure before renewal.',
          },
          {
            ownerId,
            name: 'Alder & Finch Capital',
            industry: 'Financial Services',
            website: 'https://alderfinch.example.com',
            domain: 'alderfinch.example.com',
            phone: '+44 20 7946 0188',
            linkedinUrl: 'https://linkedin.com/company/alder-finch',
            size: '51-200',
            employeeCount: 112,
            foundedYear: 2018,
            accountTier: 'Mid-Market',
            annualRevenue: 28000000,
            mrr: 0,
            arr: 0,
            billingTerms: 'Net 30',
            taxId: 'GB-918-4420-11',
            accountOwner: userRow.displayName,
            healthStatus: 'Healthy',
            renewalDate: '',
            location: 'London, UK',
            streetAddress: '45 Moorgate, Level 6',
            city: 'London',
            stateRegion: 'Greater London',
            country: 'United Kingdom',
            postalCode: 'EC2R 6EH',
            status: 'Partner',
            tags: ['EMEA', 'Advisory Partner'],
            notes: 'Portfolio operations partner introducing Meridian across 6 industrial portfolio companies.',
          },
        ])
        .returning();

      c1Id = c1.id;
      c2Id = c2.id;
      c3Id = c3.id;
      c4Id = c4.id;

      const [ct1, ct2, ct3, ct4] = await db
        .insert(contacts)
        .values([
          {
            ownerId,
            companyId: c1.id,
            companyName: c1.name,
            firstName: 'Hannah',
            lastName: 'Lindqvist',
            email: 'h.lindqvist@northstarlogistics.example.com',
            phone: '+1 (312) 555-0148',
            mobilePhone: '+1 (312) 555-0912',
            jobTitle: 'VP of Operations',
            department: 'Operations',
            seniority: 'VP',
            buyingRole: 'Economic Buyer',
            lifecycleStage: 'Opportunity',
            leadScore: 92,
            linkedinUrl: 'https://linkedin.com/in/hlindqvist',
            location: 'Chicago, IL',
            timezone: 'America/Chicago',
            preferredChannel: 'Video Call',
            doNotContact: false,
            lastContactedAt: offsetDate(-2),
            reportsTo: 'COO (Marcus Hale)',
            status: 'Active',
            leadSource: 'Inbound',
            tags: ['Decision Maker', 'Enterprise', 'Executive Sponsor'],
            notes: 'Led technical scoping call; prioritizes SAP ERP sync reliability and regional latency under 200ms.',
          },
          {
            ownerId,
            companyId: c2.id,
            companyName: c2.name,
            firstName: 'David',
            lastName: 'Okafor',
            email: 'd.okafor@kestrelbio.example.com',
            phone: '+1 (617) 555-0192',
            mobilePhone: '+1 (617) 555-0441',
            jobTitle: 'Director of IT & Compliance',
            department: 'IT & Security',
            seniority: 'Director',
            buyingRole: 'Champion',
            lifecycleStage: 'Customer',
            leadScore: 88,
            linkedinUrl: 'https://linkedin.com/in/dokafor-it',
            location: 'Boston, MA',
            timezone: 'America/New_York',
            preferredChannel: 'Email',
            doNotContact: false,
            lastContactedAt: offsetDate(-1),
            reportsTo: 'CIO (Dr. Priya Raman)',
            status: 'Customer',
            leadSource: 'Referral',
            tags: ['Champion', 'Expansion', 'Technical Lead'],
            notes: 'Primary internal advocate; requested multi-year volume pricing for 45 additional lab seats.',
          },
          {
            ownerId,
            companyId: c1.id,
            companyName: c1.name,
            firstName: 'Claire',
            lastName: 'Sato',
            email: 'c.sato@northstarlogistics.example.com',
            phone: '+1 (312) 555-0174',
            mobilePhone: '',
            jobTitle: 'Senior Procurement Lead',
            department: 'Procurement',
            seniority: 'Manager',
            buyingRole: 'Procurement',
            lifecycleStage: 'Opportunity',
            leadScore: 74,
            linkedinUrl: 'https://linkedin.com/in/clairesato',
            location: 'Chicago, IL',
            timezone: 'America/Chicago',
            preferredChannel: 'Email',
            doNotContact: false,
            lastContactedAt: offsetDate(-3),
            reportsTo: 'VP Finance',
            status: 'Active',
            leadSource: 'Outbound',
            tags: ['Finance', 'MSA Review'],
            notes: 'Reviewing security questionnaire, DPA, and MSA liability cap redlines.',
          },
          {
            ownerId,
            companyId: c3.id,
            companyName: c3.name,
            firstName: 'Mateo',
            lastName: 'Vargas',
            email: 'm.vargas@heliosgrid.example.com',
            phone: '+1 (713) 555-0166',
            mobilePhone: '+1 (713) 555-0820',
            jobTitle: 'Chief Information Officer',
            department: 'Executive',
            seniority: 'C-Level',
            buyingRole: 'Decision Maker',
            lifecycleStage: 'Customer',
            leadScore: 85,
            linkedinUrl: 'https://linkedin.com/in/mateovargas-cio',
            location: 'Houston, TX',
            timezone: 'America/Chicago',
            preferredChannel: 'Phone',
            doNotContact: false,
            lastContactedAt: offsetDate(-4),
            reportsTo: 'CEO',
            status: 'Customer',
            leadSource: 'Event',
            tags: ['C-Suite', 'Renewal Owner'],
            notes: 'Executive sponsor for the Helios substation expansion and annual enterprise renewal.',
          },
          {
            ownerId,
            companyId: c3.id,
            companyName: c3.name,
            firstName: 'Nadia',
            lastName: 'Kowalski',
            email: 'n.kowalski@heliosgrid.example.com',
            phone: '+1 (713) 555-0179',
            mobilePhone: '',
            jobTitle: 'Principal Security Architect',
            department: 'IT & Security',
            seniority: 'Director',
            buyingRole: 'Technical Evaluator',
            lifecycleStage: 'Customer',
            leadScore: 79,
            linkedinUrl: '',
            location: 'Austin, TX',
            timezone: 'America/Chicago',
            preferredChannel: 'Slack',
            doNotContact: false,
            lastContactedAt: offsetDate(-1),
            reportsTo: 'Mateo Vargas',
            status: 'Active',
            leadSource: 'Inbound',
            tags: ['Security', 'SSO'],
            notes: 'Owns Okta SAML federation and SOC 2 compliance sign-off.',
          },
          {
            ownerId,
            companyId: c4.id,
            companyName: c4.name,
            firstName: 'Oliver',
            lastName: 'Bramwell',
            email: 'o.bramwell@alderfinch.example.com',
            phone: '+44 20 7946 0194',
            mobilePhone: '+44 7700 900412',
            jobTitle: 'Operating Partner',
            department: 'Executive',
            seniority: 'VP',
            buyingRole: 'Influencer',
            lifecycleStage: 'SQL',
            leadScore: 68,
            linkedinUrl: 'https://linkedin.com/in/obramwell',
            location: 'London, UK',
            timezone: 'Europe/London',
            preferredChannel: 'LinkedIn',
            doNotContact: false,
            lastContactedAt: offsetDate(-6),
            reportsTo: 'Managing Partner',
            status: 'Lead',
            leadSource: 'Partner',
            tags: ['EMEA', 'Channel'],
            notes: 'Coordinating introductions with two logistics portfolio companies in Q3.',
          },
        ])
        .returning();

      ct1Id = ct1.id;
      ct2Id = ct2.id;
      ct3Id = ct3.id;
      ct4Id = ct4.id;

      const [d1, d2, _d3, d4] = await db
        .insert(deals)
        .values([
          {
            ownerId,
            title: 'Northstar Fleet Analytics Rollout',
            companyId: c1.id,
            companyName: c1.name,
            contactId: ct1.id,
            contactName: 'Hannah Lindqvist',
            value: 112000,
            recurringValue: 96000,
            oneTimeValue: 16000,
            discountPercent: 8,
            contractTermMonths: 24,
            stage: 'negotiation',
            dealType: 'New Business',
            forecastCategory: 'Commit',
            leadSource: 'Inbound',
            probability: 80,
            expectedCloseDate: offsetDate(14),
            priority: 'high',
            nextStep: 'Finalize MSA liability cap redlines with Claire Sato',
            nextStepDate: offsetDate(2),
            competitor: 'Legacy FreightOS',
            lossReason: '',
            decisionCriteria: 'Sub-200ms dispatch telemetry, bi-directional SAP connector, SOC 2 Type II',
            painPoints: 'Manual spreadsheet reconciliation across 14 regional hubs causing 6% detention overhead.',
            championName: 'Hannah Lindqvist',
            budgetConfirmed: true,
            authorityConfirmed: true,
            needConfirmed: true,
            timelineConfirmed: true,
            tags: ['Q2 Commit', 'Enterprise', 'Multi-Year'],
            notes: 'Final legal redlines under review with procurement. Target signature before quarter close.',
          },
          {
            ownerId,
            title: 'Kestrel Clinical Compliance Seat Expansion',
            companyId: c2.id,
            companyName: c2.name,
            contactId: ct2.id,
            contactName: 'David Okafor',
            value: 54000,
            recurringValue: 48000,
            oneTimeValue: 6000,
            discountPercent: 5,
            contractTermMonths: 12,
            stage: 'proposal',
            dealType: 'Expansion',
            forecastCategory: 'Best Case',
            leadSource: 'Referral',
            probability: 60,
            expectedCloseDate: offsetDate(26),
            priority: 'medium',
            nextStep: 'Walk through 45-seat ramp schedule and audit add-on quote',
            nextStepDate: offsetDate(4),
            competitor: 'Veeva Vault',
            lossReason: '',
            decisionCriteria: '21 CFR Part 11 audit trails, SSO enforcement, zero-downtime migration',
            painPoints: 'New Boston clinical lab division lacks automated compliance logging.',
            championName: 'David Okafor',
            budgetConfirmed: true,
            authorityConfirmed: true,
            needConfirmed: true,
            timelineConfirmed: false,
            tags: ['Expansion', 'Compliance'],
            notes: 'Proposal sent for 45 additional lab seats with SSO and audit trail add-on.',
          },
          {
            ownerId,
            title: 'Kestrel Annual Platform Renewal',
            companyId: c2.id,
            companyName: c2.name,
            contactId: ct2.id,
            contactName: 'David Okafor',
            value: 72000,
            recurringValue: 72000,
            oneTimeValue: 0,
            discountPercent: 0,
            contractTermMonths: 12,
            stage: 'closed_won',
            dealType: 'Renewal',
            forecastCategory: 'Closed',
            leadSource: 'Referral',
            probability: 100,
            expectedCloseDate: offsetDate(-5),
            priority: 'medium',
            nextStep: 'Completed — handoff to CSM',
            nextStepDate: '',
            competitor: '',
            lossReason: '',
            decisionCriteria: 'Uptime SLA > 99.95% and responsive support',
            painPoints: 'Maintaining uninterrupted regulatory compliance across existing 60 seats.',
            championName: 'David Okafor',
            budgetConfirmed: true,
            authorityConfirmed: true,
            needConfirmed: true,
            timelineConfirmed: true,
            tags: ['Renewed', '12% Uplift'],
            notes: 'Renewed for 12 months with 12% uplift and zero churn.',
          },
          {
            ownerId,
            title: 'Helios Substation Telemetry Multi-Year Renewal',
            companyId: c3.id,
            companyName: c3.name,
            contactId: ct4.id,
            contactName: 'Mateo Vargas',
            value: 218000,
            recurringValue: 198000,
            oneTimeValue: 20000,
            discountPercent: 10,
            contractTermMonths: 36,
            stage: 'qualified',
            dealType: 'Renewal',
            forecastCategory: 'Best Case',
            leadSource: 'Event',
            probability: 45,
            expectedCloseDate: offsetDate(58),
            priority: 'high',
            nextStep: 'Resolve Okta SAML rotation ticket and present QBR ROI deck',
            nextStepDate: offsetDate(5),
            competitor: 'In-house SCADA portal',
            lossReason: '',
            decisionCriteria: 'Enterprise SSO reliability, dedicated TAM, 36-month price lock',
            painPoints: 'Expanding from 9 to 12 solar substations requires unified operator alerting.',
            championName: 'Mateo Vargas',
            budgetConfirmed: true,
            authorityConfirmed: true,
            needConfirmed: true,
            timelineConfirmed: false,
            tags: ['Strategic', '3-Year Term'],
            notes: 'Close coordination with support engineering to ensure smooth renewal.',
          },
          {
            ownerId,
            title: 'Alder & Finch Portfolio Benchmarking Pilot',
            companyId: c4.id,
            companyName: c4.name,
            contactId: null,
            contactName: '',
            value: 32000,
            recurringValue: 24000,
            oneTimeValue: 8000,
            discountPercent: 0,
            contractTermMonths: 6,
            stage: 'lead',
            dealType: 'Pilot',
            forecastCategory: 'Pipeline',
            leadSource: 'Partner',
            probability: 20,
            expectedCloseDate: offsetDate(45),
            priority: 'low',
            nextStep: 'Schedule architecture discovery call with two EMEA portfolio CTOs',
            nextStepDate: offsetDate(8),
            competitor: '',
            lossReason: '',
            decisionCriteria: 'Multi-entity roll-up reporting in GBP & EUR',
            painPoints: 'Portfolio companies report KPIs inconsistently at board meetings.',
            championName: 'Oliver Bramwell',
            budgetConfirmed: false,
            authorityConfirmed: true,
            needConfirmed: true,
            timelineConfirmed: false,
            tags: ['EMEA', 'Pilot'],
            notes: 'High leverage channel pilot if successful across first two portfolio firms.',
          },
        ])
        .returning();

      d1Id = d1.id;
      d2Id = d2.id;
      d4Id = d4.id;

      await db.insert(activities).values([
        {
          ownerId,
          type: 'call',
          subject: 'Review MSA redlines with Claire Sato',
          description: 'Walk through liability cap and data residency appendix ahead of final procurement sign-off.',
          status: 'open',
          priority: 'high',
          dueDate: offsetDate(1),
          dueTime: '10:30',
          durationMinutes: 45,
          direction: 'Outbound',
          outcome: 'Pending',
          locationOrLink: 'https://meet.example.com/northstar-legal',
          attendees: 'Claire Sato, Hannah Lindqvist, Legal Counsel',
          followUpDate: offsetDate(3),
          completedAt: '',
          contactId: ct3.id,
          contactName: 'Claire Sato',
          dealId: d1.id,
          dealTitle: d1.title,
          companyId: c1.id,
          companyName: c1.name,
        },
        {
          ownerId,
          type: 'meeting',
          subject: 'Expansion pricing walkthrough with David Okafor',
          description: 'Confirm 45-seat ramp schedule, audit trail SKU pricing, and Q3 onboarding milestones.',
          status: 'open',
          priority: 'medium',
          dueDate: offsetDate(4),
          dueTime: '14:00',
          durationMinutes: 60,
          direction: 'Outbound',
          outcome: 'Pending',
          locationOrLink: 'https://meet.example.com/kestrel-q3',
          attendees: 'David Okafor, Solutions Architect',
          followUpDate: offsetDate(7),
          completedAt: '',
          contactId: ct2.id,
          contactName: 'David Okafor',
          dealId: d2.id,
          dealTitle: d2.title,
          companyId: c2.id,
          companyName: c2.name,
        },
        {
          ownerId,
          type: 'email',
          subject: 'Send QBR ROI benchmark & SSO update to Mateo Vargas',
          description: 'Share substation uptime gains and confirm Okta certificate rotation timeline.',
          status: 'open',
          priority: 'high',
          dueDate: offsetDate(0),
          dueTime: '16:00',
          durationMinutes: 20,
          direction: 'Outbound',
          outcome: 'Follow-Up Required',
          locationOrLink: '',
          attendees: 'Mateo Vargas, Nadia Kowalski',
          followUpDate: offsetDate(2),
          completedAt: '',
          contactId: ct4.id,
          contactName: 'Mateo Vargas',
          dealId: d4.id,
          dealTitle: d4.title,
          companyId: c3.id,
          companyName: c3.name,
        },
        {
          ownerId,
          type: 'task',
          subject: 'Prepare SAP ERP connector architecture diagram',
          description: 'Document webhook throughput limits and retry guarantees for Northstar IT review.',
          status: 'completed',
          priority: 'medium',
          dueDate: offsetDate(-2),
          dueTime: '11:00',
          durationMinutes: 90,
          direction: 'Internal',
          outcome: 'Completed',
          locationOrLink: '',
          attendees: 'Solutions Engineering',
          followUpDate: '',
          completedAt: offsetDate(-2),
          contactId: ct1.id,
          contactName: 'Hannah Lindqvist',
          dealId: d1.id,
          dealTitle: d1.title,
          companyId: c1.id,
          companyName: c1.name,
        },
      ]);
    } else {
      c1Id = existingWorkspace.companies[0] ? Number(existingWorkspace.companies[0].id) : null;
      c2Id = existingWorkspace.companies[1] ? Number(existingWorkspace.companies[1].id) : c1Id;
      c3Id = existingWorkspace.companies[2] ? Number(existingWorkspace.companies[2].id) : c1Id;
      c1Name = existingWorkspace.companies[0]?.name || c1Name;
      c2Name = existingWorkspace.companies[1]?.name || c2Name;
      c3Name = existingWorkspace.companies[2]?.name || c3Name;
      ct1Id = existingWorkspace.contacts[0] ? Number(existingWorkspace.contacts[0].id) : null;
      ct2Id = existingWorkspace.contacts[1] ? Number(existingWorkspace.contacts[1].id) : ct1Id;
      ct4Id = existingWorkspace.contacts[2] ? Number(existingWorkspace.contacts[2].id) : ct1Id;
      d1Id = existingWorkspace.deals[0] ? Number(existingWorkspace.deals[0].id) : null;
      d2Id = existingWorkspace.deals[1] ? Number(existingWorkspace.deals[1].id) : d1Id;
      d4Id = existingWorkspace.deals[2] ? Number(existingWorkspace.deals[2].id) : d1Id;
    }

    if (!hasExtendedModules) {
      const [p1, p2, p3, p4, p5, p6] = await db
        .insert(products)
        .values([
          {
            ownerId,
            sku: 'MRD-ENT-SEAT',
            name: 'Meridian Enterprise Platform Seat',
            category: 'Platform License',
            billingCycle: 'Annual',
            unitPrice: 1200,
            unitCost: 180,
            unitLabel: 'per seat / yr',
            active: true,
            taxable: true,
            description: 'Full-access operational workspace seat with real-time telemetry, RBAC, and API quotas.',
          },
          {
            ownerId,
            sku: 'MRD-AUD-COMP',
            name: 'Clinical & Compliance Audit Trail Module',
            category: 'Add-On Module',
            billingCycle: 'Annual',
            unitPrice: 14400,
            unitCost: 2200,
            unitLabel: 'per workspace / yr',
            active: true,
            taxable: true,
            description: 'Immutable 21 CFR Part 11 & SOC 2 event ledger, automated retention policies, and SAML SSO.',
          },
          {
            ownerId,
            sku: 'MRD-ERP-SYNC',
            name: 'Bi-Directional SAP / NetSuite Connector',
            category: 'Add-On Module',
            billingCycle: 'Annual',
            unitPrice: 18000,
            unitCost: 3400,
            unitLabel: 'per integration / yr',
            active: true,
            taxable: true,
            description: 'Managed real-time ERP synchronization with dead-letter retries and schema mapping.',
          },
          {
            ownerId,
            sku: 'MRD-IMP-ENT',
            name: 'Enterprise Implementation & Migration Pack',
            category: 'Implementation',
            billingCycle: 'One-Time',
            unitPrice: 16000,
            unitCost: 7500,
            unitLabel: 'flat engagement',
            active: true,
            taxable: false,
            description: '6-week dedicated onboarding, historical data migration, and custom workflow setup.',
          },
          {
            ownerId,
            sku: 'MRD-SUP-TAM',
            name: 'Premier 24/7 Support & Dedicated TAM',
            category: 'Support Tier',
            billingCycle: 'Annual',
            unitPrice: 24000,
            unitCost: 9600,
            unitLabel: 'per account / yr',
            active: true,
            taxable: true,
            description: '1-hour P1 SLA, dedicated Technical Account Manager, and quarterly architecture reviews.',
          },
          {
            ownerId,
            sku: 'MRD-TRN-TEAM',
            name: 'Operator & Admin Certification Workshop',
            category: 'Training',
            billingCycle: 'One-Time',
            unitPrice: 6000,
            unitCost: 1900,
            unitLabel: 'per cohort (up to 25)',
            active: true,
            taxable: false,
            description: 'Live 2-day hands-on enablement workshop tailored to customer workflows.',
          },
        ])
        .returning();

      const q1Items: QuoteLineItem[] = [
        {
          id: 'q1-1',
          productId: String(p1.id),
          sku: p1.sku,
          name: p1.name,
          quantity: 65,
          unitPrice: 1200,
          discountPercent: 8,
          total: 71760,
        },
        {
          id: 'q1-2',
          productId: String(p3.id),
          sku: p3.sku,
          name: p3.name,
          quantity: 1,
          unitPrice: 18000,
          discountPercent: 0,
          total: 18000,
        },
        {
          id: 'q1-3',
          productId: String(p4.id),
          sku: p4.sku,
          name: p4.name,
          quantity: 1,
          unitPrice: 16000,
          discountPercent: 0,
          total: 16000,
        },
      ];
      const q1Totals = computeQuoteTotals(q1Items, 0);

      const q2Items: QuoteLineItem[] = [
        {
          id: 'q2-1',
          productId: String(p1.id),
          sku: p1.sku,
          name: p1.name,
          quantity: 45,
          unitPrice: 1200,
          discountPercent: 10,
          total: 48600,
        },
        {
          id: 'q2-2',
          productId: String(p2.id),
          sku: p2.sku,
          name: p2.name,
          quantity: 1,
          unitPrice: 14400,
          discountPercent: 15,
          total: 12240,
        },
        {
          id: 'q2-3',
          productId: String(p6.id),
          sku: p6.sku,
          name: p6.name,
          quantity: 1,
          unitPrice: 6000,
          discountPercent: 0,
          total: 6000,
        },
      ];
      const q2Totals = computeQuoteTotals(q2Items, 6.25);

      const q3Items: QuoteLineItem[] = [
        {
          id: 'q3-1',
          productId: String(p1.id),
          sku: p1.sku,
          name: p1.name,
          quantity: 140,
          unitPrice: 1200,
          discountPercent: 12,
          total: 147840,
        },
        {
          id: 'q3-2',
          productId: String(p5.id),
          sku: p5.sku,
          name: p5.name,
          quantity: 1,
          unitPrice: 24000,
          discountPercent: 0,
          total: 24000,
        },
      ];
      const q3Totals = computeQuoteTotals(q3Items, 0);

      await db.insert(quotes).values([
        {
          ownerId,
          quoteNumber: 'Q-2026-104',
          title: 'Northstar Fleet Analytics — 24-Month Enterprise Order Form',
          status: 'In Review',
          dealId: d1Id,
          dealTitle: 'Northstar Fleet Analytics Rollout',
          companyId: c1Id,
          companyName: c1Name,
          contactId: ct1Id,
          contactName: 'Hannah Lindqvist',
          validUntil: offsetDate(21),
          paymentTerms: 'Net 45',
          billingFrequency: 'Annual',
          contractTermMonths: 24,
          lineItems: q1Items,
          ...q1Totals,
          taxRate: 0,
          termsAndConditions: 'Subject to Master Subscription Agreement rev 4.2. Annual invoicing in advance; 99.95% uptime SLA.',
          notes: 'Includes 8% multi-year seat discount contingent on signature before month end.',
        },
        {
          ownerId,
          quoteNumber: 'Q-2026-108',
          title: 'Kestrel Clinical Lab — 45 Seat Expansion & Audit Add-On',
          status: 'Sent',
          dealId: d2Id,
          dealTitle: 'Kestrel Clinical Compliance Seat Expansion',
          companyId: c2Id,
          companyName: c2Name,
          contactId: ct2Id,
          contactName: 'David Okafor',
          validUntil: offsetDate(30),
          paymentTerms: 'Net 30',
          billingFrequency: 'Annual',
          contractTermMonths: 12,
          lineItems: q2Items,
          ...q2Totals,
          taxRate: 6.25,
          termsAndConditions: 'Co-termed with existing Kestrel BioSystems annual subscription.',
          notes: 'Sent to David Okafor for CIO budget sign-off.',
        },
        {
          ownerId,
          quoteNumber: 'Q-2026-112',
          title: 'Helios Industrial Grid — 36-Month Enterprise Renewal Draft',
          status: 'Draft',
          dealId: d4Id,
          dealTitle: 'Helios Substation Telemetry Multi-Year Renewal',
          companyId: c3Id,
          companyName: c3Name,
          contactId: ct4Id,
          contactName: 'Mateo Vargas',
          validUntil: offsetDate(45),
          paymentTerms: 'Net 60',
          billingFrequency: 'Annual',
          contractTermMonths: 36,
          lineItems: q3Items,
          ...q3Totals,
          taxRate: 0,
          termsAndConditions: 'Includes price-cap protection of 3% upon renewal and dedicated TAM coverage.',
          notes: 'Pending final substation seat count confirmation from Nadia Kowalski.',
        },
      ]);

      await db.insert(tickets).values([
        {
          ownerId,
          ticketNumber: 'TCK-4102',
          subject: 'Okta SAML certificate rotation returning 403 on substation portal',
          description: 'After staging the new SHA-256 X.509 cert in Okta, two operator groups receive 403 on SSO assertion.',
          category: 'Security & Compliance',
          priority: 'urgent',
          status: 'In Progress',
          channel: 'CSM Escalation',
          slaDueDate: offsetDate(1),
          companyId: c3Id,
          companyName: c3Name,
          contactId: ct4Id,
          contactName: 'Mateo Vargas',
          dealId: d4Id,
          dealTitle: 'Helios Substation Telemetry Multi-Year Renewal',
          assignee: 'Platform Security Eng',
          resolutionNotes: 'Identified stale entityId metadata cache; rolling out dual-cert validation window.',
        },
        {
          ownerId,
          ticketNumber: 'TCK-4095',
          subject: 'Request SOC 2 Type II bridge letter and penetration test summary',
          description: 'Procurement requires current SOC 2 bridge letter dated within 90 days for vendor onboarding.',
          category: 'Security & Compliance',
          priority: 'high',
          status: 'Waiting on Customer',
          channel: 'Email',
          slaDueDate: offsetDate(3),
          companyId: c1Id,
          companyName: c1Name,
          contactId: ct3Id || ct1Id,
          contactName: 'Claire Sato',
          dealId: d1Id,
          dealTitle: 'Northstar Fleet Analytics Rollout',
          assignee: 'Compliance Desk',
          resolutionNotes: 'NDA countersigned and trust packet delivered; awaiting procurement confirmation.',
        },
        {
          ownerId,
          ticketNumber: 'TCK-4088',
          subject: 'Sandbox provisioning for 45-seat clinical compliance UAT',
          description: 'Need isolated staging workspace with sample 21 CFR Part 11 audit trails enabled.',
          category: 'Onboarding',
          priority: 'medium',
          status: 'Open',
          channel: 'Portal',
          slaDueDate: offsetDate(5),
          companyId: c2Id,
          companyName: c2Name,
          contactId: ct2Id,
          contactName: 'David Okafor',
          dealId: d2Id,
          dealTitle: 'Kestrel Clinical Compliance Seat Expansion',
          assignee: 'Solutions Engineering',
          resolutionNotes: '',
        },
        {
          ownerId,
          ticketNumber: 'TCK-4071',
          subject: 'Annual invoice PO number update for Kestrel renewal',
          description: 'Update billing reference to PO-2026-88412 on annual renewal invoice.',
          category: 'Billing',
          priority: 'low',
          status: 'Resolved',
          channel: 'Email',
          slaDueDate: offsetDate(-3),
          companyId: c2Id,
          companyName: c2Name,
          contactId: ct2Id,
          contactName: 'David Okafor',
          dealId: null,
          dealTitle: '',
          assignee: 'Billing Operations',
          resolutionNotes: 'Updated PO reference and reissued PDF invoice to AP department.',
        },
      ]);
    }

    await db
      .update(users)
      .set({ seededSampleData: true, updatedAt: new Date() })
      .where(eq(users.id, ownerId));

    return getWorkspaceData(ownerId);
  } catch (error) {
    dbFail('seedSampleWorkspace', error);
  }
}
