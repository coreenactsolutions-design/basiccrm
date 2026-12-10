import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, ArrowUpRight, CheckCircle2, Database, Plus } from 'lucide-react';
import {
  DEAL_STAGES,
  STAGE_MAP,
  formatCurrency,
  formatDateShort,
  getBantScore,
  getDueDateState,
  type Activity,
  type Company,
  type Contact,
  type CurrencyCode,
  type Deal,
  type NavSection,
  type Product,
  type Quote,
  type SupportTicket,
} from '../types/crm';

interface OverviewViewProps {
  companies: Company[];
  contacts: Contact[];
  deals: Deal[];
  activities: Activity[];
  products: Product[];
  quotes: Quote[];
  tickets: SupportTicket[];
  currency: CurrencyCode;
  loading: boolean;
  canSeedSample: boolean;
  seeding: boolean;
  onSeedSample: () => Promise<void>;
  onNavigate: (section: NavSection) => void;
  onOpenNewDeal: () => void;
  onOpenNewActivity: () => void;
  onSelectDeal: (deal: Deal) => void;
  onSelectQuote: (quote: Quote) => void;
  onSelectTicket: (ticket: SupportTicket) => void;
  onCompleteActivity: (activity: Activity) => Promise<void>;
}

const STAGE_BAR_COLORS: Record<string, string> = {
  lead: '#64748B',
  qualified: '#2563EB',
  proposal: '#D97706',
  negotiation: '#1D4ED8',
  closed_won: '#16A34A',
  closed_lost: '#DC2626',
};

