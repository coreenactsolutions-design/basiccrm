import { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Lock,
  Mail,
  Pencil,
  Phone,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEAL_STAGES,
  QUOTE_STATUSES,
  STAGE_MAP,
  TICKET_STATUSES,
  formatCurrency,
  formatDateShort,
  getBantScore,
  getInitials,
  toSafeHttpUrl,
  type Activity,
  type Company,
  type Contact,
  type CurrencyCode,
  type Deal,
  type DealStage,
  type Quote,
  type QuoteStatus,
  type SupportTicket,
  type TicketStatus,
} from '../types/crm';

export type DrawerSelection =
  | null
  | { kind: 'company'; id: string }
  | { kind: 'contact'; id: string }
  | { kind: 'deal'; id: string }
  | { kind: 'quote'; id: string }
  | { kind: 'ticket'; id: string };

interface DetailDrawerProps {
  selection: DrawerSelection;
  companies: Company[];
  contacts: Contact[];
  deals: Deal[];
  activities: Activity[];
  quotes: Quote[];
  tickets: SupportTicket[];
  currency: CurrencyCode;
  onClose: () => void;
  onEditCompany: (company: Company) => void;
  onDeleteCompany: (companyId: string) => Promise<void>;
  onEditContact: (contact: Contact) => void;
  onDeleteContact: (contactId: string) => Promise<void>;
  onEditDeal: (deal: Deal) => void;
  onMoveDealStage: (deal: Deal, stage: DealStage) => Promise<void>;
  onToggleDealBant: (
    deal: Deal,
    field: 'budgetConfirmed' | 'authorityConfirmed' | 'needConfirmed' | 'timelineConfirmed'
  ) => Promise<void>;
  onDeleteDeal: (dealId: string) => Promise<void>;
  onEditQuote: (quote: Quote) => void;
  onChangeQuoteStatus: (quote: Quote, status: QuoteStatus) => Promise<void>;
  onDeleteQuote: (quoteId: string) => Promise<void>;
  onEditTicket: (ticket: SupportTicket) => void;
  onChangeTicketStatus: (ticket: SupportTicket, status: TicketStatus) => Promise<void>;
  onDeleteTicket: (ticketId: string) => Promise<void>;
  onLogActivity: (defaults: { companyId?: string; contactId?: string; dealId?: string }) => void;
  onCreateQuote: (defaults: { companyId?: string; contactId?: string; dealId?: string }) => void;
  onCreateTicket: (defaults: { companyId?: string; contactId?: string; dealId?: string }) => void;
  onCompleteActivity: (activity: Activity) => Promise<void>;
  onSelectRecord: (selection: DrawerSelection) => void;
}

