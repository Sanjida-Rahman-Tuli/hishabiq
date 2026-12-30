import React, { useMemo, useState } from 'react';
import { Info, ShoppingBag } from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useBusiness } from '../store/businessStore';
import { buildProductForecast } from '../utils/calculations';
import { formatBDT } from '../utils/currency';
import { getTodayISO } from '../utils/date';

export const ForecastPage: React.FC = () => {
  const { products, sales, savePurchase, addToast } = useBusiness();

  const [selectedProductId, setSelectedProductId] = useState(products[0]?.id ?? '');
  const [historicalPeriod, setHistoricalPeriod] = useState<14 | 30 | 60>(30);
  const [leadTimeDays, setLeadTimeDays] = useState<number>(products[0]?.leadTimeDays ?? 5);

  // PO Preview Modal
  const [showPOModal, setShowPOModal] = useState(false);
  const [poQuantity, setPoQuantity] = useState(0);
  const [poSupplier, setPoSupplier] = useState('');

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? products[0],
    [products, selectedProductId],
  );

  const forecast = useMemo(() => {
    if (!selectedProduct) return null;
    return buildProductForecast(
      selectedProduct,
      sales,
      historicalPeriod,
      leadTimeDays,
      getTodayISO(),
    );
  }, [selectedProduct, sales, historicalPeriod, leadTimeDays]);

  const handleProductChange = (id: string) => {
    setSelectedProductId(id);
    const prod = products.find((p) => p.id === id);
    if (prod) {
      setLeadTimeDays(Math.min(14, Math.max(2, prod.leadTimeDays)));
    }
  };

  const openPOModal = () => {
    if (!forecast) return;
    setPoQuantity(Math.max(1, forecast.recommendedReorderQty));
    setPoSupplier(forecast.product.supplier);
    setShowPOModal(true);
  };

  const handleConfirmPO = (e: React.FormEvent) => {
    e.preventDefault();
    if (!forecast || poQuantity <= 0) return;

    savePurchase({
      supplierName: poSupplier.trim() || forecast.product.supplier,
      invoiceNumber: `PO-${Math.floor(1000 + Math.random() * 9000)}`,
      date: getTodayISO(),
      items: [
        {
          productId: forecast.product.id,
          productName: forecast.product.name,
          quantity: poQuantity,
          unitRate: forecast.product.costPrice,
          lineTotal: poQuantity * forecast.product.costPrice,
          previousRate: forecast.product.costPrice,
        },
      ],
      source: 'forecast_po',
      updateStock: true,
      updateCostPrices: false,
    });

    addToast({
      type: 'success',
      title: `Purchase order confirmed (+${poQuantity} units)`,
      message: `${forecast.product.name} stock updated immediately.`,
    });
    setShowPOModal(false);
  };

  if (!forecast) {
    return (
      <div className="rounded-xl border border-[#E1E7F0] bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm font-semibold text-[#0B1F3A] dark:text-white">
          Add at least one product in Inventory to generate demand forecasts.
        </p>
      </div>
    );
  }

  const chartData = forecast.series.map((pt) => ({
    ...pt,
    bandRange:
      pt.lowerBand !== null && pt.upperBand !== null
        ? [pt.lowerBand, pt.upperBand]
        : null,
  }));

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <section className="rounded-xl border border-[#E1E7F0] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-5 md:grid-cols-3">
          <div>
            <label htmlFor="fc-product" className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Select product
            </label>
            <select
              id="fc-product"
              value={forecast.product.id}
              onChange={(e) => handleProductChange(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] px-3.5 py-2.5 text-sm font-medium text-[#0B1F3A] focus:border-[#0E9F92] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Stock: {p.currentStock})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Historical baseline window
            </label>
            <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] p-1 dark:border-slate-700 dark:bg-slate-950">
              {([14, 30, 60] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setHistoricalPeriod(days)}
                  className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                    historicalPeriod === days
                      ? 'bg-[#0B1F3A] text-white dark:bg-[#0E9F92]'
                      : 'text-slate-600 hover:text-[#0B1F3A] dark:text-slate-300'
                  }`}
                >
                  {days} days
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="fc-lead" className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Supplier lead time
              </label>
              <span className="font-mono text-xs font-bold text-[#0E9F92] tabular-nums">
                {leadTimeDays} days
              </span>
            </div>
            <input
              id="fc-lead"
              type="range"
              min={2}
              max={14}
              value={leadTimeDays}
              onChange={(e) => setLeadTimeDays(Number(e.target.value))}
              className="mt-3 w-full accent-[#0E9F92]"
            />
            <div className="mt-1 flex justify-between text-[11px] text-slate-400">
              <span>2 days</span>
              <span>14 days</span>
            </div>
          </div>
        </div>
      </section>

      {/* Forecast Chart */}
      <section className="rounded-xl border border-[#E1E7F0] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
              Historical sales ({historicalPeriod}d) &amp; 14-day demand forecast
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Recent average: {forecast.recentDailyAvg.toFixed(2)} units/day · Fri–Sat weekend lift:{' '}
              {forecast.weekendLiftPercent >= 0 ? '+' : ''}
              {forecast.weekendLiftPercent.toFixed(0)}%
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 bg-[#0B1F3A] dark:bg-slate-200" />
              Historical
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 border-t-2 border-dashed border-[#0E9F92]" />
              14-day forecast
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[#0E9F92]/20" />
              Expected range
            </span>
          </div>
        </div>

        <div className="mt-5 h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E1E7F0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickLine={false}
                axisLine={false}
                minTickGap={22}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickLine={false}
                axisLine={false}
                width={38}
              />
              <Tooltip
                formatter={(value, name) => {
                  if (name === 'bandRange' && Array.isArray(value)) {
                    return [`${value[0]} – ${value[1]} units`, 'Expected range'];
                  }
                  if (name === 'historicalSales') return [`${value ?? 0} units`, 'Historical sales'];
                  if (name === 'forecastSales') return [`${value ?? 0} units`, 'Predicted sales'];
                  return [String(value ?? ''), String(name ?? '')];
                }}
                labelFormatter={(label, payload) => {
                  const pt = payload?.[0]?.payload as { isWeekend?: boolean } | undefined;
                  return pt?.isWeekend ? `${label} (Weekend)` : String(label);
                }}
                contentStyle={{
                  borderRadius: 10,
                  border: '1px solid #E1E7F0',
                  fontSize: 12,
                }}
              />
              <Area
                type="monotone"
                dataKey="bandRange"
                stroke="none"
                fill="#0E9F92"
                fillOpacity={0.16}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="historicalSales"
                stroke="#0B1F3A"
                strokeWidth={2.2}
                dot={false}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="forecastSales"
                stroke="#0E9F92"
                strokeWidth={2.4}
                strokeDasharray="5 5"
                dot={false}
                connectNulls={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Reorder Recommendation & Transparent Formula */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-[#E1E7F0] bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E1E7F0] pb-4 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
                Suggested reorder calculation
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Formula: max(0, (Expected daily demand × Lead time + Safety stock) − Current stock)
              </p>
            </div>
            <button
              type="button"
              onClick={openPOModal}
              disabled={forecast.recommendedReorderQty === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0E9F92] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c8b80] disabled:opacity-50 whitespace-nowrap"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>Create purchase order</span>
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Expected lead-time demand</p>
              <p className="mt-1 text-lg font-bold text-[#0B1F3A] dark:text-white tabular-nums">
                {forecast.expectedLeadTimeDemand} units
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Safety buffer (3 days)</p>
              <p className="mt-1 text-lg font-bold text-[#0B1F3A] dark:text-white tabular-nums">
                {forecast.safetyStock} units
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Current stock</p>
              <p className="mt-1 text-lg font-bold text-[#0B1F3A] dark:text-white tabular-nums">
                {forecast.product.currentStock} units
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Lead time</p>
              <p className="mt-1 text-lg font-bold text-[#0B1F3A] dark:text-white tabular-nums">
                {leadTimeDays} days
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Suggested order qty</p>
              <p className="mt-1 text-lg font-bold text-[#0E9F92] tabular-nums">
                {forecast.recommendedReorderQty} units
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Estimated purchase cost</p>
              <p className="mt-1 text-lg font-bold text-[#0B1F3A] dark:text-white tabular-nums">
                {formatBDT(forecast.estimatedPurchaseCost)}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-[#E1E7F0] bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0E9F92]" />
            <div>
              <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">
                How this forecast is calculated
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                HishabIQ uses a transparent statistical moving average over your selected {historicalPeriod}-day window, segmented into Bangladesh weekdays (Sun–Thu) and retail weekend days (Fri–Sat).
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                The shaded expected range represents ±28% daily demand variance. No black-box neural network claims are made—every unit recommendation can be traced directly to your sales history and supplier lead time.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Purchase Order Preview Modal */}
      {showPOModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl border border-[#E1E7F0] bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-lg font-bold text-[#0B1F3A] dark:text-white">
              Purchase order preview
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Confirming adds units to inventory and records the purchase order.
            </p>

            <form onSubmit={handleConfirmPO} className="mt-4 space-y-4">
              <div className="rounded-lg bg-[#F4F7FB] p-3.5 text-xs dark:bg-slate-800">
                <p className="font-semibold text-[#0B1F3A] dark:text-white">{forecast.product.name}</p>
                <p className="mt-1 text-slate-600 dark:text-slate-300 tabular-nums">
                  Unit cost: {formatBDT(forecast.product.costPrice)} · Current stock: {forecast.product.currentStock}
                </p>
              </div>

              <div>
                <label htmlFor="po-supplier" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Supplier
                </label>
                <input
                  id="po-supplier"
                  type="text"
                  value={poSupplier}
                  onChange={(e) => setPoSupplier(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
              </div>

              <div>
                <label htmlFor="po-qty" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Order quantity (units)
                </label>
                <input
                  id="po-qty"
                  type="number"
                  min={1}
                  value={poQuantity}
                  onChange={(e) => setPoQuantity(Math.max(1, Number(e.target.value) || 1))}
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
              </div>

              <div className="flex items-center justify-between border-t border-[#E1E7F0] pt-3 text-sm dark:border-slate-800">
                <span className="font-medium text-slate-600 dark:text-slate-300">Total purchase cost</span>
                <span className="font-mono text-base font-bold text-[#0B1F3A] dark:text-white tabular-nums">
                  {formatBDT(poQuantity * forecast.product.costPrice)}
                </span>
              </div>

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowPOModal(false)}
                  className="rounded-lg border border-[#E1E7F0] px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0E9F92] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c8b80]"
                >
                  Confirm purchase order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
