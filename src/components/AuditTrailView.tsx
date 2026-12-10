import { useMemo, useState } from 'react';
import { History, RefreshCw, Search } from 'lucide-react';
import type { AuditLogEntry } from '../types/crm';

interface AuditTrailViewProps {
  logs: AuditLogEntry[];
  loading: boolean;
  onRefresh: () => Promise<void>;
}

function formatTimestamp(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AuditTrailView({ logs, loading, onRefresh }: AuditTrailViewProps) {
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');

  const modules = useMemo(
    () => Array.from(new Set(logs.map((l) => l.module))).sort(),
    [logs]
  );

  const actions = useMemo(
    () => Array.from(new Set(logs.map((l) => l.action))).sort(),
    [logs]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (moduleFilter !== 'all' && l.module !== moduleFilter) return false;
      if (actionFilter !== 'all' && l.action !== actionFilter) return false;
      if (!q) return true;
      return [l.actorName, l.actorEmail, l.actorRole, l.entityType, l.recordLabel, l.details].some((v) =>
        v.toLowerCase().includes(q)
      );
    });
  }, [logs, search, moduleFilter, actionFilter]);

  const distinctActors = new Set(logs.map((l) => l.actorEmail)).size;
  const masterEvents = logs.filter((l) => l.module === 'masters').length;
  const rbacEvents = logs.filter((l) => l.module === 'admin').length;

  return (
    <div className="space-y-4">
      {/* Bento Header Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-slate-900 text-white rounded-[20px] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-300">Audit Events Logged</span>
            <History className="w-4 h-4 text-blue-400" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold mt-2.5">{logs.length}</p>
          <span className="text-[11px] text-slate-400">Latest 200 immutable workspace events</span>
        </div>

        <div className="bg-white border border-slate-200/85 rounded-[20px] p-5">
          <span className="text-xs font-medium text-slate-500">Active Actors</span>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-2.5">
            {distinctActors}
          </p>
          <span className="text-[11px] text-slate-500">Users tracked with role attribution</span>
        </div>

        <div className="bg-white border border-slate-200/85 rounded-[20px] p-5">
          <span className="text-xs font-medium text-slate-500">Master Data Changes</span>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-2.5">
            {masterEvents}
          </p>
          <span className="text-[11px] text-slate-500">Creates, edits, approvals & deletions</span>
        </div>

        <div className="bg-white border border-slate-200/85 rounded-[20px] p-5">
          <span className="text-xs font-medium text-slate-500">RBAC & Security Events</span>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-2.5">
            {rbacEvents}
          </p>
          <span className="text-[11px] text-slate-500">User provisioning & matrix updates</span>
        </div>
      </div>

      {/* Audit Trail Table Bento Card */}
      <div className="bg-white border border-slate-200/85 rounded-[20px] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Cross-Module Audit Trail
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tracks every create, edit, approval, deletion, and RBAC permission update across the workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search actor, record..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600 w-48"
              />
            </div>

            <select
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              aria-label="Filter by module"
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 cursor-pointer"
            >
              <option value="all">All Modules</option>
              {modules.map((m) => (
                <option key={m} value={m} className="capitalize">{m}</option>
              ))}
            </select>

            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              aria-label="Filter by action"
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 cursor-pointer"
            >
              <option value="all">All Actions</option>
              {actions.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void onRefresh()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Loading audit events...</div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Actor & Role</th>
                  <th className="py-3 px-4">Module / Entity</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Record</th>
                  <th className="py-3 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      No audit events recorded yet. Actions across CRM, Masters, and Users RBAC appear here automatically.
                    </td>
                  </tr>
                ) : (
                  filtered.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {formatTimestamp(log.createdAt)}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{log.actorName}</p>
                        <p className="text-[11px] text-slate-500">{log.actorRole}</p>
                      </td>
                      <td className="py-3 px-4 text-slate-700 capitalize">
                        <span className="font-medium text-slate-900">{log.module}</span> · {log.entityType}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-semibold ${
                            log.action.toLowerCase().includes('delete')
                              ? 'text-red-700'
                              : log.action.toLowerCase().includes('approve') || log.action.toLowerCase().includes('create')
                                ? 'text-emerald-700'
                                : 'text-blue-700'
                          }`}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800">{log.recordLabel || '—'}</td>
                      <td className="py-3 px-4 text-slate-500 max-w-[280px] truncate" title={log.details}>
                        {log.details || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
