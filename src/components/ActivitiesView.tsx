import { useMemo, useState } from 'react';
import { CheckCircle2, Circle, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  ACTIVITY_DIRECTIONS,
  ACTIVITY_OUTCOMES,
  ACTIVITY_TYPES,
  formatDateShort,
  getDueDateState,
  toSafeHttpUrl,
  type Activity,
  type ActivityDirection,
  type ActivityOutcome,
  type ActivityStatus,
  type ActivityType,
} from '../types/crm';

interface ActivitiesViewProps {
  activities: Activity[];
  loading: boolean;
  searchQuery: string;
  onNewActivity: () => void;
  onEditActivity: (activity: Activity) => void;
  onCompleteActivity: (activity: Activity) => Promise<void>;
  onDeleteActivity: (activityId: string) => Promise<void>;
}

const PRIORITY_TEXT: Record<Activity['priority'], string> = {
  high: 'text-red-700 font-medium',
  medium: 'text-amber-700',
  low: 'text-slate-500',
};

export function ActivitiesView({
  activities,
  loading,
  searchQuery,
  onNewActivity,
  onEditActivity,
  onCompleteActivity,
  onDeleteActivity,
}: ActivitiesViewProps) {
  const [statusFilter, setStatusFilter] = useState<ActivityStatus | 'all'>('open');
  const [typeFilter, setTypeFilter] = useState<ActivityType | 'all'>('all');
  const [directionFilter, setDirectionFilter] = useState<ActivityDirection | 'all'>('all');
  const [outcomeFilter, setOutcomeFilter] = useState<ActivityOutcome | 'all'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredActivities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activities
      .filter((a) => {
        if (statusFilter !== 'all' && a.status !== statusFilter) return false;
        if (typeFilter !== 'all' && a.type !== typeFilter) return false;
        if (directionFilter !== 'all' && a.direction !== directionFilter) return false;
        if (outcomeFilter !== 'all' && a.outcome !== outcomeFilter) return false;
        if (!q) return true;
        return (
          a.subject.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q) ||
          a.contactName.toLowerCase().includes(q) ||
          a.dealTitle.toLowerCase().includes(q) ||
          a.companyName.toLowerCase().includes(q) ||
          a.attendees.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'open' ? -1 : 1;
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [activities, searchQuery, statusFilter, typeFilter, directionFilter, outcomeFilter]);

  if (loading) {
    return (
      <div className="bg-white border border-slate-200/85 rounded-[20px] divide-y divide-slate-100">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="p-5 h-24 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200/85 rounded-[20px] px-5 py-3 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg overflow-x-auto">
          {([
            { id: 'open', label: 'Open' },
            { id: 'completed', label: 'Completed' },
            { id: 'all', label: 'All' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            aria-label="Filter activities by type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as ActivityType | 'all')}
            className="text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-600 capitalize"
          >
            <option value="all">All Types</option>
            {ACTIVITY_TYPES.map((t) => (
              <option key={t} value={t} className="capitalize">
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter activities by direction"
            value={directionFilter}
            onChange={(e) => setDirectionFilter(e.target.value as ActivityDirection | 'all')}
            className="text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-600"
          >
            <option value="all">All Directions</option>
            {ACTIVITY_DIRECTIONS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter activities by outcome"
            value={outcomeFilter}
            onChange={(e) => setOutcomeFilter(e.target.value as ActivityOutcome | 'all')}
            className="text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-600"
          >
            <option value="all">All Outcomes</option>
            {ACTIVITY_OUTCOMES.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>

          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {filteredActivities.length} {filteredActivities.length === 1 ? 'item' : 'items'}
          </span>
        </div>
      </div>

      {activities.length === 0 ? (
        <div className="bg-white border border-slate-200/85 rounded-[20px] py-16 px-6 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900">
            No activities logged yet
          </h3>
          <p className="text-sm text-slate-500 mt-1 mb-5 max-w-md mx-auto">
            Track scheduled calls, meetings, emails, and tasks with duration, direction, attendees, meeting links, and outcomes.
          </p>
          <button
            type="button"
            onClick={onNewActivity}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Log First Activity
          </button>
        </div>
      ) : filteredActivities.length === 0 ? (
        <div className="bg-white border border-slate-200/85 rounded-[20px] py-12 px-6 text-center text-sm text-slate-500">
          No activities match your current filter.
        </div>
      ) : (
        <div className="bg-white border border-slate-200/85 rounded-[20px] divide-y divide-slate-100">
          {filteredActivities.map((activity) => {
            const isCompleted = activity.status === 'completed';
            const dueState = getDueDateState(activity.dueDate, activity.status);
            const meetingUrl =
              activity.locationOrLink && /^https?:\/\//i.test(activity.locationOrLink.trim())
                ? toSafeHttpUrl(activity.locationOrLink)
                : '';

            return (
              <div
                key={activity.id}
                className="px-5 py-4 flex flex-col lg:flex-row lg:items-start justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <button
                    type="button"
                    disabled={isCompleted}
                    onClick={() => void onCompleteActivity(activity)}
                    title={isCompleted ? 'Completed' : 'Mark as completed'}
                    aria-label={isCompleted ? `${activity.subject} completed` : `Mark ${activity.subject} completed`}
                    className={`mt-0.5 shrink-0 transition-colors ${
                      isCompleted
                        ? 'text-emerald-600 cursor-default'
                        : 'text-slate-300 hover:text-emerald-600 cursor-pointer'
                    }`}
                  >
                    {isCompleted ? <CheckCircle2 className="w-5 h-5" /> : <Circle className="w-5 h-5" />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="capitalize font-semibold text-slate-800">{activity.type}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activity.direction}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`capitalize ${PRIORITY_TEXT[activity.priority]}`}>
                        {activity.priority} priority
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{activity.durationMinutes} min</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-700 font-medium">{activity.outcome}</span>
                    </div>

                    <h4
                      className={`text-sm font-semibold mt-1 ${
                        isCompleted ? 'text-slate-400 line-through' : 'text-slate-900'
                      }`}
                    >
                      {activity.subject}
                    </h4>

                    {activity.description && (
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed max-w-3xl">
                        {activity.description}
                      </p>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                      {activity.dueDate && (
                        <span
                          className={`font-mono tabular-nums ${
                            dueState === 'overdue'
                              ? 'text-red-700 font-medium'
                              : dueState === 'today'
                              ? 'text-amber-700 font-medium'
                              : 'text-slate-600'
                          }`}
                        >
                          {dueState === 'overdue'
                            ? 'Overdue: '
                            : dueState === 'today'
                            ? 'Today: '
                            : 'Scheduled: '}
                          {formatDateShort(activity.dueDate)}
                          {activity.dueTime ? ` at ${activity.dueTime}` : ''}
                        </span>
                      )}
                      {activity.followUpDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            Follow-up {formatDateShort(activity.followUpDate)}
                          </span>
                        </>
                      )}
                      {activity.attendees && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Attendees: {activity.attendees}</span>
                        </>
                      )}
                      {meetingUrl ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <a
                            href={meetingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                          >
                            Meeting link
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </>
                      ) : activity.locationOrLink ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Location: {activity.locationOrLink}</span>
                        </>
                      ) : null}
                    </div>

                    {(activity.dealTitle || activity.contactName || activity.companyName) && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                        {activity.companyName && <span className="font-medium text-slate-700">{activity.companyName}</span>}
                        {activity.contactName && (
                          <>
                            {activity.companyName && <span aria-hidden="true">·</span>}
                            <span>Contact: {activity.contactName}</span>
                          </>
                        )}
                        {activity.dealTitle && (
                          <>
                            {(activity.companyName || activity.contactName) && <span aria-hidden="true">·</span>}
                            <span>Deal: {activity.dealTitle}</span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 pl-8 lg:pl-0">
                  {!isCompleted && (
                    <button
                      type="button"
                      onClick={() => onEditActivity(activity)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                  )}

                  {confirmDeleteId === activity.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteActivity(activity.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2.5 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(activity.id)}
                      aria-label={`Delete ${activity.subject}`}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
