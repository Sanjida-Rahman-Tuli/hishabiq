import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Check,
  Mic,
  Moon,
  PackageCheck,
  ReceiptText,
  Sparkles,
  Sun,
  TrendingUp,
  X,
} from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DemoBadge } from '../components/shared/BadgesAndDialogs';
import { useBusiness } from '../store/businessStore';
import type { PeriodDays } from '../types/business';
import {
  calculatePeriodKPIs,
  getDailySalesSeries,
  getProductAnalytics,
} from '../utils/calculations';
import { formatBDT, formatBDTCompact, formatPercent } from '../utils/currency';
import { getTodayISO } from '../utils/date';

export const LandingPage: React.FC = () => {
  const {
    setRoute,
    openDemoShopDirectly,
    products,
    sales,
    expenses,
    purchases,
    theme,
    toggleTheme,
  } = useBusiness();

  const [previewDays, setPreviewDays] = useState<PeriodDays>(14);
  const [legalModal, setLegalModal] = useState<'about' | 'contact' | 'privacy' | 'terms' | null>(null);

  const previewData = useMemo(() => {
    const today = getTodayISO();
    const kpis = calculatePeriodKPIs(sales, expenses, products, purchases, previewDays, today);
    const series = getDailySalesSeries(sales, previewDays, today);
    const topProduct = getProductAnalytics(products, sales, previewDays, today).sort(
      (a, b) => b.grossProfitPeriod - a.grossProfitPeriod,
    )[0];
    const todayPoint = series[series.length - 1];
    return {
      todayRevenue: todayPoint?.revenue ?? 0,
      grossProfit: kpis.grossProfit,
      grossMarginPct: kpis.grossMarginPct,
      netProfit: kpis.netProfit,
      restockCount: kpis.restockNeededCount,
      revenueDelta: kpis.revenueChangePct,
      topProduct,
      series,
    };
  }, [sales, expenses, products, purchases, previewDays]);

  const steps = [
    {
      step: '01',
      title: 'Connect or enter your business records',
      desc: 'Start with daily sales, supplier bills, or Bangla voice entries—no spreadsheet formulas or accounting jargon required.',
    },
    {
      step: '02',
      title: 'Let HishabIQ analyze your business',
      desc: 'Our calculation engine and Gemini AI evaluate margins, stock days remaining, dead stock, and expense spikes.',
    },
    {
      step: '03',
      title: 'Receive actionable recommendations',
      desc: 'Get exact Taka impact, suggested reorder quantities, and clear next steps in Bangla or English.',
    },
  ];

  const plans = [
    {
      name: 'Free',
      audience: 'For solo shops getting started',
      price: '৳0',
      cadence: 'forever',
      features: [
        'Core revenue, gross & net profit dashboard',
        'Up to 25 inventory SKUs',
        'Limited AI insights & chat queries',
        'Manual sales & expense ledger',
      ],
      highlighted: false,
    },
    {
      name: 'Growth',
      audience: 'For growing retail stores',
      price: '৳799',
      cadence: '/month',
      features: [
        'Unlimited SKUs & smart reorder alerts',
        '14-day demand forecasting with lead-time POs',
        'Profit leak & dead-stock detector',
        'Bangla voice accountant & receipt scanner',
      ],
      highlighted: true,
    },
    {
      name: 'Business',
      audience: 'For multi-staff shops & distributors',
      price: '৳1,999',
      cadence: '/month',
      features: [
        'Full AI decision intelligence & unlimited Ask HishabIQ',
        'Supplier quotation price variance tracking',
        'Category profitability & multi-period comparisons',
        'Priority support in Bangla & English',
      ],
      highlighted: false,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-[#0B1F3A] dark:bg-[#07111F] dark:text-slate-100">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E1E7F0] bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-4 sm:px-6">
          <a
            href="#top"
            className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-[#0B1F3A] dark:text-white whitespace-nowrap shrink-0"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0B1F3A] text-sm font-extrabold text-white dark:bg-[#0E9F92]">
              H
            </span>
            <span>HishabIQ</span>
          </a>

          <nav
            aria-label="Landing navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a href="#features" className="hover:text-[#0B1F3A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#0B1F3A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              How it works
            </a>
            <a href="#pricing" className="hover:text-[#0B1F3A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Pricing
            </a>
            <button
              type="button"
              onClick={openDemoShopDirectly}
              className="hover:text-[#0B1F3A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Demo shop
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E1E7F0] bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setRoute('login')}
              className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#132d52] focus-visible:outline-2 focus-visible:outline-[#0E9F92] dark:bg-[#0E9F92] dark:hover:bg-[#0c8b80] whitespace-nowrap shrink-0"
            >
              Start free
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section
        id="top"
        className="bg-subtle-grid relative border-b border-[#E1E7F0] bg-gradient-to-b from-white via-[#F9FBFD] to-[#F4F7FB] py-14 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-[#07111F] sm:py-20"
      >
        <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="text-sm font-semibold text-[#0E9F92]">
              Don&apos;t Just Manage Your Business. Let AI Understand It.
            </p>
            <h1
              className="mt-3 text-4xl font-extrabold tracking-[-0.025em] text-[#0B1F3A] dark:text-white sm:text-5xl leading-[1.1]"
              style={{ textWrap: 'balance' }}
            >
              Your shop already has the answers.{' '}
              <span className="text-[#0E9F92]">HishabIQ reads them.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
              Turn everyday sales, expenses, and inventory records into smarter business decisions with an AI assistant that understands your shop.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => setRoute('login')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0E9F92] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#0c8b80] focus-visible:outline-2 focus-visible:outline-[#0B1F3A] whitespace-nowrap"
              >
                <span>Start free</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={openDemoShopDirectly}
                className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-5 py-3 text-sm font-semibold text-[#0B1F3A] shadow-xs hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#0E9F92] dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700 whitespace-nowrap"
              >
                <span>Open the demo shop</span>
              </button>
            </div>

            {/* Clean Typographic Proof Strip */}
            <div className="mt-10 grid grid-cols-3 divide-x divide-[#E1E7F0] border-t border-[#E1E7F0] pt-6 dark:divide-slate-800 dark:border-slate-800">
              <div className="pr-4">
                <p className="font-mono text-lg font-bold text-[#0B1F3A] dark:text-white tabular-nums">
                  bn-BD
                </p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  Bangla voice accounting
                </p>
              </div>
              <div className="px-4">
                <p className="font-mono text-lg font-bold text-[#0B1F3A] dark:text-white tabular-nums">
                  14-day
                </p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  Weekend-aware demand forecast
                </p>
              </div>
              <div className="pl-4">
                <p className="font-mono text-lg font-bold text-[#0B1F3A] dark:text-white tabular-nums">
                  ৳ BDT
                </p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  Built for local retail margins
                </p>
              </div>
            </div>
          </div>

          {/* Interactive Live Product Frame Preview */}
          <div className="lg:col-span-6">
            <div className="surface-card rounded-xl border border-[#CBD5E1]/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
              {/* Preview Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E1E7F0] pb-3.5 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-[#0B1F3A] dark:text-white">
                      Tuli Cosmetics &amp; Lifestyle
                    </p>
                    <DemoBadge label="Demo preview" />
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Dhaka, Bangladesh · Live calculated snapshot
                  </p>
                </div>

                {/* Interactive Period Switcher inside Landing Preview */}
                <div className="inline-flex rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] p-0.5 dark:border-slate-700 dark:bg-slate-950">
                  {([7, 14, 30] as PeriodDays[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setPreviewDays(d)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        previewDays === d
                          ? 'bg-[#0B1F3A] text-white dark:bg-[#0E9F92]'
                          : 'text-slate-600 hover:text-[#0B1F3A] dark:text-slate-300'
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
              </div>

              {/* 4 Compact Metrics */}
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#E1E7F0] bg-[#F8FAFD] p-3.5 dark:border-slate-800 dark:bg-slate-950">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-400">Today&apos;s revenue</p>
                    <span className="inline-flex items-center text-[11px] font-semibold text-[#13804F] tabular-nums">
                      <ArrowUpRight className="h-3 w-3" />
                      {previewData.revenueDelta >= 0 ? '+' : ''}
                      {previewData.revenueDelta.toFixed(1)}%
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xl font-bold text-[#0B1F3A] dark:text-white tabular-nums">
                    {formatBDT(previewData.todayRevenue)}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E1E7F0] bg-[#F8FAFD] p-3.5 dark:border-slate-800 dark:bg-slate-950">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Gross profit ({previewDays}d)
                    </p>
                    <span className="font-mono text-[11px] font-semibold text-[#13804F] tabular-nums">
                      {formatPercent(previewData.grossMarginPct)}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xl font-bold text-[#13804F] dark:text-emerald-400 tabular-nums">
                    {formatBDT(previewData.grossProfit)}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E1E7F0] bg-[#F8FAFD] p-3.5 dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Net profit ({previewDays}d)
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-[#0B1F3A] dark:text-white tabular-nums">
                    {formatBDT(previewData.netProfit)}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E1E7F0] bg-[#F8FAFD] p-3.5 dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-400">Inventory alerts</p>
                  <p className="mt-1 font-mono text-xl font-bold text-[#C93C3C] dark:text-red-400 tabular-nums">
                    {previewData.restockCount} SKUs low
                  </p>
                </div>
              </div>

              {/* Sales Trend Chart */}
              <div className="mt-3 rounded-xl border border-[#E1E7F0] bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#0B1F3A] dark:text-white">
                    {previewDays}-day revenue trend
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">Fri–Sat weekend lift</span>
                </div>
                <div className="mt-2 h-32 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={previewData.series} margin={{ top: 6, right: 6, left: -12, bottom: 0 }}>
                      <defs>
                        <linearGradient id="landingRevGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0E9F92" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#0E9F92" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E1E7F0" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 10, fill: '#64748B' }}
                        tickLine={false}
                        axisLine={false}
                        minTickGap={22}
                      />
                      <YAxis
                        tickFormatter={(v: number) => formatBDTCompact(v)}
                        tick={{ fontSize: 10, fill: '#64748B' }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        formatter={(val) => [formatBDT(Number(val ?? 0)), 'Revenue']}
                        contentStyle={{
                          borderRadius: 8,
                          border: '1px solid #E1E7F0',
                          fontSize: 12,
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="revenue"
                        stroke="#0E9F92"
                        strokeWidth={2.2}
                        fill="url(#landingRevGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Bottom Preview Split: Top SKU + AI Insight */}
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[#E1E7F0] bg-[#F8FAFD] p-3.5 dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Top profit driver ({previewDays}d)
                  </p>
                  <p className="mt-1 truncate text-xs font-bold text-[#0B1F3A] dark:text-white">
                    {previewData.topProduct?.product.name ?? 'Vitamin C Serum 30ml'}
                  </p>
                  <p className="mt-1 font-mono text-xs font-semibold text-[#13804F] tabular-nums">
                    {formatBDT(previewData.topProduct?.grossProfitPeriod ?? 0)} gross profit
                  </p>
                </div>

                <div className="rounded-xl border border-[#E1E7F0] bg-[#F8FAFD] p-3.5 dark:border-slate-800 dark:bg-slate-950">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#C97619]">Expense spike</span>
                    <DemoBadge label="Demo result" />
                  </div>
                  <p className="mt-1 text-xs leading-snug text-slate-700 dark:text-slate-300">
                    Electricity is <strong className="font-semibold">53% higher</strong> than prior avg (৳9,800 vs ৳6,405).
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Asymmetric Bento Feature Showcase */}
      <section id="features" className="py-16 sm:py-20">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#0E9F92]">Capabilities</p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0B1F3A] dark:text-white sm:text-3xl">
              Built for how Bangladeshi shops actually operate
            </h2>
            <p className="mt-3 text-base text-slate-600 dark:text-slate-300">
              From neighborhood cosmetics boutiques to fast-moving distributors, HishabIQ converts daily records into clear financial decisions.
            </p>
          </div>

          <div className="mt-10 grid gap-5 lg:grid-cols-6">
            {/* 01. AI Business Intelligence (Wide Bento Card) */}
            <div className="surface-card rounded-xl border border-[#E1E7F0] bg-white p-6 transition-all hover:border-[#CBD5E1] dark:border-slate-800 dark:bg-slate-900 lg:col-span-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-[#0E9F92]">01</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] text-[#6D5BD0] dark:border-slate-700 dark:bg-slate-800">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </div>
              </div>
              <h3 className="mt-4 text-lg font-bold text-[#0B1F3A] dark:text-white">
                AI Business Intelligence
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Understand your business performance with prioritized, Taka-backed recommendations and an interactive Bangla/English advisor.
              </p>
              <div className="mt-5 rounded-lg border border-[#E1E7F0] bg-[#F8FAFD] p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#C93C3C]">High priority · Expense Control</span>
                  <DemoBadge label="Demo result" />
                </div>
                <p className="mt-1.5 text-slate-700 dark:text-slate-300">
                  DESCO electricity bill rose ৳3,395 above average. Adjust after-hours cooling to recover net profit.
                </p>
              </div>
            </div>

            {/* 04. Bangla Voice Accountant (Wide Bento Card) */}
            <div className="surface-card rounded-xl border border-[#E1E7F0] bg-white p-6 transition-all hover:border-[#CBD5E1] dark:border-slate-800 dark:bg-slate-900 lg:col-span-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-[#0E9F92]">02</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] text-[#0E9F92] dark:border-slate-700 dark:bg-slate-800">
                  <Mic className="h-4 w-4" aria-hidden="true" />
                </div>
              </div>
              <h3 className="mt-4 text-lg font-bold text-[#0B1F3A] dark:text-white">
                Bangla Voice Accountant
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Record business transactions using your voice in natural Bangla or English, with human confirmation before updating stock or ledgers.
              </p>
              <div className="mt-5 rounded-lg border border-[#E1E7F0] bg-[#F8FAFD] p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950">
                <p className="font-medium text-[#0B1F3A] dark:text-white">
                  &ldquo;আজ ৫টা লিপস্টিক বিক্রি হয়েছে ৪৫০ টাকা করে&rdquo;
                </p>
                <div className="mt-2 flex items-center justify-between border-t border-[#E1E7F0] pt-2 text-slate-600 dark:border-slate-800 dark:text-slate-300">
                  <span>Extracted: Sale · 5 × Matte Lipstick</span>
                  <span className="font-mono font-bold text-[#13804F] tabular-nums">৳2,250</span>
                </div>
              </div>
            </div>

            {/* 03. Smart Inventory */}
            <div className="surface-card rounded-xl border border-[#E1E7F0] bg-white p-6 transition-all hover:border-[#CBD5E1] dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-[#0E9F92]">03</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <PackageCheck className="h-4 w-4" aria-hidden="true" />
                </div>
              </div>
              <h3 className="mt-4 text-base font-bold text-[#0B1F3A] dark:text-white">
                Smart Inventory
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Know what to reorder and when with live daily sales velocity, days-of-cover tracking, and one-click restocking.
              </p>
            </div>

            {/* 04. Profit Leak Detector */}
            <div className="surface-card rounded-xl border border-[#E1E7F0] bg-white p-6 transition-all hover:border-[#CBD5E1] dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-[#0E9F92]">04</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] text-[#C97619] dark:border-slate-700 dark:bg-slate-800">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                </div>
              </div>
              <h3 className="mt-4 text-base font-bold text-[#0B1F3A] dark:text-white">
                Profit Leak Detector
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Discover where your money is disappearing across 45-day dead stock, rising utility bills, and slowing product lines.
              </p>
            </div>

            {/* 05. AI Receipt Scanner */}
            <div className="surface-card rounded-xl border border-[#E1E7F0] bg-white p-6 transition-all hover:border-[#CBD5E1] dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-[#0E9F92]">05</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <ReceiptText className="h-4 w-4" aria-hidden="true" />
                </div>
              </div>
              <h3 className="mt-4 text-base font-bold text-[#0B1F3A] dark:text-white">
                AI Receipt Scanner
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Convert supplier invoice photos and PDFs into structured purchase entries while flagging supplier price increases.
              </p>
            </div>

            {/* 06. Business Forecasting (Full-width compact horizontal strip) */}
            <div className="surface-card rounded-xl border border-[#E1E7F0] bg-white p-6 transition-all hover:border-[#CBD5E1] dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="flex items-start gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] text-[#0E9F92] dark:border-slate-700 dark:bg-slate-800">
                    <TrendingUp className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#0E9F92]">06</span>
                      <h3 className="text-base font-bold text-[#0B1F3A] dark:text-white">
                        Business Forecasting
                      </h3>
                    </div>
                    <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
                      Estimate upcoming 14-day demand using transparent sales averages, Friday–Saturday weekend seasonality, and supplier lead-time sliders to generate exact purchase orders.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={openDemoShopDirectly}
                  className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] px-4 py-2 text-xs font-semibold text-[#0B1F3A] hover:border-[#0E9F92] dark:border-slate-700 dark:bg-slate-800 dark:text-white md:self-center whitespace-nowrap shrink-0"
                >
                  <span>Explore live forecast</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="border-y border-[#E1E7F0] bg-white py-16 dark:border-slate-800 dark:bg-slate-900/50 sm:py-20"
      >
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#0E9F92]">Workflow</p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0B1F3A] dark:text-white sm:text-3xl">
              How HishabIQ works
            </h2>
            <p className="mt-3 text-base text-slate-600 dark:text-slate-300">
              Three practical steps from daily notebook or invoice entries to confident profit decisions.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {steps.map((s) => (
              <div
                key={s.step}
                className="rounded-xl border border-[#E1E7F0] bg-[#F8FAFD] p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <span className="font-mono text-sm font-bold text-[#0E9F92]">Step {s.step}</span>
                <h3 className="mt-3 text-lg font-bold text-[#0B1F3A] dark:text-white">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Proposed Pricing */}
      <section id="pricing" className="py-16 sm:py-20">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#0E9F92]">Proposed pricing</p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0B1F3A] dark:text-white sm:text-3xl">
              Simple Taka plans designed for local retail margins
            </h2>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
              Explore the complete prototype for free today using our live demo workspace.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={`surface-card flex flex-col justify-between rounded-xl border p-6 ${
                  plan.highlighted
                    ? 'border-[#0E9F92] bg-white ring-1 ring-[#0E9F92]/20 dark:bg-slate-900'
                    : 'border-[#E1E7F0] bg-white dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <div>
                  <div className="flex items-baseline justify-between">
                    <h3 className="text-xl font-bold text-[#0B1F3A] dark:text-white">{plan.name}</h3>
                    {plan.highlighted && (
                      <span className="text-xs font-semibold text-[#0E9F92]">Most popular</span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{plan.audience}</p>
                  <div className="mt-5 flex items-baseline gap-1">
                    <span className="text-3xl font-extrabold text-[#0B1F3A] dark:text-white tabular-nums">
                      {plan.price}
                    </span>
                    <span className="text-sm text-slate-500 dark:text-slate-400">{plan.cadence}</span>
                  </div>
                  <ul className="mt-6 space-y-3 border-t border-[#E1E7F0] pt-5 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0E9F92]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => setRoute('login')}
                  className={`mt-8 w-full rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                    plan.highlighted
                      ? 'bg-[#0E9F92] text-white hover:bg-[#0c8b80]'
                      : 'border border-[#E1E7F0] bg-[#F4F7FB] text-[#0B1F3A] hover:bg-slate-200/70 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700'
                  }`}
                >
                  Start free in demo
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E1E7F0] bg-white py-10 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <p className="text-base font-bold text-[#0B1F3A] dark:text-white">HishabIQ</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                AI-Powered Business Decision Intelligence for Bangladesh
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-5 text-sm text-slate-600 dark:text-slate-300">
              <button type="button" onClick={() => setLegalModal('about')} className="hover:text-[#0B1F3A] dark:hover:text-white">
                About
              </button>
              <a href="#features" className="hover:text-[#0B1F3A] dark:hover:text-white">
                Features
              </a>
              <a href="#pricing" className="hover:text-[#0B1F3A] dark:hover:text-white">
                Pricing
              </a>
              <button type="button" onClick={() => setLegalModal('contact')} className="hover:text-[#0B1F3A] dark:hover:text-white">
                Contact
              </button>
              <button type="button" onClick={() => setLegalModal('privacy')} className="hover:text-[#0B1F3A] dark:hover:text-white">
                Privacy
              </button>
              <button type="button" onClick={() => setLegalModal('terms')} className="hover:text-[#0B1F3A] dark:hover:text-white">
                Terms
              </button>
            </div>
          </div>

          <div className="mt-8 border-t border-[#E1E7F0] pt-6 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p>
              HishabIQ is a competition prototype. All displayed business records and financial results are fictional demonstration data.
            </p>
            <p className="whitespace-nowrap">© {new Date().getFullYear()} HishabIQ</p>
          </div>
        </div>
      </footer>

      {/* Footer Info Modal */}
      {legalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl border border-[#E1E7F0] bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold capitalize text-[#0B1F3A] dark:text-white">
                {legalModal}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close dialog"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {legalModal === 'about' && (
                <p>
                  HishabIQ is a business decision intelligence prototype built to help small retailers and distributors in Bangladesh turn everyday sales, inventory, and expense logs into clear financial insights.
                </p>
              )}
              {legalModal === 'contact' && (
                <p>
                  Demo Team · Dhaka, Bangladesh. For prototype inquiries or feedback, open the demo shop and test the AI features directly.
                </p>
              )}
              {legalModal === 'privacy' && (
                <p>
                  Your demo session and business adjustments are stored locally in your browser via localStorage. AI requests are proxied securely through the backend server to Google Gemini without exposing API keys in the browser.
                </p>
              )}
              {legalModal === 'terms' && (
                <p>
                  HishabIQ is a competition prototype. All preloaded shop records for Tuli Cosmetics &amp; Lifestyle are fictional demonstration data intended to showcase financial decision workflows.
                </p>
              )}
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-sm font-semibold text-white dark:bg-[#0E9F92]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
