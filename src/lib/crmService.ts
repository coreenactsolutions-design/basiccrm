import {
  STAGE_MAP,
  type AccountGroup,
  type AccountHealth,
  type AccountTier,
  type Activity,
  type ActivityDirection,
  type ActivityOutcome,
  type ActivityStatus,
  type ActivityType,
  type AuditLogEntry,
  type BalanceType,
  type BillingCycle,
  type BillingTerms,
  type BomApprovalStatus,
  type BomComponent,
  type BuyingRole,
  type Company,
  type CompanySize,
  type CompanyStatus,
  type Contact,
  type ContactSeniority,
  type ContactStatus,
  type CostingMethod,
  type CurrencyCode,
  type Deal,
  type DealStage,
  type DealType,
  type ExchangeRateMap,
  type ForecastCategory,
  type LeadSource,
  type LifecycleStage,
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
  type PermissionMap,
  type PreferredChannel,
  type PriorityLevel,
  type Product,
  type ProductCategory,
  type ProductItemType,
  type Quote,
  type QuoteLineItem,
  type QuoteStatus,
  type ReportingSection,
  type SlaCoverageWindow,
  type SupplierCategory,
  type SupportTicket,
  type TaxClassification,
  type TicketCategory,
  type TicketChannel,
  type TicketPriority,
  type TicketStatus,
  type UserProfile,
  type UserRole,
  type UserStatus,
  type WarehouseType,
} from '../types/crm';

import { auth, logOutFirebase } from './firebase';

// Session token is held strictly in JS memory (never localStorage or sessionStorage)
let sessionToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setSessionToken(token: string | null): void {
  sessionToken = token;
}

export function onUnauthorized(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

async function resolveBearerToken(): Promise<string | null> {
  if (sessionToken) return sessionToken;
  if (auth.currentUser) {
    return auth.currentUser.getIdToken();
  }
  return null;
}

async function apiRequest<T>(path: string, init: RequestInit = {}, authenticated = true): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (authenticated) {
    const token = await resolveBearerToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const response = await fetch(path, { ...init, headers });
  const text = await response.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = {};
    }
  }

  if (!response.ok) {
    if (response.status === 401 && authenticated) {
      sessionToken = null;
      unauthorizedHandler?.();
    }
    const message =
      typeof data['error'] === 'string' && data['error']
        ? data['error']
        : response.status === 404
        ? `API route unavailable (${path}). Please refresh the page and try again.`
        : `Request failed (${response.status}).`;
    throw new Error(message);
  }

  return data as T;
}

// ============================================================================
// Authentication
// ============================================================================

export interface AuthResponse {
  token: string;
  user: UserProfile;
}

export async function fetchCurrentUser(): Promise<UserProfile> {
  const res = await apiRequest<{ user: UserProfile }>('/api/auth/me', { method: 'GET' }, true);
  return res.user;
}

