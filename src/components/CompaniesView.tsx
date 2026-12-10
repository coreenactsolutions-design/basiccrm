import { useMemo, useState } from 'react';
import { Download, ExternalLink, LayoutGrid, List, Plus } from 'lucide-react';
import {
  ACCOUNT_HEALTH_LEVELS,
  ACCOUNT_TIERS,
  COMPANY_STATUSES,
  formatCurrency,
  formatDateShort,
  toSafeHttpUrl,
  type AccountHealth,
  type AccountTier,
  type Company,
  type CompanyStatus,
  type Contact,
  type CurrencyCode,
  type Deal,
  type SupportTicket,
} from '../types/crm';
import { exportCompaniesToCsv, getCompanyMetrics } from '../lib/crmService';

interface CompaniesViewProps {
  companies: Company[];
  contacts: Contact[];
  deals: Deal[];
  tickets: SupportTicket[];
  currency: CurrencyCode;
  loading: boolean;
  searchQuery: string;
  onNewCompany: () => void;
  onSelectCompany: (company: Company) => void;
}

const COMPANY_STATUS_CLASS: Record<CompanyStatus, string> = {
  Prospect: 'text-blue-700',
  Customer: 'text-emerald-700',
  Partner: 'text-amber-700',
  Churned: 'text-red-700',
};

const HEALTH_CLASS: Record<AccountHealth, string> = {
  Healthy: 'text-emerald-700',
  Expanding: 'text-blue-700',
  'Needs Attention': 'text-amber-700 font-medium',
  'At Risk': 'text-red-700 font-semibold',
};

