export type CurrencyCode = 'USD' | 'INR' | 'EUR' | 'GBP' | 'AED' | 'SGD' | 'CAD' | 'AUD' | 'JPY';
export type ExchangeRateMap = Record<CurrencyCode, number>;

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  name: string;
  locale: string;
  defaultRate: number; // Units per 1 USD (base currency)
}

export const SUPPORTED_CURRENCIES: CurrencyMeta[] = [
  { code: 'USD', symbol: '$', name: 'US Dollar', locale: 'en-US', defaultRate: 1 },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', locale: 'en-IN', defaultRate: 84.5 },
  { code: 'EUR', symbol: '€', name: 'Euro', locale: 'en-IE', defaultRate: 0.92 },
  { code: 'GBP', symbol: '£', name: 'British Pound', locale: 'en-GB', defaultRate: 0.79 },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham', locale: 'en-AE', defaultRate: 3.67 },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', locale: 'en-SG', defaultRate: 1.34 },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', locale: 'en-CA', defaultRate: 1.39 },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', locale: 'en-AU', defaultRate: 1.54 },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', locale: 'ja-JP', defaultRate: 152 },
];

export const CURRENCY_CODES: CurrencyCode[] = SUPPORTED_CURRENCIES.map((c) => c.code);

export const CURRENCY_META_MAP: Record<CurrencyCode, CurrencyMeta> = SUPPORTED_CURRENCIES.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<CurrencyCode, CurrencyMeta>
);

export const DEFAULT_EXCHANGE_RATES: ExchangeRateMap = SUPPORTED_CURRENCIES.reduce(
  (acc, item) => {
    acc[item.code] = item.defaultRate;
    return acc;
  },
  {} as ExchangeRateMap
);

let activeExchangeRates: ExchangeRateMap = { ...DEFAULT_EXCHANGE_RATES };

export function normalizeExchangeRates(raw: unknown): ExchangeRateMap {
  const out: ExchangeRateMap = { ...DEFAULT_EXCHANGE_RATES };
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    for (const c of SUPPORTED_CURRENCIES) {
      if (c.code === 'USD') {
        out.USD = 1;
        continue;
      }
      const n = Number(obj[c.code]);
      if (Number.isFinite(n) && n > 0 && n <= 1000000) {
        out[c.code] = Math.round(n * 10000) / 10000;
      }
    }
  }
  return out;
}

export function setActiveExchangeRates(rates: ExchangeRateMap): void {
  activeExchangeRates = normalizeExchangeRates(rates);
}

export function getActiveExchangeRates(): ExchangeRateMap {
  return activeExchangeRates;
}

export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  rates: ExchangeRateMap = activeExchangeRates
): number {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (from === to) return safe;
  const fromRate = rates[from] > 0 ? rates[from] : DEFAULT_EXCHANGE_RATES[from];
  const toRate = rates[to] > 0 ? rates[to] : DEFAULT_EXCHANGE_RATES[to];
  const inUsd = safe / fromRate;
  return inUsd * toRate;
}

export function fromBaseCurrency(
  baseUsdAmount: number,
  target: CurrencyCode,
  rates: ExchangeRateMap = activeExchangeRates
): number {
  return convertCurrency(baseUsdAmount, 'USD', target, rates);
}

export function toBaseCurrency(
  displayAmount: number,
  source: CurrencyCode,
  rates: ExchangeRateMap = activeExchangeRates
): number {
  return convertCurrency(displayAmount, source, 'USD', rates);
}

export type CompanySize = '1-10' | '11-50' | '51-200' | '201-1000' | '1000+';
export type CompanyStatus = 'Prospect' | 'Customer' | 'Partner' | 'Churned';
export type AccountTier = 'Strategic' | 'Enterprise' | 'Mid-Market' | 'SMB';
export type AccountHealth = 'Healthy' | 'Expanding' | 'Needs Attention' | 'At Risk';
export type BillingTerms = 'Prepaid' | 'Net 15' | 'Net 30' | 'Net 45' | 'Net 60';

