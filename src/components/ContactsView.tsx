import { useMemo, useState } from 'react';
import { Download, LayoutGrid, List, Plus } from 'lucide-react';
import {
  BUYING_ROLES,
  CONTACT_STATUSES,
  LEAD_SOURCES,
  LIFECYCLE_STAGES,
  formatDateShort,
  getInitials,
  type BuyingRole,
  type Contact,
  type ContactStatus,
  type LeadSource,
  type LifecycleStage,
} from '../types/crm';
import { exportContactsToCsv } from '../lib/crmService';

interface ContactsViewProps {
  contacts: Contact[];
  loading: boolean;
  searchQuery: string;
  onNewContact: () => void;
  onSelectContact: (contact: Contact) => void;
}

const STATUS_TEXT_CLASS: Record<ContactStatus, string> = {
  Lead: 'text-blue-700',
  Active: 'text-amber-700',
  Customer: 'text-emerald-700',
  Inactive: 'text-slate-500',
};

export function ContactsView({
  contacts,
  loading,
  searchQuery,
  onNewContact,
  onSelectContact,
}: ContactsViewProps) {
  const [statusFilter, setStatusFilter] = useState<ContactStatus | 'All'>('All');
  const [roleFilter, setRoleFilter] = useState<BuyingRole | 'All'>('All');
  const [lifecycleFilter, setLifecycleFilter] = useState<LifecycleStage | 'All'>('All');
  const [sourceFilter, setSourceFilter] = useState<LeadSource | 'All'>('All');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  const filteredContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return contacts.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (roleFilter !== 'All' && c.buyingRole !== roleFilter) return false;
      if (lifecycleFilter !== 'All' && c.lifecycleStage !== lifecycleFilter) return false;
      if (sourceFilter !== 'All' && c.leadSource !== sourceFilter) return false;
      if (!q) return true;
      const fullName = `${c.firstName} ${c.lastName}`.toLowerCase();
      return (
        fullName.includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.companyName.toLowerCase().includes(q) ||
        c.jobTitle.toLowerCase().includes(q) ||
        c.department.toLowerCase().includes(q) ||
        c.buyingRole.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        c.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [contacts, searchQuery, statusFilter, roleFilter, lifecycleFilter, sourceFilter]);

  if (loading) {
    return (
      <div className="bg-white border border-slate-200/85 rounded-[20px] overflow-hidden">
        <div className="p-4 border-b border-slate-200 h-14 animate-pulse bg-slate-50" />
        <div className="divide-y divide-slate-100">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 px-6 flex items-center gap-4 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filter toolbar */}
      <div className="bg-white border border-slate-200/85 rounded-[20px] px-5 py-3 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg overflow-x-auto">
          {(['All', ...CONTACT_STATUSES] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                statusFilter === status
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            aria-label="Filter contacts by buying role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as BuyingRole | 'All')}
            className="text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-600"
          >
            <option value="All">All Buying Roles</option>
            {BUYING_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter contacts by lifecycle stage"
            value={lifecycleFilter}
            onChange={(e) => setLifecycleFilter(e.target.value as LifecycleStage | 'All')}
            className="text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-600"
          >
            <option value="All">All Lifecycle</option>
            {LIFECYCLE_STAGES.map((ls) => (
              <option key={ls} value={ls}>
                {ls}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter contacts by lead source"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as LeadSource | 'All')}
            className="text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-600"
          >
            <option value="All">All Sources</option>
            {LEAD_SOURCES.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={filteredContacts.length === 0}
            onClick={() => exportContactsToCsv(filteredContacts)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>

          <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'cards' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Cards
            </button>
          </div>
        </div>
      </div>

      {contacts.length === 0 ? (
        <div className="bg-white border border-slate-200/85 rounded-[20px] py-16 px-6 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900">
            No contacts added yet
          </h3>
          <p className="text-sm text-slate-500 mt-1 mb-5 max-w-md mx-auto">
            Store economic buyers, champions, and stakeholders with full buying role, seniority, lead score, and timezone data.
          </p>
          <button
            type="button"
            onClick={onNewContact}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add First Contact
          </button>
        </div>
      ) : filteredContacts.length === 0 ? (
        <div className="bg-white border border-slate-200/85 rounded-[20px] py-12 px-6 text-center text-sm text-slate-500">
          No contacts match your filter criteria.
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-white border border-slate-200/85 rounded-[20px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-5">Stakeholder</th>
                  <th className="py-2.5 px-4">Account & Department</th>
                  <th className="py-2.5 px-4">Buying Role & Stage</th>
                  <th className="py-2.5 px-4">Email & Channels</th>
                  <th className="py-2.5 px-4 text-right">Lead Score</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-5 text-right">Last Touch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredContacts.map((contact) => (
                  <tr
                    key={contact.id}
                    onClick={() => onSelectContact(contact)}
                    className="hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-3">
                        <span className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-display text-xs font-semibold flex items-center justify-center shrink-0">
                          {getInitials(contact.firstName, contact.lastName)}
                        </span>
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 whitespace-nowrap">
                            {contact.firstName} {contact.lastName}
                            {contact.doNotContact && (
                              <span className="text-[11px] font-medium text-red-700 ml-1.5">· DNC</span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 truncate max-w-[180px]">
                            {contact.jobTitle || contact.seniority}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="text-slate-900 font-medium">{contact.companyName || '—'}</div>
                      <div className="text-slate-500">
                        {[contact.department, contact.seniority].filter(Boolean).join(' · ') || '—'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <div className="text-slate-800 font-medium">{contact.buyingRole}</div>
                      <div className="text-slate-500">{contact.lifecycleStage} · {contact.leadSource}</div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="font-mono text-slate-700 truncate max-w-[200px]">{contact.email}</div>
                      <div className="font-mono tabular-nums text-slate-500">
                        {contact.phone || contact.mobilePhone || '—'} · Pref: {contact.preferredChannel}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <span
                        className={`font-mono tabular-nums text-xs font-semibold ${
                          contact.leadScore >= 80
                            ? 'text-emerald-700'
                            : contact.leadScore >= 50
                            ? 'text-blue-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {contact.leadScore}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">/100</span>
                    </td>
                    <td className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${STATUS_TEXT_CLASS[contact.status]}`}>
                      {contact.status}
                    </td>
                    <td className="py-3 px-5 text-right text-xs whitespace-nowrap">
                      <div className="font-mono tabular-nums text-slate-600">
                        {formatDateShort(contact.lastContactedAt)}
                      </div>
                      {contact.location && (
                        <div className="text-[11px] text-slate-400">{contact.location}</div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-2.5 border-t border-slate-200 bg-slate-50/50 text-xs text-slate-500 font-mono tabular-nums">
            Showing {filteredContacts.length} of {contacts.length} contacts
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredContacts.map((contact) => (
            <article
              key={contact.id}
              onClick={() => onSelectContact(contact)}
              className="bg-white border border-slate-200/85 rounded-[20px] p-5 hover:border-slate-300 transition-colors cursor-pointer flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-display text-sm font-semibold flex items-center justify-center shrink-0">
                      {getInitials(contact.firstName, contact.lastName)}
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-display text-sm font-semibold text-slate-900 truncate">
                        {contact.firstName} {contact.lastName}
                      </h3>
                      <p className="text-xs text-slate-500 truncate">
                        {[contact.jobTitle, contact.companyName].filter(Boolean).join(' · ') || 'Individual'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono tabular-nums text-xs font-semibold text-blue-700">
                      {contact.leadScore}/100
                    </p>
                    <p className={`text-[11px] font-medium ${STATUS_TEXT_CLASS[contact.status]}`}>
                      {contact.status}
                    </p>
                  </div>
                </div>

                <div className="mt-3.5 pt-3 border-t border-slate-100 grid grid-cols-2 gap-y-2 gap-x-3 text-xs">
                  <div>
                    <p className="text-[11px] text-slate-400">Buying Role</p>
                    <p className="text-slate-800 font-medium truncate">{contact.buyingRole}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">Lifecycle & Seniority</p>
                    <p className="text-slate-700 truncate">{contact.lifecycleStage} · {contact.seniority}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-[11px] text-slate-400">Direct Contact</p>
                    <p className="font-mono text-slate-700 truncate">{contact.email}</p>
                    {(contact.phone || contact.mobilePhone) && (
                      <p className="font-mono tabular-nums text-slate-500 text-[11px]">
                        {[contact.phone, contact.mobilePhone].filter(Boolean).join(' / ')}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span className="truncate">
                  {contact.preferredChannel} · {contact.location || contact.timezone || contact.leadSource}
                </span>
                <span className="font-mono tabular-nums shrink-0 ml-2">
                  {contact.lastContactedAt ? formatDateShort(contact.lastContactedAt) : 'Not contacted'}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
