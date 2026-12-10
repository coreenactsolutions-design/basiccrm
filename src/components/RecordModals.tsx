import React, { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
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
  computeQuoteTotals,
  formatCurrency,
  fromBaseCurrency,
  toBaseCurrency,
  type AccountHealth,
  type AccountTier,
  type Activity,
  type ActivityDirection,
  type ActivityOutcome,
  type ActivityType,
  type BillingCycle,
  type BillingTerms,
  type BuyingRole,
  type Company,
  type CompanySize,
  type CompanyStatus,
  type Contact,
  type ContactSeniority,
  type ContactStatus,
  type CurrencyCode,
  type Deal,
  type DealStage,
  type DealType,
  type ForecastCategory,
  type LeadSource,
  type LifecycleStage,
  type PreferredChannel,
  type PriorityLevel,
  type Product,
  type ProductCategory,
  type ProductItemType,
  type Quote,
  type QuoteLineItem,
  type QuoteStatus,
  type SupportTicket,
  type TicketCategory,
  type TicketChannel,
  type TicketPriority,
  type TicketStatus,
} from '../types/crm';
import type {
  ActivityInput,
  CompanyInput,
  ContactInput,
  DealInput,
  ProductInput,
  QuoteInput,
  TicketInput,
} from '../lib/crmService';

export type ModalState =
  | null
  | { kind: 'company'; editing?: Company }
  | { kind: 'contact'; editing?: Contact; defaultCompanyId?: string }
  | { kind: 'deal'; editing?: Deal; defaultStage?: DealStage; defaultCompanyId?: string; defaultContactId?: string }
  | { kind: 'activity'; editing?: Activity; defaultCompanyId?: string; defaultContactId?: string; defaultDealId?: string }
  | { kind: 'product'; editing?: Product }
  | { kind: 'quote'; editing?: Quote; defaultCompanyId?: string; defaultContactId?: string; defaultDealId?: string }
  | { kind: 'ticket'; editing?: SupportTicket; defaultCompanyId?: string; defaultContactId?: string; defaultDealId?: string };

interface RecordModalsProps {
  modal: ModalState;
  companies: Company[];
  contacts: Contact[];
  deals: Deal[];
  products: Product[];
  currency: CurrencyCode;
  onClose: () => void;
  onSaveCompany: (input: CompanyInput, existingId?: string) => Promise<void>;
  onSaveContact: (input: ContactInput, existingId?: string) => Promise<void>;
  onSaveDeal: (input: DealInput, existingId?: string) => Promise<void>;
  onSaveActivity: (input: ActivityInput, existingId?: string) => Promise<void>;
  onSaveProduct: (input: ProductInput, existingId?: string) => Promise<void>;
  onSaveQuote: (input: QuoteInput, existingId?: string) => Promise<void>;
  onSaveTicket: (input: TicketInput, existingId?: string) => Promise<void>;
}

const inputCls =
  'w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10';
const labelCls = 'block text-xs font-medium text-slate-700 mb-1';
const sectionTitleCls = 'text-xs font-semibold text-slate-900 pb-1.5 border-b border-slate-200 mt-2';