export function OverviewView({
  companies,
  contacts,
  deals,
  activities,
  products,
  quotes,
  tickets,
  currency,
  loading,
  canSeedSample,
  seeding,
  onSeedSample,
  onNavigate,
  onOpenNewDeal,
  onOpenNewActivity,
  onSelectDeal,
  onSelectQuote,
  onSelectTicket,
  onCompleteActivity,
}: OverviewViewProps) {
  const metrics = useMemo(() => {
    const openDeals = deals.filter((d) => !STAGE_MAP[d.stage].isTerminal);
    const wonDeals = deals.filter((d) => d.stage === 'closed_won');
    const lostDeals = deals.filter((d) => d.stage === 'closed_lost');

    const openPipeline = openDeals.reduce((sum, d) => sum + d.value, 0);
    const weightedForecast = openDeals.reduce((sum, d) => sum + (d.value * d.probability) / 100, 0);
    const commitForecast = openDeals
      .filter((d) => d.forecastCategory === 'Commit')
      .reduce((sum, d) => sum + d.value, 0);
    const closedWonRevenue = wonDeals.reduce((sum, d) => sum + d.value, 0);
    const decidedCount = wonDeals.length + lostDeals.length;
    const winRate = decidedCount > 0 ? Math.round((wonDeals.length / decidedCount) * 100) : null;

    const totalArr = companies.reduce((sum, c) => sum + c.arr, 0);
    const activeCustomers = companies.filter((c) => c.status === 'Customer').length;
    const atRiskAccounts = companies.filter(
      (c) => c.healthStatus === 'At Risk' || c.healthStatus === 'Needs Attention'
    ).length;

    const avgLeadScore =
      contacts.length > 0
        ? Math.round(contacts.reduce((sum, c) => sum + c.leadScore, 0) / contacts.length)
        : 0;

    const pendingQuotes = quotes.filter((q) => q.status === 'Sent' || q.status === 'In Review');
    const pendingQuotesVal = pendingQuotes.reduce((sum, q) => sum + q.grandTotal, 0);

    const openTickets = tickets.filter((t) => t.status !== 'Resolved' && t.status !== 'Closed');
    const urgentTickets = openTickets.filter((t) => t.priority === 'urgent' || t.priority === 'high').length;

    const openActivities = activities.filter((a) => a.status === 'open');
    const overdueCount = openActivities.filter((a) => getDueDateState(a.dueDate, a.status) === 'overdue').length;

    return {
      openPipeline,
      openCount: openDeals.length,
      weightedForecast,
      commitForecast,
      closedWonRevenue,
      wonCount: wonDeals.length,
      winRate,
      totalArr,
      activeCustomers,
      atRiskAccounts,
      avgLeadScore,
      pendingQuotesCount: pendingQuotes.length,
      pendingQuotesVal,
      openTicketsCount: openTickets.length,
      urgentTickets,
      openActivityCount: openActivities.length,
      overdueCount,
      activeProducts: products.filter((p) => p.active).length,
    };
  }, [companies, contacts, deals, activities, products, quotes, tickets]);

  const stageChartData = useMemo(() => {
    return DEAL_STAGES.filter((s) => s.id !== 'closed_lost').map((stage) => {
      const stageDeals = deals.filter((d) => d.stage === stage.id);
      const total = stageDeals.reduce((sum, d) => sum + d.value, 0);
      return {
        stageId: stage.id,
        name: stage.shortLabel,
        value: total,
        count: stageDeals.length,
      };
    });
  }, [deals]);

  const topOpenDeals = useMemo(() => {
    return deals
      .filter((d) => !STAGE_MAP[d.stage].isTerminal)
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [deals]);

  const upcomingActivities = useMemo(() => {
    return activities
      .filter((a) => a.status === 'open')
      .sort((a, b) => {
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate.localeCompare(b.dueDate);
      })
      .slice(0, 5);
  }, [activities]);

  const recentQuotes = useMemo(() => quotes.slice(0, 4), [quotes]);
  const activeTickets = useMemo(
    () => tickets.filter((t) => t.status !== 'Resolved' && t.status !== 'Closed').slice(0, 4),
    [tickets]
  );

  const isEmptyWorkspace =
    !loading && companies.length === 0 && contacts.length === 0 && deals.length === 0 && activities.length === 0;
  const needsExtendedSampleSeed =
    !loading && !isEmptyWorkspace && canSeedSample && products.length === 0 && quotes.length === 0 && tickets.length === 0;

  if (loading) {
    return (
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 lg:col-span-5 bg-white border border-slate-200/85 rounded-[20px] p-6 h-56 animate-pulse" />
        <div className="col-span-12 lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="bg-white border border-slate-200/85 rounded-[20px] p-5 h-[104px] animate-pulse" />
          ))}
        </div>
        <div className="col-span-12 xl:col-span-8 bg-white border border-slate-200/85 rounded-[20px] p-6 h-80 animate-pulse" />
        <div className="col-span-12 xl:col-span-4 bg-white border border-slate-200/85 rounded-[20px] p-6 h-80 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-12 gap-4">
      {(isEmptyWorkspace || needsExtendedSampleSeed) && (
        <div className="col-span-12 bg-white border border-slate-200/85 rounded-[20px] p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="max-w-xl">
            <h2 className="font-display text-base font-semibold text-slate-900">
              {isEmptyWorkspace ? 'Your Meridian CRM workspace is ready' : 'Populate new commercial & support modules'}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {isEmptyWorkspace
                ? 'Start by adding your first deal, or load a full sample dataset across Accounts, Contacts, Deals, Activities, Pricebook, Quotes, and Support Cases.'
                : 'Load sample Pricebook SKUs, multi-line Commercial Quotes, and Support Tickets linked to your workspace.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {canSeedSample && (
              <button
                type="button"
                onClick={onSeedSample}
                disabled={seeding}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <Database className="w-4 h-4 text-slate-600" />
                {seeding ? 'Loading Sample Data...' : 'Load Sample Data'}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenNewDeal}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              New Deal
            </button>
          </div>
        </div>
      )}

      {/* Bento Hero Row: 5-col Focal Pipeline Tile + 7-col 2x2 Bento Metric Cluster */}
      <section className="col-span-12 lg:col-span-5 bg-slate-900 text-white rounded-[20px] p-6 flex flex-col justify-between gap-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-400">Open Pipeline</p>
            <p className="font-mono tabular-nums text-3xl sm:text-4xl font-semibold tracking-tight text-white mt-2">
              {formatCurrency(metrics.openPipeline, currency)}
            </p>
            <p className="text-xs text-slate-400 mt-2 font-mono tabular-nums">
              {metrics.openCount} active {metrics.openCount === 1 ? 'deal' : 'deals'} · {formatCurrency(metrics.commitForecast, currency, true)} Commit
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pipeline')}
            aria-label="Open sales pipeline"
            className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer shrink-0"
          >
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        <div className="pt-5 border-t border-slate-800 grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-slate-400">Weighted Forecast</p>
            <p className="font-mono tabular-nums text-lg font-semibold text-blue-400 mt-1">
              {formatCurrency(metrics.weightedForecast, currency)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Active ARR Book</p>
            <p className="font-mono tabular-nums text-lg font-semibold text-emerald-400 mt-1">
              {formatCurrency(metrics.totalArr, currency)}
            </p>
          </div>
        </div>
      </section>

      <div className="col-span-12 lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('analytics')}
          className="text-left bg-white border border-slate-200/85 hover:border-slate-300 rounded-[20px] p-5 transition-colors cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Closed Won Revenue</p>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-semibold text-emerald-700 mt-2">
            {formatCurrency(metrics.closedWonRevenue, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            {metrics.wonCount} won{metrics.winRate !== null ? ` · ${metrics.winRate}% win rate` : ''}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('quotes')}
          className="text-left bg-white border border-slate-200/85 hover:border-slate-300 rounded-[20px] p-5 transition-colors cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Pending Commercial Quotes</p>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-semibold text-blue-700 mt-2">
            {formatCurrency(metrics.pendingQuotesVal, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            {metrics.pendingQuotesCount} sent / review · {metrics.activeProducts} SKUs
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('activities')}
          className="text-left bg-white border border-slate-200/85 hover:border-slate-300 rounded-[20px] p-5 transition-colors cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Open Action Queue</p>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-2">
            {metrics.openActivityCount}
          </p>
          <p className={`text-xs mt-2 font-mono tabular-nums ${metrics.overdueCount > 0 ? 'text-red-700 font-medium' : 'text-slate-500'}`}>
            {metrics.overdueCount > 0 ? `${metrics.overdueCount} overdue tasks` : 'All activities on schedule'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('tickets')}
          className="text-left bg-white border border-slate-200/85 hover:border-slate-300 rounded-[20px] p-5 transition-colors cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Account Support Cases</p>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-2">
            {metrics.openTicketsCount}
          </p>
          <p className={`text-xs mt-2 font-mono tabular-nums ${metrics.urgentTickets > 0 ? 'text-red-700 font-medium' : 'text-slate-500'}`}>
            {metrics.urgentTickets} high / urgent priority
          </p>
        </button>
      </div>

      {/* Bento Row 2: 8-col Pipeline Stage Bar Chart + 4-col Next Actions */}
      <section className="col-span-12 xl:col-span-8 bg-white border border-slate-200/85 rounded-[20px] p-6">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Pipeline Value by Stage
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Current contract value across active and won stages
            </p>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer whitespace-nowrap"
            >
              Forecast Analytics
            </button>
            <button
              type="button"
              onClick={() => onNavigate('pipeline')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap"
            >
              View Pipeline
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {deals.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 rounded-2xl p-6">
            <p className="text-sm font-medium text-slate-700">No deals in pipeline yet</p>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Stage distribution will appear as soon as you add opportunities.
            </p>
            <button
              type="button"
              onClick={onOpenNewDeal}
              className="px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-xl transition-colors cursor-pointer"
            >
              Add Deal
            </button>
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stageChartData} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#475569', fontSize: 12 }}
                />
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
                    borderRadius: '12px',
                    fontSize: '12px',
                    boxShadow: 'none',
                  }}
                  formatter={(value: unknown, _name: unknown, item: { payload?: { count?: number } }) => [
                    `${formatCurrency(Number(value), currency)} (${item?.payload?.count ?? 0} deals)`,
                    'Value',
                  ]}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={52}>
                  {stageChartData.map((entry) => (
                    <Cell key={entry.stageId} fill={STAGE_BAR_COLORS[entry.stageId] || '#2563EB'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="col-span-12 xl:col-span-4 bg-white border border-slate-200/85 rounded-[20px] p-6 flex flex-col">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Next Actions
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Open tasks, calls, and meetings
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenNewActivity}
            className="text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            + Add
          </button>
        </div>

        {upcomingActivities.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-10 border border-dashed border-slate-200 rounded-2xl px-4">
            <p className="text-sm font-medium text-slate-700">All caught up</p>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Schedule a follow-up call, email, or meeting to keep deals moving.
            </p>
            <button
              type="button"
              onClick={onOpenNewActivity}
              className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              Log Activity
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 flex-1">
            {upcomingActivities.map((activity) => {
              const dueState = getDueDateState(activity.dueDate, activity.status);
              return (
                <div key={activity.id} className="py-3 first:pt-1 last:pb-1 flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => onCompleteActivity(activity)}
                    title="Mark completed"
                    aria-label={`Mark ${activity.subject} completed`}
                    className="mt-0.5 text-slate-300 hover:text-emerald-600 transition-colors cursor-pointer shrink-0"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {activity.subject}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-0.5">
                      <span className="capitalize">{activity.type}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activity.direction}</span>
                      {activity.contactName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-[130px]">{activity.contactName}</span>
                        </>
                      )}
                      {activity.dueDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-mono tabular-nums ${
                              dueState === 'overdue'
                                ? 'text-red-700 font-medium'
                                : dueState === 'today'
                                ? 'text-amber-700 font-medium'
                                : 'text-slate-500'
                            }`}
                          >
                            {dueState === 'overdue' ? 'Overdue · ' : dueState === 'today' ? 'Today · ' : ''}
                            {formatDateShort(activity.dueDate)}
                            {activity.dueTime ? ` ${activity.dueTime}` : ''}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {upcomingActivities.length > 0 && (
          <div className="pt-4 mt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onNavigate('activities')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              View all activities
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* Bento Row 3: Full-Width Priority Open Opportunities Table */}
      <section className="col-span-12 bg-white border border-slate-200/85 rounded-[20px] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Priority Open Opportunities
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Highest-value active deals with forecast category, BANT qualification, and explicit next step
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pipeline')}
            className="text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            Open Board
          </button>
        </div>

        {topOpenDeals.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No open opportunities right now.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-6">Opportunity & Type</th>
                  <th className="py-2.5 px-4">Account & Champion</th>
                  <th className="py-2.5 px-4">Stage & Forecast</th>
                  <th className="py-2.5 px-4">Next Step</th>
                  <th className="py-2.5 px-4 text-right">BANT</th>
                  <th className="py-2.5 px-4 text-right">Close Date</th>
                  <th className="py-2.5 px-6 text-right">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {topOpenDeals.map((deal) => {
                  const stage = STAGE_MAP[deal.stage];
                  const bant = getBantScore(deal);
                  return (
                    <tr
                      key={deal.id}
                      onClick={() => onSelectDeal(deal)}
                      className="hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-6">
                        <div className="font-medium text-slate-900">{deal.title}</div>
                        <div className="text-xs text-slate-500">
                          {deal.dealType} · {deal.contractTermMonths} mo
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-800 text-xs font-medium">{deal.companyName || '—'}</div>
                        <div className="text-xs text-slate-500">{deal.championName || deal.contactName || '—'}</div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className={`text-xs font-medium ${stage.accentClass}`}>{stage.label}</div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {deal.forecastCategory} · {deal.probability}%
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 max-w-[220px]">
                        <div className="truncate">{deal.nextStep || '—'}</div>
                        {deal.nextStepDate && (
                          <div className="font-mono tabular-nums text-[11px] text-slate-400">
                            {formatDateShort(deal.nextStepDate)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-medium text-slate-700">
                        {bant}/4
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500 text-xs whitespace-nowrap">
                        {formatDateShort(deal.expectedCloseDate)}
                      </td>
                      <td className="py-3 px-6 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatCurrency(deal.value, currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Bento Row 4: 4+4+4 Cross-Module Bento Trio */}
      <section className="col-span-12 xl:col-span-4 bg-white border border-slate-200/85 rounded-[20px] p-6 flex flex-col justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Accounts & Stakeholders
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-5">
            Portfolio health and contact engagement pulse
          </p>

          <div className="divide-y divide-slate-100">
            <button
              type="button"
              onClick={() => onNavigate('companies')}
              className="w-full text-left py-3.5 first:pt-0 flex items-center justify-between gap-3 hover:bg-slate-50 -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
            >
              <div>
                <p className="text-xs text-slate-500">Company Accounts</p>
                <p className="font-mono tabular-nums text-base font-semibold text-slate-900 mt-0.5">
                  {companies.length} total · {metrics.activeCustomers} customers
                </p>
                <p className={`text-xs mt-0.5 ${metrics.atRiskAccounts > 0 ? 'text-amber-700 font-medium' : 'text-emerald-700'}`}>
                  {metrics.atRiskAccounts > 0 ? `${metrics.atRiskAccounts} need attention` : 'All accounts nominal'}
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('contacts')}
              className="w-full text-left py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
            >
              <div>
                <p className="text-xs text-slate-500">Stakeholder Directory</p>
                <p className="font-mono tabular-nums text-base font-semibold text-slate-900 mt-0.5">
                  {contacts.length} contacts
                </p>
                <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                  Avg lead score {metrics.avgLeadScore} / 100
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="w-full text-left py-3.5 last:pb-0 flex items-center justify-between gap-3 hover:bg-slate-50 -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
            >
              <div>
                <p className="text-xs text-slate-500">Commercial Pricebook</p>
                <p className="font-mono tabular-nums text-base font-semibold text-slate-900 mt-0.5">
                  {metrics.activeProducts} active SKUs
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ready for itemized proposals
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          </div>
        </div>
      </section>

      <section className="col-span-12 xl:col-span-4 bg-white border border-slate-200/85 rounded-[20px] p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Recent Commercial Quotes
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Latest itemized proposals
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('quotes')}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap"
          >
            All Quotes
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        {recentQuotes.length === 0 ? (
          <p className="text-xs text-slate-400 py-8 text-center">No commercial quotes created yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentQuotes.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => onSelectQuote(q)}
                className="w-full text-left py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 hover:bg-slate-50 -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-xs text-slate-500 truncate">
                    <span className="font-mono font-semibold text-blue-700">{q.quoteNumber}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{q.status}</span>
                    {q.companyName && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span>{q.companyName}</span>
                      </>
                    )}
                  </p>
                  <p className="text-sm font-medium text-slate-900 truncate mt-0.5">{q.title}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                    {formatCurrency(q.grandTotal, currency)}
                  </p>
                  <p className="font-mono tabular-nums text-[11px] text-slate-500">
                    {q.lineItems.length} items
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="col-span-12 xl:col-span-4 bg-white border border-slate-200/85 rounded-[20px] p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Active Support Cases
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Open customer escalations
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('tickets')}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap"
          >
            All Cases
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        {activeTickets.length === 0 ? (
          <p className="text-xs text-slate-400 py-8 text-center">No active support escalations.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {activeTickets.map((t) => {
              const slaState = getDueDateState(t.slaDueDate, t.status);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTicket(t)}
                  className="w-full text-left py-3 first:pt-1 last:pb-1 flex items-start justify-between gap-3 hover:bg-slate-50 -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 truncate">
                      <span className="font-mono font-semibold text-blue-700">{t.ticketNumber}</span>
                      <span aria-hidden="true"> · </span>
                      <span className={t.priority === 'urgent' ? 'text-red-700 font-semibold capitalize' : 'capitalize'}>
                        {t.priority}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{t.status}</span>
                    </p>
                    <p className="text-sm font-medium text-slate-900 truncate mt-0.5">{t.subject}</p>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {t.companyName || 'Unassigned account'}
                      {t.assignee ? ` · ${t.assignee}` : ''}
                    </p>
                  </div>
                  <span
                    className={`font-mono tabular-nums text-[11px] shrink-0 mt-0.5 ${
                      slaState === 'overdue'
                        ? 'text-red-700 font-semibold'
                        : slaState === 'today'
                        ? 'text-amber-700 font-semibold'
                        : 'text-slate-500'
                    }`}
                  >
                    {t.slaDueDate ? formatDateShort(t.slaDueDate) : 'No SLA'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