export type ContactStatus = 'Lead' | 'Active' | 'Customer' | 'Inactive';
export type LeadSource = 'Inbound' | 'Outbound' | 'Referral' | 'Partner' | 'Event' | 'Website' | 'Cold Call';
export type ContactSeniority = 'C-Level' | 'VP' | 'Director' | 'Manager' | 'Individual Contributor';
export type BuyingRole =
  | 'Decision Maker'
  | 'Economic Buyer'
  | 'Champion'
  | 'Technical Evaluator'
  | 'Procurement'
  | 'Influencer'
  | 'End User';
export type LifecycleStage = 'Subscriber' | 'Lead' | 'MQL' | 'SQL' | 'Opportunity' | 'Customer' | 'Evangelist';
export type PreferredChannel = 'Email' | 'Phone' | 'LinkedIn' | 'Video Call' | 'Slack';

export type DealStage = 'lead' | 'qualified' | 'proposal' | 'negotiation' | 'closed_won' | 'closed_lost';
export type DealType = 'New Business' | 'Expansion' | 'Renewal' | 'Professional Services' | 'Pilot';
export type ForecastCategory = 'Commit' | 'Best Case' | 'Pipeline' | 'Omitted' | 'Closed';
export type PriorityLevel = 'low' | 'medium' | 'high';

export type ActivityType = 'call' | 'email' | 'meeting' | 'task' | 'note';
export type ActivityStatus = 'open' | 'completed';
export type ActivityDirection = 'Outbound' | 'Inbound' | 'Internal';
export type ActivityOutcome =
  | 'Pending'
  | 'Completed'
  | 'Connected'
  | 'Left Voicemail'
  | 'No Answer'
  | 'Rescheduled'
  | 'Follow-Up Required';

export type ProductCategory =
  | 'Platform License'
  | 'Add-On Module'
  | 'Implementation'
  | 'Support Tier'
  | 'Training'
  | 'Hardware'
  | 'Raw Material'
  | 'Semi-Finished'
  | 'Finished Goods';
export type ProductItemType = 'Finished Goods' | 'Raw Material' | 'Semi-Finished' | 'Service';
export type BillingCycle = 'Monthly' | 'Quarterly' | 'Annual' | 'One-Time';

export type QuoteStatus = 'Draft' | 'In Review' | 'Sent' | 'Accepted' | 'Declined' | 'Expired';

export type TicketCategory =
  | 'Technical Issue'
  | 'Onboarding'
  | 'Billing'
  | 'Security & Compliance'
  | 'Feature Request'
  | 'Account Escalation';
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TicketStatus = 'Open' | 'In Progress' | 'Waiting on Customer' | 'Resolved' | 'Closed';
export type TicketChannel = 'Email' | 'Portal' | 'Phone' | 'Slack' | 'CSM Escalation';

// ============================================================================
// RBAC Roles, Modules & Permissions (Coreenact ERP Manual Section 2)
// ============================================================================

export type UserRole =
  | 'Super Admin'
  | 'Sales Manager'
  | 'Sales Executive'
  | 'Purchase User'
  | 'Store Executive'
  | 'Production Planner'
  | 'Quality Inspector'
  | 'Finance User'
  | 'Support Manager'
  | 'Management Viewer';

export type UserStatus = 'Active' | 'Inactive';

export type RbacModuleKey =
  | 'dashboard'
  | 'masters'
  | 'crm'
  | 'commercial'
  | 'procurement'
  | 'inventory'
  | 'manufacturing'
  | 'finance'
  | 'support'
  | 'analytics'
  | 'admin';

export interface ModulePermission {
  view: boolean;
  manage: boolean;
}

export type PermissionMap = Record<RbacModuleKey, ModulePermission>;

export interface RbacModuleDef {
  key: RbacModuleKey;
  label: string;
  group: string;
  description: string;
}

