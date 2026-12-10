import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ACCOUNT_HEALTH_LEVELS,
  ACCOUNT_TIERS,
  DEAL_TYPES,
  FORECAST_CATEGORIES,
  LEAD_SOURCES,
  STAGE_MAP,
  formatCurrency,
  getBantScore,
  type Company,
  type Contact,
  type CurrencyCode,
  type Deal,
  type Product,
  type Quote,
  type SupportTicket,
} from '../types/crm';

interface AnalyticsViewProps {
  companies: Company[];
  contacts: Contact[];
  deals: Deal[];
  products: Product[];
  quotes: Quote[];
  tickets: SupportTicket[];
  currency: CurrencyCode;
  loading: boolean;
}

const FORECAST_COLORS: Record<string, string> = {
  Closed: '#16A34A',
  Commit: '#1D4ED8',
  'Best Case': '#2563EB',
  Pipeline: '#64748B',
  Omitted: '#CBD5E1',
};

const DEAL_TYPE_COLORS = ['#1D4ED8', '#2563EB', '#16A34A', '#D97706', '#64748B'];

export function AnalyticsView({
  companies,
  contacts,
  deals,
  products,
  quotes,
  tickets,
  currency,
  loading,
}: AnalyticsViewProps) {
  const summary = useMemo(() => {
    const openDeals = deals.filter((d) => !STAGE_MAP[d.stage].isTerminal);
    const wonDeals = deals.filter((d) => d.stage === 'closed_won');
    const lostDeals = deals.filter((d) => d.stage === 'closed_lost');

    const totalOpen = openDeals.reduce((s, d) => s + d.value, 0);
    const weighted = openDeals.reduce((s, d) => s + (d.value * d.probability) / 100, 0);
    const totalArrPipeline = openDeals.reduce((s, d) => s + d.recurringValue, 0);
    const totalAccountArr = companies.reduce((s, c) => s + c.arr, 0);
    const avgDealSize = openDeals.length > 0 ? totalOpen / openDeals.length : 0;
    const avgBant =
      openDeals.length > 0
        ? (openDeals.reduce((s, d) => s + getBantScore(d), 0) / openDeals.length).toFixed(1)
        : '0.0';
    const decided = wonDeals.length + lostDeals.length;
    const winRate = decided > 0 ? Math.round((wonDeals.length / decided) * 100) : null;
    const avgLeadScore =
      contacts.length > 0
        ? Math.round(contacts.reduce((s, c) => s + c.leadScore, 0) / contacts.length)
        : 0;

    return {
      totalOpen,
      weighted,
      totalArrPipeline,
      totalAccountArr,
      avgDealSize,
      avgBant,
      winRate,
      avgLeadScore,
    };
  }, [companies, contacts, deals]);

  const forecastData = useMemo(() => {
    return FORECAST_CATEGORIES.map((category) => {
      const matching = deals.filter((d) => d.forecastCategory === category);
      const total = matching.reduce((s, d) => s + d.value, 0);
      const weighted = matching.reduce((s, d) => s + (d.value * d.probability) / 100, 0);
      return {
        category,
        total,
        weighted: Math.round(weighted),
        count: matching.length,
      };
    });
  }, [deals]);

  const monthlyCloseData = useMemo(() => {
    const buckets = new Map<string, { month: string; raw: number; weighted: number; count: number }>();
    for (const d of deals) {
      if (d.stage === 'closed_lost' || !d.expectedCloseDate) continue;
      const monthKey = d.expectedCloseDate.slice(0, 7); // YYYY-MM
      const existing = buckets.get(monthKey) ?? { month: monthKey, raw: 0, weighted: 0, count: 0 };
      existing.raw += d.value;
      existing.weighted += Math.round((d.value * d.probability) / 100);
      existing.count += 1;
      buckets.set(monthKey, existing);
    }
    return Array.from(buckets.values()).sort((a, b) => a.month.localeCompare(b.month));
  }, [deals]);

  const dealTypeData = useMemo(() => {
    return DEAL_TYPES.map((type) => {
      const matching = deals.filter((d) => d.dealType === type && d.stage !== 'closed_lost');
      return {
        type,
        value: matching.reduce((s, d) => s + d.value, 0),
        recurring: matching.reduce((s, d) => s + d.recurringValue, 0),
        count: matching.length,
      };
    }).filter((r) => r.count > 0 || r.value > 0);
  }, [deals]);

  const leadSourceAttribution = useMemo(() => {
    return LEAD_SOURCES.map((src) => {
      const srcContacts = contacts.filter((c) => c.leadSource === src);
      const srcDeals = deals.filter((d) => d.leadSource === src && d.stage !== 'closed_lost');
      const pipelineValue = srcDeals.reduce((s, d) => s + d.value, 0);
      return {
        source: src,
        contacts: srcContacts.length,
        deals: srcDeals.length,
        pipelineValue,
      };
    }).filter((r) => r.contacts > 0 || r.deals > 0);
  }, [contacts, deals]);

  const tierHealthMatrix = useMemo(() => {
    return ACCOUNT_TIERS.map((tier) => {
      const tierAccounts = companies.filter((c) => c.accountTier === tier);
      const arr = tierAccounts.reduce((s, c) => s + c.arr, 0);
      const mrr = tierAccounts.reduce((s, c) => s + c.mrr, 0);
      const atRisk = tierAccounts.filter(
        (c) => c.healthStatus === 'At Risk' || c.healthStatus === 'Needs Attention'
      ).length;
      const openCases = tickets.filter(
        (t) =>
          t.status !== 'Resolved' &&
          t.status !== 'Closed' &&
          tierAccounts.some((c) => c.id === t.companyId)
      ).length;
      return { tier, accounts: tierAccounts.length, arr, mrr, atRisk, openCases };
    });
  }, [companies, tickets]);

  const healthBreakdown = useMemo(() => {
    return ACCOUNT_HEALTH_LEVELS.map((health) => {
      const matching = companies.filter((c) => c.healthStatus === health);
      return {
        health,
        count: matching.length,
        arr: matching.reduce((s, c) => s + c.arr, 0),
      };
    });
  }, [companies]);

  const commercialOps = useMemo(() => {
    const totalQuoteVal = quotes.reduce((s, q) => s + q.grandTotal, 0);
    const totalQuoteDiscount = quotes.reduce((s, q) => s + q.discountTotal, 0);
    const totalQuoteSub = quotes.reduce((s, q) => s + q.subtotal, 0);
    const avgDiscountPct = totalQuoteSub > 0 ? ((totalQuoteDiscount / totalQuoteSub) * 100).toFixed(1) : '0.0';
    const activeSkus = products.filter((p) => p.active);
    const avgGrossMargin =
      activeSkus.length > 0
        ? Math.round(
            activeSkus
              .filter((p) => p.unitPrice > 0)
              .reduce((s, p) => s + ((p.unitPrice - p.unitCost) / p.unitPrice) * 100, 0) /
              Math.max(1, activeSkus.filter((p) => p.unitPrice > 0).length)
          )
        : 0;
    return { totalQuoteVal, avgDiscountPct, avgGrossMargin };
  }, [quotes, products]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="bg-white border border-slate-200 rounded-lg p-5 h-24 animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-lg h-80 animate-pulse" />
          <div className="bg-white border border-slate-200 rounded-lg h-80 animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Executive Bento KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="bg-slate-900 text-white rounded-[20px] p-5">
          <p className="text-xs font-medium text-slate-300">Active ARR Book</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-white mt-1.5">
            {formatCurrency(summary.totalAccountArr, currency)}
          </p>
          <p className="text-xs text-slate-400 mt-1.5 font-mono tabular-nums">
            +{formatCurrency(summary.totalArrPipeline, currency, true)} ARR in pipeline
          </p>
        </div>

        <div className="bg-white border border-slate-200/85 rounded-[20px] p-5">
          <p className="text-xs font-medium text-slate-500">Average Open Deal Size</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1.5">
            {formatCurrency(summary.avgDealSize, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
            Avg BANT qualification: {summary.avgBant} / 4.0
          </p>
        </div>

        <div className="bg-white border border-slate-200/85 rounded-[20px] p-5">
          <p className="text-xs font-medium text-slate-500">Weighted Forecast Coverage</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-blue-700 mt-1.5">
            {formatCurrency(summary.weighted, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
            {summary.winRate !== null ? `${summary.winRate}% historical win rate` : 'No decided deals yet'}
          </p>
        </div>

        <div className="bg-white border border-slate-200/85 rounded-[20px] p-5">
          <p className="text-xs font-medium text-slate-500">Commercial Margin & Discounting</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1.5">
            {commercialOps.avgGrossMargin}% margin
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
            {commercialOps.avgDiscountPct}% avg quote discount · {summary.avgLeadScore} avg lead score
          </p>
        </div>
      </div>

      {/* Forecast Category & Monthly Close Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200/85 rounded-[20px] p-6">
          <div className="mb-5">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Revenue by Forecast Category
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Unweighted vs. probability-weighted roll-up across Commit, Best Case, Pipeline, and Closed
            </p>
          </div>
          {deals.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
              Add opportunities to populate forecast analytics.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={forecastData} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="category" axisLine={false} tickLine={false} tick={{ fill: '#475569', fontSize: 12 }} />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={72}
                    tick={{ fill: '#64748B', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                    tickFormatter={(v) => formatCurrency(Number(v), currency, true)}
                  />
                  <Tooltip
                    cursor={{ fill: '#F1F5F9' }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #CBD5E1',
                      borderRadius: '8px',
                      fontSize: '12px',
                      boxShadow: 'none',
                    }}
                    formatter={(val: unknown, name: unknown) => [
                      formatCurrency(Number(val), currency),
                      name === 'total' ? 'Total Value' : 'Weighted Forecast',
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="total" name="Total Value" radius={[4, 4, 0, 0]} maxBarSize={36}>
                    {forecastData.map((entry) => (
                      <Cell key={entry.category} fill={FORECAST_COLORS[entry.category] || '#2563EB'} />
                    ))}
                  </Bar>
                  <Bar dataKey="weighted" name="Weighted" fill="#93C5FD" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200/85 rounded-[20px] p-6">
          <div className="mb-5">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Expected Close Timeline
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Scheduled closing revenue by calendar month (excluding Closed Lost)
            </p>
          </div>
          {monthlyCloseData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
              Set expected close dates on deals to view monthly revenue cadence.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyCloseData} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#475569', fontSize: 12, fontFamily: 'JetBrains Mono, monospace' }} />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={72}
                    tick={{ fill: '#64748B', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                    tickFormatter={(v) => formatCurrency(Number(v), currency, true)}
                  />
                  <Tooltip
                    cursor={{ fill: '#F1F5F9' }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #CBD5E1',
                      borderRadius: '8px',
                      fontSize: '12px',
                      boxShadow: 'none',
                    }}
                    formatter={(val: unknown, name: unknown) => [
                      formatCurrency(Number(val), currency),
                      name === 'raw' ? 'Total Scheduled' : 'Weighted Expected',
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="raw" name="Total Scheduled" fill="#1E293B" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="weighted" name="Weighted Expected" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Deal Type Mix & Lead Source Attribution */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200/85 rounded-[20px] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Revenue Mix by Deal Type
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Active and won contract totals separated by motion (New Business, Expansion, Renewal, Pilot)
            </p>
          </div>
          {dealTypeData.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">No active deal type data yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-6">Deal Type</th>
                    <th className="py-2.5 px-4 text-right">Deals</th>
                    <th className="py-2.5 px-4 text-right">Recurring ARR</th>
                    <th className="py-2.5 px-6 text-right">Total Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {dealTypeData.map((row, idx) => (
                    <tr key={row.type}>
                      <td className="py-3 px-6 font-medium text-slate-900 flex items-center gap-2">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: DEAL_TYPE_COLORS[idx % DEAL_TYPE_COLORS.length] }}
                          aria-hidden="true"
                        />
                        {row.type}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">{row.count}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                        {formatCurrency(row.recurring, currency)}
                      </td>
                      <td className="py-3 px-6 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatCurrency(row.value, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200/85 rounded-[20px] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Lead Source Attribution
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Contacts captured and active pipeline generated by acquisition channel
            </p>
          </div>
          {leadSourceAttribution.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">No attribution data yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-6">Channel</th>
                    <th className="py-2.5 px-4 text-right">Contacts</th>
                    <th className="py-2.5 px-4 text-right">Deals</th>
                    <th className="py-2.5 px-6 text-right">Pipeline Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {leadSourceAttribution.map((row) => (
                    <tr key={row.source}>
                      <td className="py-3 px-6 font-medium text-slate-900">{row.source}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">{row.contacts}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">{row.deals}</td>
                      <td className="py-3 px-6 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatCurrency(row.pipelineValue, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Account Portfolio Tier & Health Matrix */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2 bg-white border border-slate-200/85 rounded-[20px] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Account Portfolio by Segment Tier
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Recurring revenue, risk count, and active support load across Strategic, Enterprise, Mid-Market, and SMB
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-6">Tier</th>
                  <th className="py-2.5 px-4 text-right">Accounts</th>
                  <th className="py-2.5 px-4 text-right">MRR</th>
                  <th className="py-2.5 px-4 text-right">ARR</th>
                  <th className="py-2.5 px-4 text-right">At Risk / Attention</th>
                  <th className="py-2.5 px-6 text-right">Open Cases</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {tierHealthMatrix.map((row) => (
                  <tr key={row.tier}>
                    <td className="py-3 px-6 font-medium text-slate-900">{row.tier}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">{row.accounts}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {formatCurrency(row.mrr, currency)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatCurrency(row.arr, currency)}
                    </td>
                    <td className={`py-3 px-4 text-right font-mono tabular-nums ${row.atRisk > 0 ? 'text-amber-700 font-medium' : 'text-slate-500'}`}>
                      {row.atRisk}
                    </td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums text-slate-600">{row.openCases}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white border border-slate-200/85 rounded-[20px] p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Account Health Distribution
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-5">
            ARR concentration by customer health classification
          </p>
          <div className="space-y-4">
            {healthBreakdown.map((item) => {
              const colorClass =
                item.health === 'Healthy'
                  ? 'text-emerald-700'
                  : item.health === 'Expanding'
                  ? 'text-blue-700'
                  : item.health === 'Needs Attention'
                  ? 'text-amber-700'
                  : 'text-red-700';
              const barColor =
                item.health === 'Healthy'
                  ? 'bg-emerald-600'
                  : item.health === 'Expanding'
                  ? 'bg-blue-600'
                  : item.health === 'Needs Attention'
                  ? 'bg-amber-500'
                  : 'bg-red-600';
              const pct = companies.length > 0 ? Math.round((item.count / companies.length) * 100) : 0;
              return (
                <div key={item.health}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className={`font-medium ${colorClass}`}>{item.health}</span>
                    <span className="font-mono tabular-nums text-slate-600">
                      {item.count} acct · {formatCurrency(item.arr, currency, true)} ARR
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full ${barColor} rounded-full`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