export function RecordModals({
  modal,
  companies,
  contacts,
  deals,
  products,
  currency,
  onClose,
  onSaveCompany,
  onSaveContact,
  onSaveDeal,
  onSaveActivity,
  onSaveProduct,
  onSaveQuote,
  onSaveTicket,
}: RecordModalsProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Company state
  const [cName, setCName] = useState('');
  const [cIndustry, setCIndustry] = useState('');
  const [cWebsite, setCWebsite] = useState('');
  const [cDomain, setCDomain] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cLinkedin, setCLinkedin] = useState('');
  const [cSize, setCSize] = useState<CompanySize>('11-50');
  const [cEmployeeCount, setCEmployeeCount] = useState('0');
  const [cFoundedYear, setCFoundedYear] = useState('');
  const [cTier, setCTier] = useState<AccountTier>('Mid-Market');
  const [cRevenue, setCRevenue] = useState('0');
  const [cMrr, setCMrr] = useState('0');
  const [cArr, setCArr] = useState('0');
  const [cBillingTerms, setCBillingTerms] = useState<BillingTerms>('Net 30');
  const [cTaxId, setCTaxId] = useState('');
  const [cOwner, setCOwner] = useState('');
  const [cHealth, setCHealth] = useState<AccountHealth>('Healthy');
  const [cRenewalDate, setCRenewalDate] = useState('');
  const [cStreet, setCStreet] = useState('');
  const [cCity, setCCity] = useState('');
  const [cStateRegion, setCStateRegion] = useState('');
  const [cCountry, setCCountry] = useState('');
  const [cPostal, setCPostal] = useState('');
  const [cStatus, setCStatus] = useState<CompanyStatus>('Prospect');
  const [cTagsRaw, setCTagsRaw] = useState('');
  const [cNotes, setCNotes] = useState('');

  // Contact state
  const [ctFirst, setCtFirst] = useState('');
  const [ctLast, setCtLast] = useState('');
  const [ctEmail, setCtEmail] = useState('');
  const [ctPhone, setCtPhone] = useState('');
  const [ctMobile, setCtMobile] = useState('');
  const [ctTitle, setCtTitle] = useState('');
  const [ctDepartment, setCtDepartment] = useState('');
  const [ctSeniority, setCtSeniority] = useState<ContactSeniority>('Manager');
  const [ctBuyingRole, setCtBuyingRole] = useState<BuyingRole>('Influencer');
  const [ctLifecycle, setCtLifecycle] = useState<LifecycleStage>('Lead');
  const [ctLeadScore, setCtLeadScore] = useState('50');
  const [ctLinkedin, setCtLinkedin] = useState('');
  const [ctLocation, setCtLocation] = useState('');
  const [ctTimezone, setCtTimezone] = useState('');
  const [ctChannel, setCtChannel] = useState<PreferredChannel>('Email');
  const [ctDnc, setCtDnc] = useState(false);
  const [ctLastContacted, setCtLastContacted] = useState('');
  const [ctReportsTo, setCtReportsTo] = useState('');
  const [ctCompanyId, setCtCompanyId] = useState('');
  const [ctStatus, setCtStatus] = useState<ContactStatus>('Lead');
  const [ctSource, setCtSource] = useState<LeadSource>('Inbound');
  const [ctTagsRaw, setCtTagsRaw] = useState('');
  const [ctNotes, setCtNotes] = useState('');

  // Deal state
  const [dTitle, setDTitle] = useState('');
  const [dCompanyId, setDCompanyId] = useState('');
  const [dContactId, setDContactId] = useState('');
  const [dValue, setDValue] = useState('');
  const [dRecurring, setDRecurring] = useState('0');
  const [dOneTime, setDOneTime] = useState('0');
  const [dDiscount, setDDiscount] = useState('0');
  const [dTermMonths, setDTermMonths] = useState('12');
  const [dStage, setDStage] = useState<DealStage>('lead');
  const [dType, setDType] = useState<DealType>('New Business');
  const [dForecast, setDForecast] = useState<ForecastCategory>('Pipeline');
  const [dSource, setDSource] = useState<LeadSource>('Inbound');
  const [dProb, setDProb] = useState('15');
  const [dCloseDate, setDCloseDate] = useState('');
  const [dPriority, setDPriority] = useState<PriorityLevel>('medium');
  const [dNextStep, setDNextStep] = useState('');
  const [dNextStepDate, setDNextStepDate] = useState('');
  const [dCompetitor, setDCompetitor] = useState('');
  const [dLossReason, setDLossReason] = useState('');
  const [dDecisionCriteria, setDDecisionCriteria] = useState('');
  const [dPainPoints, setDPainPoints] = useState('');
  const [dChampion, setDChampion] = useState('');
  const [dBudget, setDBudget] = useState(false);
  const [dAuthority, setDAuthority] = useState(false);
  const [dNeed, setDNeed] = useState(false);
  const [dTimeline, setDTimeline] = useState(false);
  const [dTagsRaw, setDTagsRaw] = useState('');
  const [dNotes, setDNotes] = useState('');

  // Activity state
  const [aType, setAType] = useState<ActivityType>('task');
  const [aSubject, setASubject] = useState('');
  const [aDesc, setADesc] = useState('');
  const [aPriority, setAPriority] = useState<PriorityLevel>('medium');
  const [aDueDate, setADueDate] = useState('');
  const [aDueTime, setADueTime] = useState('10:00');
  const [aDuration, setADuration] = useState('30');
  const [aDirection, setADirection] = useState<ActivityDirection>('Outbound');
  const [aOutcome, setAOutcome] = useState<ActivityOutcome>('Pending');
  const [aLocationLink, setALocationLink] = useState('');
  const [aAttendees, setAAttendees] = useState('');
  const [aFollowUp, setAFollowUp] = useState('');
  const [aCompanyId, setACompanyId] = useState('');
  const [aContactId, setAContactId] = useState('');
  const [aDealId, setADealId] = useState('');

  // Product state
  const [pSku, setPSku] = useState('');
  const [pName, setPName] = useState('');
  const [pCategory, setPCategory] = useState<ProductCategory>('Platform License');
  const [pItemType, setPItemType] = useState<ProductItemType>('Service');
  const [pHsnSac, setPHsnSac] = useState('');
  const [pUom, setPUom] = useState('Nos');
  const [pTaxRate, setPTaxRate] = useState('18');
  const [pCycle, setPCycle] = useState<BillingCycle>('Annual');
  const [pPrice, setPPrice] = useState('1200');
  const [pCost, setPCost] = useState('200');
  const [pUnitLabel, setPUnitLabel] = useState('per seat / yr');
  const [pActive, setPActive] = useState(true);
  const [pTaxable, setPTaxable] = useState(true);
  const [pDesc, setPDesc] = useState('');

  // Quote state
  const [qNumber, setQNumber] = useState('');
  const [qTitle, setQTitle] = useState('');
  const [qStatus, setQStatus] = useState<QuoteStatus>('Draft');
  const [qDealId, setQDealId] = useState('');
  const [qCompanyId, setQCompanyId] = useState('');
  const [qContactId, setQContactId] = useState('');
  const [qValidUntil, setQValidUntil] = useState('');
  const [qPayTerms, setQPayTerms] = useState<BillingTerms>('Net 30');
  const [qBillingFreq, setQBillingFreq] = useState<BillingCycle>('Annual');
  const [qTermMonths, setQTermMonths] = useState('12');
  const [qTaxRate, setQTaxRate] = useState('0');
  const [qLineItems, setQLineItems] = useState<QuoteLineItem[]>([]);
  const [qTerms, setQTerms] = useState('');
  const [qNotes, setQNotes] = useState('');

  // Ticket state
  const [tNumber, setTNumber] = useState('');
  const [tSubject, setTSubject] = useState('');
  const [tDesc, setTDesc] = useState('');
  const [tCategory, setTCategory] = useState<TicketCategory>('Technical Issue');
  const [tPriority, setTPriority] = useState<TicketPriority>('medium');
  const [tStatus, setTStatus] = useState<TicketStatus>('Open');
  const [tChannel, setTChannel] = useState<TicketChannel>('Email');
  const [tSlaDue, setTSlaDue] = useState('');
  const [tCompanyId, setTCompanyId] = useState('');
  const [tContactId, setTContactId] = useState('');
  const [tDealId, setTDealId] = useState('');
  const [tAssignee, setTAssignee] = useState('');
  const [tResolution, setTResolution] = useState('');

  useEffect(() => {
    setError(null);
    setSubmitting(false);
    if (!modal) return;

    const toDisp = (baseVal: number | undefined | null) =>
      Math.round(fromBaseCurrency(baseVal ?? 0, currency) * 100) / 100;

    if (modal.kind === 'company') {
      const e = modal.editing;
      setCName(e?.name ?? '');
      setCIndustry(e?.industry ?? '');
      setCWebsite(e?.website ?? '');
      setCDomain(e?.domain ?? '');
      setCPhone(e?.phone ?? '');
      setCLinkedin(e?.linkedinUrl ?? '');
      setCSize(e?.size ?? '11-50');
      setCEmployeeCount(e ? String(e.employeeCount) : '0');
      setCFoundedYear(e?.foundedYear ? String(e.foundedYear) : '');
      setCTier(e?.accountTier ?? 'Mid-Market');
      setCRevenue(e ? String(toDisp(e.annualRevenue)) : '0');
      setCMrr(e ? String(toDisp(e.mrr)) : '0');
      setCArr(e ? String(toDisp(e.arr)) : '0');
      setCBillingTerms(e?.billingTerms ?? 'Net 30');
      setCTaxId(e?.taxId ?? '');
      setCOwner(e?.accountOwner ?? '');
      setCHealth(e?.healthStatus ?? 'Healthy');
      setCRenewalDate(e?.renewalDate ?? '');
      setCStreet(e?.streetAddress ?? '');
      setCCity(e?.city ?? '');
      setCStateRegion(e?.stateRegion ?? '');
      setCCountry(e?.country ?? '');
      setCPostal(e?.postalCode ?? '');
      setCStatus(e?.status ?? 'Prospect');
      setCTagsRaw(e ? e.tags.join(', ') : '');
      setCNotes(e?.notes ?? '');
    } else if (modal.kind === 'contact') {
      const e = modal.editing;
      setCtFirst(e?.firstName ?? '');
      setCtLast(e?.lastName ?? '');
      setCtEmail(e?.email ?? '');
      setCtPhone(e?.phone ?? '');
      setCtMobile(e?.mobilePhone ?? '');
      setCtTitle(e?.jobTitle ?? '');
      setCtDepartment(e?.department ?? '');
      setCtSeniority(e?.seniority ?? 'Manager');
      setCtBuyingRole(e?.buyingRole ?? 'Influencer');
      setCtLifecycle(e?.lifecycleStage ?? 'Lead');
      setCtLeadScore(e ? String(e.leadScore) : '50');
      setCtLinkedin(e?.linkedinUrl ?? '');
      setCtLocation(e?.location ?? '');
      setCtTimezone(e?.timezone ?? '');
      setCtChannel(e?.preferredChannel ?? 'Email');
      setCtDnc(e?.doNotContact ?? false);
      setCtLastContacted(e?.lastContactedAt ?? '');
      setCtReportsTo(e?.reportsTo ?? '');
      setCtCompanyId(e?.companyId ?? modal.defaultCompanyId ?? '');
      setCtStatus(e?.status ?? 'Lead');
      setCtSource(e?.leadSource ?? 'Inbound');
      setCtTagsRaw(e ? e.tags.join(', ') : '');
      setCtNotes(e?.notes ?? '');
    } else if (modal.kind === 'deal') {
      const e = modal.editing;
      const initialStage = e?.stage ?? modal.defaultStage ?? 'lead';
      setDTitle(e?.title ?? '');
      setDCompanyId(e?.companyId ?? modal.defaultCompanyId ?? '');
      setDContactId(e?.contactId ?? modal.defaultContactId ?? '');
      setDValue(e ? String(toDisp(e.value)) : '');
      setDRecurring(e ? String(toDisp(e.recurringValue)) : '0');
      setDOneTime(e ? String(toDisp(e.oneTimeValue)) : '0');
      setDDiscount(e ? String(e.discountPercent) : '0');
      setDTermMonths(e ? String(e.contractTermMonths) : '12');
      setDStage(initialStage);
      setDType(e?.dealType ?? 'New Business');
      setDForecast(e?.forecastCategory ?? STAGE_MAP[initialStage].defaultForecast);
      setDSource(e?.leadSource ?? 'Inbound');
      setDProb(e ? String(e.probability) : String(STAGE_MAP[initialStage].defaultProbability));
      setDCloseDate(e?.expectedCloseDate ?? '');
      setDPriority(e?.priority ?? 'medium');
      setDNextStep(e?.nextStep ?? '');
      setDNextStepDate(e?.nextStepDate ?? '');
      setDCompetitor(e?.competitor ?? '');
      setDLossReason(e?.lossReason ?? '');
      setDDecisionCriteria(e?.decisionCriteria ?? '');
      setDPainPoints(e?.painPoints ?? '');
      setDChampion(e?.championName ?? '');
      setDBudget(e?.budgetConfirmed ?? false);
      setDAuthority(e?.authorityConfirmed ?? false);
      setDNeed(e?.needConfirmed ?? false);
      setDTimeline(e?.timelineConfirmed ?? false);
      setDTagsRaw(e ? e.tags.join(', ') : '');
      setDNotes(e?.notes ?? '');
    } else if (modal.kind === 'activity') {
      const e = modal.editing;
      setAType(e?.type ?? 'task');
      setASubject(e?.subject ?? '');
      setADesc(e?.description ?? '');
      setAPriority(e?.priority ?? 'medium');
      setADueDate(e?.dueDate ?? new Date().toISOString().slice(0, 10));
      setADueTime(e?.dueTime ?? '10:00');
      setADuration(e ? String(e.durationMinutes) : '30');
      setADirection(e?.direction ?? 'Outbound');
      setAOutcome(e?.outcome ?? 'Pending');
      setALocationLink(e?.locationOrLink ?? '');
      setAAttendees(e?.attendees ?? '');
      setAFollowUp(e?.followUpDate ?? '');
      setACompanyId(e?.companyId ?? modal.defaultCompanyId ?? '');
      setAContactId(e?.contactId ?? modal.defaultContactId ?? '');
      setADealId(e?.dealId ?? modal.defaultDealId ?? '');
    } else if (modal.kind === 'product') {
      const e = modal.editing;
      setPSku(e?.sku ?? '');
      setPName(e?.name ?? '');
      setPCategory(e?.category ?? 'Platform License');
      setPItemType(e?.itemType ?? 'Service');
      setPHsnSac(e?.hsnSac ?? '');
      setPUom(e?.uom ?? 'Nos');
      setPTaxRate(e ? String(e.taxRate) : '18');
      setPCycle(e?.billingCycle ?? 'Annual');
      setPPrice(e ? String(toDisp(e.unitPrice)) : String(toDisp(1200)));
      setPCost(e ? String(toDisp(e.unitCost)) : String(toDisp(200)));
      setPUnitLabel(e?.unitLabel ?? 'per seat / yr');
      setPActive(e?.active ?? true);
      setPTaxable(e?.taxable ?? true);
      setPDesc(e?.description ?? '');
    } else if (modal.kind === 'quote') {
      const e = modal.editing;
      const future = new Date();
      future.setDate(future.getDate() + 30);
      setQNumber(e?.quoteNumber ?? `Q-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 900))}`);
      setQTitle(e?.title ?? '');
      setQStatus(e?.status ?? 'Draft');
      setQDealId(e?.dealId ?? modal.defaultDealId ?? '');
      setQCompanyId(e?.companyId ?? modal.defaultCompanyId ?? '');
      setQContactId(e?.contactId ?? modal.defaultContactId ?? '');
      setQValidUntil(e?.validUntil ?? future.toISOString().slice(0, 10));
      setQPayTerms(e?.paymentTerms ?? 'Net 30');
      setQBillingFreq(e?.billingFrequency ?? 'Annual');
      setQTermMonths(e ? String(e.contractTermMonths) : '12');
      setQTaxRate(e ? String(e.taxRate) : '0');
      setQLineItems(
        e?.lineItems?.length
          ? e.lineItems.map((li) => ({
              ...li,
              unitPrice: toDisp(li.unitPrice),
              total: toDisp(li.total),
            }))
          : [
              {
                id: 'li-1',
                productId: '',
                sku: '',
                name: '',
                quantity: 1,
                unitPrice: 0,
                discountPercent: 0,
                total: 0,
              },
            ]
      );
      setQTerms(e?.termsAndConditions ?? 'Subject to Master Subscription Agreement. Invoiced per payment terms.');
      setQNotes(e?.notes ?? '');
    } else if (modal.kind === 'ticket') {
      const e = modal.editing;
      const sla = new Date();
      sla.setDate(sla.getDate() + 3);
      setTNumber(e?.ticketNumber ?? `TCK-${String(Math.floor(1000 + Math.random() * 9000))}`);
      setTSubject(e?.subject ?? '');
      setTDesc(e?.description ?? '');
      setTCategory(e?.category ?? 'Technical Issue');
      setTPriority(e?.priority ?? 'medium');
      setTStatus(e?.status ?? 'Open');
      setTChannel(e?.channel ?? 'Email');
      setTSlaDue(e?.slaDueDate ?? sla.toISOString().slice(0, 10));
      setTCompanyId(e?.companyId ?? modal.defaultCompanyId ?? '');
      setTContactId(e?.contactId ?? modal.defaultContactId ?? '');
      setTDealId(e?.dealId ?? modal.defaultDealId ?? '');
      setTAssignee(e?.assignee ?? '');
      setTResolution(e?.resolutionNotes ?? '');
    }
  }, [modal, currency]);

  if (!modal) return null;

  const parseTags = (raw: string) =>
    raw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, SCHEMA_LIMITS.tagsMaxCount);

  const updateLineItem = (idx: number, patch: Partial<QuoteLineItem>) => {
    setQLineItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const next = { ...item, ...patch };
        const gross = Math.max(1, next.quantity) * Math.max(0, next.unitPrice);
        next.total = Math.round(gross * (1 - Math.min(100, Math.max(0, next.discountPercent)) / 100) * 100) / 100;
        return next;
      })
    );
  };

  const liveQuoteTotals = computeQuoteTotals(qLineItems, Number(qTaxRate) || 0);

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (modal.kind === 'company') {
        if (!cName.trim()) {
          setError('Company name is required.');
          setSubmitting(false);
          return;
        }
        await onSaveCompany(
          {
            name: cName,
            industry: cIndustry || 'Technology',
            website: cWebsite,
            domain: cDomain,
            phone: cPhone,
            linkedinUrl: cLinkedin,
            size: cSize,
            employeeCount: Math.max(0, Math.round(Number(cEmployeeCount) || 0)),
            foundedYear: cFoundedYear ? Math.round(Number(cFoundedYear)) : null,
            accountTier: cTier,
            annualRevenue: Math.round(toBaseCurrency(Math.max(0, Number(cRevenue) || 0), currency) * 100) / 100,
            mrr: Math.round(toBaseCurrency(Math.max(0, Number(cMrr) || 0), currency) * 100) / 100,
            arr: Math.round(toBaseCurrency(Math.max(0, Number(cArr) || 0), currency) * 100) / 100,
            billingTerms: cBillingTerms,
            taxId: cTaxId,
            accountOwner: cOwner,
            healthStatus: cHealth,
            renewalDate: cRenewalDate,
            location: [cCity, cStateRegion, cCountry].filter(Boolean).join(', '),
            streetAddress: cStreet,
            city: cCity,
            stateRegion: cStateRegion,
            country: cCountry,
            postalCode: cPostal,
            status: cStatus,
            tags: parseTags(cTagsRaw),
            notes: cNotes,
          },
          modal.editing?.id
        );
      } else if (modal.kind === 'contact') {
        if (!ctFirst.trim() || !ctLast.trim()) {
          setError('First and last name are required.');
          setSubmitting(false);
          return;
        }
        if (!EMAIL_REGEX.test(ctEmail.trim())) {
          setError('Enter a valid email address.');
          setSubmitting(false);
          return;
        }
        const linkedCompany = companies.find((c) => c.id === ctCompanyId);
        await onSaveContact(
          {
            companyId: linkedCompany?.id ?? '',
            companyName: linkedCompany?.name ?? '',
            firstName: ctFirst,
            lastName: ctLast,
            email: ctEmail,
            phone: ctPhone,
            mobilePhone: ctMobile,
            jobTitle: ctTitle,
            department: ctDepartment,
            seniority: ctSeniority,
            buyingRole: ctBuyingRole,
            lifecycleStage: ctLifecycle,
            leadScore: Math.min(100, Math.max(0, Math.round(Number(ctLeadScore) || 0))),
            linkedinUrl: ctLinkedin,
            location: ctLocation,
            timezone: ctTimezone,
            preferredChannel: ctChannel,
            doNotContact: ctDnc,
            lastContactedAt: ctLastContacted,
            reportsTo: ctReportsTo,
            status: ctStatus,
            leadSource: ctSource,
            tags: parseTags(ctTagsRaw),
            notes: ctNotes,
          },
          modal.editing?.id
        );
      } else if (modal.kind === 'deal') {
        if (!dTitle.trim()) {
          setError('Deal title is required.');
          setSubmitting(false);
          return;
        }
        const linkedCompany = companies.find((c) => c.id === dCompanyId);
        const linkedContact = contacts.find((c) => c.id === dContactId);
        await onSaveDeal(
          {
            title: dTitle,
            companyId: linkedCompany?.id ?? '',
            companyName: linkedCompany?.name ?? '',
            contactId: linkedContact?.id ?? '',
            contactName: linkedContact ? `${linkedContact.firstName} ${linkedContact.lastName}` : '',
            value: Math.round(toBaseCurrency(Math.max(0, Number(dValue) || 0), currency) * 100) / 100,
            recurringValue: Math.round(toBaseCurrency(Math.max(0, Number(dRecurring) || 0), currency) * 100) / 100,
            oneTimeValue: Math.round(toBaseCurrency(Math.max(0, Number(dOneTime) || 0), currency) * 100) / 100,
            discountPercent: Math.min(100, Math.max(0, Number(dDiscount) || 0)),
            contractTermMonths: Math.max(1, Math.round(Number(dTermMonths) || 12)),
            stage: dStage,
            dealType: dType,
            forecastCategory: dForecast,
            leadSource: dSource,
            probability: Math.min(100, Math.max(0, Number(dProb) || 0)),
            expectedCloseDate: dCloseDate,
            priority: dPriority,
            nextStep: dNextStep,
            nextStepDate: dNextStepDate,
            competitor: dCompetitor,
            lossReason: dLossReason,
            decisionCriteria: dDecisionCriteria,
            painPoints: dPainPoints,
            championName: dChampion,
            budgetConfirmed: dBudget,
            authorityConfirmed: dAuthority,
            needConfirmed: dNeed,
            timelineConfirmed: dTimeline,
            tags: parseTags(dTagsRaw),
            notes: dNotes,
          },
          modal.editing?.id
        );
      } else if (modal.kind === 'activity') {
        if (!aSubject.trim()) {
          setError('Activity subject is required.');
          setSubmitting(false);
          return;
        }
        const linkedCompany = companies.find((c) => c.id === aCompanyId);
        const linkedContact = contacts.find((c) => c.id === aContactId);
        const linkedDeal = deals.find((d) => d.id === aDealId);
        await onSaveActivity(
          {
            type: aType,
            subject: aSubject,
            description: aDesc,
            status: modal.editing?.status ?? 'open',
            priority: aPriority,
            dueDate: aDueDate,
            dueTime: aDueTime,
            durationMinutes: Math.max(5, Math.round(Number(aDuration) || 30)),
            direction: aDirection,
            outcome: aOutcome,
            locationOrLink: aLocationLink,
            attendees: aAttendees,
            followUpDate: aFollowUp,
            companyId: linkedCompany?.id ?? '',
            companyName: linkedCompany?.name ?? '',
            contactId: linkedContact?.id ?? '',
            contactName: linkedContact ? `${linkedContact.firstName} ${linkedContact.lastName}` : '',
            dealId: linkedDeal?.id ?? '',
            dealTitle: linkedDeal?.title ?? '',
          },
          modal.editing?.id
        );
      } else if (modal.kind === 'product') {
        if (!pName.trim() || !pSku.trim()) {
          setError('Product SKU and name are required.');
          setSubmitting(false);
          return;
        }
        await onSaveProduct(
          {
            sku: pSku,
            name: pName,
            category: pCategory,
            itemType: pItemType,
            hsnSac: pHsnSac.trim(),
            uom: pUom.trim() || 'Nos',
            taxRate: Math.min(100, Math.max(0, Number(pTaxRate) || 0)),
            billingCycle: pCycle,
            unitPrice: Math.round(toBaseCurrency(Math.max(0, Number(pPrice) || 0), currency) * 100) / 100,
            unitCost: Math.round(toBaseCurrency(Math.max(0, Number(pCost) || 0), currency) * 100) / 100,
            unitLabel: pUnitLabel || 'per unit',
            active: pActive,
            taxable: pTaxable,
            description: pDesc,
          },
          modal.editing?.id
        );
      } else if (modal.kind === 'quote') {
        if (!qTitle.trim()) {
          setError('Quote title is required.');
          setSubmitting(false);
          return;
        }
        const linkedCompany = companies.find((c) => c.id === qCompanyId);
        const linkedContact = contacts.find((c) => c.id === qContactId);
        const linkedDeal = deals.find((d) => d.id === qDealId);
        await onSaveQuote(
          {
            quoteNumber: qNumber,
            title: qTitle,
            status: qStatus,
            dealId: linkedDeal?.id ?? '',
            dealTitle: linkedDeal?.title ?? '',
            companyId: linkedCompany?.id ?? '',
            companyName: linkedCompany?.name ?? '',
            contactId: linkedContact?.id ?? '',
            contactName: linkedContact ? `${linkedContact.firstName} ${linkedContact.lastName}` : '',
            validUntil: qValidUntil,
            paymentTerms: qPayTerms,
            billingFrequency: qBillingFreq,
            contractTermMonths: Math.max(1, Math.round(Number(qTermMonths) || 12)),
            lineItems: qLineItems
              .filter((i) => i.name.trim())
              .map((li) => ({
                ...li,
                unitPrice: Math.round(toBaseCurrency(li.unitPrice, currency) * 100) / 100,
                total: Math.round(toBaseCurrency(li.total, currency) * 100) / 100,
              })),
            taxRate: Math.min(50, Math.max(0, Number(qTaxRate) || 0)),
            termsAndConditions: qTerms,
            notes: qNotes,
          },
          modal.editing?.id
        );
      } else if (modal.kind === 'ticket') {
        if (!tSubject.trim()) {
          setError('Case subject is required.');
          setSubmitting(false);
          return;
        }
        const linkedCompany = companies.find((c) => c.id === tCompanyId);
        const linkedContact = contacts.find((c) => c.id === tContactId);
        const linkedDeal = deals.find((d) => d.id === tDealId);
        await onSaveTicket(
          {
            ticketNumber: tNumber,
            subject: tSubject,
            description: tDesc,
            category: tCategory,
            priority: tPriority,
            status: tStatus,
            channel: tChannel,
            slaDueDate: tSlaDue,
            companyId: linkedCompany?.id ?? '',
            companyName: linkedCompany?.name ?? '',
            contactId: linkedContact?.id ?? '',
            contactName: linkedContact ? `${linkedContact.firstName} ${linkedContact.lastName}` : '',
            dealId: linkedDeal?.id ?? '',
            dealTitle: linkedDeal?.title ?? '',
            assignee: tAssignee,
            resolutionNotes: tResolution,
          },
          modal.editing?.id
        );
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save record.');
    } finally {
      setSubmitting(false);
    }
  };

  const modalTitle =
    modal.kind === 'company'
      ? modal.editing ? 'Edit Company Account' : 'New Company Account'
      : modal.kind === 'contact'
      ? modal.editing ? 'Edit Contact Stakeholder' : 'New Contact Stakeholder'
      : modal.kind === 'deal'
      ? modal.editing ? 'Edit Opportunity' : 'New Opportunity'
      : modal.kind === 'activity'
      ? modal.editing ? 'Edit Activity' : 'Log Activity'
      : modal.kind === 'product'
      ? modal.editing ? 'Edit Pricebook Product' : 'New Pricebook Product'
      : modal.kind === 'quote'
      ? modal.editing ? 'Edit Commercial Quote' : 'New Commercial Quote'
      : modal.editing ? 'Edit Support Case' : 'New Support Case';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-modal-title"
      onClick={onClose}
    >
      <div
        className={`w-full ${modal.kind === 'quote' ? 'max-w-3xl' : 'max-w-2xl'} bg-white border border-slate-200 rounded-xl overflow-hidden my-6`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="record-modal-title" className="font-display text-base font-semibold text-slate-900">
            {modalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700" role="alert">
              {error}
            </div>
          )}

          {/* COMPANY FORM */}
          {modal.kind === 'company' && (
            <>
              <p className={sectionTitleCls}>Company Identity & Firmographics</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={labelCls}>Company Name *</label>
                  <input type="text" required maxLength={SCHEMA_LIMITS.companyNameMax} value={cName} onChange={(e) => setCName(e.target.value)} placeholder="e.g. Northstar Logistics" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Industry *</label>
                  <input type="text" required maxLength={SCHEMA_LIMITS.industryMax} value={cIndustry} onChange={(e) => setCIndustry(e.target.value)} placeholder="e.g. Supply Chain & Freight" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Account Tier</label>
                  <select value={cTier} onChange={(e) => setCTier(e.target.value as AccountTier)} className={inputCls}>
                    {ACCOUNT_TIERS.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Account Status</label>
                  <select value={cStatus} onChange={(e) => setCStatus(e.target.value as CompanyStatus)} className={inputCls}>
                    {COMPANY_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Company Size Bracket</label>
                  <select value={cSize} onChange={(e) => setCSize(e.target.value as CompanySize)} className={inputCls}>
                    {COMPANY_SIZES.map((s) => <option key={s} value={s}>{s} employees</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className={labelCls}>Exact Employees</label>
                    <input type="number" min={0} value={cEmployeeCount} onChange={(e) => setCEmployeeCount(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                  </div>
                  <div>
                    <label className={labelCls}>Founded Year</label>
                    <input type="number" min={1800} max={2100} value={cFoundedYear} onChange={(e) => setCFoundedYear(e.target.value)} placeholder="2015" className={`${inputCls} font-mono tabular-nums`} />
                  </div>
                </div>
              </div>

              <p className={sectionTitleCls}>Commercial, Billing & Account Health</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={labelCls}>Annual Revenue</label>
                  <input type="number" min={0} value={cRevenue} onChange={(e) => setCRevenue(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>Active MRR</label>
                  <input type="number" min={0} value={cMrr} onChange={(e) => { setCMrr(e.target.value); setCArr(String(Math.round((Number(e.target.value) || 0) * 12))); }} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>Active ARR</label>
                  <input type="number" min={0} value={cArr} onChange={(e) => setCArr(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>Health Status</label>
                  <select value={cHealth} onChange={(e) => setCHealth(e.target.value as AccountHealth)} className={inputCls}>
                    {ACCOUNT_HEALTH_LEVELS.map((h) => <option key={h} value={h}>{h}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Billing Terms</label>
                  <select value={cBillingTerms} onChange={(e) => setCBillingTerms(e.target.value as BillingTerms)} className={inputCls}>
                    {BILLING_TERMS.map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Renewal Date</label>
                  <input type="date" value={cRenewalDate} onChange={(e) => setCRenewalDate(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>Account Owner</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.ownerNameMax} value={cOwner} onChange={(e) => setCOwner(e.target.value)} placeholder="CSM or AE Name" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Tax ID / VAT</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.taxIdMax} value={cTaxId} onChange={(e) => setCTaxId(e.target.value)} placeholder="EIN / VAT" className={`${inputCls} font-mono`} />
                </div>
                <div>
                  <label className={labelCls}>HQ Phone</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.phoneMax} value={cPhone} onChange={(e) => setCPhone(e.target.value)} placeholder="+1 (555) 000-0000" className={inputCls} />
                </div>
              </div>

              <p className={sectionTitleCls}>Web Presence & Headquarters Address</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={labelCls}>Website</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.websiteMax} value={cWebsite} onChange={(e) => setCWebsite(e.target.value)} placeholder="https://company.com" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Corporate Domain</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.domainMax} value={cDomain} onChange={(e) => setCDomain(e.target.value)} placeholder="company.com" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>LinkedIn URL</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.websiteMax} value={cLinkedin} onChange={(e) => setCLinkedin(e.target.value)} placeholder="https://linkedin.com/company/..." className={inputCls} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Street Address</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.addressMax} value={cStreet} onChange={(e) => setCStreet(e.target.value)} placeholder="400 N Michigan Ave, Suite 1800" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>City</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.cityMax} value={cCity} onChange={(e) => setCCity(e.target.value)} placeholder="Chicago" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>State / Region</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.stateMax} value={cStateRegion} onChange={(e) => setCStateRegion(e.target.value)} placeholder="IL" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Postal Code</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.postalMax} value={cPostal} onChange={(e) => setCPostal(e.target.value)} placeholder="60611" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Country</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.countryMax} value={cCountry} onChange={(e) => setCCountry(e.target.value)} placeholder="USA" className={inputCls} />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5">
                <div>
                  <label className={labelCls}>Tags (comma separated)</label>
                  <input type="text" value={cTagsRaw} onChange={(e) => setCTagsRaw(e.target.value)} placeholder="Strategic, SOC2, Multi-Region" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Account Notes</label>
                  <textarea rows={3} maxLength={SCHEMA_LIMITS.notesMax} value={cNotes} onChange={(e) => setCNotes(e.target.value)} className={inputCls} />
                </div>
              </div>
            </>
          )}

          {/* CONTACT FORM */}
          {modal.kind === 'contact' && (
            <>
              <p className={sectionTitleCls}>Identity & Communication Channels</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={labelCls}>First Name *</label>
                  <input type="text" required maxLength={SCHEMA_LIMITS.firstNameMax} value={ctFirst} onChange={(e) => setCtFirst(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Last Name *</label>
                  <input type="text" required maxLength={SCHEMA_LIMITS.lastNameMax} value={ctLast} onChange={(e) => setCtLast(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Work Email *</label>
                  <input type="email" required maxLength={SCHEMA_LIMITS.emailMax} value={ctEmail} onChange={(e) => setCtEmail(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Work Phone</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.phoneMax} value={ctPhone} onChange={(e) => setCtPhone(e.target.value)} placeholder="+1 (555) 000-0000" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Mobile Phone</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.phoneMax} value={ctMobile} onChange={(e) => setCtMobile(e.target.value)} placeholder="+1 (555) 999-9999" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>LinkedIn URL</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.websiteMax} value={ctLinkedin} onChange={(e) => setCtLinkedin(e.target.value)} placeholder="https://linkedin.com/in/..." className={inputCls} />
                </div>
              </div>

              <p className={sectionTitleCls}>Role, Account & Buying Committee</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={labelCls}>Company Account</label>
                  <select value={ctCompanyId} onChange={(e) => setCtCompanyId(e.target.value)} className={inputCls}>
                    <option value="">No company linked</option>
                    {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Job Title</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.jobTitleMax} value={ctTitle} onChange={(e) => setCtTitle(e.target.value)} placeholder="VP of Operations" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Department</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.departmentMax} value={ctDepartment} onChange={(e) => setCtDepartment(e.target.value)} placeholder="Operations, IT, Finance" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Seniority</label>
                  <select value={ctSeniority} onChange={(e) => setCtSeniority(e.target.value as ContactSeniority)} className={inputCls}>
                    {CONTACT_SENIORITIES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Buying Role</label>
                  <select value={ctBuyingRole} onChange={(e) => setCtBuyingRole(e.target.value as BuyingRole)} className={inputCls}>
                    {BUYING_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Reports To</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.reportsToMax} value={ctReportsTo} onChange={(e) => setCtReportsTo(e.target.value)} placeholder="COO / VP Finance" className={inputCls} />
                </div>
              </div>

              <p className={sectionTitleCls}>Lifecycle, Lead Scoring & Preferences</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={labelCls}>Status</label>
                  <select value={ctStatus} onChange={(e) => setCtStatus(e.target.value as ContactStatus)} className={inputCls}>
                    {CONTACT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Lifecycle Stage</label>
                  <select value={ctLifecycle} onChange={(e) => setCtLifecycle(e.target.value as LifecycleStage)} className={inputCls}>
                    {LIFECYCLE_STAGES.map((l) => <option key={l} value={l}>{l}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Lead Source</label>
                  <select value={ctSource} onChange={(e) => setCtSource(e.target.value as LeadSource)} className={inputCls}>
                    {LEAD_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Lead Score (0–100)</label>
                  <input type="number" min={0} max={100} value={ctLeadScore} onChange={(e) => setCtLeadScore(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>Preferred Channel</label>
                  <select value={ctChannel} onChange={(e) => setCtChannel(e.target.value as PreferredChannel)} className={inputCls}>
                    {PREFERRED_CHANNELS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Last Contacted</label>
                  <input type="date" value={ctLastContacted} onChange={(e) => setCtLastContacted(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>Location</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.locationMax} value={ctLocation} onChange={(e) => setCtLocation(e.target.value)} placeholder="Boston, MA" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Timezone</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.timezoneMax} value={ctTimezone} onChange={(e) => setCtTimezone(e.target.value)} placeholder="America/New_York" className={inputCls} />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input type="checkbox" checked={ctDnc} onChange={(e) => setCtDnc(e.target.checked)} className="rounded border-slate-300 text-red-600" />
                    Do Not Contact
                  </label>
                </div>
              </div>

              <div>
                <label className={labelCls}>Tags (comma separated)</label>
                <input type="text" value={ctTagsRaw} onChange={(e) => setCtTagsRaw(e.target.value)} placeholder="Decision Maker, Enterprise, Security" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Notes</label>
                <textarea rows={3} maxLength={SCHEMA_LIMITS.notesMax} value={ctNotes} onChange={(e) => setCtNotes(e.target.value)} className={inputCls} />
              </div>
            </>
          )}

          {/* DEAL FORM */}
          {modal.kind === 'deal' && (
            <>
              <p className={sectionTitleCls}>Opportunity Summary & Commercials</p>
              <div>
                <label className={labelCls}>Deal Title *</label>
                <input type="text" required maxLength={SCHEMA_LIMITS.dealTitleMax} value={dTitle} onChange={(e) => setDTitle(e.target.value)} placeholder="e.g. Enterprise Platform Annual License" className={inputCls} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={labelCls}>Total Contract Value *</label>
                  <input type="number" required min={0} value={dValue} onChange={(e) => setDValue(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>Recurring ARR</label>
                  <input type="number" min={0} value={dRecurring} onChange={(e) => setDRecurring(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>One-Time / Services</label>
                  <input type="number" min={0} value={dOneTime} onChange={(e) => setDOneTime(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>Pipeline Stage</label>
                  <select
                    value={dStage}
                    onChange={(e) => {
                      const next = e.target.value as DealStage;
                      setDStage(next);
                      setDProb(String(STAGE_MAP[next].defaultProbability));
                      setDForecast(STAGE_MAP[next].defaultForecast);
                    }}
                    className={inputCls}
                  >
                    {DEAL_STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Forecast Category</label>
                  <select value={dForecast} onChange={(e) => setDForecast(e.target.value as ForecastCategory)} className={inputCls}>
                    {FORECAST_CATEGORIES.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Deal Type</label>
                  <select value={dType} onChange={(e) => setDType(e.target.value as DealType)} className={inputCls}>
                    {DEAL_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Probability (%)</label>
                  <input type="number" min={0} max={100} value={dProb} onChange={(e) => setDProb(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>Contract Term (Mo)</label>
                  <input type="number" min={1} max={120} value={dTermMonths} onChange={(e) => setDTermMonths(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>Discount (%)</label>
                  <input type="number" min={0} max={100} step="0.5" value={dDiscount} onChange={(e) => setDDiscount(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>Expected Close</label>
                  <input type="date" value={dCloseDate} onChange={(e) => setDCloseDate(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>Priority</label>
                  <select value={dPriority} onChange={(e) => setDPriority(e.target.value as PriorityLevel)} className={`${inputCls} capitalize`}>
                    {PRIORITY_LEVELS.map((p) => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Lead Source</label>
                  <select value={dSource} onChange={(e) => setDSource(e.target.value as LeadSource)} className={inputCls}>
                    {LEAD_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={labelCls}>Company Account</label>
                  <select value={dCompanyId} onChange={(e) => setDCompanyId(e.target.value)} className={inputCls}>
                    <option value="">No company linked</option>
                    {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Primary Contact</label>
                  <select value={dContactId} onChange={(e) => setDContactId(e.target.value)} className={inputCls}>
                    <option value="">No contact linked</option>
                    {contacts.map((c) => <option key={c.id} value={c.id}>{c.firstName} {c.lastName}</option>)}
                  </select>
                </div>
              </div>

              <p className={sectionTitleCls}>MEDDPICC, BANT & Next Actions</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {([
                  { label: 'Budget', val: dBudget, set: setDBudget },
                  { label: 'Authority', val: dAuthority, set: setDAuthority },
                  { label: 'Need', val: dNeed, set: setDNeed },
                  { label: 'Timeline', val: dTimeline, set: setDTimeline },
                ] as const).map((b) => (
                  <label key={b.label} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-700 cursor-pointer">
                    <input type="checkbox" checked={b.val} onChange={(e) => b.set(e.target.checked)} className="rounded border-slate-300 text-blue-700" />
                    {b.label}
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="sm:col-span-2">
                  <label className={labelCls}>Next Step</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.nextStepMax} value={dNextStep} onChange={(e) => setDNextStep(e.target.value)} placeholder="e.g. Complete MSA redlines with procurement" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Next Step Date</label>
                  <input type="date" value={dNextStepDate} onChange={(e) => setDNextStepDate(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>Internal Champion</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.contactNameMax} value={dChampion} onChange={(e) => setDChampion(e.target.value)} placeholder="Name of advocate" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Primary Competitor</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.competitorMax} value={dCompetitor} onChange={(e) => setDCompetitor(e.target.value)} placeholder="Competitor or status quo" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Risk / Loss Reason</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.lossReasonMax} value={dLossReason} onChange={(e) => setDLossReason(e.target.value)} placeholder="If lost or at risk" className={inputCls} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={labelCls}>Identified Pain Points</label>
                  <textarea rows={2} maxLength={SCHEMA_LIMITS.meddpiccMax} value={dPainPoints} onChange={(e) => setDPainPoints(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Decision Criteria</label>
                  <textarea rows={2} maxLength={SCHEMA_LIMITS.meddpiccMax} value={dDecisionCriteria} onChange={(e) => setDDecisionCriteria(e.target.value)} className={inputCls} />
                </div>
              </div>
              <div>
                <label className={labelCls}>Tags (comma separated)</label>
                <input type="text" value={dTagsRaw} onChange={(e) => setDTagsRaw(e.target.value)} placeholder="Q2 Commit, Multi-Year, Enterprise" className={inputCls} />
              </div>
              {STAGE_MAP[dStage].isTerminal && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  Closing a deal as {STAGE_MAP[dStage].label} locks its outcome from further edits to preserve forecast integrity.
                </p>
              )}
              <div>
                <label className={labelCls}>Notes</label>
                <textarea rows={2} maxLength={SCHEMA_LIMITS.notesMax} value={dNotes} onChange={(e) => setDNotes(e.target.value)} className={inputCls} />
              </div>
            </>
          )}

          {/* ACTIVITY FORM */}
          {modal.kind === 'activity' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                <div>
                  <label className={labelCls}>Type</label>
                  <select value={aType} onChange={(e) => setAType(e.target.value as ActivityType)} className={`${inputCls} capitalize`}>
                    {ACTIVITY_TYPES.map((t) => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Direction</label>
                  <select value={aDirection} onChange={(e) => setADirection(e.target.value as ActivityDirection)} className={inputCls}>
                    {ACTIVITY_DIRECTIONS.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Priority</label>
                  <select value={aPriority} onChange={(e) => setAPriority(e.target.value as PriorityLevel)} className={`${inputCls} capitalize`}>
                    {PRIORITY_LEVELS.map((p) => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Outcome</label>
                  <select value={aOutcome} onChange={(e) => setAOutcome(e.target.value as ActivityOutcome)} className={inputCls}>
                    {ACTIVITY_OUTCOMES.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className={labelCls}>Subject *</label>
                <input type="text" required maxLength={SCHEMA_LIMITS.activitySubjectMax} value={aSubject} onChange={(e) => setASubject(e.target.value)} placeholder="e.g. Executive pricing review call" className={inputCls} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                <div>
                  <label className={labelCls}>Due Date</label>
                  <input type="date" value={aDueDate} onChange={(e) => setADueDate(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>Time</label>
                  <input type="time" value={aDueTime} onChange={(e) => setADueTime(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>Duration (min)</label>
                  <input type="number" min={5} max={480} value={aDuration} onChange={(e) => setADuration(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>Follow-Up Date</label>
                  <input type="date" value={aFollowUp} onChange={(e) => setAFollowUp(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={labelCls}>Location or Meeting Link</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.locationLinkMax} value={aLocationLink} onChange={(e) => setALocationLink(e.target.value)} placeholder="https://meet.example.com/... or Boardroom" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Attendees</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.attendeesMax} value={aAttendees} onChange={(e) => setAAttendees(e.target.value)} placeholder="Comma-separated participants" className={inputCls} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>Deal</label>
                  <select
                    value={aDealId}
                    onChange={(e) => {
                      const nextDealId = e.target.value;
                      setADealId(nextDealId);
                      const found = deals.find((d) => d.id === nextDealId);
                      if (found) {
                        if (found.companyId) setACompanyId(found.companyId);
                        if (found.contactId) setAContactId(found.contactId);
                      }
                    }}
                    className={inputCls}
                  >
                    <option value="">None</option>
                    {deals.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Contact</label>
                  <select value={aContactId} onChange={(e) => setAContactId(e.target.value)} className={inputCls}>
                    <option value="">None</option>
                    {contacts.map((c) => <option key={c.id} value={c.id}>{c.firstName} {c.lastName}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Company</label>
                  <select value={aCompanyId} onChange={(e) => setACompanyId(e.target.value)} className={inputCls}>
                    <option value="">None</option>
                    {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className={labelCls}>Agenda / Call Summary</label>
                <textarea rows={3} maxLength={SCHEMA_LIMITS.notesMax} value={aDesc} onChange={(e) => setADesc(e.target.value)} className={inputCls} />
              </div>
            </>
          )}

          {/* PRODUCT FORM */}
          {modal.kind === 'product' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={labelCls}>SKU Code *</label>
                  <input type="text" required maxLength={SCHEMA_LIMITS.skuMax} value={pSku} onChange={(e) => setPSku(e.target.value.toUpperCase())} placeholder="MRD-ENT-SEAT" className={`${inputCls} font-mono uppercase`} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Product / Service Name *</label>
                  <input type="text" required maxLength={SCHEMA_LIMITS.productNameMax} value={pName} onChange={(e) => setPName(e.target.value)} placeholder="Enterprise Platform Seat" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Category</label>
                  <select value={pCategory} onChange={(e) => setPCategory(e.target.value as ProductCategory)} className={inputCls}>
                    {PRODUCT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Item Type (ERP)</label>
                  <select value={pItemType} onChange={(e) => setPItemType(e.target.value as ProductItemType)} className={inputCls}>
                    {PRODUCT_ITEM_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Billing Cycle</label>
                  <select value={pCycle} onChange={(e) => setPCycle(e.target.value as BillingCycle)} className={inputCls}>
                    {BILLING_CYCLES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>HSN / SAC Code</label>
                  <input type="text" maxLength={32} value={pHsnSac} onChange={(e) => setPHsnSac(e.target.value)} placeholder="998314 / 853710" className={`${inputCls} font-mono`} />
                </div>
                <div>
                  <label className={labelCls}>Primary UOM</label>
                  <input type="text" maxLength={24} value={pUom} onChange={(e) => setPUom(e.target.value)} placeholder="Nos / Kg / License" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Tax / GST Rate (%)</label>
                  <input type="number" min={0} max={100} step="0.5" value={pTaxRate} onChange={(e) => setPTaxRate(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>List Unit Price *</label>
                  <input type="number" required min={0} step="0.01" value={pPrice} onChange={(e) => setPPrice(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>Unit Cost (COGS)</label>
                  <input type="number" min={0} step="0.01" value={pCost} onChange={(e) => setPCost(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>Unit Label</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.unitLabelMax} value={pUnitLabel} onChange={(e) => setPUnitLabel(e.target.value)} placeholder="per seat / yr" className={inputCls} />
                </div>
              </div>
              <div className="flex items-center gap-5 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={pActive} onChange={(e) => setPActive(e.target.checked)} className="rounded border-slate-300 text-blue-700" />
                  Active in Pricebook & BOMs
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={pTaxable} onChange={(e) => setPTaxable(e.target.checked)} className="rounded border-slate-300 text-blue-700" />
                  Taxable
                </label>
              </div>
              <div>
                <label className={labelCls}>Description & Scope</label>
                <textarea rows={3} maxLength={SCHEMA_LIMITS.notesMax} value={pDesc} onChange={(e) => setPDesc(e.target.value)} className={inputCls} />
              </div>
            </>
          )}

          {/* QUOTE FORM */}
          {modal.kind === 'quote' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                <div>
                  <label className={labelCls}>Quote Number</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.quoteNumberMax} value={qNumber} onChange={(e) => setQNumber(e.target.value)} className={`${inputCls} font-mono`} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Proposal / Order Form Title *</label>
                  <input type="text" required maxLength={SCHEMA_LIMITS.quoteTitleMax} value={qTitle} onChange={(e) => setQTitle(e.target.value)} placeholder="Enterprise 24-Month Order Form" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Status</label>
                  <select value={qStatus} onChange={(e) => setQStatus(e.target.value as QuoteStatus)} className={inputCls}>
                    {QUOTE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={labelCls}>Linked Deal</label>
                  <select
                    value={qDealId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setQDealId(nextId);
                      const found = deals.find((d) => d.id === nextId);
                      if (found) {
                        if (found.companyId) setQCompanyId(found.companyId);
                        if (found.contactId) setQContactId(found.contactId);
                      }
                    }}
                    className={inputCls}
                  >
                    <option value="">None</option>
                    {deals.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Company Account</label>
                  <select value={qCompanyId} onChange={(e) => setQCompanyId(e.target.value)} className={inputCls}>
                    <option value="">None</option>
                    {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Recipient Contact</label>
                  <select value={qContactId} onChange={(e) => setQContactId(e.target.value)} className={inputCls}>
                    <option value="">None</option>
                    {contacts.map((c) => <option key={c.id} value={c.id}>{c.firstName} {c.lastName}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className={labelCls}>Valid Until</label>
                  <input type="date" value={qValidUntil} onChange={(e) => setQValidUntil(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>Payment Terms</label>
                  <select value={qPayTerms} onChange={(e) => setQPayTerms(e.target.value as BillingTerms)} className={inputCls}>
                    {BILLING_TERMS.map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Billing Freq.</label>
                  <select value={qBillingFreq} onChange={(e) => setQBillingFreq(e.target.value as BillingCycle)} className={inputCls}>
                    {BILLING_CYCLES.map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Term (Mo)</label>
                  <input type="number" min={1} max={120} value={qTermMonths} onChange={(e) => setQTermMonths(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>Tax Rate (%)</label>
                  <input type="number" min={0} max={50} step="0.25" value={qTaxRate} onChange={(e) => setQTaxRate(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
              </div>

              {/* Dynamic Line Items Builder */}
              <div className="pt-2">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-slate-900">Line Items</p>
                  <button
                    type="button"
                    onClick={() =>
                      setQLineItems((prev) => [
                        ...prev,
                        {
                          id: `li-${Date.now()}`,
                          productId: '',
                          sku: '',
                          name: '',
                          quantity: 1,
                          unitPrice: 0,
                          discountPercent: 0,
                          total: 0,
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Line Item
                  </button>
                </div>

                <div className="space-y-2.5">
                  {qLineItems.map((item, idx) => (
                    <div key={item.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                        <div className="sm:col-span-4">
                          <label className="block text-[11px] text-slate-500 mb-1">Pricebook SKU (optional)</label>
                          <select
                            value={item.productId}
                            onChange={(e) => {
                              const prod = products.find((p) => p.id === e.target.value);
                              if (prod) {
                                updateLineItem(idx, {
                                  productId: prod.id,
                                  sku: prod.sku,
                                  name: prod.name,
                                  unitPrice: Math.round(fromBaseCurrency(prod.unitPrice, currency) * 100) / 100,
                                });
                              } else {
                                updateLineItem(idx, { productId: '' });
                              }
                            }}
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                          >
                            <option value="">Custom item</option>
                            {products.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.sku} — {p.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-4">
                          <label className="block text-[11px] text-slate-500 mb-1">Item Name</label>
                          <input
                            type="text"
                            value={item.name}
                            onChange={(e) => updateLineItem(idx, { name: e.target.value })}
                            placeholder="Description"
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                          />
                        </div>
                        <div className="sm:col-span-1">
                          <label className="block text-[11px] text-slate-500 mb-1">Qty</label>
                          <input
                            type="number"
                            min={1}
                            value={item.quantity}
                            onChange={(e) => updateLineItem(idx, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                            className="w-full px-2 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] text-slate-500 mb-1">Unit Price</label>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={item.unitPrice}
                            onChange={(e) => updateLineItem(idx, { unitPrice: Math.max(0, Number(e.target.value) || 0) })}
                            className="w-full px-2 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md"
                          />
                        </div>
                        <div className="sm:col-span-1 flex items-center justify-end">
                          <button
                            type="button"
                            onClick={() => setQLineItems((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Remove line item"
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-xs pt-1">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-500 text-[11px]">Discount %:</span>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="0.5"
                            value={item.discountPercent}
                            onChange={(e) =>
                              updateLineItem(idx, { discountPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })
                            }
                            className="w-16 px-2 py-1 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded"
                          />
                        </div>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          Line Total: {formatCurrency(item.total, currency, false, { alreadyConverted: true })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-3 p-3.5 bg-slate-50 border border-slate-200 rounded-lg grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <p className="text-slate-500">Subtotal</p>
                    <p className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                      {formatCurrency(liveQuoteTotals.subtotal, currency, false, { alreadyConverted: true })}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Discounts</p>
                    <p className="font-mono tabular-nums font-medium text-slate-700 mt-0.5">
                      -{formatCurrency(liveQuoteTotals.discountTotal, currency, false, { alreadyConverted: true })}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Tax ({qTaxRate || 0}%)</p>
                    <p className="font-mono tabular-nums font-medium text-slate-700 mt-0.5">
                      {formatCurrency(liveQuoteTotals.taxAmount, currency, false, { alreadyConverted: true })}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-500">Grand Total</p>
                    <p className="font-mono tabular-nums text-sm font-semibold text-blue-700 mt-0.5">
                      {formatCurrency(liveQuoteTotals.grandTotal, currency, false, { alreadyConverted: true })}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={labelCls}>Terms & Conditions</label>
                  <textarea rows={2} maxLength={SCHEMA_LIMITS.notesMax} value={qTerms} onChange={(e) => setQTerms(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Internal Notes</label>
                  <textarea rows={2} maxLength={SCHEMA_LIMITS.notesMax} value={qNotes} onChange={(e) => setQNotes(e.target.value)} className={inputCls} />
                </div>
              </div>
            </>
          )}

          {/* TICKET FORM */}
          {modal.kind === 'ticket' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                <div>
                  <label className={labelCls}>Ticket #</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.ticketNumberMax} value={tNumber} onChange={(e) => setTNumber(e.target.value)} className={`${inputCls} font-mono`} />
                </div>
                <div className="sm:col-span-3">
                  <label className={labelCls}>Case Subject *</label>
                  <input type="text" required maxLength={SCHEMA_LIMITS.ticketSubjectMax} value={tSubject} onChange={(e) => setTSubject(e.target.value)} placeholder="e.g. Okta SAML certificate rotation error" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Category</label>
                  <select value={tCategory} onChange={(e) => setTCategory(e.target.value as TicketCategory)} className={inputCls}>
                    {TICKET_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Priority</label>
                  <select value={tPriority} onChange={(e) => setTPriority(e.target.value as TicketPriority)} className={`${inputCls} capitalize`}>
                    {TICKET_PRIORITIES.map((p) => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Status</label>
                  <select value={tStatus} onChange={(e) => setTStatus(e.target.value as TicketStatus)} className={inputCls}>
                    {TICKET_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Channel</label>
                  <select value={tChannel} onChange={(e) => setTChannel(e.target.value as TicketChannel)} className={inputCls}>
                    {TICKET_CHANNELS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={labelCls}>SLA Due Date</label>
                  <input type="date" value={tSlaDue} onChange={(e) => setTSlaDue(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
                <div>
                  <label className={labelCls}>Assignee / Escalation Team</label>
                  <input type="text" maxLength={SCHEMA_LIMITS.ownerNameMax} value={tAssignee} onChange={(e) => setTAssignee(e.target.value)} placeholder="Solutions Eng / Security Desk" className={inputCls} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>Company Account</label>
                  <select value={tCompanyId} onChange={(e) => setTCompanyId(e.target.value)} className={inputCls}>
                    <option value="">None</option>
                    {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Contact</label>
                  <select value={tContactId} onChange={(e) => setTContactId(e.target.value)} className={inputCls}>
                    <option value="">None</option>
                    {contacts.map((c) => <option key={c.id} value={c.id}>{c.firstName} {c.lastName}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Related Deal</label>
                  <select value={tDealId} onChange={(e) => setTDealId(e.target.value)} className={inputCls}>
                    <option value="">None</option>
                    {deals.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className={labelCls}>Issue Description</label>
                <textarea rows={3} maxLength={SCHEMA_LIMITS.notesMax} value={tDesc} onChange={(e) => setTDesc(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Investigation & Resolution Notes</label>
                <textarea rows={2} maxLength={SCHEMA_LIMITS.notesMax} value={tResolution} onChange={(e) => setTResolution(e.target.value)} className={inputCls} />
              </div>
            </>
          )}

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {submitting ? 'Saving...' : 'Save Record'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
