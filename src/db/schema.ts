import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type { BomComponent, ExchangeRateMap, PermissionMap, QuoteLineItem } from '../types/crm.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(),
  email: text('email').notNull().unique(),
  displayName: text('display_name').notNull(),
  passwordHash: text('password_hash').notNull().default(''),
  role: text('role').notNull().default('Super Admin'),
  department: text('department').notNull().default('Executive & Admin'),
  status: text('status').notNull().default('Active'),
  workspaceOwnerId: integer('workspace_owner_id'),
  permissions: jsonb('permissions').$type<PermissionMap>(),
  currency: text('currency').notNull().default('USD'),
  exchangeRates: jsonb('exchange_rates').$type<ExchangeRateMap>(),
  seededSampleData: boolean('seeded_sample_data').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const sessions = pgTable('sessions', {
  id: serial('id').primaryKey(),
  tokenHash: text('token_hash').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const companies = pgTable('companies', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  industry: text('industry').notNull(),
  website: text('website').notNull().default(''),
  domain: text('domain').notNull().default(''),
  phone: text('phone').notNull().default(''),
  linkedinUrl: text('linkedin_url').notNull().default(''),
  size: text('size').notNull().default('11-50'),
  employeeCount: integer('employee_count').notNull().default(0),
  foundedYear: integer('founded_year'),
  accountTier: text('account_tier').notNull().default('Mid-Market'),
  annualRevenue: doublePrecision('annual_revenue').notNull().default(0),
  mrr: doublePrecision('mrr').notNull().default(0),
  arr: doublePrecision('arr').notNull().default(0),
  billingTerms: text('billing_terms').notNull().default('Net 30'),
  taxId: text('tax_id').notNull().default(''),
  accountOwner: text('account_owner').notNull().default(''),
  healthStatus: text('health_status').notNull().default('Healthy'),
  renewalDate: text('renewal_date').notNull().default(''),
  location: text('location').notNull().default(''),
  streetAddress: text('street_address').notNull().default(''),
  city: text('city').notNull().default(''),
  stateRegion: text('state_region').notNull().default(''),
  country: text('country').notNull().default(''),
  postalCode: text('postal_code').notNull().default(''),
  status: text('status').notNull().default('Prospect'),
  tags: jsonb('tags').$type<string[]>().notNull().default([]),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const contacts = pgTable('contacts', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  companyId: integer('company_id').references(() => companies.id, { onDelete: 'set null' }),
  companyName: text('company_name').notNull().default(''),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull().default(''),
  mobilePhone: text('mobile_phone').notNull().default(''),
  jobTitle: text('job_title').notNull().default(''),
  department: text('department').notNull().default(''),
  seniority: text('seniority').notNull().default('Manager'),
  buyingRole: text('buying_role').notNull().default('Influencer'),
  lifecycleStage: text('lifecycle_stage').notNull().default('Lead'),
  leadScore: integer('lead_score').notNull().default(50),
  linkedinUrl: text('linkedin_url').notNull().default(''),
  location: text('location').notNull().default(''),
  timezone: text('timezone').notNull().default(''),
  preferredChannel: text('preferred_channel').notNull().default('Email'),
  doNotContact: boolean('do_not_contact').notNull().default(false),
  lastContactedAt: text('last_contacted_at').notNull().default(''),
  reportsTo: text('reports_to').notNull().default(''),
  status: text('status').notNull().default('Lead'),
  leadSource: text('lead_source').notNull().default('Inbound'),
  tags: jsonb('tags').$type<string[]>().notNull().default([]),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const deals = pgTable('deals', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  companyId: integer('company_id').references(() => companies.id, { onDelete: 'set null' }),
  companyName: text('company_name').notNull().default(''),
  contactId: integer('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
  contactName: text('contact_name').notNull().default(''),
  value: doublePrecision('value').notNull().default(0),
  recurringValue: doublePrecision('recurring_value').notNull().default(0),
  oneTimeValue: doublePrecision('one_time_value').notNull().default(0),
  discountPercent: doublePrecision('discount_percent').notNull().default(0),
  contractTermMonths: integer('contract_term_months').notNull().default(12),
  stage: text('stage').notNull().default('lead'),
  dealType: text('deal_type').notNull().default('New Business'),
  forecastCategory: text('forecast_category').notNull().default('Pipeline'),
  leadSource: text('lead_source').notNull().default('Inbound'),
  probability: integer('probability').notNull().default(15),
  expectedCloseDate: text('expected_close_date').notNull().default(''),
  priority: text('priority').notNull().default('medium'),
  nextStep: text('next_step').notNull().default(''),
  nextStepDate: text('next_step_date').notNull().default(''),
  competitor: text('competitor').notNull().default(''),
  lossReason: text('loss_reason').notNull().default(''),
  decisionCriteria: text('decision_criteria').notNull().default(''),
  painPoints: text('pain_points').notNull().default(''),
  championName: text('champion_name').notNull().default(''),
  budgetConfirmed: boolean('budget_confirmed').notNull().default(false),
  authorityConfirmed: boolean('authority_confirmed').notNull().default(false),
  needConfirmed: boolean('need_confirmed').notNull().default(false),
  timelineConfirmed: boolean('timeline_confirmed').notNull().default(false),
  tags: jsonb('tags').$type<string[]>().notNull().default([]),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const activities = pgTable('activities', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  type: text('type').notNull().default('task'),
  subject: text('subject').notNull(),
  description: text('description').notNull().default(''),
  status: text('status').notNull().default('open'),
  priority: text('priority').notNull().default('medium'),
  dueDate: text('due_date').notNull().default(''),
  dueTime: text('due_time').notNull().default(''),
  durationMinutes: integer('duration_minutes').notNull().default(30),
  direction: text('direction').notNull().default('Outbound'),
  outcome: text('outcome').notNull().default('Pending'),
  locationOrLink: text('location_or_link').notNull().default(''),
  attendees: text('attendees').notNull().default(''),
  followUpDate: text('follow_up_date').notNull().default(''),
  completedAt: text('completed_at').notNull().default(''),
  contactId: integer('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
  contactName: text('contact_name').notNull().default(''),
  dealId: integer('deal_id').references(() => deals.id, { onDelete: 'set null' }),
  dealTitle: text('deal_title').notNull().default(''),
  companyId: integer('company_id').references(() => companies.id, { onDelete: 'set null' }),
  companyName: text('company_name').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  sku: text('sku').notNull(),
  name: text('name').notNull(),
  category: text('category').notNull().default('Platform License'),
  itemType: text('item_type').notNull().default('Service'),
  hsnSac: text('hsn_sac').notNull().default(''),
  uom: text('uom').notNull().default('Nos'),
  taxRate: doublePrecision('tax_rate').notNull().default(18),
  billingCycle: text('billing_cycle').notNull().default('Annual'),
  unitPrice: doublePrecision('unit_price').notNull().default(0),
  unitCost: doublePrecision('unit_cost').notNull().default(0),
  unitLabel: text('unit_label').notNull().default('per seat / yr'),
  active: boolean('active').notNull().default(true),
  taxable: boolean('taxable').notNull().default(true),
  description: text('description').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const quotes = pgTable('quotes', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  quoteNumber: text('quote_number').notNull(),
  title: text('title').notNull(),
  status: text('status').notNull().default('Draft'),
  dealId: integer('deal_id').references(() => deals.id, { onDelete: 'set null' }),
  dealTitle: text('deal_title').notNull().default(''),
  companyId: integer('company_id').references(() => companies.id, { onDelete: 'set null' }),
  companyName: text('company_name').notNull().default(''),
  contactId: integer('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
  contactName: text('contact_name').notNull().default(''),
  validUntil: text('valid_until').notNull().default(''),
  paymentTerms: text('payment_terms').notNull().default('Net 30'),
  billingFrequency: text('billing_frequency').notNull().default('Annual'),
  contractTermMonths: integer('contract_term_months').notNull().default(12),
  lineItems: jsonb('line_items').$type<QuoteLineItem[]>().notNull().default([]),
  subtotal: doublePrecision('subtotal').notNull().default(0),
  discountTotal: doublePrecision('discount_total').notNull().default(0),
  taxRate: doublePrecision('tax_rate').notNull().default(0),
  taxAmount: doublePrecision('tax_amount').notNull().default(0),
  grandTotal: doublePrecision('grand_total').notNull().default(0),
  termsAndConditions: text('terms_and_conditions').notNull().default(''),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const tickets = pgTable('tickets', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  ticketNumber: text('ticket_number').notNull(),
  subject: text('subject').notNull(),
  description: text('description').notNull().default(''),
  category: text('category').notNull().default('Technical Issue'),
  priority: text('priority').notNull().default('medium'),
  status: text('status').notNull().default('Open'),
  channel: text('channel').notNull().default('Email'),
  slaDueDate: text('sla_due_date').notNull().default(''),
  companyId: integer('company_id').references(() => companies.id, { onDelete: 'set null' }),
  companyName: text('company_name').notNull().default(''),
  contactId: integer('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
  contactName: text('contact_name').notNull().default(''),
  dealId: integer('deal_id').references(() => deals.id, { onDelete: 'set null' }),
  dealTitle: text('deal_title').notNull().default(''),
  assignee: text('assignee').notNull().default(''),
  resolutionNotes: text('resolution_notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ============================================================================
// Master Data Control Centre Tables (Coreenact ERP Manual Section 3)
// ============================================================================

export const masterBranches = pgTable('master_branches', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  code: text('code').notNull(),
  legalName: text('legal_name').notNull(),
  branchName: text('branch_name').notNull(),
  gstin: text('gstin').notNull().default(''),
  pan: text('pan').notNull().default(''),
  state: text('state').notNull().default(''),
  city: text('city').notNull().default(''),
  address: text('address').notNull().default(''),
  phone: text('phone').notNull().default(''),
  email: text('email').notNull().default(''),
  currency: text('currency').notNull().default('USD'),
  fiscalYearStart: text('fiscal_year_start').notNull().default('April'),
  isHeadOffice: boolean('is_head_office').notNull().default(false),
  status: text('status').notNull().default('Active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const masterDepartments = pgTable('master_departments', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  branchName: text('branch_name').notNull().default(''),
  costCenterCode: text('cost_center_code').notNull().default(''),
  departmentHead: text('department_head').notNull().default(''),
  reportingContext: text('reporting_context').notNull().default(''),
  approvalLimit: doublePrecision('approval_limit').notNull().default(0),
  status: text('status').notNull().default('Active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const masterSuppliers = pgTable('master_suppliers', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  category: text('category').notNull().default('Raw Material'),
  gstin: text('gstin').notNull().default(''),
  pan: text('pan').notNull().default(''),
  tdsSection: text('tds_section').notNull().default('Exempt'),
  paymentTerms: text('payment_terms').notNull().default('Net 30'),
  state: text('state').notNull().default(''),
  city: text('city').notNull().default(''),
  address: text('address').notNull().default(''),
  contactPerson: text('contact_person').notNull().default(''),
  email: text('email').notNull().default(''),
  phone: text('phone').notNull().default(''),
  bankDetails: text('bank_details').notNull().default(''),
  status: text('status').notNull().default('Active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const masterWarehouses = pgTable('master_warehouses', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  branchName: text('branch_name').notNull().default(''),
  warehouseType: text('warehouse_type').notNull().default('Main Store'),
  costingMethod: text('costing_method').notNull().default('Weighted Average'),
  capacity: doublePrecision('capacity').notNull().default(0),
  capacityUnit: text('capacity_unit').notNull().default('Pallets'),
  binHierarchy: text('bin_hierarchy').notNull().default(''),
  managerName: text('manager_name').notNull().default(''),
  status: text('status').notNull().default('Active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const masterWorkCentres = pgTable('master_work_centres', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  plant: text('plant').notNull().default(''),
  capacityPerHour: doublePrecision('capacity_per_hour').notNull().default(10),
  efficiencyPct: doublePrecision('efficiency_pct').notNull().default(90),
  labourRate: doublePrecision('labour_rate').notNull().default(0),
  machineRate: doublePrecision('machine_rate').notNull().default(0),
  overheadRate: doublePrecision('overhead_rate').notNull().default(0),
  shiftHours: doublePrecision('shift_hours').notNull().default(8),
  status: text('status').notNull().default('Active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const masterBoms = pgTable('master_boms', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  bomCode: text('bom_code').notNull(),
  finishedItemCode: text('finished_item_code').notNull().default(''),
  finishedItemName: text('finished_item_name').notNull(),
  version: text('version').notNull().default('v1.0'),
  baseQuantity: doublePrecision('base_quantity').notNull().default(1),
  yieldPct: doublePrecision('yield_pct').notNull().default(100),
  effectiveFrom: text('effective_from').notNull().default(''),
  approvalStatus: text('approval_status').notNull().default('Draft'),
  components: jsonb('components').$type<BomComponent[]>().notNull().default([]),
  notes: text('notes').notNull().default(''),
  status: text('status').notNull().default('Active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const masterAccounts = pgTable('master_accounts', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  ledgerCode: text('ledger_code').notNull(),
  accountName: text('account_name').notNull(),
  accountGroup: text('account_group').notNull().default('Assets'),
  reportingSection: text('reporting_section').notNull().default('Balance Sheet'),
  subType: text('sub_type').notNull().default('Current Asset'),
  taxClassification: text('tax_classification').notNull().default('None'),
  openingBalance: doublePrecision('opening_balance').notNull().default(0),
  balanceType: text('balance_type').notNull().default('Dr'),
  status: text('status').notNull().default('Active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const masterSlaPolicies = pgTable('master_sla_policies', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  priorityScope: text('priority_scope').notNull().default('all'),
  firstResponseHours: doublePrecision('first_response_hours').notNull().default(4),
  resolutionHours: doublePrecision('resolution_hours').notNull().default(24),
  allottedAmcHours: doublePrecision('allotted_amc_hours').notNull().default(100),
  escalationOwner: text('escalation_owner').notNull().default(''),
  coverageWindow: text('coverage_window').notNull().default('Business Hours (9-6)'),
  status: text('status').notNull().default('Active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  actorName: text('actor_name').notNull(),
  actorEmail: text('actor_email').notNull(),
  actorRole: text('actor_role').notNull(),
  module: text('module').notNull(),
  entityType: text('entity_type').notNull(),
  recordLabel: text('record_label').notNull(),
  action: text('action').notNull(),
  details: text('details').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  companies: many(companies),
  contacts: many(contacts),
  deals: many(deals),
  activities: many(activities),
  products: many(products),
  quotes: many(quotes),
  tickets: many(tickets),
}));

export const companiesRelations = relations(companies, ({ one, many }) => ({
  owner: one(users, { fields: [companies.ownerId], references: [users.id] }),
  contacts: many(contacts),
  deals: many(deals),
  activities: many(activities),
  quotes: many(quotes),
  tickets: many(tickets),
}));

export const contactsRelations = relations(contacts, ({ one, many }) => ({
  owner: one(users, { fields: [contacts.ownerId], references: [users.id] }),
  company: one(companies, { fields: [contacts.companyId], references: [companies.id] }),
  deals: many(deals),
  activities: many(activities),
  quotes: many(quotes),
  tickets: many(tickets),
}));

export const dealsRelations = relations(deals, ({ one, many }) => ({
  owner: one(users, { fields: [deals.ownerId], references: [users.id] }),
  company: one(companies, { fields: [deals.companyId], references: [companies.id] }),
  contact: one(contacts, { fields: [deals.contactId], references: [contacts.id] }),
  activities: many(activities),
  quotes: many(quotes),
  tickets: many(tickets),
}));

export const activitiesRelations = relations(activities, ({ one }) => ({
  owner: one(users, { fields: [activities.ownerId], references: [users.id] }),
  company: one(companies, { fields: [activities.companyId], references: [companies.id] }),
  contact: one(contacts, { fields: [activities.contactId], references: [contacts.id] }),
  deal: one(deals, { fields: [activities.dealId], references: [deals.id] }),
}));

export const productsRelations = relations(products, ({ one }) => ({
  owner: one(users, { fields: [products.ownerId], references: [users.id] }),
}));

export const quotesRelations = relations(quotes, ({ one }) => ({
  owner: one(users, { fields: [quotes.ownerId], references: [users.id] }),
  company: one(companies, { fields: [quotes.companyId], references: [companies.id] }),
  contact: one(contacts, { fields: [quotes.contactId], references: [contacts.id] }),
  deal: one(deals, { fields: [quotes.dealId], references: [deals.id] }),
}));

export const ticketsRelations = relations(tickets, ({ one }) => ({
  owner: one(users, { fields: [tickets.ownerId], references: [users.id] }),
  company: one(companies, { fields: [tickets.companyId], references: [companies.id] }),
  contact: one(contacts, { fields: [tickets.contactId], references: [contacts.id] }),
  deal: one(deals, { fields: [tickets.dealId], references: [deals.id] }),
}));