export function DetailDrawer({
  selection,
  companies,
  contacts,
  deals,
  activities,
  quotes,
  tickets,
  currency,
  onClose,
  onEditCompany,
  onDeleteCompany,
  onEditContact,
  onDeleteContact,
  onEditDeal,
  onMoveDealStage,
  onToggleDealBant,
  onDeleteDeal,
  onEditQuote,
  onChangeQuoteStatus,
  onDeleteQuote,
  onEditTicket,
  onChangeTicketStatus,
  onDeleteTicket,
  onLogActivity,
  onCreateQuote,
  onCreateTicket,
  onCompleteActivity,
  onSelectRecord,
}: DetailDrawerProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!selection) return null;

  const company = selection.kind === 'company' ? companies.find((c) => c.id === selection.id) : undefined;
  const contact = selection.kind === 'contact' ? contacts.find((c) => c.id === selection.id) : undefined;
  const deal = selection.kind === 'deal' ? deals.find((d) => d.id === selection.id) : undefined;
  const quote = selection.kind === 'quote' ? quotes.find((q) => q.id === selection.id) : undefined;
  const ticket = selection.kind === 'ticket' ? tickets.find((t) => t.id === selection.id) : undefined;

  if (!company && !contact && !deal && !quote && !ticket) return null;

  const handleClose = () => {
    setConfirmDelete(false);
    onClose();
  };

  const renderDeleteAction = (onConfirm: () => Promise<void>) =>
    confirmDelete ? (
      <div className="inline-flex items-center gap-2">
        <button
          type="button"
          onClick={async () => {
            await onConfirm();
            setConfirmDelete(false);
            onClose();
          }}
          className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer whitespace-nowrap"
        >
          Confirm Delete
        </button>
        <button
          type="button"
          onClick={() => setConfirmDelete(false)}
          className="px-2 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          Cancel
        </button>
      </div>
    ) : (
      <button
        type="button"
        onClick={() => setConfirmDelete(true)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
      >
        <Trash2 className="w-3.5 h-3.5" />
        Delete
      </button>
    );

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/30" onClick={handleClose}>
      <aside
        aria-label="Record details"
        className="w-full max-w-xl bg-white border-l border-slate-200 h-full flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* DEAL DRAWER */}
        {deal && (
          <>
            <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-slate-500">
                  <span>{deal.dealType}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-medium text-slate-700">{deal.forecastCategory}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{deal.leadSource}</span>
                </p>
                <h2 className="font-display text-lg font-semibold text-slate-900 mt-0.5 break-words">
                  {deal.title}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  <span className={`font-medium ${STAGE_MAP[deal.stage].accentClass}`}>
                    {STAGE_MAP[deal.stage].label}
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">{deal.probability}% probability</span>
                  <span aria-hidden="true"> · </span>
                  <span className="capitalize">{deal.priority} priority</span>
                  {deal.tags.length > 0 && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span>{deal.tags.join(', ')}</span>
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close drawer"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Financial Breakdown */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-slate-200">
                <div>
                  <p className="text-xs text-slate-500">Total Value</p>
                  <p className="font-mono tabular-nums text-lg font-semibold text-slate-900 mt-1">
                    {formatCurrency(deal.value, currency)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Recurring ARR</p>
                  <p className="font-mono tabular-nums text-sm font-semibold text-emerald-700 mt-1.5">
                    {deal.recurringValue > 0 ? formatCurrency(deal.recurringValue, currency) : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">One-Time Fee</p>
                  <p className="font-mono tabular-nums text-sm font-medium text-slate-800 mt-1.5">
                    {deal.oneTimeValue > 0 ? formatCurrency(deal.oneTimeValue, currency) : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Term & Disc.</p>
                  <p className="font-mono tabular-nums text-sm font-medium text-slate-800 mt-1.5">
                    {deal.contractTermMonths}m · {deal.discountPercent}%
                  </p>
                </div>
              </div>

              {/* Pipeline Stage Selector */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-medium text-slate-700">Pipeline Stage</p>
                  {STAGE_MAP[deal.stage].isTerminal ? (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Lock className="w-3 h-3" />
                      Outcome finalized
                    </span>
                  ) : (
                    <span className="font-mono tabular-nums text-xs text-slate-500">
                      Close: {formatDateShort(deal.expectedCloseDate)}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {DEAL_STAGES.map((st) => {
                    const active = deal.stage === st.id;
                    const locked = STAGE_MAP[deal.stage].isTerminal;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        disabled={locked || active}
                        onClick={() => void onMoveDealStage(deal, st.id)}
                        className={`px-2.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-blue-700 border-blue-700 text-white'
                            : locked
                            ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50 cursor-pointer'
                        }`}
                      >
                        {st.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* BANT Interactive Qualification */}
              <div className="pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between mb-2.5">
                  <p className="text-xs font-medium text-slate-700">BANT Qualification</p>
                  <span className="font-mono tabular-nums text-xs font-semibold text-blue-700">
                    {getBantScore(deal)} / 4 confirmed
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {([
                    { key: 'budgetConfirmed', label: 'Budget Confirmed' },
                    { key: 'authorityConfirmed', label: 'Authority Identified' },
                    { key: 'needConfirmed', label: 'Need Validated' },
                    { key: 'timelineConfirmed', label: 'Timeline Agreed' },
                  ] as const).map((item) => {
                    const checked = deal[item.key];
                    const locked = STAGE_MAP[deal.stage].isTerminal;
                    return (
                      <label
                        key={item.key}
                        className={`flex items-center gap-2 px-3 py-2 rounded-md border text-xs ${
                          checked
                            ? 'bg-blue-50/60 border-blue-200 text-slate-900 font-medium'
                            : 'bg-white border-slate-200 text-slate-600'
                        } ${locked ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:border-slate-300'}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={locked}
                          onChange={() => void onToggleDealBant(deal, item.key)}
                          className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                        />
                        <span>{item.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Next Step & MEDDPICC Intelligence */}
              <div className="space-y-3 pt-2 border-t border-slate-200 text-xs">
                <p className="font-medium text-slate-700">Deal Execution & MEDDPICC</p>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <dt className="text-slate-400">Next Step</dt>
                    <dd className="text-slate-900 mt-0.5 font-medium">
                      {deal.nextStep || '—'}
                      {deal.nextStepDate && (
                        <span className="font-mono tabular-nums text-slate-500 font-normal ml-2">
                          ({formatDateShort(deal.nextStepDate)})
                        </span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Internal Champion</dt>
                    <dd className="text-slate-800 mt-0.5">{deal.championName || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Primary Competitor</dt>
                    <dd className="text-slate-800 mt-0.5">{deal.competitor || '—'}</dd>
                  </div>
                  {deal.painPoints && (
                    <div className="sm:col-span-2">
                      <dt className="text-slate-400">Identified Pain Points</dt>
                      <dd className="text-slate-700 mt-0.5 leading-relaxed">{deal.painPoints}</dd>
                    </div>
                  )}
                  {deal.decisionCriteria && (
                    <div className="sm:col-span-2">
                      <dt className="text-slate-400">Decision Criteria</dt>
                      <dd className="text-slate-700 mt-0.5 leading-relaxed">{deal.decisionCriteria}</dd>
                    </div>
                  )}
                  {deal.lossReason && (
                    <div className="sm:col-span-2">
                      <dt className="text-red-600">Risk / Loss Reason</dt>
                      <dd className="text-red-700 mt-0.5">{deal.lossReason}</dd>
                    </div>
                  )}
                </dl>
              </div>

              {/* Associations */}
              <div className="space-y-2 pt-2 border-t border-slate-200 text-xs">
                <p className="font-medium text-slate-700">Linked Records</p>
                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-500">Company Account</span>
                  {deal.companyId && companies.some((c) => c.id === deal.companyId) ? (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDelete(false);
                        onSelectRecord({ kind: 'company', id: deal.companyId });
                      }}
                      className="text-blue-700 hover:underline font-medium cursor-pointer"
                    >
                      {deal.companyName}
                    </button>
                  ) : (
                    <span className="text-slate-700">{deal.companyName || '—'}</span>
                  )}
                </div>
                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-500">Primary Contact</span>
                  {deal.contactId && contacts.some((c) => c.id === deal.contactId) ? (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDelete(false);
                        onSelectRecord({ kind: 'contact', id: deal.contactId });
                      }}
                      className="text-blue-700 hover:underline font-medium cursor-pointer"
                    >
                      {deal.contactName}
                    </button>
                  ) : (
                    <span className="text-slate-700">{deal.contactName || '—'}</span>
                  )}
                </div>
              </div>

              {/* Linked Quotes */}
              <div className="pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between mb-2.5">
                  <p className="text-xs font-medium text-slate-700">
                    Quotes ({quotes.filter((q) => q.dealId === deal.id).length})
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      onCreateQuote({ dealId: deal.id, companyId: deal.companyId, contactId: deal.contactId })
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New Quote
                  </button>
                </div>
                {quotes.filter((q) => q.dealId === deal.id).length === 0 ? (
                  <p className="text-xs text-slate-400">No quotes attached to this deal.</p>
                ) : (
                  <div className="space-y-2">
                    {quotes
                      .filter((q) => q.dealId === deal.id)
                      .map((q) => (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => onSelectRecord({ kind: 'quote', id: q.id })}
                          className="w-full text-left py-2 px-3 rounded-md border border-slate-200 hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-900 truncate">
                              <span className="font-mono text-blue-700 mr-1.5">{q.quoteNumber}</span>
                              {q.title}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {q.status} · {q.lineItems.length} items
                            </p>
                          </div>
                          <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 shrink-0">
                            {formatCurrency(q.grandTotal, currency)}
                          </span>
                        </button>
                      ))}
                  </div>
                )}
              </div>

              {deal.notes && (
                <div className="pt-2 border-t border-slate-200">
                  <p className="text-xs font-medium text-slate-700 mb-1.5">Notes</p>
                  <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">{deal.notes}</p>
                </div>
              )}

              {/* Linked activities */}
              <div className="pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-medium text-slate-700">Related Activities</p>
                  <button
                    type="button"
                    onClick={() =>
                      onLogActivity({ dealId: deal.id, companyId: deal.companyId, contactId: deal.contactId })
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Log Activity
                  </button>
                </div>
                {activities.filter((a) => a.dealId === deal.id).length === 0 ? (
                  <p className="text-xs text-slate-400">No activities logged for this deal.</p>
                ) : (
                  <div className="space-y-2">
                    {activities
                      .filter((a) => a.dealId === deal.id)
                      .map((act) => (
                        <div key={act.id} className="flex items-start gap-2.5 py-2 border-b border-slate-100 last:border-0">
                          <button
                            type="button"
                            disabled={act.status === 'completed'}
                            onClick={() => void onCompleteActivity(act)}
                            className={`mt-0.5 shrink-0 ${
                              act.status === 'completed'
                                ? 'text-emerald-600'
                                : 'text-slate-300 hover:text-emerald-600 cursor-pointer'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                          <div className="min-w-0 flex-1">
                            <p className={`text-xs font-medium ${act.status === 'completed' ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                              {act.subject}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5 capitalize">
                              {act.type} · {act.direction} · {act.dueDate ? formatDateShort(act.dueDate) : 'No date'}
                            </p>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between bg-slate-50/70">
              {renderDeleteAction(() => onDeleteDeal(deal.id))}
              {!STAGE_MAP[deal.stage].isTerminal && (
                <button
                  type="button"
                  onClick={() => onEditDeal(deal)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit Deal
                </button>
              )}
            </div>
          </>
        )}

        {/* CONTACT DRAWER */}
        {contact && (
          <>
            <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-full bg-slate-100 border border-slate-200 font-display text-sm font-semibold text-slate-700 flex items-center justify-center shrink-0">
                  {getInitials(contact.firstName, contact.lastName)}
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-semibold text-slate-900 truncate">
                    {contact.firstName} {contact.lastName}
                  </h2>
                  <p className="text-xs text-slate-500 truncate">
                    {[contact.jobTitle, contact.department, contact.companyName].filter(Boolean).join(' · ') || 'Individual Contact'}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    <span className="font-medium text-slate-800">{contact.buyingRole}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{contact.lifecycleStage}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono tabular-nums font-semibold text-blue-700">Score {contact.leadScore}/100</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close drawer"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Contact Channels */}
              <div className="space-y-2.5 pb-5 border-b border-slate-200 text-xs">
                <div className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                  <a href={`mailto:${contact.email}`} className="font-mono text-blue-700 hover:underline truncate">
                    {contact.email}
                  </a>
                </div>
                {contact.phone && (
                  <div className="flex items-center gap-2.5 text-slate-700">
                    <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="font-mono tabular-nums">Work: {contact.phone}</span>
                  </div>
                )}
                {contact.mobilePhone && (
                  <div className="flex items-center gap-2.5 text-slate-700">
                    <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="font-mono tabular-nums">Mobile: {contact.mobilePhone}</span>
                  </div>
                )}
                {toSafeHttpUrl(contact.linkedinUrl) && (
                  <a
                    href={toSafeHttpUrl(contact.linkedinUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-blue-700 hover:underline"
                  >
                    LinkedIn Profile
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {contact.doNotContact && (
                  <p className="text-red-700 font-medium pt-1">Do Not Contact preference enabled</p>
                )}
              </div>

              {/* Extensive Profile Metadata */}
              <dl className="grid grid-cols-2 gap-3.5 pb-5 border-b border-slate-200 text-xs">
                <div>
                  <dt className="text-slate-400">Status & Source</dt>
                  <dd className="text-slate-800 font-medium mt-0.5">
                    {contact.status} · {contact.leadSource}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Seniority</dt>
                  <dd className="text-slate-800 mt-0.5">{contact.seniority}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Preferred Channel</dt>
                  <dd className="text-slate-800 mt-0.5">{contact.preferredChannel}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Last Contacted</dt>
                  <dd className="font-mono tabular-nums text-slate-800 mt-0.5">
                    {formatDateShort(contact.lastContactedAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Location & Timezone</dt>
                  <dd className="text-slate-800 mt-0.5">
                    {[contact.location, contact.timezone].filter(Boolean).join(' · ') || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Reports To</dt>
                  <dd className="text-slate-800 mt-0.5">{contact.reportsTo || '—'}</dd>
                </div>
                {contact.companyId && companies.some((c) => c.id === contact.companyId) && (
                  <div className="col-span-2">
                    <dt className="text-slate-400">Company Account</dt>
                    <dd className="mt-0.5">
                      <button
                        type="button"
                        onClick={() => onSelectRecord({ kind: 'company', id: contact.companyId })}
                        className="text-blue-700 hover:underline font-medium cursor-pointer"
                      >
                        {contact.companyName}
                      </button>
                    </dd>
                  </div>
                )}
                {contact.tags.length > 0 && (
                  <div className="col-span-2">
                    <dt className="text-slate-400">Tags</dt>
                    <dd className="text-slate-700 mt-0.5">{contact.tags.join(' · ')}</dd>
                  </div>
                )}
              </dl>

              {contact.notes && (
                <div>
                  <p className="text-xs font-medium text-slate-700 mb-1.5">Notes</p>
                  <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">{contact.notes}</p>
                </div>
              )}

              {/* Associated Deals */}
              <div className="pt-2 border-t border-slate-200">
                <p className="text-xs font-medium text-slate-700 mb-2.5">
                  Associated Deals ({deals.filter((d) => d.contactId === contact.id).length})
                </p>
                {deals.filter((d) => d.contactId === contact.id).length === 0 ? (
                  <p className="text-xs text-slate-400">No deals linked to this contact.</p>
                ) : (
                  <div className="space-y-2">
                    {deals
                      .filter((d) => d.contactId === contact.id)
                      .map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => onSelectRecord({ kind: 'deal', id: d.id })}
                          className="w-full text-left py-2 px-3 rounded-md border border-slate-200 hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-900 truncate">{d.title}</p>
                            <p className={`text-[11px] ${STAGE_MAP[d.stage].accentClass}`}>
                              {STAGE_MAP[d.stage].label}
                            </p>
                          </div>
                          <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 shrink-0">
                            {formatCurrency(d.value, currency)}
                          </span>
                        </button>
                      ))}
                  </div>
                )}
              </div>

              {/* Associated Activities */}
              <div className="pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between mb-2.5">
                  <p className="text-xs font-medium text-slate-700">Activities</p>
                  <button
                    type="button"
                    onClick={() => onLogActivity({ contactId: contact.id, companyId: contact.companyId })}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Log Activity
                  </button>
                </div>
                {activities.filter((a) => a.contactId === contact.id).length === 0 ? (
                  <p className="text-xs text-slate-400">No activities logged yet.</p>
                ) : (
                  <div className="space-y-2">
                    {activities
                      .filter((a) => a.contactId === contact.id)
                      .map((act) => (
                        <div key={act.id} className="py-2 border-b border-slate-100 last:border-0">
                          <p className={`text-xs font-medium ${act.status === 'completed' ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                            {act.subject}
                          </p>
                          <p className="text-[11px] text-slate-500 capitalize">
                            {act.type} · {act.outcome} · {act.dueDate ? formatDateShort(act.dueDate) : 'No date'}
                          </p>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between bg-slate-50/70">
              {renderDeleteAction(() => onDeleteContact(contact.id))}
              <button
                type="button"
                onClick={() => onEditContact(contact)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Contact
              </button>
            </div>
          </>
        )}

        {/* COMPANY DRAWER */}
        {company && (
          <>
            <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-slate-500">
                  <span>{company.accountTier}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-medium text-slate-800">{company.status}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{company.healthStatus}</span>
                </p>
                <h2 className="font-display text-lg font-semibold text-slate-900 mt-0.5 truncate">
                  {company.name}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {company.industry} · {company.employeeCount > 0 ? `${company.employeeCount.toLocaleString()} employees` : `${company.size} employees`}
                  {company.foundedYear ? ` · Est. ${company.foundedYear}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close drawer"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Financial Summary */}
              <div className="grid grid-cols-3 gap-4 pb-5 border-b border-slate-200">
                <div>
                  <p className="text-xs text-slate-500">Active ARR</p>
                  <p className="font-mono tabular-nums text-lg font-semibold text-emerald-700 mt-1">
                    {company.arr > 0 ? formatCurrency(company.arr, currency, true) : '—'}
                  </p>
                  {company.mrr > 0 && (
                    <p className="font-mono tabular-nums text-[11px] text-slate-500">
                      {formatCurrency(company.mrr, currency)} / mo
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-xs text-slate-500">Annual Revenue</p>
                  <p className="font-mono tabular-nums text-base font-semibold text-slate-900 mt-1">
                    {company.annualRevenue > 0 ? formatCurrency(company.annualRevenue, currency, true) : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Renewal Date</p>
                  <p className="font-mono tabular-nums text-sm font-medium text-slate-900 mt-1.5">
                    {formatDateShort(company.renewalDate)}
                  </p>
                </div>
              </div>

              {/* Extensive Firmographics & Address */}
              <dl className="grid grid-cols-2 gap-3.5 pb-5 border-b border-slate-200 text-xs">
                <div>
                  <dt className="text-slate-400">Account Owner</dt>
                  <dd className="text-slate-800 font-medium mt-0.5">{company.accountOwner || '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Billing Terms & Tax ID</dt>
                  <dd className="text-slate-800 mt-0.5 font-mono tabular-nums">
                    {company.billingTerms}
                    {company.taxId ? ` · ${company.taxId}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">HQ Phone</dt>
                  <dd className="font-mono tabular-nums text-slate-800 mt-0.5">{company.phone || '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Corporate Domain</dt>
                  <dd className="font-mono text-slate-800 mt-0.5 truncate">{company.domain || '—'}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-400">Headquarters Address</dt>
                  <dd className="text-slate-800 mt-0.5">
                    {[company.streetAddress, company.city, company.stateRegion, company.postalCode, company.country]
                      .filter(Boolean)
                      .join(', ') || company.location || '—'}
                  </dd>
                </div>
                <div className="col-span-2 flex flex-wrap items-center gap-4">
                  {toSafeHttpUrl(company.website) && (
                    <a
                      href={toSafeHttpUrl(company.website)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                    >
                      Website
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {toSafeHttpUrl(company.linkedinUrl) && (
                    <a
                      href={toSafeHttpUrl(company.linkedinUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                    >
                      LinkedIn
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                {company.tags.length > 0 && (
                  <div className="col-span-2">
                    <dt className="text-slate-400">Account Tags</dt>
                    <dd className="text-slate-700 mt-0.5">{company.tags.join(' · ')}</dd>
                  </div>
                )}
              </dl>

              {company.notes && (
                <div>
                  <p className="text-xs font-medium text-slate-700 mb-1.5">Account Notes</p>
                  <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">{company.notes}</p>
                </div>
              )}

              {/* Account Contacts */}
              <div className="pt-2 border-t border-slate-200">
                <p className="text-xs font-medium text-slate-700 mb-2.5">
                  Contacts ({contacts.filter((c) => c.companyId === company.id).length})
                </p>
                {contacts.filter((c) => c.companyId === company.id).length === 0 ? (
                  <p className="text-xs text-slate-400">No contacts linked to this company.</p>
                ) : (
                  <div className="space-y-2">
                    {contacts
                      .filter((c) => c.companyId === company.id)
                      .map((ct) => (
                        <button
                          key={ct.id}
                          type="button"
                          onClick={() => onSelectRecord({ kind: 'contact', id: ct.id })}
                          className="w-full text-left py-2 px-3 rounded-md border border-slate-200 hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-900 truncate">
                              {ct.firstName} {ct.lastName}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {ct.jobTitle || ct.email} · {ct.buyingRole}
                            </p>
                          </div>
                          <span className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
                            {ct.leadScore}/100
                          </span>
                        </button>
                      ))}
                  </div>
                )}
              </div>

              {/* Account Deals */}
              <div className="pt-2 border-t border-slate-200">
                <p className="text-xs font-medium text-slate-700 mb-2.5">
                  Opportunities ({deals.filter((d) => d.companyId === company.id).length})
                </p>
                {deals.filter((d) => d.companyId === company.id).length === 0 ? (
                  <p className="text-xs text-slate-400">No deals linked to this company.</p>
                ) : (
                  <div className="space-y-2">
                    {deals
                      .filter((d) => d.companyId === company.id)
                      .map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => onSelectRecord({ kind: 'deal', id: d.id })}
                          className="w-full text-left py-2 px-3 rounded-md border border-slate-200 hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-900 truncate">{d.title}</p>
                            <p className={`text-[11px] ${STAGE_MAP[d.stage].accentClass}`}>
                              {STAGE_MAP[d.stage].label} · {d.forecastCategory}
                            </p>
                          </div>
                          <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 shrink-0">
                            {formatCurrency(d.value, currency)}
                          </span>
                        </button>
                      ))}
                  </div>
                )}
              </div>

              {/* Account Support Cases */}
              <div className="pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between mb-2.5">
                  <p className="text-xs font-medium text-slate-700">
                    Support Cases ({tickets.filter((t) => t.companyId === company.id).length})
                  </p>
                  <button
                    type="button"
                    onClick={() => onCreateTicket({ companyId: company.id })}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Log Case
                  </button>
                </div>
                {tickets.filter((t) => t.companyId === company.id).length === 0 ? (
                  <p className="text-xs text-slate-400">No support cases for this account.</p>
                ) : (
                  <div className="space-y-2">
                    {tickets
                      .filter((t) => t.companyId === company.id)
                      .map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => onSelectRecord({ kind: 'ticket', id: t.id })}
                          className="w-full text-left py-2 px-3 rounded-md border border-slate-200 hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-900 truncate">
                              <span className="font-mono text-blue-700 mr-1.5">{t.ticketNumber}</span>
                              {t.subject}
                            </p>
                            <p className="text-[11px] text-slate-500 capitalize">
                              {t.priority} · {t.status}
                            </p>
                          </div>
                          <span className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
                            {formatDateShort(t.slaDueDate)}
                          </span>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between bg-slate-50/70">
              {renderDeleteAction(() => onDeleteCompany(company.id))}
              <button
                type="button"
                onClick={() => onEditCompany(company)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Company
              </button>
            </div>
          </>
        )}

        {/* QUOTE DRAWER */}
        {quote && (
          <>
            <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-slate-500">
                  <span className="font-mono font-semibold text-blue-700">{quote.quoteNumber}</span>
                  <span aria-hidden="true"> · </span>
                  <span>Commercial Proposal</span>
                </p>
                <h2 className="font-display text-lg font-semibold text-slate-900 mt-0.5 break-words">
                  {quote.title}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {quote.paymentTerms} · {quote.billingFrequency} · {quote.contractTermMonths} months · Valid until {formatDateShort(quote.validUntil)}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close drawer"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                  <p className="text-xs text-slate-500">Quote Status</p>
                  <select
                    aria-label="Quote status"
                    value={quote.status}
                    onChange={(e) => void onChangeQuoteStatus(quote, e.target.value as QuoteStatus)}
                    className="mt-1 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:border-blue-600 cursor-pointer"
                  >
                    {QUOTE_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Grand Total</p>
                  <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-0.5">
                    {formatCurrency(quote.grandTotal, currency)}
                  </p>
                </div>
              </div>

              {/* Linked Parties */}
              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pb-4 border-b border-slate-200">
                <div>
                  <dt className="text-slate-400">Account</dt>
                  <dd className="text-slate-900 font-medium mt-0.5">{quote.companyName || '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Recipient</dt>
                  <dd className="text-slate-800 mt-0.5">{quote.contactName || '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Linked Deal</dt>
                  <dd className="text-slate-800 mt-0.5 truncate">{quote.dealTitle || '—'}</dd>
                </div>
              </dl>

              {/* Line Items Table */}
              <div>
                <p className="text-xs font-medium text-slate-700 mb-2.5">
                  Line Items ({quote.lineItems.length})
                </p>
                {quote.lineItems.length === 0 ? (
                  <p className="text-xs text-slate-400">No line items in this quote.</p>
                ) : (
                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                          <th className="py-2 px-3">Item</th>
                          <th className="py-2 px-2 text-right">Qty</th>
                          <th className="py-2 px-2 text-right">Unit</th>
                          <th className="py-2 px-2 text-right">Disc</th>
                          <th className="py-2 px-3 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {quote.lineItems.map((item) => (
                          <tr key={item.id}>
                            <td className="py-2.5 px-3">
                              <div className="font-medium text-slate-900">{item.name}</div>
                              {item.sku && <div className="font-mono text-[10px] text-slate-400">{item.sku}</div>}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700">
                              {item.quantity}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600">
                              {formatCurrency(item.unitPrice, currency)}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-500">
                              {item.discountPercent > 0 ? `${item.discountPercent}%` : '—'}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900">
                              {formatCurrency(item.total, currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="mt-4 space-y-1.5 text-xs max-w-xs ml-auto">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">{formatCurrency(quote.subtotal, currency)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Discounts</span>
                    <span className="font-mono tabular-nums">
                      -{formatCurrency(quote.discountTotal, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Tax ({quote.taxRate}%)</span>
                    <span className="font-mono tabular-nums">{formatCurrency(quote.taxAmount, currency)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-semibold text-slate-900">
                    <span>Grand Total</span>
                    <span className="font-mono tabular-nums">{formatCurrency(quote.grandTotal, currency)}</span>
                  </div>
                </div>
              </div>

              {quote.termsAndConditions && (
                <div className="pt-2 border-t border-slate-200">
                  <p className="text-xs font-medium text-slate-700 mb-1.5">Terms & Conditions</p>
                  <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">
                    {quote.termsAndConditions}
                  </p>
                </div>
              )}

              {quote.notes && (
                <div className="pt-2 border-t border-slate-200">
                  <p className="text-xs font-medium text-slate-700 mb-1.5">Internal Notes</p>
                  <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">{quote.notes}</p>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between bg-slate-50/70">
              {renderDeleteAction(() => onDeleteQuote(quote.id))}
              <button
                type="button"
                onClick={() => onEditQuote(quote)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Quote
              </button>
            </div>
          </>
        )}

        {/* SUPPORT TICKET DRAWER */}
        {ticket && (
          <>
            <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-slate-500">
                  <span className="font-mono font-semibold text-blue-700">{ticket.ticketNumber}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="capitalize">{ticket.priority} priority</span>
                  <span aria-hidden="true"> · </span>
                  <span>{ticket.category}</span>
                </p>
                <h2 className="font-display text-lg font-semibold text-slate-900 mt-0.5 break-words">
                  {ticket.subject}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Channel: {ticket.channel} · SLA Due: {formatDateShort(ticket.slaDueDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close drawer"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                  <p className="text-xs text-slate-500">Case Status</p>
                  <select
                    aria-label="Case status"
                    value={ticket.status}
                    onChange={(e) => void onChangeTicketStatus(ticket, e.target.value as TicketStatus)}
                    className="mt-1 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:border-blue-600 cursor-pointer"
                  >
                    {TICKET_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="text-right text-xs">
                  <p className="text-slate-400">Assigned Team / Owner</p>
                  <p className="font-medium text-slate-900 mt-1">{ticket.assignee || 'Unassigned'}</p>
                </div>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pb-4 border-b border-slate-200">
                <div>
                  <dt className="text-slate-400">Account</dt>
                  <dd className="text-slate-900 font-medium mt-0.5">{ticket.companyName || '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Contact</dt>
                  <dd className="text-slate-800 mt-0.5">{ticket.contactName || '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Related Deal</dt>
                  <dd className="text-slate-800 mt-0.5 truncate">{ticket.dealTitle || '—'}</dd>
                </div>
              </dl>

              {ticket.description && (
                <div>
                  <p className="text-xs font-medium text-slate-700 mb-1.5">Issue Description</p>
                  <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">{ticket.description}</p>
                </div>
              )}

              {ticket.resolutionNotes && (
                <div className="pt-2 border-t border-slate-200">
                  <p className="text-xs font-medium text-slate-700 mb-1.5">Investigation & Resolution Notes</p>
                  <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">
                    {ticket.resolutionNotes}
                  </p>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between bg-slate-50/70">
              {renderDeleteAction(() => onDeleteTicket(ticket.id))}
              <button
                type="button"
                onClick={() => onEditTicket(ticket)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Case
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
