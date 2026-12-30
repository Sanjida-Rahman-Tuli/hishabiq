import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  MessageSquare,
  PackageSearch,
  Plus,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AIBadge,
  DemoBadge,
  PriorityLabel,
  StockStatusPill,
} from '../components/shared/BadgesAndDialogs';
import { fetchAIInsights, GeminiClientError } from '../services/geminiService';
import { useBusiness } from '../store/businessStore';
import type { PeriodDays } from '../types/business';
import {
  buildCompactAIContext,
  calculatePeriodKPIs,
  detectProfitLeaks,
  getDailySalesSeries,
  getProductAnalytics,
} from '../utils/calculations';
import { formatBDT, formatBDTCompact, formatPercent } from '../utils/currency';
import { addDaysISO, getTodayISO } from '../utils/date';

export const DashboardPage: React.FC = () => {
  const {
    user,
    products,
    sales,
    expenses,
    purchases,
    periodDays,
    setPeriodDays,
    aiInsights,
    setLiveAIInsights,
    recordSale,
    setRoute,
    addToast,
  } = useBusiness();

  const [isAnalysing, setIsAnalysing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [showGrossLine, setShowGrossLine] = useState(true);

  // Quick Record Sale Modal
  const [showQuickSale, setShowQuickSale] = useState(false);
  const [qsProductId, setQsProductId] = useState(products[0]?.id ?? '');
  const [qsQty, setQsQty] = useState('1');
  const [qsWarning, setQsWarning] = useState<string | null>(null);

  const today = getTodayISO();

  const kpis = useMemo(
    () => calculatePeriodKPIs(sales, expenses, products, purchases, periodDays, today),
    [sales, expenses, products, purchases, periodDays, today],
  );

  const dailySeries = useMemo(
    () => getDailySalesSeries(sales, periodDays, today),
    [sales, periodDays, today],
  );

  const profitLeaks = useMemo(
    () => detectProfitLeaks(products, sales, expenses, today),
    [products, sales, expenses, today],
  );

  const topProducts = useMemo(
    () =>
      getProductAnalytics(products, sales, periodDays, today)
        .sort((a, b) => b.grossProfitPeriod - a.grossProfitPeriod)
        .slice(0, 4),
    [products, sales, periodDays, today],
  );

  const periodExpenseBreakdown = useMemo(() => {
    const start = addDaysISO(today, -(periodDays - 1));
    const map = new Map<string, { category: string; amount: number; historicalAvg?: number }>();
    for (const e of expenses) {
      if (e.date < start || e.date > today) continue;
      const existing = map.get(e.category);
      if (existing) {
        existing.amount += e.amount;
      } else {
        map.set(e.category, {
          category: e.category,
          amount: e.amount,
          historicalAvg: e.historicalAverage,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.amount - a.amount);
  }, [expenses, periodDays, today]);

  const handleReanalyse = async () => {
    setIsAnalysing(true);
    setAiError(null);
    try {
      const summary = buildCompactAIContext(
        {
          name: user?.shopName ?? 'Tuli Cosmetics & Lifestyle',
          location: user?.location ?? 'Dhaka, Bangladesh',
          shopType: user?.shopType ?? 'Cosmetics & Lifestyle',
        },
        products,
        sales,
        expenses,
        purchases,
        today,
      );
      const res = await fetchAIInsights(summary);
      setLiveAIInsights(res.recommendations, res.generatedAt);
      addToast({
        type: 'success',
        title: 'AI analysis updated',
        message: 'Generated 4 prioritized recommendations from your live shop data.',
      });
    } catch (err) {
      const msg =
        err instanceof GeminiClientError
          ? err.message
          : 'Unable to complete Gemini AI analysis. Please retry.';
      setAiError(msg);
      addToast({
        type: 'error',
        title: 'AI analysis unavailable',
        message: msg,
      });
    } finally {
      setIsAnalysing(false);
    }
  };

  const handleQuickSaleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setQsWarning(null);
    const prod = products.find((p) => p.id === qsProductId);
    if (!prod) return;
    const qty = Math.max(1, parseInt(qsQty, 10) || 1);
    const res = recordSale({
      productId: prod.id,
      productName: prod.name,
      quantity: qty,
      unitPrice: prod.sellingPrice,
      source: 'manual',
    });
    if (!res.ok && res.warning) {
      setQsWarning(res.warning);
      return;
    }
    setShowQuickSale(false);
    setQsQty('1');
  };

  const renderDelta = (pct: number) => {
    const positive = pct >= 0;
    const Icon = positive ? ArrowUpRight : ArrowDownRight;
    return (
      <span
        className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums ${
          positive
            ? 'bg-emerald-50 text-[#13804F] dark:bg-emerald-950/60 dark:text-emerald-400'
            : 'bg-red-50 text-[#C93C3C] dark:bg-red-950/60 dark:text-red-400'
        }`}
      >
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        {Math.abs(pct).toFixed(1)}%
      </span>
    );
  };

  const netMarginRatio = kpis.grossProfit > 0
    ? Math.max(0, Math.min(100, (kpis.netProfit / kpis.grossProfit) * 100))
    : 0;

  return (
    <div className="space-y-6">
      {/* Executive Header Strip */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            Financial health for <span className="font-semibold text-[#0B1F3A] dark:text-white">{user?.shopName}</span>
            <span className="mx-1.5 text-slate-400">·</span>
            <span>{user?.location}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="inline-flex items-center gap-1 rounded-lg border border-[#E1E7F0] bg-white p-1 dark:border-slate-800 dark:bg-slate-900"
            role="group"
            aria-label="Dashboard time period"
          >
            {([7, 14, 30] as PeriodDays[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setPeriodDays(d)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  periodDays === d
                    ? 'bg-[#0B1F3A] text-white dark:bg-[#0E9F92]'
                    : 'text-slate-600 hover:text-[#0B1F3A] dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                Last {d} days
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setQsWarning(null);
              setShowQuickSale(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E9F92] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#0c8b80] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Record sale</span>
          </button>

          <button
            type="button"
            onClick={() => setRoute('chat')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E1E7F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B1F3A] hover:border-[#6D5BD0]/50 dark:border-slate-700 dark:bg-slate-900 dark:text-white whitespace-nowrap"
          >
            <MessageSquare className="h-3.5 w-3.5 text-[#6D5BD0]" />
            <span>Ask HishabIQ</span>
          </button>
        </div>
      </div>

      {/* 4 Calculated KPI Cards */}
      <section aria-label="Key financial metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* 1. Total Revenue */}
        <div className="surface-card rounded-xl border border-[#E1E7F0] bg-white p-5 transition-all hover:border-[#CBD5E1] dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <Banknote className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Total revenue ({periodDays}d)
              </span>
            </div>
            {renderDelta(kpis.revenueChangePct)}
          </div>
          <p className="mt-3.5 font-mono text-2xl font-extrabold tracking-tight text-[#0B1F3A] dark:text-white tabular-nums">
            {formatBDT(kpis.revenue)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            vs {formatBDT(kpis.prevRevenue)} prior {periodDays}d
          </p>
        </div>

        {/* 2. Gross Profit */}
        <div className="surface-card rounded-xl border border-[#E1E7F0] bg-white p-5 transition-all hover:border-[#CBD5E1] dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200/80 bg-emerald-50 text-[#13804F] dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-400">
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Gross profit ({periodDays}d)
              </span>
            </div>
            {renderDelta(kpis.grossProfitChangePct)}
          </div>
          <p className="mt-3.5 font-mono text-2xl font-extrabold tracking-tight text-[#13804F] dark:text-emerald-400 tabular-nums">
            {formatBDT(kpis.grossProfit)}
          </p>
          <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>{formatPercent(kpis.grossMarginPct)} gross margin</span>
            <span>COGS {formatBDT(kpis.cogs)}</span>
          </div>
        </div>

        {/* 3. Net Profit After Expenses */}
        <div className="surface-card rounded-xl border border-[#E1E7F0] bg-white p-5 transition-all hover:border-[#CBD5E1] dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] text-[#0E9F92] dark:border-slate-700 dark:bg-slate-800">
                <Wallet className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Net profit after expenses
              </span>
            </div>
            {renderDelta(kpis.netProfitChangePct)}
          </div>
          <p
            className={`mt-3.5 font-mono text-2xl font-extrabold tracking-tight tabular-nums ${
              kpis.netProfit >= 0
                ? 'text-[#0B1F3A] dark:text-white'
                : 'text-[#C93C3C] dark:text-red-400'
            }`}
          >
            {formatBDT(kpis.netProfit)}
          </p>
          <div className="mt-2.5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>Expenses: {formatBDT(kpis.operatingExpenses)}</span>
              <span>{netMarginRatio.toFixed(0)}% retained</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F4F7FB] dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-[#0E9F92]"
                style={{ width: `${netMarginRatio}%` }}
              />
            </div>
          </div>
        </div>

        {/* 4. Products Requiring Restocking */}
        <div className="surface-card rounded-xl border border-[#E1E7F0] bg-white p-5 transition-all hover:border-[#CBD5E1] dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200/80 bg-amber-50 text-[#C97619] dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-400">
                <PackageSearch className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Restocking needed
              </span>
            </div>
            <button
              type="button"
              onClick={() => setRoute('inventory')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E9F92] hover:underline whitespace-nowrap"
            >
              <span>Inventory</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          <p className="mt-3.5 font-mono text-2xl font-extrabold tracking-tight text-[#0B1F3A] dark:text-white tabular-nums">
            {kpis.restockNeededCount} SKUs
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span className="font-semibold text-[#C93C3C]">{kpis.criticalCount} critical (≤3d)</span>
            <span className="mx-1.5 text-slate-300 dark:text-slate-600">·</span>
            <span className="font-semibold text-[#C97619]">{kpis.lowCount} low (4–7d)</span>
          </p>
        </div>
      </section>

      {/* Sales Trend Chart + Expense Breakdown */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="surface-card rounded-xl border border-[#E1E7F0] bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
                Sales &amp; gross profit trend
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Daily performance over the last {periodDays} days (higher Friday &amp; Saturday retail activity)
              </p>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={showGrossLine}
                onChange={(e) => setShowGrossLine(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#0E9F92] focus:ring-[#0E9F92]"
              />
              <span>Show gross profit line</span>
            </label>
          </div>

          <div className="mt-5 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailySeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="dashRevenueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0E9F92" stopOpacity={0.26} />
                    <stop offset="95%" stopColor="#0E9F92" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="dashProfitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6D5BD0" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#6D5BD0" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E1E7F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={20}
                />
                <YAxis
                  tickFormatter={(v: number) => formatBDTCompact(v)}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickLine={false}
                  axisLine={false}
                  width={64}
                />
                <Tooltip
                  formatter={(value, name) => [
                    formatBDT(Number(value ?? 0)),
                    name === 'revenue' ? 'Revenue' : 'Gross profit',
                  ]}
                  labelFormatter={(label, payload) => {
                    const pt = payload?.[0]?.payload as { isWeekend?: boolean; date?: string } | undefined;
                    return pt?.isWeekend ? `${label} (Weekend peak)` : String(label);
                  }}
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #E1E7F0',
                    backgroundColor: '#FFFFFF',
                    color: '#0B1F3A',
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="revenue"
                  stroke="#0E9F92"
                  strokeWidth={2.3}
                  fill="url(#dashRevenueGrad)"
                />
                {showGrossLine && (
                  <Area
                    type="monotone"
                    dataKey="grossProfit"
                    name="grossProfit"
                    stroke="#6D5BD0"
                    strokeWidth={2}
                    fill="url(#dashProfitGrad)"
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Expense Breakdown & Top Profit SKUs */}
        <section className="surface-card flex flex-col justify-between rounded-xl border border-[#E1E7F0] bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between border-b border-[#E1E7F0] pb-3 dark:border-slate-800">
              <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
                Operating expenses ({periodDays}d)
              </h2>
              <span className="font-mono text-sm font-bold text-[#0B1F3A] dark:text-white tabular-nums">
                {formatBDT(kpis.operatingExpenses)}
              </span>
            </div>

            {periodExpenseBreakdown.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                No operating expenses recorded inside this {periodDays}-day window. Switch to 30 days to inspect monthly rent, payroll, and utility bills.
              </p>
            ) : (
              <div className="mt-3.5 space-y-3">
                {periodExpenseBreakdown.map((item) => {
                  const pctOfTotal = kpis.operatingExpenses > 0
                    ? (item.amount / kpis.operatingExpenses) * 100
                    : 0;
                  const spike =
                    item.historicalAvg && item.amount >= item.historicalAvg * 1.2
                      ? Math.round(((item.amount - item.historicalAvg) / item.historicalAvg) * 100)
                      : null;
                  return (
                    <div key={item.category}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#0B1F3A] dark:text-slate-200">
                          {item.category}
                          {spike !== null && (
                            <span className="ml-1.5 font-semibold text-[#C93C3C]">
                              (+{spike}% vs avg)
                            </span>
                          )}
                        </span>
                        <span className="font-mono font-semibold text-[#0B1F3A] dark:text-white tabular-nums">
                          {formatBDT(item.amount)}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#F4F7FB] dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full ${spike !== null ? 'bg-[#C93C3C]' : 'bg-[#0B1F3A] dark:bg-[#0E9F92]'}`}
                          style={{ width: `${Math.min(100, pctOfTotal)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-5 border-t border-[#E1E7F0] pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Top gross profit SKUs ({periodDays}d)
              </h3>
              <button
                type="button"
                onClick={() => setRoute('sales')}
                className="text-xs font-semibold text-[#0E9F92] hover:underline"
              >
                Full analytics
              </button>
            </div>
            <div className="mt-2.5 space-y-2">
              {topProducts.map((row) => (
                <div key={row.product.id} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="truncate font-medium text-[#0B1F3A] dark:text-slate-200">
                      {row.product.name}
                    </span>
                    {(row.stockStatus === 'Critical' || row.stockStatus === 'Low') && (
                      <StockStatusPill status={row.stockStatus} />
                    )}
                  </div>
                  <span className="font-mono font-semibold text-[#13804F] dark:text-emerald-400 tabular-nums shrink-0">
                    {formatBDT(row.grossProfitPeriod)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* AI Business Insights & Profit Leak Detector */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* AI Business Insights (7 cols) */}
        <section className="surface-card rounded-xl border border-[#E1E7F0] bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E1E7F0] pb-4 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
                  AI business insights
                </h2>
                {aiInsights.isDemo ? <DemoBadge label="Demo result" /> : <AIBadge label="AI" />}
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {aiInsights.isDemo
                  ? 'Sample demonstration recommendations. Click Re-analyse for live Gemini analysis.'
                  : `Generated live from shop metrics${aiInsights.generatedAt ? ` · ${new Date(aiInsights.generatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}`}
              </p>
            </div>

            <button
              type="button"
              onClick={handleReanalyse}
              disabled={isAnalysing}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#132d52] disabled:opacity-60 dark:bg-[#0E9F92] dark:hover:bg-[#0c8b80] whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isAnalysing ? 'animate-spin' : ''}`} />
              <span>{isAnalysing ? 'Analysing...' : 'Re-analyse'}</span>
            </button>
          </div>

          {aiError && (
            <div
              role="alert"
              className="mt-4 flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-[#C93C3C] dark:border-red-900 dark:bg-red-950/40 dark:text-red-300 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{aiError}</span>
              </div>
              <button
                type="button"
                onClick={handleReanalyse}
                className="self-start rounded-md border border-red-300 bg-white px-2.5 py-1 font-semibold text-[#C93C3C] hover:bg-red-50 dark:border-red-800 dark:bg-slate-900 sm:self-center"
              >
                Retry
              </button>
            </div>
          )}

          {isAnalysing ? (
            <div className="mt-4 space-y-3" aria-busy="true" aria-label="Loading AI recommendations">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="animate-pulse rounded-lg border border-[#E1E7F0] p-4 dark:border-slate-800"
                >
                  <div className="h-3 w-32 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="mt-3 h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="mt-2 h-3 w-full rounded bg-slate-100 dark:bg-slate-800/60" />
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {aiInsights.items.map((rec, idx) => (
                <article
                  key={`${rec.category}-${idx}`}
                  className="rounded-xl border border-[#E1E7F0] bg-[#F8FAFD] p-4 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <PriorityLabel priority={rec.priority} />
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                      <span className="font-semibold text-slate-600 dark:text-slate-300">{rec.category}</span>
                    </div>
                    {aiInsights.isDemo ? <DemoBadge label="Demo result" /> : <AIBadge label="AI" />}
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-[#0B1F3A] dark:text-white">
                    {rec.problem}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-semibold text-[#0B1F3A] dark:text-slate-200">Evidence: </span>
                    {rec.evidence}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-semibold text-[#0B1F3A] dark:text-slate-200">Action: </span>
                    {rec.action}
                  </p>
                  <p className="mt-1.5 text-xs font-semibold text-[#13804F] dark:text-emerald-400">
                    Expected impact: {rec.impact}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Profit Leak Detector (5 cols) */}
        <section className="surface-card rounded-xl border border-[#E1E7F0] bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#E1E7F0] pb-4 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
                Profit leak detector
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Evidence-backed anomalies across inventory, expenses &amp; demand
              </p>
            </div>
            <ShieldAlert className="h-5 w-5 text-[#C97619]" aria-hidden="true" />
          </div>

          {profitLeaks.length === 0 ? (
            <div className="py-10 text-center">
              <TrendingUp className="mx-auto h-8 w-8 text-[#13804F]" />
              <p className="mt-2 text-sm font-semibold text-[#0B1F3A] dark:text-white">
                No active profit leaks detected
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                All expenses, margins, and inventory turnover are within healthy thresholds.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {profitLeaks.map((leak) => (
                <div
                  key={leak.id}
                  className="rounded-xl border border-[#E1E7F0] bg-[#F8FAFD] p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">
                      {leak.title}
                    </h3>
                    <PriorityLabel priority={leak.severity} />
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {leak.evidence}
                  </p>
                  <p className="mt-1.5 text-xs font-semibold text-[#0E9F92]">
                    Next step: {leak.recommendedAction}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 flex items-center justify-between border-t border-[#E1E7F0] pt-4 dark:border-slate-800">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Inventory cost value:{' '}
              <strong className="font-mono text-[#0B1F3A] dark:text-white tabular-nums">
                {formatBDT(kpis.totalInventoryCostValue)}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => setRoute('alerts')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E9F92] hover:underline"
            >
              <span>View all alerts</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* Quick Record Sale Modal */}
      {showQuickSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl border border-[#E1E7F0] bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-lg font-bold text-[#0B1F3A] dark:text-white">Quick record sale</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Updates today&apos;s revenue, gross profit, and inventory stock immediately.
            </p>
            {qsWarning && (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-[#C93C3C] dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
                {qsWarning}
              </div>
            )}
            <form onSubmit={handleQuickSaleSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="dash-qs-prod" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Product
                </label>
                <select
                  id="dash-qs-prod"
                  value={qsProductId}
                  onChange={(e) => setQsProductId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatBDT(p.sellingPrice)} · Stock: {p.currentStock})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="dash-qs-qty" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Quantity
                </label>
                <input
                  id="dash-qs-qty"
                  type="number"
                  min={1}
                  value={qsQty}
                  onChange={(e) => setQsQty(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowQuickSale(false)}
                  className="rounded-lg border border-[#E1E7F0] px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0E9F92] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c8b80]"
                >
                  Save sale
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