export const RBAC_MODULES: RbacModuleDef[] = [
  { key: 'dashboard', label: 'Dashboard & Activities', group: 'Workspace', description: 'Executive overview, KPIs, and daily tasks' },
  { key: 'masters', label: 'Master Data Control', group: 'Master Data', description: 'Branches, departments, suppliers, warehouses, BOMs, COA, SLAs' },
  { key: 'crm', label: 'Sales & CRM', group: 'Sales & CRM', description: 'Pipeline deals, contacts, and customer accounts' },
  { key: 'commercial', label: 'Products & Quotes', group: 'Commercial', description: 'Pricebook SKUs, HSN/SAC, and commercial proposals' },
  { key: 'procurement', label: 'Suppliers & Procurement', group: 'Supply Chain', description: 'Vendor master, GST/TDS terms, and purchasing controls' },
  { key: 'inventory', label: 'Warehouses & Locations', group: 'Supply Chain', description: 'Warehouse hierarchy, zones/aisles/bins, and costing' },
  { key: 'manufacturing', label: 'Work Centres & BOMs', group: 'Manufacturing', description: 'Shop-floor work centres, conversion rates, and BOM approvals' },
  { key: 'finance', label: 'Chart of Accounts & Tax', group: 'Finance', description: 'Ledger groups, GST/TDS/TCS classifications, opening balances' },
  { key: 'support', label: 'Support & AMC', group: 'Service', description: 'Support cases, SLA policies, and escalations' },
  { key: 'analytics', label: 'Reports & Audit Trail', group: 'Governance', description: 'Forecasting analytics and cross-module audit history' },
  { key: 'admin', label: 'Users & Permissions', group: 'Super Admin', description: 'User provisioning, role templates, and RBAC matrix' },
];

export const USER_ROLES: { role: UserRole; responsibility: string; keyAccess: string }[] = [
  { role: 'Super Admin', responsibility: 'Configuration, users, emergency administration', keyAccess: 'All modules and permissions' },
  { role: 'Sales Manager', responsibility: 'Pipeline, pricing, approvals, forecast', keyAccess: 'CRM, products, proposals, analytics, masters view' },
  { role: 'Sales Executive', responsibility: 'Lead-to-proposal execution', keyAccess: 'CRM, activities, proposals, products view' },
  { role: 'Purchase User', responsibility: 'PR/RFQ/PO/GRN/vendor bills', keyAccess: 'Suppliers, products, warehouse view' },
  { role: 'Store Executive', responsibility: 'Receipt, location control, issue/return', keyAccess: 'Warehouses/bins, products view, procurement view' },
  { role: 'Production Planner', responsibility: 'BOM, demand plan, production orders', keyAccess: 'Work centres & BOMs manage, warehouse/procurement view' },
  { role: 'Quality Inspector', responsibility: 'Production inspection decisions', keyAccess: 'Manufacturing/quality manage, inventory view' },
  { role: 'Finance User', responsibility: 'Invoices, vouchers, tax and reporting', keyAccess: 'Chart of Accounts, proposals, procurement, analytics' },
  { role: 'Support Manager', responsibility: 'AMC, SLA, assignment and closure', keyAccess: 'Support & SLA manage, customer/contact view' },
  { role: 'Management Viewer', responsibility: 'Dashboards and reports', keyAccess: 'View-only access across modules' },
];

