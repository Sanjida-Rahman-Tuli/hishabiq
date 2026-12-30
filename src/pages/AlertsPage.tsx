import React, { useMemo, useState } from 'react';
import { ArrowRight, BellOff, Check, CheckCheck, X } from 'lucide-react';
import { PriorityLabel } from '../components/shared/BadgesAndDialogs';
import { useBusiness } from '../store/businessStore';
import type { AlertCategory, PriorityLevel } from '../types/business';
import { formatFullDate } from '../utils/date';

const CATEGORIES: AlertCategory[] = [
  'Critical low stock',
  'Unusual expense',
  'Dead stock',
  'Falling product sales',
  'Purchase price increase',
  'Upcoming reorder requirement',
];

export const AlertsPage: React.FC = () => {
  const {
    alerts,
    unreadAlertCount,
    markAlertRead,
    markAllAlertsRead,
    dismissAlert,
    setRoute,
  } = useBusiness();

  const [priorityFilter, setPriorityFilter] = useState<'All' | PriorityLevel>('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | AlertCategory>('All');

  const filtered = useMemo(() => {
    return alerts.filter((a) => {
      if (priorityFilter !== 'All' && a.priority !== priorityFilter) return false;
      if (categoryFilter !== 'All' && a.category !== categoryFilter) return false;
      return true;
    });
  }, [alerts, priorityFilter, categoryFilter]);

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E1E7F0] bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'All' | PriorityLevel)}
            aria-label="Filter alerts by priority"
            className="rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] px-3 py-2 text-xs font-medium text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="All">All priorities</option>
            <option value="High">High priority</option>
            <option value="Medium">Medium priority</option>
            <option value="Low">Low priority</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'All' | AlertCategory)}
            aria-label="Filter alerts by category"
            className="rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] px-3 py-2 text-xs font-medium text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="All">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <span className="text-xs text-slate-500 dark:text-slate-400">
            {unreadAlertCount} unread · {alerts.length} active
          </span>
        </div>

        {unreadAlertCount > 0 && (
          <button
            type="button"
            onClick={markAllAlertsRead}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E1E7F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B1F3A] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white whitespace-nowrap self-start sm:self-center"
          >
            <CheckCheck className="h-3.5 w-3.5 text-[#0E9F92]" />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      {/* Alerts List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#E1E7F0] bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <BellOff className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 text-sm font-semibold text-[#0B1F3A] dark:text-white">
            No alerts match these filters
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Alerts are automatically generated from live stock thresholds, expenses, and sales trends.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((alert) => (
            <article
              key={alert.id}
              className={`rounded-xl border p-5 transition-colors ${
                alert.read
                  ? 'border-[#E1E7F0] bg-white/80 dark:border-slate-800 dark:bg-slate-900/70'
                  : 'border-[#0E9F92]/50 bg-white shadow-sm dark:border-[#0E9F92]/50 dark:bg-slate-900'
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <PriorityLabel priority={alert.priority} />
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                    <span className="font-medium text-slate-600 dark:text-slate-300">{alert.category}</span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                    <span className="text-slate-500 dark:text-slate-400">{formatFullDate(alert.date)}</span>
                    {!alert.read && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                        <span className="font-semibold text-[#0E9F92]">Unread</span>
                      </>
                    )}
                  </div>

                  <h3 className="text-base font-bold text-[#0B1F3A] dark:text-white">
                    {alert.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {alert.description}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Related: <span className="font-semibold text-slate-700 dark:text-slate-200">{alert.relatedEntity}</span> · Suggested: {alert.suggestedAction}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      markAlertRead(alert.id);
                      setRoute(alert.routeTarget);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0B1F3A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#132d52] dark:bg-[#0E9F92] dark:hover:bg-[#0c8b80] whitespace-nowrap"
                  >
                    <span>Take action</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                  {!alert.read && (
                    <button
                      type="button"
                      onClick={() => markAlertRead(alert.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E1E7F0] px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      title="Mark as read"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Read</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => dismissAlert(alert.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    aria-label="Dismiss alert"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