export function CompaniesView({
  companies,
  contacts,
  deals,
  tickets,
  currency,
  loading,
  searchQuery,
  onNewCompany,
  onSelectCompany,
}: CompaniesViewProps) {
  const [statusFilter, setStatusFilter] = useState<CompanyStatus | 'All'>('All');
  const [tierFilter, setTierFilter] = useState<AccountTier | 'All'>('All');
  const [healthFilter, setHealthFilter] = useState<AccountHealth | 'All'>('All');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  const filteredCompanies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return companies.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (tierFilter !== 'All' && c.accountTier !== tierFilter) return false;
      if (healthFilter !== 'All' && c.healthStatus !== healthFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        c.accountOwner.toLowerCase().includes(q) ||
        c.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [companies, searchQuery, statusFilter, tierFilter, healthFilter]);

  if (loading) {
    return (
      <div className="bg-white border border-slate-200/85 rounded-[20px] overflow-hidden">
        <div className="p-4 border-b border-slate-200 h-14 animate-pulse bg-slate-50" />
        <div className="divide-y divide-slate-100">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-14 px-6 flex items-center gap-4 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200/85 rounded-[20px] px-5 py-3 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg overflow-x-auto">
          {(['All', ...COMPANY_STATUSES] as const).map((status) => (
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
            aria-label="Filter companies by tier"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value as AccountTier | 'All')}
            className="text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-600"
          >
            <option value="All">All Tiers</option>
            {ACCOUNT_TIERS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter companies by health"
            value={healthFilter}
            onChange={(e) => setHealthFilter(e.target.value as AccountHealth | 'All')}
            className="text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-600"
          >
            <option value="All">All Health</option>
            {ACCOUNT_HEALTH_LEVELS.map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={filteredCompanies.length === 0}
            onClick={() => exportCompaniesToCsv(filteredCompanies)}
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

      {companies.length === 0 ? (
        <div className="bg-white border border-slate-200/85 rounded-[20px] py-16 px-6 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900">
            No company accounts yet
          </h3>
          <p className="text-sm text-slate-500 mt-1 mb-5 max-w-md mx-auto">
            Track enterprise firmographics, ARR/MRR, billing terms, health status, renewal dates, and account-level pipeline.
          </p>
          <button
            type="button"
            onClick={onNewCompany}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add First Company
          </button>
        </div>
      ) : filteredCompanies.length === 0 ? (
        <div className="bg-white border border-slate-200/85 rounded-[20px] py-12 px-6 text-center text-sm text-slate-500">
          No companies match your filter criteria.
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-white border border-slate-200/85 rounded-[20px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-5">Company Account</th>
                  <th className="py-2.5 px-4">Tier, Industry & Size</th>
                  <th className="py-2.5 px-4">HQ & Billing</th>
                  <th className="py-2.5 px-4">Status & Health</th>
                  <th className="py-2.5 px-4 text-right">ARR / Renewal</th>
                  <th className="py-2.5 px-4 text-right">Records</th>
                  <th className="py-2.5 px-5 text-right">Open Pipeline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredCompanies.map((company) => {
                  const stats = getCompanyMetrics(company, contacts, deals, tickets);
                  const safeWebsite = toSafeHttpUrl(company.website);
                  return (
                    <tr
                      key={company.id}
                      onClick={() => onSelectCompany(company)}
                      className="hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-5">
                        <div className="font-medium text-slate-900">{company.name}</div>
                        <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                          {safeWebsite ? (
                            <a
                              href={safeWebsite}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 hover:text-blue-700"
                            >
                              <span className="truncate max-w-[160px]">
                                {company.domain || company.website.replace(/^https?:\/\//i, '')}
                              </span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          ) : (
                            <span>{company.domain || '—'}</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="text-slate-900 font-medium">
                          {company.accountTier} · {company.industry}
                        </div>
                        <div className="text-slate-500 font-mono tabular-nums">
                          {company.employeeCount > 0 ? `${company.employeeCount.toLocaleString()} emp` : company.size}
                          {company.annualRevenue > 0
                            ? ` · ${formatCurrency(company.annualRevenue, currency, true)} rev`
                            : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        <div>{company.location || [company.city, company.country].filter(Boolean).join(', ') || '—'}</div>
                        <div className="text-slate-400">
                          {company.billingTerms}
                          {company.accountOwner ? ` · ${company.accountOwner}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <div className={`font-medium ${COMPANY_STATUS_CLASS[company.status]}`}>{company.status}</div>
                        <div className={HEALTH_CLASS[company.healthStatus]}>{company.healthStatus}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                        <div className="font-semibold text-slate-900">
                          {company.arr > 0 ? formatCurrency(company.arr, currency) : '—'}
                        </div>
                        <div className="text-slate-400">
                          {company.renewalDate ? `Ren ${formatDateShort(company.renewalDate)}` : 'No renewal'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        <div>{stats.contactCount} contacts</div>
                        <div className={stats.openTicketCount > 0 ? 'text-amber-700' : 'text-slate-400'}>
                          {stats.openTicketCount} open cases
                        </div>
                      </td>
                      <td className="py-3 px-5 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {stats.openPipeline > 0 ? formatCurrency(stats.openPipeline, currency) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-2.5 border-t border-slate-200 bg-slate-50/50 text-xs text-slate-500 font-mono tabular-nums">
            Showing {filteredCompanies.length} of {companies.length} accounts
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredCompanies.map((company) => {
            const stats = getCompanyMetrics(company, contacts, deals, tickets);
            return (
              <article
                key={company.id}
                onClick={() => onSelectCompany(company)}
                className="bg-white border border-slate-200/85 rounded-[20px] p-5 hover:border-slate-300 transition-colors cursor-pointer flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500">
                        <span>{company.accountTier}</span>
                        <span aria-hidden="true"> · </span>
                        <span className={`font-medium ${COMPANY_STATUS_CLASS[company.status]}`}>{company.status}</span>
                        <span aria-hidden="true"> · </span>
                        <span className={HEALTH_CLASS[company.healthStatus]}>{company.healthStatus}</span>
                      </p>
                      <h3 className="font-display text-base font-semibold text-slate-900 mt-1 truncate">
                        {company.name}
                      </h3>
                      <p className="text-xs text-slate-500 truncate">
                        {company.industry} · {company.location || 'No HQ set'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <p className="text-[11px] text-slate-400">Active ARR</p>
                      <p className="font-mono tabular-nums font-semibold text-emerald-700 mt-0.5">
                        {company.arr > 0 ? formatCurrency(company.arr, currency, true) : '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-400">Open Pipeline</p>
                      <p className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                        {stats.openPipeline > 0 ? formatCurrency(stats.openPipeline, currency, true) : '—'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-slate-400">Annual Rev</p>
                      <p className="font-mono tabular-nums text-slate-700 mt-0.5">
                        {company.annualRevenue > 0 ? formatCurrency(company.annualRevenue, currency, true) : '—'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span className="font-mono tabular-nums">
                    {stats.contactCount} contacts · {stats.dealCount} deals · {stats.openTicketCount} cases
                  </span>
                  <span>{company.billingTerms}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
