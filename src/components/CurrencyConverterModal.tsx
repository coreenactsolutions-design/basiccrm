import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeftRight, Check, RotateCcw, X } from 'lucide-react';
import {
  CURRENCY_META_MAP,
  DEFAULT_EXCHANGE_RATES,
  SUPPORTED_CURRENCIES,
  convertCurrency,
  formatCurrency,
  type CurrencyCode,
  type ExchangeRateMap,
} from '../types/crm';

interface CurrencyConverterModalProps {
  open: boolean;
  activeCurrency: CurrencyCode;
  exchangeRates: ExchangeRateMap;
  canEditRates: boolean;
  onClose: () => void;
  onChangeWorkspaceCurrency: (next: CurrencyCode) => Promise<void>;
  onSaveExchangeRates: (nextRates: ExchangeRateMap) => Promise<void>;
}

type ModalTab = 'converter' | 'rates';

export function CurrencyConverterModal({
  open,
  activeCurrency,
  exchangeRates,
  canEditRates,
  onClose,
  onChangeWorkspaceCurrency,
  onSaveExchangeRates,
}: CurrencyConverterModalProps) {
  const [tab, setTab] = useState<ModalTab>('converter');
  const [amountInput, setAmountInput] = useState('10000');
  const [fromCurrency, setFromCurrency] = useState<CurrencyCode>('USD');
  const [toCurrency, setToCurrency] = useState<CurrencyCode>('INR');

  const [draftRates, setDraftRates] = useState<Record<CurrencyCode, string>>(() =>
    SUPPORTED_CURRENCIES.reduce((acc, c) => {
      acc[c.code] = String(exchangeRates[c.code]);
      return acc;
    }, {} as Record<CurrencyCode, string>)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSaving(false);
    setFromCurrency(activeCurrency);
    setToCurrency(activeCurrency === 'INR' ? 'USD' : 'INR');
    setDraftRates(
      SUPPORTED_CURRENCIES.reduce((acc, c) => {
        acc[c.code] = String(exchangeRates[c.code]);
        return acc;
      }, {} as Record<CurrencyCode, string>)
    );
  }, [open, activeCurrency, exchangeRates]);

  if (!open) return null;

  const numericAmount = Math.max(0, Number(amountInput) || 0);
  const convertedResult = convertCurrency(numericAmount, fromCurrency, toCurrency, exchangeRates);
  const unitRate = convertCurrency(1, fromCurrency, toCurrency, exchangeRates);
  const inverseRate = convertCurrency(1, toCurrency, fromCurrency, exchangeRates);

  const handleSwap = () => {
    setFromCurrency(toCurrency);
    setToCurrency(fromCurrency);
  };

  const handleResetDraftRates = () => {
    setDraftRates(
      SUPPORTED_CURRENCIES.reduce((acc, c) => {
        acc[c.code] = String(DEFAULT_EXCHANGE_RATES[c.code]);
        return acc;
      }, {} as Record<CurrencyCode, string>)
    );
  };

  const handleSubmitRates = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed: ExchangeRateMap = { ...DEFAULT_EXCHANGE_RATES };
    for (const c of SUPPORTED_CURRENCIES) {
      if (c.code === 'USD') {
        parsed.USD = 1;
        continue;
      }
      const val = Number(draftRates[c.code]);
      if (!Number.isFinite(val) || val <= 0 || val > 1000000) {
        setError(`Enter a valid positive exchange rate for ${c.code}.`);
        return;
      }
      parsed[c.code] = Math.round(val * 10000) / 10000;
    }

    setSaving(true);
    try {
      await onSaveExchangeRates(parsed);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save exchange rates.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Multi-Currency Converter and Exchange Rates"
    >
      <div
        className="w-full max-w-2xl bg-white rounded-[24px] border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Multi-Currency & Amount Conversion
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Switching workspace currency automatically converts all pipeline, quote, product, and ledger amounts.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close currency modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-tab Switcher */}
        <div className="px-6 pt-4 flex items-center justify-between gap-3 flex-wrap">
          <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-50">
            <button
              type="button"
              onClick={() => setTab('converter')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                tab === 'converter' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Amount Converter
            </button>
            <button
              type="button"
              onClick={() => setTab('rates')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                tab === 'rates' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Exchange Rates ({SUPPORTED_CURRENCIES.length})
            </button>
          </div>

          <div className="text-xs text-slate-500">
            Active Display:{' '}
            <strong className="font-mono text-slate-900">
              {activeCurrency} ({CURRENCY_META_MAP[activeCurrency].symbol})
            </strong>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700" role="alert">
              {error}
            </div>
          )}

          {tab === 'converter' ? (
            <>
              {/* Converter Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-4">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Amount</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-xs font-medium text-slate-700 mb-1">From</label>
                  <select
                    value={fromCurrency}
                    onChange={(e) => setFromCurrency(e.target.value as CurrencyCode)}
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-blue-600 cursor-pointer"
                  >
                    {SUPPORTED_CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.symbol})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 flex justify-center">
                  <button
                    type="button"
                    onClick={handleSwap}
                    title="Swap currencies"
                    aria-label="Swap source and target currencies"
                    className="w-full sm:w-10 h-[38px] inline-flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-xs font-medium text-slate-700 mb-1">To</label>
                  <select
                    value={toCurrency}
                    onChange={(e) => setToCurrency(e.target.value as CurrencyCode)}
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-blue-600 cursor-pointer"
                  >
                    {SUPPORTED_CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.symbol})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Focal Dark Bento Converted Result */}
              <div className="bg-slate-900 text-white rounded-[20px] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-400">
                    {formatCurrency(numericAmount, fromCurrency, false, { alreadyConverted: true, decimals: 2 })} equals
                  </p>
                  <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-white mt-1">
                    {formatCurrency(convertedResult, toCurrency, false, { alreadyConverted: true, decimals: 2 })}
                  </p>
                  <p className="text-[11px] font-mono text-slate-400 mt-1.5">
                    1 {fromCurrency} = {unitRate.toFixed(4)} {toCurrency} · 1 {toCurrency} = {inverseRate.toFixed(4)} {fromCurrency}
                  </p>
                </div>

                {toCurrency !== activeCurrency && (
                  <button
                    type="button"
                    onClick={() => void onChangeWorkspaceCurrency(toCurrency)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-xl transition-colors cursor-pointer shrink-0 self-start sm:self-center"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Use {toCurrency} Workspace-Wide
                  </button>
                )}
              </div>

              {/* All-Currency Breakdown Bento Grid */}
              <div>
                <p className="text-xs font-semibold text-slate-700 mb-2">
                  Live Breakdown Across All Currencies
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {SUPPORTED_CURRENCIES.map((c) => {
                    const val = convertCurrency(numericAmount, fromCurrency, c.code, exchangeRates);
                    const isCurrent = c.code === activeCurrency;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => void onChangeWorkspaceCurrency(c.code)}
                        className={`text-left p-3 rounded-2xl border transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-blue-50/70 border-blue-300'
                            : 'bg-slate-50/70 border-slate-200/80 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-mono font-bold text-slate-900">{c.code}</span>
                          <span className={isCurrent ? 'text-blue-700 font-semibold' : 'text-slate-400'}>
                            {isCurrent ? 'Active' : c.symbol}
                          </span>
                        </div>
                        <p className="font-mono tabular-nums text-sm font-semibold text-slate-900 mt-1 truncate">
                          {formatCurrency(val, c.code, false, { alreadyConverted: true, decimals: c.code === 'JPY' ? 0 : 2 })}
                        </p>
                        <p className="text-[10px] text-slate-500 truncate mt-0.5">{c.name}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <form onSubmit={handleSubmitRates} className="space-y-4">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  Base currency is <strong className="text-slate-900">USD (1.0000)</strong>. Adjust conversion rates below to recalculate all workspace amounts.
                </span>
                {canEditRates && (
                  <button
                    type="button"
                    onClick={handleResetDraftRates}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Defaults
                  </button>
                )}
              </div>

              <div className="border border-slate-200 rounded-2xl overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                      <th className="py-2.5 px-4">Currency</th>
                      <th className="py-2.5 px-4 text-right">Rate (per 1 USD)</th>
                      <th className="py-2.5 px-4 text-right">Preview ($10,000)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {SUPPORTED_CURRENCIES.map((c) => {
                      const numRate = Number(draftRates[c.code]) || c.defaultRate;
                      const previewVal = 10000 * numRate;
                      return (
                        <tr key={c.code} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4">
                            <span className="font-mono font-semibold text-slate-900">{c.code}</span>
                            <span className="text-slate-500 ml-2">{c.name} ({c.symbol})</span>
                          </td>
                          <td className="py-2 px-4 text-right">
                            {c.code === 'USD' ? (
                              <span className="font-mono text-slate-400">1.0000 (Base)</span>
                            ) : (
                              <input
                                type="number"
                                step="0.0001"
                                min="0.0001"
                                disabled={!canEditRates}
                                value={draftRates[c.code]}
                                onChange={(e) =>
                                  setDraftRates((prev) => ({ ...prev, [c.code]: e.target.value }))
                                }
                                aria-label={`Exchange rate for ${c.code}`}
                                className="w-28 text-right font-mono tabular-nums px-2.5 py-1 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600 disabled:bg-slate-50 disabled:text-slate-500"
                              />
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-800">
                            {formatCurrency(previewVal, c.code, false, { alreadyConverted: true })}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl cursor-pointer"
                >
                  Close
                </button>
                {canEditRates && (
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-xl cursor-pointer"
                  >
                    {saving ? 'Saving...' : 'Save Workspace Rates'}
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
