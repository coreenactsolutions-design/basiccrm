import { useMemo, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  formatDateShort,
  getDueDateState,
  type SupportTicket,
  type TicketCategory,
  type TicketPriority,
  type TicketStatus,
} from '../types/crm';

interface TicketsViewProps {
  tickets: SupportTicket[];
  loading: boolean;
  searchQuery: string;
  onNewTicket: () => void;
  onSelectTicket: (ticket: SupportTicket) => void;
  onEditTicket: (ticket: SupportTicket) => void;
  onChangeTicketStatus: (ticket: SupportTicket, status: TicketStatus) => Promise<void>;
}

const PRIORITY_CLASS: Record<TicketPriority, string> = {
  urgent: 'text-red-700 font-semibold',
  high: 'text-amber-800 font-medium',
  medium: 'text-slate-700',
  low: 'text-slate-500',
};

const STATUS_CLASS: Record<TicketStatus, string> = {
  Open: 'text-blue-700',
  'In Progress': 'text-amber-700',
  'Waiting on Customer': 'text-slate-600',
  Resolved: 'text-emerald-700',
  Closed: 'text-slate-400',
};

export function TicketsView({
  tickets,
  loading,
  searchQuery,
  onNewTicket,
  onSelectTicket,
  onEditTicket,
  onChangeTicketStatus,
}: TicketsViewProps) {
  const [statusFilter, setStatusFilter] = useState<TicketStatus | 'Active' | 'All'>('Active');
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<TicketCategory | 'all'>('all');

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter === 'Active' && (t.status === 'Resolved' || t.status === 'Closed')) return false;
      if (statusFilter !== 'All' && statusFilter !== 'Active' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        t.ticketNumber.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.companyName.toLowerCase().includes(q) ||
        t.contactName.toLowerCase().includes(q) ||
        t.assignee.toLowerCase().includes(q)
      );
    });
  }, [tickets, searchQuery, statusFilter, priorityFilter, categoryFilter]);

  const kpis = useMemo(() => {
    const active = tickets.filter((t) => t.status !== 'Resolved' && t.status !== 'Closed');
    const urgentHigh = active.filter((t) => t.priority === 'urgent' || t.priority === 'high').length;
    const slaOverdue = active.filter((t) => getDueDateState(t.slaDueDate, t.status) === 'overdue').length;
    const resolvedCount = tickets.filter((t) => t.status === 'Resolved' || t.status === 'Closed').length;
    return { activeCount: active.length, urgentHigh, slaOverdue, resolvedCount };
  }, [tickets]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="bg-white border border-slate-200 rounded-lg p-5 h-24 animate-pulse" />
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
          <p className="text-xs font-medium text-slate-500">Active Support Cases</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1.5">
            {kpis.activeCount}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
            {tickets.length} total logged
          </p>
        </div>

        <div className="bg-white border border-slate-200/85 rounded-[20px] p-5">
          <p className="text-xs font-medium text-slate-500">Urgent & High Priority</p>
          <p className={`font-mono tabular-nums text-2xl font-semibold mt-1.5 ${kpis.urgentHigh > 0 ? 'text-amber-700' : 'text-slate-900'}`}>
            {kpis.urgentHigh}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            Active account escalations
          </p>
        </div>

        <div className="bg-white border border-slate-200/85 rounded-[20px] p-5">
          <p className="text-xs font-medium text-slate-500">SLA Overdue</p>
          <p className={`font-mono tabular-nums text-2xl font-semibold mt-1.5 ${kpis.slaOverdue > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
            {kpis.slaOverdue}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            {kpis.slaOverdue > 0 ? 'Immediate escalation required' : 'All open SLAs on track'}
          </p>
        </div>

        <div className="bg-white border border-slate-200/85 rounded-[20px] p-5">
          <p className="text-xs font-medium text-slate-500">Resolved & Closed</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-emerald-700 mt-1.5">
            {kpis.resolvedCount}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            Completed customer cases
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200/85 rounded-[20px] px-5 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg overflow-x-auto">
          {(['Active', 'All', ...TICKET_STATUSES] as const).map((status) => (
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
            aria-label="Filter tickets by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as TicketPriority | 'all')}
            className="text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:border-blue-600 capitalize"
          >
            <option value="all">All Priorities</option>
            {TICKET_PRIORITIES.map((p) => (
              <option key={p} value={p} className="capitalize">
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter tickets by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as TicketCategory | 'all')}
            className="text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:border-blue-600"
          >
            <option value="all">All Categories</option>
            {TICKET_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {tickets.length === 0 ? (
        <div className="bg-white border border-slate-200/85 rounded-[20px] py-16 px-6 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900">
            No support cases logged
          </h3>
          <p className="text-sm text-slate-500 mt-1 mb-5 max-w-md mx-auto">
            Track technical escalations, security reviews, onboarding requests, and SLA due dates linked directly to accounts and deals.
          </p>
          <button
            type="button"
            onClick={onNewTicket}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Create First Case
          </button>
        </div>
      ) : filteredTickets.length === 0 ? (
        <div className="bg-white border border-slate-200/85 rounded-[20px] py-12 px-6 text-center text-sm text-slate-500">
          No cases match your current filter criteria.
        </div>
      ) : (
        <div className="bg-white border border-slate-200/85 rounded-[20px] divide-y divide-slate-100">
          {filteredTickets.map((ticket) => {
            const slaState = getDueDateState(ticket.slaDueDate, ticket.status);
            return (
              <div
                key={ticket.id}
                onClick={() => onSelectTicket(ticket)}
                className="px-5 py-4 flex flex-col lg:flex-row lg:items-start justify-between gap-4 hover:bg-slate-50/80 transition-colors cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span className="font-mono font-semibold text-blue-700">{ticket.ticketNumber}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className={`capitalize ${PRIORITY_CLASS[ticket.priority]}`}>
                      {ticket.priority} priority
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-slate-600">{ticket.category}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-slate-500">via {ticket.channel}</span>
                  </div>

                  <h4 className="text-sm font-semibold text-slate-900 mt-1">
                    {ticket.subject}
                  </h4>

                  {ticket.description && (
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2 max-w-3xl leading-relaxed">
                      {ticket.description}
                    </p>
                  )}

                  <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    {ticket.companyName && <span className="font-medium text-slate-700">{ticket.companyName}</span>}
                    {ticket.contactName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Contact: {ticket.contactName}</span>
                      </>
                    )}
                    {ticket.dealTitle && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Deal: {ticket.dealTitle}</span>
                      </>
                    )}
                    {ticket.assignee && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Owner: {ticket.assignee}</span>
                      </>
                    )}
                    {ticket.slaDueDate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-mono tabular-nums ${
                            slaState === 'overdue'
                              ? 'text-red-700 font-semibold'
                              : slaState === 'today'
                              ? 'text-amber-700 font-semibold'
                              : 'text-slate-600'
                          }`}
                        >
                          SLA {slaState === 'overdue' ? 'Overdue: ' : slaState === 'today' ? 'Due Today: ' : 'Due: '}
                          {formatDateShort(ticket.slaDueDate)}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div
                  className="flex items-center gap-2.5 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <select
                    aria-label={`Change status for ${ticket.ticketNumber}`}
                    value={ticket.status}
                    onChange={(e) => void onChangeTicketStatus(ticket, e.target.value as TicketStatus)}
                    className={`text-xs font-medium bg-white border border-slate-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:border-blue-600 cursor-pointer ${STATUS_CLASS[ticket.status]}`}
                  >
                    {TICKET_STATUSES.map((st) => (
                      <option key={st} value={st} className="text-slate-800">
                        {st}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => onEditTicket(ticket)}
                    aria-label={`Edit ${ticket.ticketNumber}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
