import { useMemo, useState } from 'react';
import { Columns3, Download, List, Lock, Plus } from 'lucide-react';
import {
  DEAL_STAGES,
  DEAL_TYPES,
  FORECAST_CATEGORIES,
  STAGE_MAP,
  formatCurrency,
  formatDateShort,
  getBantScore,
  type CurrencyCode,
  type Deal,
  type DealStage,
  type DealType,
  type ForecastCategory,
} from '../types/crm';
import { exportDealsToCsv } from '../lib/crmService';

interface PipelineViewProps {
  deals: Deal[];
  currency: CurrencyCode;
  loading: boolean;
  searchQuery: string;
  onNewDeal: (initialStage?: DealStage) => void;
  onSelectDeal: (deal: Deal) => void;
  onMoveStage: (deal: Deal, stage: DealStage) => Promise<void>;
}

export function PipelineView({
  deals,
  currency,
  loading,
  searchQuery,
  onNewDeal,
  onSelectDeal,
  onMoveStage,
}: PipelineViewProps) {
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [stageFilter, setStageFilter] = useState<DealStage | 'all'>('all');
  const [forecastFilter, setForecastFilter] = useState<ForecastCategory | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<DealType | 'all'>('all');
  const [draggedDealId, setDraggedDealId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<DealStage | null>(null);

  const filteredDeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deals.filter((d) => {
      if (stageFilter !== 'all' && d.stage !== stageFilter) return false;
      if (forecastFilter !== 'all' && d.forecastCategory !== forecastFilter) return false;
      if (typeFilter !== 'all' && d.dealType !== typeFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.companyName.toLowerCase().includes(q) ||
        d.contactName.toLowerCase().includes(q) ||
        d.championName.toLowerCase().includes(q) ||
        d.nextStep.toLowerCase().includes(q) ||
        d.competitor.toLowerCase().includes(q) ||
        d.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [deals, searchQuery, stageFilter, forecastFilter, typeFilter]);

  const summary = useMemo(() => {
    const open = filteredDeals.filter((d) => !STAGE_MAP[d.stage].isTerminal);
    const totalOpen = open.reduce((sum, d) => sum + d.value, 0);
    const weighted = open.reduce((sum, d) => sum + (d.value * d.probability) / 100, 0);
    const totalArr = open.reduce((sum, d) => sum + d.recurringValue, 0);
    const won = filteredDeals
      .filter((d) => d.stage === 'closed_won')
      .reduce((sum, d) => sum + d.value, 0);
    return { totalOpen, weighted, totalArr, won, count: filteredDeals.length };
  }, [filteredDeals]);

  const handleDropOnStage = async (stage: DealStage) => {
    setDragOverStage(null);
    if (!draggedDealId) return;
    const deal = deals.find((d) => d.id === draggedDealId);
    setDraggedDealId(null);
    if (!deal || deal.stage === stage || STAGE_MAP[deal.stage].isTerminal) return;
    await onMoveStage(deal, stage);
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {[0, 1, 2, 3, 4, 5].map((col) => (
          <div key={col} className="bg-white border border-slate-200/85 rounded-[20px] p-4 h-96 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 bg-white border border-slate-200/85 rounded-[20px] px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
          <span>
            Open <strong className="font-mono tabular-nums text-slate-900 ml-1">{formatCurrency(summary.totalOpen, currency)}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>
            Weighted <strong className="font-mono tabular-nums text-blue-700 ml-1">{formatCurrency(summary.weighted, currency)}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>
            Recurring ARR <strong className="font-mono tabular-nums text-slate-900 ml-1">{formatCurrency(summary.totalArr, currency)}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>
            Won <strong className="font-mono tabular-nums text-emerald-700 ml-1">{formatCurrency(summary.won, currency)}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="font-mono tabular-nums text-slate-500">
            {summary.count} {summary.count === 1 ? 'deal' : 'deals'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            aria-label="Filter deals by forecast category"
            value={forecastFilter}
            onChange={(e) => setForecastFilter(e.target.value as ForecastCategory | 'all')}
            className="text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 focus:outline-none focus:border-blue-600"
          >
            <option value="all">All Forecasts</option>
            {FORECAST_CATEGORIES.map((fc) => (
              <option key={fc} value={fc}>
                {fc}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter deals by deal type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as DealType | 'all')}
            className="text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 focus:outline-none focus:border-blue-600"
          >
            <option value="all">All Deal Types</option>
            {DEAL_TYPES.map((dt) => (
              <option key={dt} value={dt}>
                {dt}
              </option>
            ))}
          </select>

          {viewMode === 'list' && (
            <select
              aria-label="Filter deals by stage"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value as DealStage | 'all')}
              className="text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 focus:outline-none focus:border-blue-600"
            >
              <option value="all">All Stages</option>
              {DEAL_STAGES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            disabled={filteredDeals.length === 0}
            onClick={() => exportDealsToCsv(filteredDeals)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>

          <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setViewMode('board');
                setStageFilter('all');
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                viewMode === 'board'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Columns3 className="w-3.5 h-3.5" />
              Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                viewMode === 'list'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              List
            </button>
          </div>
        </div>
      </div>

      {deals.length === 0 ? (
        <div className="bg-white border border-slate-200/85 rounded-[20px] py-16 px-6 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900">
            No opportunities in your pipeline
          </h3>
          <p className="text-sm text-slate-500 mt-1 mb-5 max-w-md mx-auto">
            Create your first deal to track ARR/one-time values, forecast categories, MEDDPICC/BANT qualification, and stage velocity.
          </p>
          <button
            type="button"
            onClick={() => onNewDeal('lead')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Deal
          </button>
        </div>
      ) : viewMode === 'board' ? (
        <div className="overflow-x-auto pb-3">
          <div className="grid grid-cols-6 gap-3.5 min-w-[1320px]">
            {DEAL_STAGES.map((stage) => {
              const stageDeals = filteredDeals.filter((d) => d.stage === stage.id);
              const stageTotal = stageDeals.reduce((sum, d) => sum + d.value, 0);
              const isDropTarget = dragOverStage === stage.id;

              return (
                <div
                  key={stage.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverStage(stage.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverStage === stage.id) setDragOverStage(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    void handleDropOnStage(stage.id);
                  }}
                  className={`flex flex-col rounded-lg border transition-colors min-h-[500px] ${
                    isDropTarget
                      ? 'bg-blue-50/60 border-blue-400'
                      : 'bg-slate-100/70 border-slate-200'
                  }`}
                >
                  {/* Column header */}
                  <div className="px-3.5 py-3 border-b border-slate-200/80 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className={`text-xs font-semibold truncate ${stage.accentClass}`}>
                          {stage.label}
                        </h3>
                        <span className="font-mono tabular-nums text-xs text-slate-400">
                          {stageDeals.length}
                        </span>
                      </div>
                      <p className="font-mono tabular-nums text-xs font-medium text-slate-700 mt-1">
                        {formatCurrency(stageTotal, currency, true)}
                      </p>
                    </div>
                    {!stage.isTerminal && (
                      <button
                        type="button"
                        onClick={() => onNewDeal(stage.id)}
                        title={`Add deal to ${stage.label}`}
                        aria-label={`Add deal to ${stage.label}`}
                        className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded transition-colors cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Extensive Deal Cards */}
                  <div className="p-2.5 space-y-2.5 flex-1">
                    {stageDeals.length === 0 ? (
                      <div className="py-8 px-2 text-center text-xs text-slate-400">
                        No deals
                      </div>
                    ) : (
                      stageDeals.map((deal) => {
                        const isLocked = STAGE_MAP[deal.stage].isTerminal;
                        const bant = getBantScore(deal);
                        return (
                          <div
                            key={deal.id}
                            draggable={!isLocked}
                            onDragStart={() => {
                              if (!isLocked) setDraggedDealId(deal.id);
                            }}
                            onDragEnd={() => {
                              setDraggedDealId(null);
                              setDragOverStage(null);
                            }}
                            onClick={() => onSelectDeal(deal)}
                            className={`bg-white border border-slate-200 rounded-md p-3 hover:border-slate-300 transition-colors cursor-pointer ${
                              draggedDealId === deal.id ? 'opacity-50' : ''
                            }`}
                          >
                            <p className="text-[11px] text-slate-500 truncate">
                              <span>{deal.dealType}</span>
                              <span aria-hidden="true"> · </span>
                              <span className="font-medium text-slate-700">{deal.forecastCategory}</span>
                            </p>

                            <div className="flex items-start justify-between gap-1.5 mt-1">
                              <h4 className="text-sm font-medium text-slate-900 leading-snug line-clamp-2">
                                {deal.title}
                              </h4>
                              {isLocked && (
                                <span title="Finalized outcome" className="text-slate-400 shrink-0 mt-0.5">
                                  <Lock className="w-3 h-3" />
                                </span>
                              )}
                            </div>

                            {(deal.companyName || deal.contactName) && (
                              <p className="text-xs text-slate-500 mt-1 truncate">
                                {[deal.companyName, deal.contactName].filter(Boolean).join(' · ')}
                              </p>
                            )}

                            <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-baseline justify-between gap-2">
                              <div>
                                <span className="font-mono tabular-nums text-xs font-semibold text-slate-900">
                                  {formatCurrency(deal.value, currency)}
                                </span>
                                {deal.recurringValue > 0 && (
                                  <p className="font-mono tabular-nums text-[10px] text-slate-500">
                                    {formatCurrency(deal.recurringValue, currency, true)} ARR · {deal.contractTermMonths}m
                                  </p>
                                )}
                              </div>
                              <div className="text-right">
                                <span className="font-mono tabular-nums text-[11px] font-medium text-slate-700">
                                  {deal.probability}%
                                </span>
                                <p className="font-mono tabular-nums text-[10px] text-slate-500">
                                  BANT {bant}/4
                                </p>
                              </div>
                            </div>

                            {deal.nextStep && (
                              <p className="mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-600 line-clamp-2 leading-snug">
                                <span className="text-slate-400">Next: </span>
                                {deal.nextStep}
                              </p>
                            )}

                            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                              <span
                                className={`capitalize ${
                                  deal.priority === 'high'
                                    ? 'text-red-700 font-medium'
                                    : deal.priority === 'medium'
                                    ? 'text-amber-700'
                                    : 'text-slate-500'
                                }`}
                              >
                                {deal.priority}
                              </span>
                              <span className="font-mono tabular-nums">
                                {deal.expectedCloseDate ? formatDateShort(deal.expectedCloseDate) : 'No date'}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200/85 rounded-[20px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-5">Deal & Type</th>
                  <th className="py-2.5 px-4">Account & Contact</th>
                  <th className="py-2.5 px-4">Stage</th>
                  <th className="py-2.5 px-4">Forecast & BANT</th>
                  <th className="py-2.5 px-4">Next Step</th>
                  <th className="py-2.5 px-4 text-right">ARR / Term</th>
                  <th className="py-2.5 px-4 text-right">Close Date</th>
                  <th className="py-2.5 px-5 text-right">Total Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredDeals.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-sm text-slate-500">
                      No deals match your current filter.
                    </td>
                  </tr>
                ) : (
                  filteredDeals.map((deal) => {
                    const stage = STAGE_MAP[deal.stage];
                    const bant = getBantScore(deal);
                    return (
                      <tr
                        key={deal.id}
                        onClick={() => onSelectDeal(deal)}
                        className="hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-5">
                          <div className="flex items-center gap-1.5 font-medium text-slate-900">
                            <span>{deal.title}</span>
                            {stage.isTerminal && <Lock className="w-3 h-3 text-slate-400 shrink-0" />}
                          </div>
                          <div className="text-xs text-slate-500">
                            {deal.dealType} · {deal.leadSource}
                            {deal.competitor ? ` · vs ${deal.competitor}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <div className="text-slate-800 font-medium">{deal.companyName || '—'}</div>
                          <div className="text-slate-500">{deal.contactName || '—'}</div>
                        </td>
                        <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                          {stage.isTerminal ? (
                            <span className={`text-xs font-medium ${stage.accentClass}`}>
                              {stage.label}
                            </span>
                          ) : (
                            <select
                              aria-label={`Change stage for ${deal.title}`}
                              value={deal.stage}
                              onChange={(e) => void onMoveStage(deal, e.target.value as DealStage)}
                              className="text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded px-2 py-1 focus:outline-none focus:border-blue-600 cursor-pointer"
                            >
                              {DEAL_STAGES.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.label}
                                </option>
                              ))}
                            </select>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                          <div className="font-medium text-slate-800">{deal.forecastCategory}</div>
                          <div className="font-mono tabular-nums text-slate-500">
                            {deal.probability}% · BANT {bant}/4
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 max-w-[200px]">
                          <div className="truncate">{deal.nextStep || '—'}</div>
                          {deal.nextStepDate && (
                            <div className="font-mono tabular-nums text-[11px] text-slate-400">
                              {formatDateShort(deal.nextStepDate)}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                          <div>{deal.recurringValue > 0 ? formatCurrency(deal.recurringValue, currency, true) : '—'}</div>
                          <div className="text-slate-400">{deal.contractTermMonths} mo</div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                          {formatDateShort(deal.expectedCloseDate)}
                        </td>
                        <td className="py-3 px-5 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                          {formatCurrency(deal.value, currency)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
