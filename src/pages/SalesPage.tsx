import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Plus, Search } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DemoBadge } from '../components/shared/BadgesAndDialogs';
import { useBusiness } from '../store/businessStore';
import {
  calculatePeriodKPIs,
  getCategoryPerformance,
  getProductAnalytics,
} from '../utils/calculations';
import { formatBDT, formatBDTCompact, formatPercent } from '../utils/currency';
import { getTodayISO } from '../utils/date';

export const SalesPage: React.FC = () => {
  const {
    products,
    sales,
    expenses,
    purchases,
    quotes,
    periodDays,
    setPeriodDays,
    recordSale,
    recordExpense,
  } = useBusiness();

  const today = getTodayISO();

  const [quoteSearch, setQuoteSearch] = useState('');
  const [quoteFilterRecommended, setQuoteFilterRecommended] = useState<'all' | 'recommended'>('all');
  const [quoteSortKey, setQuoteSortKey] = useState<'productName' | 'unitPurchasePrice' | 'diff'>('productName');
  const [quoteSortAsc, setQuoteSortAsc] = useState(true);

  // Quick Manual Sale / Expense modals
  const [showSaleModal, setShowSaleModal] = useState(false);
  const [saleProductId, setSaleProductId] = useState(products[0]?.id ?? '');
  const [saleQty, setSaleQty] = useState('1');
  const [saleWarning, setSaleWarning] = useState<string | null>(null);

  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [expCategory, setExpCategory] = useState('Other expenses');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');

  const kpis = useMemo(
    () => calculatePeriodKPIs(sales, expenses, products, purchases, periodDays, today),
    [sales, expenses, products, purchases, periodDays, today],
  );

  const productPerf = useMemo(
    () =>
      getProductAnalytics(products, sales, periodDays, today).sort(
        (a, b) => b.grossProfitPeriod - a.grossProfitPeriod,
      ),
    [products, sales, periodDays, today],
  );

  const chartData = useMemo(
    () =>
      productPerf.map((row) => ({
        name: row.product.name.length > 18 ? `${row.product.name.slice(0, 17)}…` : row.product.name,
        fullName: row.product.name,
        grossProfit: row.grossProfitPeriod,
        revenue: row.revenuePeriod,
      })),
    [productPerf],
  );

  const categoryPerf = useMemo(
    () => getCategoryPerformance(products, sales, periodDays, today),
    [products, sales, periodDays, today],
  );

  const filteredQuotes = useMemo(() => {
    const q = quoteSearch.trim().toLowerCase();
    return quotes
      .filter((item) => {
        if (quoteFilterRecommended === 'recommended' && !item.isRecommended) return false;
        if (!q) return true;
        return (
          item.productName.toLowerCase().includes(q) ||
          item.supplier.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        let cmp = 0;
        if (quoteSortKey === 'productName') {
          cmp = a.productName.localeCompare(b.productName);
        } else if (quoteSortKey === 'unitPurchasePrice') {
          cmp = a.unitPurchasePrice - b.unitPurchasePrice;
        } else {
          const diffA = a.unitPurchasePrice - a.previousPurchasePrice;
          const diffB = b.unitPurchasePrice - b.previousPurchasePrice;
          cmp = diffA - diffB;
        }
        return quoteSortAsc ? cmp : -cmp;
      });
  }, [quotes, quoteSearch, quoteFilterRecommended, quoteSortKey, quoteSortAsc]);

  const toggleQuoteSort = (key: 'productName' | 'unitPurchasePrice' | 'diff') => {
    if (quoteSortKey === key) {
      setQuoteSortAsc((prev) => !prev);
    } else {
      setQuoteSortKey(key);
      setQuoteSortAsc(true);
    }
  };

  const handleQuickSale = (e: React.FormEvent) => {
    e.preventDefault();
    setSaleWarning(null);
    const prod = products.find((p) => p.id === saleProductId);
    if (!prod) return;
    const qty = Math.max(1, parseInt(saleQty, 10) || 1);
    const result = recordSale({
      productId: prod.id,
      productName: prod.name,
      quantity: qty,
      unitPrice: prod.sellingPrice,
      source: 'manual',
    });
    if (!result.ok && result.warning) {
      setSaleWarning(result.warning);
      return;
    }
    setShowSaleModal(false);
    setSaleQty('1');
  };

  const handleQuickExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    recordExpense({
      category: expCategory,
      description: expDesc.trim() || `${expCategory} entry`,
      amount: amt,
      source: 'manual',
    });
    setShowExpenseModal(false);
    setExpDesc('');
    setExpAmount('');
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex items-center gap-1 self-start rounded-lg border border-[#E1E7F0] bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          {([7, 14, 30] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setPeriodDays(d)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                periodDays === d
                  ? 'bg-[#0B1F3A] text-white dark:bg-[#0E9F92]'
                  : 'text-slate-600 hover:text-[#0B1F3A] dark:text-slate-300'
              }`}
            >
              Last {d} days
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setSaleWarning(null);
              setShowSaleModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E9F92] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0c8b80] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Record sale</span>
          </button>
          <button
            type="button"
            onClick={() => setShowExpenseModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E1E7F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B1F3A] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Log expense</span>
          </button>
        </div>
      </div>

      {/* Accounting Separation Strip: Profit vs Cash Outflow */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E1E7F0] bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">Revenue ({periodDays}d)</p>
          <p className="mt-1 text-xl font-bold text-[#0B1F3A] dark:text-white tabular-nums">
            {formatBDT(kpis.revenue)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E1E7F0] bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">Cost of goods sold (COGS)</p>
          <p className="mt-1 text-xl font-bold text-[#0B1F3A] dark:text-white tabular-nums">
            {formatBDT(kpis.cogs)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E1E7F0] bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">Operating expenses ({periodDays}d)</p>
          <p className="mt-1 text-xl font-bold text-[#C97619] tabular-nums">
            {formatBDT(kpis.operatingExpenses)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E1E7F0] bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">Inventory purchases (cash outflow)</p>
          <p className="mt-1 text-xl font-bold text-[#0B1F3A] dark:text-white tabular-nums">
            {formatBDT(kpis.totalPurchaseOutflow)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Not double-counted in expenses
          </p>
        </div>
      </div>

      {/* Product Profitability Chart */}
      <section className="rounded-xl border border-[#E1E7F0] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
              Gross profit by product ({periodDays} days)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Gross profit = Revenue − (Units sold × Cost price)
            </p>
          </div>
        </div>

        <div className="mt-4 h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 4, right: 24, left: 20, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E1E7F0" horizontal={false} />
              <XAxis
                type="number"
                tickFormatter={(v: number) => formatBDTCompact(v)}
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={150}
                tick={{ fontSize: 11, fill: '#475569' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(value) => [formatBDT(Number(value ?? 0)), 'Gross profit']}
                labelFormatter={(_, payload) =>
                  String((payload?.[0]?.payload as { fullName?: string } | undefined)?.fullName ?? '')
                }
                contentStyle={{
                  borderRadius: 10,
                  border: '1px solid #E1E7F0',
                  fontSize: 12,
                }}
              />
              <Bar dataKey="grossProfit" fill="#0E9F92" radius={[0, 6, 6, 0]} barSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Category Performance Table */}
      <section className="rounded-xl border border-[#E1E7F0] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
          Category performance ({periodDays} days)
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#E1E7F0] text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4">Category</th>
                <th className="py-2.5 px-4 text-right">Units sold</th>
                <th className="py-2.5 px-4 text-right">Revenue</th>
                <th className="py-2.5 px-4 text-right">Cost of goods sold</th>
                <th className="py-2.5 px-4 text-right">Gross profit</th>
                <th className="py-2.5 pl-4 text-right">Profit margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1E7F0] dark:divide-slate-800">
              {categoryPerf.map((row) => (
                <tr key={row.category} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 pr-4 font-semibold text-[#0B1F3A] dark:text-white">{row.category}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {row.unitsSold}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {formatBDT(row.revenue)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {formatBDT(row.cogs)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#13804F] dark:text-emerald-400">
                    {formatBDT(row.grossProfit)}
                  </td>
                  <td className="py-3 pl-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {formatPercent(row.marginPct)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Supplier Price Comparison (Demo Data) */}
      <section className="rounded-xl border border-[#E1E7F0] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
                Supplier price comparison
              </h2>
              <DemoBadge label="Demo data" />
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Sample wholesale supplier quotations for cost optimization review
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                value={quoteSearch}
                onChange={(e) => setQuoteSearch(e.target.value)}
                placeholder="Search product or supplier..."
                className="w-56 rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] py-1.5 pl-8 pr-3 text-xs text-[#0B1F3A] focus:border-[#0E9F92] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="inline-flex rounded-lg border border-[#E1E7F0] p-0.5 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setQuoteFilterRecommended('all')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                  quoteFilterRecommended === 'all'
                    ? 'bg-[#0B1F3A] text-white dark:bg-[#0E9F92]'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                All quotes
              </button>
              <button
                type="button"
                onClick={() => setQuoteFilterRecommended('recommended')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                  quoteFilterRecommended === 'recommended'
                    ? 'bg-[#0B1F3A] text-white dark:bg-[#0E9F92]'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Recommended
              </button>
            </div>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#E1E7F0] text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4">
                  <button
                    type="button"
                    onClick={() => toggleQuoteSort('productName')}
                    className="inline-flex items-center gap-1 hover:text-[#0B1F3A] dark:hover:text-white"
                  >
                    <span>Product</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4">Supplier</th>
                <th className="py-2.5 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => toggleQuoteSort('unitPurchasePrice')}
                    className="inline-flex items-center gap-1 hover:text-[#0B1F3A] dark:hover:text-white"
                  >
                    <span>Unit purchase price</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4 text-right">Previous price</th>
                <th className="py-2.5 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => toggleQuoteSort('diff')}
                    className="inline-flex items-center gap-1 hover:text-[#0B1F3A] dark:hover:text-white"
                  >
                    <span>Price difference</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 pl-4 text-right">Recommended supplier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1E7F0] dark:divide-slate-800">
              {filteredQuotes.map((q) => {
                const diff = q.unitPurchasePrice - q.previousPurchasePrice;
                return (
                  <tr key={q.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-4 font-semibold text-[#0B1F3A] dark:text-white">{q.productName}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{q.supplier}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0B1F3A] dark:text-white">
                      {formatBDT(q.unitPurchasePrice)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {formatBDT(q.previousPurchasePrice)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${
                        diff > 0
                          ? 'text-[#C93C3C] dark:text-red-400'
                          : diff < 0
                            ? 'text-[#13804F] dark:text-emerald-400'
                            : 'text-slate-500'
                      }`}
                    >
                      {diff > 0 ? `+${formatBDT(diff)}` : diff < 0 ? formatBDT(diff) : '৳0'}
                    </td>
                    <td className="py-3 pl-4 text-right">
                      {q.isRecommended ? (
                        <span className="text-xs font-semibold text-[#13804F] dark:text-emerald-400">
                          Recommended ({q.leadTimeDays}d)
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Alternative ({q.leadTimeDays}d)</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Quick Record Sale Modal */}
      {showSaleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl border border-[#E1E7F0] bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-lg font-bold text-[#0B1F3A] dark:text-white">Record a sale</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Automatically deducts sold units from inventory and updates revenue &amp; profit.
            </p>
            {saleWarning && (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-[#C93C3C] dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
                {saleWarning}
              </div>
            )}
            <form onSubmit={handleQuickSale} className="mt-4 space-y-4">
              <div>
                <label htmlFor="qs-product" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Product
                </label>
                <select
                  id="qs-product"
                  value={saleProductId}
                  onChange={(e) => setSaleProductId(e.target.value)}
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
                <label htmlFor="qs-qty" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Quantity
                </label>
                <input
                  id="qs-qty"
                  type="number"
                  min={1}
                  value={saleQty}
                  onChange={(e) => setSaleQty(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSaleModal(false)}
                  className="rounded-lg border border-[#E1E7F0] px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0E9F92] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c8b80]"
                >
                  Confirm sale
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Log Expense Modal */}
      {showExpenseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl border border-[#E1E7F0] bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-lg font-bold text-[#0B1F3A] dark:text-white">Log operating expense</h3>
            <form onSubmit={handleQuickExpense} className="mt-4 space-y-4">
              <div>
                <label htmlFor="qe-cat" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Expense category
                </label>
                <select
                  id="qe-cat"
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="Shop rent">Shop rent</option>
                  <option value="Staff salary">Staff salary</option>
                  <option value="Electricity">Electricity</option>
                  <option value="Transport & delivery">Transport &amp; delivery</option>
                  <option value="Packaging">Packaging</option>
                  <option value="Other expenses">Other expenses</option>
                </select>
              </div>
              <div>
                <label htmlFor="qe-amount" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Amount (৳ BDT)
                </label>
                <input
                  id="qe-amount"
                  type="number"
                  min={1}
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="e.g., 1500"
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
              </div>
              <div>
                <label htmlFor="qe-desc" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Note
                </label>
                <input
                  id="qe-desc"
                  type="text"
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  placeholder="Brief description"
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowExpenseModal(false)}
                  className="rounded-lg border border-[#E1E7F0] px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white dark:bg-[#0E9F92]"
                >
                  Save expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