export function getDefaultPermissionsForRole(role: UserRole): PermissionMap {
  const none = (): ModulePermission => ({ view: false, manage: false });
  const viewOnly = (): ModulePermission => ({ view: true, manage: false });
  const full = (): ModulePermission => ({ view: true, manage: true });

  const base: PermissionMap = {
    dashboard: viewOnly(),
    masters: none(),
    crm: none(),
    commercial: none(),
    procurement: none(),
    inventory: none(),
    manufacturing: none(),
    finance: none(),
    support: none(),
    analytics: none(),
    admin: none(),
  };

  switch (role) {
    case 'Super Admin':
      return {
        dashboard: full(),
        masters: full(),
        crm: full(),
        commercial: full(),
        procurement: full(),
        inventory: full(),
        manufacturing: full(),
        finance: full(),
        support: full(),
        analytics: full(),
        admin: full(),
      };
    case 'Sales Manager':
      return {
        ...base,
        dashboard: full(),
        masters: viewOnly(),
        crm: full(),
        commercial: full(),
        support: viewOnly(),
        analytics: full(),
      };
    case 'Sales Executive':
      return {
        ...base,
        dashboard: full(),
        crm: full(),
        commercial: full(),
        support: viewOnly(),
      };
    case 'Purchase User':
      return {
        ...base,
        dashboard: viewOnly(),
        masters: full(),
        commercial: viewOnly(),
        procurement: full(),
        inventory: viewOnly(),
      };
    case 'Store Executive':
      return {
        ...base,
        dashboard: viewOnly(),
        masters: full(),
        commercial: viewOnly(),
        procurement: viewOnly(),
        inventory: full(),
      };
    case 'Production Planner':
      return {
        ...base,
        dashboard: viewOnly(),
        masters: full(),
        commercial: viewOnly(),
        procurement: viewOnly(),
        inventory: viewOnly(),
        manufacturing: full(),
      };
    case 'Quality Inspector':
      return {
        ...base,
        dashboard: viewOnly(),
        masters: viewOnly(),
        inventory: viewOnly(),
        manufacturing: full(),
      };
    case 'Finance User':
      return {
        ...base,
        dashboard: viewOnly(),
        masters: full(),
        crm: viewOnly(),
        commercial: viewOnly(),
        procurement: viewOnly(),
        finance: full(),
        analytics: viewOnly(),
      };
    case 'Support Manager':
      return {
        ...base,
        dashboard: full(),
        masters: viewOnly(),
        crm: viewOnly(),
        support: full(),
        analytics: viewOnly(),
      };
    case 'Management Viewer':
      return {
        dashboard: viewOnly(),
        masters: viewOnly(),
        crm: viewOnly(),
        commercial: viewOnly(),
        procurement: viewOnly(),
        inventory: viewOnly(),
        manufacturing: viewOnly(),
        finance: viewOnly(),
        support: viewOnly(),
        analytics: viewOnly(),
        admin: none(),
      };
  }
}

export function normalizePermissions(raw: unknown, role: UserRole): PermissionMap {
  const defaults = getDefaultPermissionsForRole(role);
  if (role === 'Super Admin') return defaults;
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;
  const out = { ...defaults };
  for (const mod of RBAC_MODULES) {
    const entry = obj[mod.key];
    if (entry && typeof entry === 'object') {
      const rec = entry as Record<string, unknown>;
      const manage = Boolean(rec['manage']);
      const view = manage ? true : Boolean(rec['view']);
      out[mod.key] = { view, manage };
    }
  }
  return out;
}

export function hasModulePermission(
  user: Pick<UserProfile, 'role' | 'permissions'> | null | undefined,
  moduleKey: RbacModuleKey,
  level: 'view' | 'manage' = 'view'
): boolean {
  if (!user) return false;
  if (user.role === 'Super Admin') return true;
  const perm = user.permissions?.[moduleKey];
  if (!perm) return false;
  return level === 'manage' ? perm.manage : perm.view || perm.manage;
}

// ============================================================================
// Master Data Entities (Coreenact ERP Manual Section 3)
// ============================================================================

export type MasterStatus = 'Active' | 'Inactive';
export type SupplierCategory = 'Raw Material' | 'Component' | 'Packaging' | 'Service' | 'Logistics' | 'IT & Cloud';
export type WarehouseType = 'Main Store' | 'Raw Material' | 'Finished Goods' | 'Quarantine' | 'Dispatch';
export type CostingMethod = 'Weighted Average' | 'FIFO' | 'Standard Cost';
export type BomApprovalStatus = 'Draft' | 'Approved' | 'Obsolete';
export type BomIssueMethod = 'Manual' | 'Backflush';
export type AccountGroup = 'Assets' | 'Liabilities' | 'Equity' | 'Revenue' | 'Direct Expense' | 'Indirect Expense';
export type ReportingSection = 'Balance Sheet' | 'Profit & Loss';
export type TaxClassification = 'None' | 'Output GST' | 'Input GST' | 'TDS' | 'TCS';
export type BalanceType = 'Dr' | 'Cr';
export type SlaCoverageWindow = '24x7' | 'Business Hours (9-6)' | 'Extended (7-10)';

