import { useMemo, useState } from 'react';
import { LayoutGrid, List, Pencil, Plus } from 'lucide-react';
import {
  QUOTE_STATUSES,
  formatCurrency,
  formatDateShort,
  getDueDateState,
  type CurrencyCode,
  type Quote,
  type QuoteStatus,
} from '../types/crm';

interface QuotesViewProps {
  quotes: Quote[];
  currency: CurrencyCode;
  loading: boolean;
  searchQuery: string;
  onNewQuote: () => void;
  onSelectQuote: (quote: Quote) => void;
  onEditQuote: (quote: Quote) => void;
  onChangeQuoteStatus: (quote: Quote, status: QuoteStatus) => Promise<void>;
}

const STATUS_TEXT: Record<QuoteStatus, string> = {
  Draft: 'text-slate-600',
  'In Review': 'text-amber-700',
  Sent: 'text-blue-700',
  Accepted: 'text-emerald-700 font-semibold',
  Declined: 'text-red-700',
  Expired: 'text-slate-400',
};

export function QuotesView({
  quotes,
  currency,
  loading,
  searchQuery,
  onNewQuote,
  onSelectQuote,
  onEditQuote,
  onChangeQuoteStatus,
}: QuotesViewProps) {
  const [statusFilter, setStatusFilter] = useState<QuoteStatus | 'All'>('All');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  const filteredQuotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return quotes.filter((item) => {
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.quoteNumber.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.companyName.toLowerCase().includes(q) ||
        item.contactName.toLowerCase().includes(q) ||
        item.dealTitle.toLowerCase().includes(q)
      );
    });
  }, [quotes, searchQuery, statusFilter]);

  const kpis = useMemo(() => {
    const totalQuoted = quotes.reduce((s, q) => s + q.grandTotal, 0);
    const pendingVal = quotes
      .filter((q) => q.status === 'Sent' || q.status === 'In Review')
      .reduce((s, q) => s + q.grandTotal, 0);
    const pendingCount = quotes.filter((q) => q.status === 'Sent' || q.status === 'In Review').length;
    const acceptedVal = quotes
      .filter((q) => q.status === 'Accepted')
      .reduce((s, q) => s + q.grandTotal, 0);
    const acceptedCount = quotes.filter((q) => q.status === 'Accepted').length;
    const decided = quotes.filter((q) => q.status === 'Accepted' || q.status === 'Declined').length;
    const acceptanceRate = decided > 0 ? Math.round((acceptedCount / decided) * 100) : null;
    const totalDiscounts = quotes.reduce((s, q) => s + q.discountTotal, 0);
    return { totalQuoted, pendingVal, pendingCount, acceptedVal, acceptedCount, acceptanceRate, totalDiscounts };
  }, [quotes]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="bg-white border border-slate-200/85 rounded-[20px] p-5 h-24 animate-pulse" />
          ))}
        </div>
        <div className="bg-white border border-slate-200/85 rounded-[20px] h-72 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/85 rounded-[20px] p-5">
          <p className="text-xs font-medium text-slate-500">Total Quoted Volume</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1.5">
            {formatCurrency(kpis.totalQuoted, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
            {quotes.length} commercial {quotes.length === 1 ? 'quote' : 'quotes'}
          </p>
        </div>

        <div className="bg-white border border-slate-200/85 rounded-[20px] p-5">
          <p className="text-xs font-medium text-slate-500">Active Sent & In Review</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-blue-700 mt-1.5">
            {formatCurrency(kpis.pendingVal, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
            {kpis.pendingCount} awaiting signature
          </p>
        </div>

        <div className="bg-white border border-slate-200/85 rounded-[20px] p-5">
          <p className="text-xs font-medium text-slate-500">Accepted Proposals</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-emerald-700 mt-1.5">
            {formatCurrency(kpis.acceptedVal, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
            {kpis.acceptedCount} accepted{kpis.acceptanceRate !== null ? ` · ${kpis.acceptanceRate}% close rate` : ''}
          </p>
        </div>

        <div className="bg-white border border-slate-200/85 rounded-[20px] p-5">
          <p className="text-xs font-medium text-slate-500">Total Discounts Granted</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1.5">
            {formatCurrency(kpis.totalDiscounts, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            Across all line-item proposals
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200/85 rounded-[20px] px-5 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg overflow-x-auto">
          {(['All', ...QUOTE_STATUSES] as const).map((status) => (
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

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {filteredQuotes.length} {filteredQuotes.length === 1 ? 'quote' : 'quotes'}
          </span>
          <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'cards' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Cards
            </button>
          </div>
        </div>
      </div>

      {quotes.length === 0 ? (
        <div className="bg-white border border-slate-200/85 rounded-[20px] py-16 px-6 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900">
            No quotes or order forms yet
          </h3>
          <p className="text-sm text-slate-500 mt-1 mb-5 max-w-md mx-auto">
            Build itemized B2B quotes from your pricebook with per-line discounts, payment terms, tax calculation, and contract length.
          </p>
          <button
            type="button"
            onClick={onNewQuote}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Create First Quote
          </button>
        </div>
      ) : filteredQuotes.length === 0 ? (
        <div className="bg-white border border-slate-200/85 rounded-[20px] py-12 px-6 text-center text-sm text-slate-500">
          No quotes match your current filter criteria.
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-white border border-slate-200/85 rounded-[20px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-5">Quote # & Title</th>
                  <th className="py-2.5 px-4">Account & Deal</th>
                  <th className="py-2.5 px-4">Terms & Cycle</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Items</th>
                  <th className="py-2.5 px-4 text-right">Valid Until</th>
                  <th className="py-2.5 px-5 text-right">Grand Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredQuotes.map((quote) => {
                  const expiryState =
                    quote.status === 'Accepted' || quote.status === 'Declined'
                      ? 'none'
                      : getDueDateState(quote.validUntil, 'open');
                  return (
                    <tr
                      key={quote.id}
                      onClick={() => onSelectQuote(quote)}
                      className="hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono tabular-nums text-xs font-semibold text-blue-700">
                            {quote.quoteNumber}
                          </span>
                          <span className="font-medium text-slate-900 truncate max-w-[260px]">
                            {quote.title}
                          </span>
                        </div>
                        {quote.contactName && (
                          <p className="text-xs text-slate-500 mt-0.5">Attn: {quote.contactName}</p>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-800 text-xs font-medium">{quote.companyName || '—'}</div>
                        {quote.dealTitle && (
                          <div className="text-xs text-slate-500 truncate max-w-[200px]">{quote.dealTitle}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        <span>{quote.paymentTerms}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{quote.billingFrequency}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">{quote.contractTermMonths} mo</span>
                      </td>
                      <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                        <select
                          aria-label={`Change status for ${quote.quoteNumber}`}
                          value={quote.status}
                          onChange={(e) => void onChangeQuoteStatus(quote, e.target.value as QuoteStatus)}
                          className={`text-xs font-medium bg-white border border-slate-200 rounded px-2 py-1 focus:outline-none focus:border-blue-600 cursor-pointer ${STATUS_TEXT[quote.status]}`}
                        >
                          {QUOTE_STATUSES.map((st) => (
                            <option key={st} value={st} className="text-slate-800">
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600">
                        {quote.lineItems.length}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums text-xs whitespace-nowrap ${
                          expiryState === 'overdue'
                            ? 'text-red-700 font-medium'
                            : expiryState === 'today'
                            ? 'text-amber-700 font-medium'
                            : 'text-slate-500'
                        }`}
                      >
                        {formatDateShort(quote.validUntil)}
                      </td>
                      <td className="py-3 px-5 text-right">
                        <div className="font-mono tabular-nums font-semibold text-slate-900">
                          {formatCurrency(quote.grandTotal, currency)}
                        </div>
                        {quote.discountTotal > 0 && (
                          <div className="font-mono tabular-nums text-[11px] text-slate-500">
                            -{formatCurrency(quote.discountTotal, currency)} disc.
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredQuotes.map((quote) => (
            <article
              key={quote.id}
              onClick={() => onSelectQuote(quote)}
              className="bg-white border border-slate-200/85 rounded-[20px] p-5 hover:border-slate-300 transition-colors cursor-pointer flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 font-mono tabular-nums">
                      <span className="font-semibold text-blue-700">{quote.quoteNumber}</span>
                      <span aria-hidden="true"> · </span>
                      <span className={STATUS_TEXT[quote.status]}>{quote.status}</span>
                    </p>
                    <h3 className="font-display text-sm font-semibold text-slate-900 mt-1 leading-snug">
                      {quote.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditQuote(quote);
                    }}
                    aria-label={`Edit ${quote.quoteNumber}`}
                    className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-md cursor-pointer shrink-0"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>

                <p className="text-xs text-slate-600 mt-2">
                  {quote.companyName || 'No account'}
                  {quote.contactName ? ` · ${quote.contactName}` : ''}
                </p>
                {quote.dealTitle && (
                  <p className="text-xs text-slate-500 mt-0.5 truncate">Deal: {quote.dealTitle}</p>
                )}

                <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <p className="text-slate-400 text-[11px]">Subtotal</p>
                    <p className="font-mono tabular-nums text-slate-700 font-medium mt-0.5">
                      {formatCurrency(quote.subtotal, currency, true)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400 text-[11px]">Discount</p>
                    <p className="font-mono tabular-nums text-slate-700 font-medium mt-0.5">
                      {quote.discountTotal > 0 ? `-${formatCurrency(quote.discountTotal, currency, true)}` : '—'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-400 text-[11px]">Grand Total</p>
                    <p className="font-mono tabular-nums text-slate-900 font-semibold mt-0.5">
                      {formatCurrency(quote.grandTotal, currency)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>
                  {quote.lineItems.length} {quote.lineItems.length === 1 ? 'item' : 'items'} · {quote.paymentTerms} · {quote.contractTermMonths}m
                </span>
                <span className="font-mono tabular-nums">
                  Exp {formatDateShort(quote.validUntil)}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