export async function registerUser(input: {
  displayName: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const result = await apiRequest<AuthResponse>(
    '/api/auth/register',
    { method: 'POST', body: JSON.stringify(input) },
    false
  );
  setSessionToken(result.token);
  return result;
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const result = await apiRequest<AuthResponse>(
    '/api/auth/login',
    { method: 'POST', body: JSON.stringify(input) },
    false
  );
  setSessionToken(result.token);
  return result;
}

export async function logoutUser(): Promise<void> {
  try {
    if (sessionToken) {
      await apiRequest('/api/auth/logout', { method: 'POST' }, true);
    }
    if (auth.currentUser) {
      await logOutFirebase();
    }
  } finally {
    setSessionToken(null);
  }
}

export async function updateUserCurrency(currency: CurrencyCode): Promise<CurrencyCode> {
  const res = await apiRequest<{ currency: CurrencyCode }>('/api/user/currency', {
    method: 'PATCH',
    body: JSON.stringify({ currency }),
  });
  return res.currency;
}

export async function updateWorkspaceExchangeRates(
  exchangeRates: ExchangeRateMap
): Promise<ExchangeRateMap> {
  const res = await apiRequest<{ exchangeRates: ExchangeRateMap }>('/api/user/exchange-rates', {
    method: 'PATCH',
    body: JSON.stringify({ exchangeRates }),
  });
  return res.exchangeRates;
}

// ============================================================================
// Workspace & Seeding
// ============================================================================

export interface MastersPayload {
  branches: MasterBranch[];
  departments: MasterDepartment[];
  suppliers: MasterSupplier[];
  warehouses: MasterWarehouse[];
  workCentres: MasterWorkCentre[];
  boms: MasterBom[];
  accounts: MasterAccount[];
  slaPolicies: MasterSlaPolicy[];
}

export interface WorkspacePayload {
  companies: Company[];
  contacts: Contact[];
  deals: Deal[];
  activities: Activity[];
  products: Product[];
  quotes: Quote[];
  tickets: SupportTicket[];
  masters?: MastersPayload;
  exchangeRates?: ExchangeRateMap;
}

export async function fetchWorkspace(): Promise<WorkspacePayload> {
  return apiRequest<WorkspacePayload>('/api/workspace', { method: 'GET' });
}

export async function seedSampleWorkspaceData(): Promise<WorkspacePayload> {
  return apiRequest<WorkspacePayload>('/api/workspace/seed', { method: 'POST' });
}

export async function seedSampleMastersOnly(): Promise<MastersPayload> {
  const res = await apiRequest<{ masters: MastersPayload }>('/api/masters/seed', { method: 'POST' });
  return res.masters;
}

// ============================================================================
// Users & RBAC Matrix
// ============================================================================

export interface ManagedUserInput {
  displayName: string;
  email: string;
  password?: string;
  role: UserRole;
  department: string;
  status: UserStatus;
  permissions: PermissionMap;
}

export async function fetchWorkspaceUsers(): Promise<ManagedUser[]> {
  const res = await apiRequest<{ users: ManagedUser[] }>('/api/users', { method: 'GET' });
  return res.users;
}

export async function createManagedUser(input: ManagedUserInput): Promise<ManagedUser> {
  const res = await apiRequest<{ user: ManagedUser }>('/api/users', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.user;
}

export async function updateManagedUser(userId: string, input: ManagedUserInput): Promise<ManagedUser> {
  const res = await apiRequest<{ user: ManagedUser }>(`/api/users/${encodeURIComponent(userId)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return res.user;
}

export async function patchManagedUserPermissions(
  userId: string,
  permissions: PermissionMap
): Promise<ManagedUser> {
  const res = await apiRequest<{ user: ManagedUser }>(
    `/api/users/${encodeURIComponent(userId)}/permissions`,
    { method: 'PATCH', body: JSON.stringify({ permissions }) }
  );
  return res.user;
}

export async function deleteManagedUser(userId: string): Promise<void> {
  await apiRequest(`/api/users/${encodeURIComponent(userId)}`, { method: 'DELETE' });
}

// ============================================================================
// Master Data Control Centre CRUD
// ============================================================================

export interface MasterBranchInput {
  code: string;
  legalName: string;
  branchName: string;
  gstin: string;
  pan: string;
  state: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  currency: CurrencyCode;
  fiscalYearStart: string;
  isHeadOffice: boolean;
  status: MasterStatus;
}

export interface MasterDepartmentInput {
  code: string;
  name: string;
  branchName: string;
  costCenterCode: string;
  departmentHead: string;
  reportingContext: string;
  approvalLimit: number;
  status: MasterStatus;
}

export interface MasterSupplierInput {
  code: string;
  name: string;
  category: SupplierCategory;
  gstin: string;
  pan: string;
  tdsSection: string;
  paymentTerms: BillingTerms;
  state: string;
  city: string;
  address: string;
  contactPerson: string;
  email: string;
  phone: string;
  bankDetails: string;
  status: MasterStatus;
}

export interface MasterWarehouseInput {
  code: string;
  name: string;
  branchName: string;
  warehouseType: WarehouseType;
  costingMethod: CostingMethod;
  capacity: number;
  capacityUnit: string;
  binHierarchy: string;
  managerName: string;
  status: MasterStatus;
}

export interface MasterWorkCentreInput {
  code: string;
  name: string;
  plant: string;
  capacityPerHour: number;
  efficiencyPct: number;
  labourRate: number;
  machineRate: number;
  overheadRate: number;
  shiftHours: number;
  status: MasterStatus;
}

export interface MasterBomInput {
  bomCode: string;
  finishedItemCode: string;
  finishedItemName: string;
  version: string;
  baseQuantity: number;
  yieldPct: number;
  effectiveFrom: string;
  approvalStatus: BomApprovalStatus;
  components: BomComponent[];
  notes: string;
  status: MasterStatus;
}

export interface MasterAccountInput {
  ledgerCode: string;
  accountName: string;
  accountGroup: AccountGroup;
  reportingSection: ReportingSection;
  subType: string;
  taxClassification: TaxClassification;
  openingBalance: number;
  balanceType: BalanceType;
  status: MasterStatus;
}

export interface MasterSlaPolicyInput {
  code: string;
  name: string;
  priorityScope: TicketPriority | 'all';
  firstResponseHours: number;
  resolutionHours: number;
  allottedAmcHours: number;
  escalationOwner: string;
  coverageWindow: SlaCoverageWindow;
  status: MasterStatus;
}

export async function createMasterItem<T>(kind: MasterEntityKey, input: Record<string, unknown>): Promise<T> {
  const res = await apiRequest<{ record: T }>(`/api/masters/${encodeURIComponent(kind)}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.record;
}

export async function updateMasterItem<T>(
  kind: MasterEntityKey,
  id: string,
  input: Record<string, unknown>
): Promise<T> {
  const res = await apiRequest<{ record: T }>(
    `/api/masters/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`,
    { method: 'PUT', body: JSON.stringify(input) }
  );
  return res.record;
}

export async function approveMasterBom(id: string, approvalStatus: BomApprovalStatus): Promise<MasterBom> {
  const res = await apiRequest<{ record: MasterBom }>(
    `/api/masters/boms/${encodeURIComponent(id)}/approve`,
    { method: 'PATCH', body: JSON.stringify({ approvalStatus }) }
  );
  return res.record;
}

export async function deleteMasterItem(kind: MasterEntityKey, id: string): Promise<void> {
  await apiRequest(`/api/masters/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

// ============================================================================
// Audit Trail
// ============================================================================

export async function fetchAuditLogs(): Promise<AuditLogEntry[]> {
  const res = await apiRequest<{ logs: AuditLogEntry[] }>('/api/audit-logs', { method: 'GET' });
  return res.logs;
}

// ============================================================================
// Companies
// ============================================================================

export interface CompanyInput {
  name: string;
  industry: string;
  website: string;
  domain: string;
  phone: string;
  linkedinUrl: string;
  size: CompanySize;
  employeeCount: number;
  foundedYear: number | null;
  accountTier: AccountTier;
  annualRevenue: number;
  mrr: number;
  arr: number;
  billingTerms: BillingTerms;
  taxId: string;
  accountOwner: string;
  healthStatus: AccountHealth;
  renewalDate: string;
  location: string;
  streetAddress: string;
  city: string;
  stateRegion: string;
  country: string;
  postalCode: string;
  status: CompanyStatus;
  tags: string[];
  notes: string;
}

export async function createCompany(input: CompanyInput): Promise<Company> {
  const res = await apiRequest<{ company: Company }>('/api/companies', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.company;
}

export async function updateCompany(companyId: string, input: CompanyInput): Promise<Company> {
  const res = await apiRequest<{ company: Company }>(`/api/companies/${encodeURIComponent(companyId)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return res.company;
}

export async function deleteCompany(companyId: string): Promise<void> {
  await apiRequest(`/api/companies/${encodeURIComponent(companyId)}`, { method: 'DELETE' });
}

// ============================================================================
// Contacts
// ============================================================================

export interface ContactInput {
  companyId: string;
  companyName: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  mobilePhone: string;
  jobTitle: string;
  department: string;
  seniority: ContactSeniority;
  buyingRole: BuyingRole;
  lifecycleStage: LifecycleStage;
  leadScore: number;
  linkedinUrl: string;
  location: string;
  timezone: string;
  preferredChannel: PreferredChannel;
  doNotContact: boolean;
  lastContactedAt: string;
  reportsTo: string;
  status: ContactStatus;
  leadSource: LeadSource;
  tags: string[];
  notes: string;
}

export async function createContact(input: ContactInput): Promise<Contact> {
  const res = await apiRequest<{ contact: Contact }>('/api/contacts', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.contact;
}

export async function updateContact(contactId: string, input: ContactInput): Promise<Contact> {
  const res = await apiRequest<{ contact: Contact }>(`/api/contacts/${encodeURIComponent(contactId)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return res.contact;
}

export async function deleteContact(contactId: string): Promise<void> {
  await apiRequest(`/api/contacts/${encodeURIComponent(contactId)}`, { method: 'DELETE' });
}

// ============================================================================
// Deals
// ============================================================================

export interface DealInput {
  title: string;
  companyId: string;
  companyName: string;
  contactId: string;
  contactName: string;
  value: number;
  recurringValue: number;
  oneTimeValue: number;
  discountPercent: number;
  contractTermMonths: number;
  stage: DealStage;
  dealType: DealType;
  forecastCategory: ForecastCategory;
  leadSource: LeadSource;
  probability: number;
  expectedCloseDate: string;
  priority: PriorityLevel;
  nextStep: string;
  nextStepDate: string;
  competitor: string;
  lossReason: string;
  decisionCriteria: string;
  painPoints: string;
  championName: string;
  budgetConfirmed: boolean;
  authorityConfirmed: boolean;
  needConfirmed: boolean;
  timelineConfirmed: boolean;
  tags: string[];
  notes: string;
}

export async function createDeal(input: DealInput): Promise<Deal> {
  const res = await apiRequest<{ deal: Deal }>('/api/deals', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.deal;
}

export async function updateDeal(dealId: string, input: DealInput): Promise<Deal> {
  const res = await apiRequest<{ deal: Deal }>(`/api/deals/${encodeURIComponent(dealId)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return res.deal;
}

export async function moveDealStage(deal: Deal, nextStage: DealStage): Promise<Deal> {
  const res = await apiRequest<{ deal: Deal }>(`/api/deals/${encodeURIComponent(deal.id)}/stage`, {
    method: 'PATCH',
    body: JSON.stringify({ stage: nextStage }),
  });
  return res.deal;
}

export async function updateDealBant(
  dealId: string,
  patch: Partial<Pick<Deal, 'budgetConfirmed' | 'authorityConfirmed' | 'needConfirmed' | 'timelineConfirmed'>>
): Promise<Deal> {
  const res = await apiRequest<{ deal: Deal }>(`/api/deals/${encodeURIComponent(dealId)}/bant`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
  return res.deal;
}

export async function deleteDeal(dealId: string): Promise<void> {
  await apiRequest(`/api/deals/${encodeURIComponent(dealId)}`, { method: 'DELETE' });
}

// ============================================================================
// Activities
// ============================================================================

export interface ActivityInput {
  type: ActivityType;
  subject: string;
  description: string;
  status: ActivityStatus;
  priority: PriorityLevel;
  dueDate: string;
  dueTime: string;
  durationMinutes: number;
  direction: ActivityDirection;
  outcome: ActivityOutcome;
  locationOrLink: string;
  attendees: string;
  followUpDate: string;
  contactId: string;
  contactName: string;
  dealId: string;
  dealTitle: string;
  companyId: string;
  companyName: string;
}

export async function createActivity(input: ActivityInput): Promise<Activity> {
  const res = await apiRequest<{ activity: Activity }>('/api/activities', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.activity;
}

export async function updateActivity(activityId: string, input: ActivityInput): Promise<Activity> {
  const res = await apiRequest<{ activity: Activity }>(`/api/activities/${encodeURIComponent(activityId)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return res.activity;
}

export async function completeActivity(activity: Activity): Promise<Activity> {
  const res = await apiRequest<{ activity: Activity }>(
    `/api/activities/${encodeURIComponent(activity.id)}/complete`,
    { method: 'PATCH' }
  );
  return res.activity;
}

export async function deleteActivity(activityId: string): Promise<void> {
  await apiRequest(`/api/activities/${encodeURIComponent(activityId)}`, { method: 'DELETE' });
}

// ============================================================================
// Products & Pricebook
// ============================================================================

export interface ProductInput {
  sku: string;
  name: string;
  category: ProductCategory;
  itemType: ProductItemType;
  hsnSac: string;
  uom: string;
  taxRate: number;
  billingCycle: BillingCycle;
  unitPrice: number;
  unitCost: number;
  unitLabel: string;
  active: boolean;
  taxable: boolean;
  description: string;
}

export async function createProduct(input: ProductInput): Promise<Product> {
  const res = await apiRequest<{ product: Product }>('/api/products', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.product;
}

export async function updateProduct(productId: string, input: ProductInput): Promise<Product> {
  const res = await apiRequest<{ product: Product }>(`/api/products/${encodeURIComponent(productId)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return res.product;
}

export async function deleteProduct(productId: string): Promise<void> {
  await apiRequest(`/api/products/${encodeURIComponent(productId)}`, { method: 'DELETE' });
}

// ============================================================================
// Quotes & Proposals
// ============================================================================

export interface QuoteInput {
  quoteNumber: string;
  title: string;
  status: QuoteStatus;
  dealId: string;
  dealTitle: string;
  companyId: string;
  companyName: string;
  contactId: string;
  contactName: string;
  validUntil: string;
  paymentTerms: BillingTerms;
  billingFrequency: BillingCycle;
  contractTermMonths: number;
  lineItems: QuoteLineItem[];
  taxRate: number;
  termsAndConditions: string;
  notes: string;
}

export async function createQuote(input: QuoteInput): Promise<Quote> {
  const res = await apiRequest<{ quote: Quote }>('/api/quotes', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.quote;
}

export async function updateQuote(quoteId: string, input: QuoteInput): Promise<Quote> {
  const res = await apiRequest<{ quote: Quote }>(`/api/quotes/${encodeURIComponent(quoteId)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return res.quote;
}

export async function updateQuoteStatus(quoteId: string, status: QuoteStatus): Promise<Quote> {
  const res = await apiRequest<{ quote: Quote }>(`/api/quotes/${encodeURIComponent(quoteId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  return res.quote;
}

export async function deleteQuote(quoteId: string): Promise<void> {
  await apiRequest(`/api/quotes/${encodeURIComponent(quoteId)}`, { method: 'DELETE' });
}

// ============================================================================
// Support Tickets / Cases
// ============================================================================

export interface TicketInput {
  ticketNumber: string;
  subject: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  channel: TicketChannel;
  slaDueDate: string;
  companyId: string;
  companyName: string;
  contactId: string;
  contactName: string;
  dealId: string;
  dealTitle: string;
  assignee: string;
  resolutionNotes: string;
}

export async function createTicket(input: TicketInput): Promise<SupportTicket> {
  const res = await apiRequest<{ ticket: SupportTicket }>('/api/tickets', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.ticket;
}

export async function updateTicket(ticketId: string, input: TicketInput): Promise<SupportTicket> {
  const res = await apiRequest<{ ticket: SupportTicket }>(`/api/tickets/${encodeURIComponent(ticketId)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return res.ticket;
}

export async function updateTicketStatus(ticketId: string, status: TicketStatus): Promise<SupportTicket> {
  const res = await apiRequest<{ ticket: SupportTicket }>(`/api/tickets/${encodeURIComponent(ticketId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  return res.ticket;
}

export async function deleteTicket(ticketId: string): Promise<void> {
  await apiRequest(`/api/tickets/${encodeURIComponent(ticketId)}`, { method: 'DELETE' });
}

// ============================================================================
// Client Export & Metrics Utilities
// ============================================================================

function downloadCsv(filename: string, headers: string[], rows: (string | number | boolean)[][]): void {
  const escapeCsv = (val: string | number | boolean) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportContactsToCsv(contacts: Contact[]): void {
  const headers = [
    'First Name', 'Last Name', 'Email', 'Work Phone', 'Mobile Phone', 'Job Title',
    'Department', 'Seniority', 'Buying Role', 'Lifecycle Stage', 'Lead Score',
    'Company', 'Location', 'Timezone', 'Preferred Channel', 'Status', 'Lead Source',
    'Last Contacted', 'Reports To', 'Do Not Contact', 'Tags',
  ];
  const rows = contacts.map((c) => [
    c.firstName, c.lastName, c.email, c.phone, c.mobilePhone, c.jobTitle,
    c.department, c.seniority, c.buyingRole, c.lifecycleStage, c.leadScore,
    c.companyName, c.location, c.timezone, c.preferredChannel, c.status, c.leadSource,
    c.lastContactedAt, c.reportsTo, c.doNotContact ? 'Yes' : 'No', c.tags.join('; '),
  ]);
  downloadCsv(`meridian-contacts-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
}

export function exportCompaniesToCsv(companies: Company[]): void {
  const headers = [
    'Name', 'Industry', 'Tier', 'Status', 'Health', 'Size', 'Employees', 'Founded',
    'Annual Revenue', 'ARR', 'MRR', 'Billing Terms', 'Renewal Date', 'Owner',
    'Website', 'Phone', 'City', 'State', 'Country', 'Tax ID', 'Tags',
  ];
  const rows = companies.map((c) => [
    c.name, c.industry, c.accountTier, c.status, c.healthStatus, c.size, c.employeeCount, c.foundedYear ?? '',
    c.annualRevenue, c.arr, c.mrr, c.billingTerms, c.renewalDate, c.accountOwner,
    c.website, c.phone, c.city, c.stateRegion, c.country, c.taxId, c.tags.join('; '),
  ]);
  downloadCsv(`meridian-companies-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
}

export function exportDealsToCsv(deals: Deal[]): void {
  const headers = [
    'Title', 'Account', 'Contact', 'Deal Type', 'Stage', 'Forecast Category',
    'Total Value', 'Recurring ARR', 'One-Time Fee', 'Discount %', 'Term (Mo)',
    'Probability %', 'Expected Close', 'Priority', 'Next Step', 'Next Step Date',
    'Champion', 'Competitor', 'Lead Source', 'BANT Budget', 'BANT Authority', 'BANT Need', 'BANT Timeline',
  ];
  const rows = deals.map((d) => [
    d.title, d.companyName, d.contactName, d.dealType, STAGE_MAP[d.stage].label, d.forecastCategory,
    d.value, d.recurringValue, d.oneTimeValue, d.discountPercent, d.contractTermMonths,
    d.probability, d.expectedCloseDate, d.priority, d.nextStep, d.nextStepDate,
    d.championName, d.competitor, d.leadSource,
    d.budgetConfirmed ? 'Yes' : 'No', d.authorityConfirmed ? 'Yes' : 'No',
    d.needConfirmed ? 'Yes' : 'No', d.timelineConfirmed ? 'Yes' : 'No',
  ]);
  downloadCsv(`meridian-deals-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
}

export function getCompanyMetrics(
  company: Company,
  contacts: Contact[],
  deals: Deal[],
  tickets: SupportTicket[] = []
) {
  const linkedContacts = contacts.filter((c) => c.companyId === company.id);
  const linkedDeals = deals.filter((d) => d.companyId === company.id);
  const openTickets = tickets.filter(
    (t) => t.companyId === company.id && t.status !== 'Resolved' && t.status !== 'Closed'
  );
  const openPipeline = linkedDeals
    .filter((d) => !STAGE_MAP[d.stage].isTerminal)
    .reduce((sum, d) => sum + d.value, 0);
  const closedWon = linkedDeals
    .filter((d) => d.stage === 'closed_won')
    .reduce((sum, d) => sum + d.value, 0);
  return {
    contactCount: linkedContacts.length,
    dealCount: linkedDeals.length,
    openTicketCount: openTickets.length,
    openPipeline,
    closedWon,
  };
}