export interface MasterBranch {
  id: string;
  ownerId: string;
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
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface MasterDepartment {
  id: string;
  ownerId: string;
  code: string;
  name: string;
  branchName: string;
  costCenterCode: string;
  departmentHead: string;
  reportingContext: string;
  approvalLimit: number;
  status: MasterStatus;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface MasterSupplier {
  id: string;
  ownerId: string;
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
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface MasterWarehouse {
  id: string;
  ownerId: string;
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
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface MasterWorkCentre {
  id: string;
  ownerId: string;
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
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface BomComponent {
  id: string;
  itemCode: string;
  itemName: string;
  quantity: number;
  uom: string;
  scrapPct: number;
  issueMethod: BomIssueMethod;
}

export interface MasterBom {
  id: string;
  ownerId: string;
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
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface MasterAccount {
  id: string;
  ownerId: string;
  ledgerCode: string;
  accountName: string;
  accountGroup: AccountGroup;
  reportingSection: ReportingSection;
  subType: string;
  taxClassification: TaxClassification;
  openingBalance: number;
  balanceType: BalanceType;
  status: MasterStatus;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface MasterSlaPolicy {
  id: string;
  ownerId: string;
  code: string;
  name: string;
  priorityScope: TicketPriority | 'all';
  firstResponseHours: number;
  resolutionHours: number;
  allottedAmcHours: number;
  escalationOwner: string;
  coverageWindow: SlaCoverageWindow;
  status: MasterStatus;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface AuditLogEntry {
  id: string;
  ownerId: string;
  actorName: string;
  actorEmail: string;
  actorRole: string;
  module: string;
  entityType: string;
  recordLabel: string;
  action: string;
  details: string;
  createdAt: string;
}

export interface ManagedUser {
  id: string;
  displayName: string;
  email: string;
  role: UserRole;
  department: string;
  status: UserStatus;
  currency: CurrencyCode;
  permissions: PermissionMap;
  isPrimaryAdmin: boolean;
  createdAt?: string | null;
}

export type MasterEntityKey =
  | 'branches'
  | 'departments'
  | 'suppliers'
  | 'warehouses'
  | 'workCentres'
  | 'boms'
  | 'accounts'
  | 'slaPolicies';

export type NavSection =
  | 'overview'
  | 'masters'
  | 'pipeline'
  | 'contacts'
  | 'companies'
  | 'activities'
  | 'quotes'
  | 'products'
  | 'tickets'
  | 'analytics'
  | 'audit'
  | 'users';

export const SCHEMA_LIMITS = {
  idMax: 128,
  displayNameMax: 120,
  emailMax: 254,
  companyNameMax: 120,
  industryMax: 80,
  websiteMax: 240,
  domainMax: 120,
  locationMax: 120,
  addressMax: 200,
  cityMax: 80,
  stateMax: 80,
  countryMax: 80,
  postalMax: 30,
  taxIdMax: 40,
  ownerNameMax: 100,
  notesMax: 3000,
  firstNameMax: 80,
  lastNameMax: 80,
  phoneMax: 40,
  jobTitleMax: 100,
  departmentMax: 80,
  timezoneMax: 60,
  reportsToMax: 100,
  tagsMaxCount: 10,
  tagItemMaxLength: 32,
  dealTitleMax: 140,
  contactNameMax: 160,
  dealValueMax: 1000000000,
  annualRevenueMax: 1000000000000,
  employeeCountMax: 5000000,
  nextStepMax: 240,
  competitorMax: 120,
  lossReasonMax: 240,
  meddpiccMax: 1200,
  activitySubjectMax: 160,
  attendeesMax: 300,
  locationLinkMax: 240,
  dateMax: 20,
  timeMax: 10,
  skuMax: 48,
  productNameMax: 140,
  unitLabelMax: 60,
  quoteNumberMax: 40,
  quoteTitleMax: 160,
  quoteLineItemsMax: 30,
  ticketNumberMax: 40,
  ticketSubjectMax: 180,
  codeMax: 48,
} as const;

export const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const DATE_REGEX = /^(|\d{4}-\d{2}-\d{2})$/;
export const TIME_REGEX = /^(|\d{2}:\d{2})$/;

export interface UserProfile {
  id: string;
  displayName: string;
  email: string;
  role: UserRole;
  department: string;
  status: UserStatus;
  currency: CurrencyCode;
  exchangeRates?: ExchangeRateMap;
  permissions: PermissionMap;
  seededSampleData: boolean;
}

export interface Company {
  id: string;
  ownerId: string;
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
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface Contact {
  id: string;
  ownerId: string;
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
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface Deal {
  id: string;
  ownerId: string;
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
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface Activity {
  id: string;
  ownerId: string;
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
  completedAt: string;
  contactId: string;
  contactName: string;
  dealId: string;
  dealTitle: string;
  companyId: string;
  companyName: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface Product {
  id: string;
  ownerId: string;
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
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface QuoteLineItem {
  id: string;
  productId: string;
  sku: string;
  name: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  total: number;
}

export interface Quote {
  id: string;
  ownerId: string;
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
  subtotal: number;
  discountTotal: number;
  taxRate: number;
  taxAmount: number;
  grandTotal: number;
  termsAndConditions: string;
  notes: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface SupportTicket {
  id: string;
  ownerId: string;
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
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface StageConfig {
  id: DealStage;
  label: string;
  shortLabel: string;
  defaultProbability: number;
  defaultForecast: ForecastCategory;
  isTerminal: boolean;
  accentClass: string;
}

export const DEAL_STAGES: StageConfig[] = [
  { id: 'lead', label: 'Lead', shortLabel: 'Lead', defaultProbability: 15, defaultForecast: 'Pipeline', isTerminal: false, accentClass: 'text-slate-600' },
  { id: 'qualified', label: 'Qualified', shortLabel: 'Qualified', defaultProbability: 35, defaultForecast: 'Pipeline', isTerminal: false, accentClass: 'text-blue-700' },
  { id: 'proposal', label: 'Proposal', shortLabel: 'Proposal', defaultProbability: 60, defaultForecast: 'Best Case', isTerminal: false, accentClass: 'text-amber-700' },
  { id: 'negotiation', label: 'Negotiation', shortLabel: 'Negotiation', defaultProbability: 80, defaultForecast: 'Commit', isTerminal: false, accentClass: 'text-amber-800' },
  { id: 'closed_won', label: 'Closed Won', shortLabel: 'Won', defaultProbability: 100, defaultForecast: 'Closed', isTerminal: true, accentClass: 'text-emerald-700' },
  { id: 'closed_lost', label: 'Closed Lost', shortLabel: 'Lost', defaultProbability: 0, defaultForecast: 'Omitted', isTerminal: true, accentClass: 'text-red-700' },
];

export const STAGE_MAP: Record<DealStage, StageConfig> = DEAL_STAGES.reduce(
  (acc, stage) => {
    acc[stage.id] = stage;
    return acc;
  },
  {} as Record<DealStage, StageConfig>
);

export const COMPANY_SIZES: CompanySize[] = ['1-10', '11-50', '51-200', '201-1000', '1000+'];
export const COMPANY_STATUSES: CompanyStatus[] = ['Prospect', 'Customer', 'Partner', 'Churned'];
export const ACCOUNT_TIERS: AccountTier[] = ['Strategic', 'Enterprise', 'Mid-Market', 'SMB'];
export const ACCOUNT_HEALTH_LEVELS: AccountHealth[] = ['Healthy', 'Expanding', 'Needs Attention', 'At Risk'];
export const BILLING_TERMS: BillingTerms[] = ['Prepaid', 'Net 15', 'Net 30', 'Net 45', 'Net 60'];

export const CONTACT_STATUSES: ContactStatus[] = ['Lead', 'Active', 'Customer', 'Inactive'];
export const LEAD_SOURCES: LeadSource[] = ['Inbound', 'Outbound', 'Referral', 'Partner', 'Event', 'Website', 'Cold Call'];
export const CONTACT_SENIORITIES: ContactSeniority[] = ['C-Level', 'VP', 'Director', 'Manager', 'Individual Contributor'];
export const BUYING_ROLES: BuyingRole[] = [
  'Decision Maker',
  'Economic Buyer',
  'Champion',
  'Technical Evaluator',
  'Procurement',
  'Influencer',
  'End User',
];
export const LIFECYCLE_STAGES: LifecycleStage[] = [
  'Subscriber',
  'Lead',
  'MQL',
  'SQL',
  'Opportunity',
  'Customer',
  'Evangelist',
];
export const PREFERRED_CHANNELS: PreferredChannel[] = ['Email', 'Phone', 'LinkedIn', 'Video Call', 'Slack'];

export const DEAL_TYPES: DealType[] = ['New Business', 'Expansion', 'Renewal', 'Professional Services', 'Pilot'];
export const FORECAST_CATEGORIES: ForecastCategory[] = ['Commit', 'Best Case', 'Pipeline', 'Omitted', 'Closed'];
export const PRIORITY_LEVELS: PriorityLevel[] = ['low', 'medium', 'high'];

export const ACTIVITY_TYPES: ActivityType[] = ['task', 'call', 'email', 'meeting', 'note'];
export const ACTIVITY_DIRECTIONS: ActivityDirection[] = ['Outbound', 'Inbound', 'Internal'];
export const ACTIVITY_OUTCOMES: ActivityOutcome[] = [
  'Pending',
  'Completed',
  'Connected',
  'Left Voicemail',
  'No Answer',
  'Rescheduled',
  'Follow-Up Required',
];

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Platform License',
  'Add-On Module',
  'Implementation',
  'Support Tier',
  'Training',
  'Hardware',
  'Raw Material',
  'Semi-Finished',
  'Finished Goods',
];
export const PRODUCT_ITEM_TYPES: ProductItemType[] = ['Finished Goods', 'Raw Material', 'Semi-Finished', 'Service'];
export const BILLING_CYCLES: BillingCycle[] = ['Monthly', 'Quarterly', 'Annual', 'One-Time'];

export const QUOTE_STATUSES: QuoteStatus[] = ['Draft', 'In Review', 'Sent', 'Accepted', 'Declined', 'Expired'];

export const TICKET_CATEGORIES: TicketCategory[] = [
  'Technical Issue',
  'Onboarding',
  'Billing',
  'Security & Compliance',
  'Feature Request',
  'Account Escalation',
];
export const TICKET_PRIORITIES: TicketPriority[] = ['low', 'medium', 'high', 'urgent'];
export const TICKET_STATUSES: TicketStatus[] = ['Open', 'In Progress', 'Waiting on Customer', 'Resolved', 'Closed'];
export const TICKET_CHANNELS: TicketChannel[] = ['Email', 'Portal', 'Phone', 'Slack', 'CSM Escalation'];

export const SUPPLIER_CATEGORIES: SupplierCategory[] = [
  'Raw Material',
  'Component',
  'Packaging',
  'Service',
  'Logistics',
  'IT & Cloud',
];
export const TDS_SECTIONS = ['Exempt', '194C (Contractors)', '194J (Professional)', '194Q (Goods)', '194H (Commission)', '194I (Rent)'] as const;
export const WAREHOUSE_TYPES: WarehouseType[] = ['Main Store', 'Raw Material', 'Finished Goods', 'Quarantine', 'Dispatch'];
export const COSTING_METHODS: CostingMethod[] = ['Weighted Average', 'FIFO', 'Standard Cost'];
export const BOM_APPROVAL_STATUSES: BomApprovalStatus[] = ['Draft', 'Approved', 'Obsolete'];
export const BOM_ISSUE_METHODS: BomIssueMethod[] = ['Manual', 'Backflush'];
export const ACCOUNT_GROUPS: AccountGroup[] = ['Assets', 'Liabilities', 'Equity', 'Revenue', 'Direct Expense', 'Indirect Expense'];
export const REPORTING_SECTIONS: ReportingSection[] = ['Balance Sheet', 'Profit & Loss'];
export const TAX_CLASSIFICATIONS: TaxClassification[] = ['None', 'Output GST', 'Input GST', 'TDS', 'TCS'];
export const SLA_COVERAGE_WINDOWS: SlaCoverageWindow[] = ['24x7', 'Business Hours (9-6)', 'Extended (7-10)'];

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = 'USD',
  compact = false,
  options?: { alreadyConverted?: boolean; rates?: ExchangeRateMap; decimals?: number }
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const converted = options?.alreadyConverted
    ? safe
    : fromBaseCurrency(safe, currency, options?.rates ?? activeExchangeRates);
  const meta = CURRENCY_META_MAP[currency] ?? CURRENCY_META_MAP.USD;
  try {
    const useCompact = compact && Math.abs(converted) >= 100000;
    return new Intl.NumberFormat(meta.locale, {
      style: 'currency',
      currency: meta.code,
      notation: useCompact ? 'compact' : 'standard',
      maximumFractionDigits: options?.decimals !== undefined ? options.decimals : useCompact ? 1 : 0,
    }).format(converted);
  } catch {
    return `${meta.symbol}${Math.round(converted).toLocaleString(meta.locale)}`;
  }
}

export function formatDateShort(dateStr: string): string {
  if (!dateStr) return '—';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function getDueDateState(dateStr: string, status: string): 'overdue' | 'today' | 'upcoming' | 'none' {
  if (!dateStr || status === 'completed' || status === 'Resolved' || status === 'Closed') return 'none';
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  const todayStr = `${yyyy}-${mm}-${dd}`;
  if (dateStr < todayStr) return 'overdue';
  if (dateStr === todayStr) return 'today';
  return 'upcoming';
}

export function getBantScore(deal: Pick<Deal, 'budgetConfirmed' | 'authorityConfirmed' | 'needConfirmed' | 'timelineConfirmed'>): number {
  return (
    (deal.budgetConfirmed ? 1 : 0) +
    (deal.authorityConfirmed ? 1 : 0) +
    (deal.needConfirmed ? 1 : 0) +
    (deal.timelineConfirmed ? 1 : 0)
  );
}

export function computeQuoteTotals(lineItems: QuoteLineItem[], taxRate: number) {
  let subtotal = 0;
  let discountTotal = 0;
  for (const item of lineItems) {
    const gross = item.quantity * item.unitPrice;
    const disc = gross * (Math.min(100, Math.max(0, item.discountPercent)) / 100);
    subtotal += gross;
    discountTotal += disc;
  }
  const netBeforeTax = Math.max(0, subtotal - discountTotal);
  const safeTaxRate = Math.min(100, Math.max(0, Number.isFinite(taxRate) ? taxRate : 0));
  const taxAmount = (netBeforeTax * safeTaxRate) / 100;
  const grandTotal = netBeforeTax + taxAmount;
  return {
    subtotal: Math.round(subtotal * 100) / 100,
    discountTotal: Math.round(discountTotal * 100) / 100,
    taxAmount: Math.round(taxAmount * 100) / 100,
    grandTotal: Math.round(grandTotal * 100) / 100,
  };
}

export function getInitials(firstName: string, lastName?: string): string {
  const f = (firstName || '').trim();
  const l = (lastName || '').trim();
  if (f && l) return `${f[0]}${l[0]}`.toUpperCase();
  const parts = f.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return f.slice(0, 2).toUpperCase() || 'MC';
}

export function toSafeHttpUrl(raw: string | undefined | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return '';
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}
