import type {
  AlertCategory,
  BusinessAlert,
  ExpenseRecord,
  ForecastPoint,
  ForecastSummary,
  PeriodDays,
  PriorityLevel,
  Product,
  ProfitLeak,
  PurchaseRecord,
  SaleRecord,
  StockStatus,
  SupplierQuote,
} from '../types/business';
import { addDaysISO, diffDaysISO, formatShortDate, getTodayISO, isBangladeshWeekend } from './date';
import { formatBDT } from './currency';

export interface PeriodKPIs {
  revenue: number;
  prevRevenue: number;
  revenueChangePct: number;
  cogs: number;
  grossProfit: number;
  prevGrossProfit: number;
  grossProfitChangePct: number;
  grossMarginPct: number;
  operatingExpenses: number;
  prevOperatingExpenses: number;
  netProfit: number;
  prevNetProfit: number;
  netProfitChangePct: number;
  restockNeededCount: number;
  criticalCount: number;
  lowCount: number;
  totalInventoryCostValue: number;
  totalPurchaseOutflow: number;
}

export interface ProductPerformanceRow {
  product: Product;
  unitsSoldPeriod: number;
  revenuePeriod: number;
  cogsPeriod: number;
  grossProfitPeriod: number;
  grossMarginPct: number;
  unitProfit: number;
  dailyAvgSales30d: number;
  estimatedDaysRemaining: number | null;
  stockStatus: StockStatus;
  lastSaleDate: string | null;
  daysSinceLastSale: number | null;
  recent14dUnits: number;
  prior14dUnits: number;
}

export interface CategoryPerformanceRow {
  category: string;
  revenue: number;
  cogs: number;
  grossProfit: number;
  marginPct: number;
  unitsSold: number;
}

export interface DailyChartPoint {
  date: string;
  label: string;
  revenue: number;
  grossProfit: number;
  cogs: number;
  isWeekend: boolean;
}

function pctChange(current: number, previous: number): number {
  if (previous === 0) {
    return current === 0 ? 0 : 100;
  }
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function classifyStockStatus(
  currentStock: number,
  dailyAvgSales: number,
  estimatedDaysRemaining: number | null,
): StockStatus {
  if (currentStock <= 0) {
    return 'Critical';
  }
  if (estimatedDaysRemaining === null || dailyAvgSales <= 0.05) {
    return currentStock >= 20 ? 'Overstock' : 'Healthy';
  }
  if (estimatedDaysRemaining <= 3) {
    return 'Critical';
  }
  if (estimatedDaysRemaining <= 7) {
    return 'Low';
  }
  if (estimatedDaysRemaining > 30 && currentStock >= 25) {
    return 'Overstock';
  }
  return 'Healthy';
}

export function getProductAnalytics(
  products: Product[],
  sales: SaleRecord[],
  periodDays: number = 30,
  todayISO: string = getTodayISO(),
): ProductPerformanceRow[] {
  const periodStart = addDaysISO(todayISO, -(periodDays - 1));
  const start30d = addDaysISO(todayISO, -29);
  const start14d = addDaysISO(todayISO, -13);
  const start28d = addDaysISO(todayISO, -27);
  const endPrior14d = addDaysISO(todayISO, -14);

  return products.map((product) => {
    const productSales = sales.filter((s) => s.productId === product.id);

    let unitsSoldPeriod = 0;
    let revenuePeriod = 0;
    let cogsPeriod = 0;
    let units30d = 0;
    let recent14dUnits = 0;
    let prior14dUnits = 0;
    let lastSaleDate: string | null = null;

    for (const sale of productSales) {
      if (!lastSaleDate || sale.date > lastSaleDate) {
        lastSaleDate = sale.date;
      }
      if (sale.date >= periodStart && sale.date <= todayISO) {
        unitsSoldPeriod += sale.quantity;
        revenuePeriod += sale.totalAmount;
        cogsPeriod += sale.quantity * sale.costPriceAtSale;
      }
      if (sale.date >= start30d && sale.date <= todayISO) {
        units30d += sale.quantity;
      }
      if (sale.date >= start14d && sale.date <= todayISO) {
        recent14dUnits += sale.quantity;
      } else if (sale.date >= start28d && sale.date <= endPrior14d) {
        prior14dUnits += sale.quantity;
      }
    }

    const grossProfitPeriod = revenuePeriod - cogsPeriod;
    const grossMarginPct = revenuePeriod > 0 ? (grossProfitPeriod / revenuePeriod) * 100 : ((product.sellingPrice - product.costPrice) / product.sellingPrice) * 100;
    const unitProfit = product.sellingPrice - product.costPrice;
    const dailyAvgSales30d = units30d / 30;
    const estimatedDaysRemaining = dailyAvgSales30d > 0.01 ? product.currentStock / dailyAvgSales30d : null;
    const stockStatus = classifyStockStatus(product.currentStock, dailyAvgSales30d, estimatedDaysRemaining);
    const daysSinceLastSale = lastSaleDate ? diffDaysISO(lastSaleDate, todayISO) : null;

    return {
      product,
      unitsSoldPeriod,
      revenuePeriod,
      cogsPeriod,
      grossProfitPeriod,
      grossMarginPct,
      unitProfit,
      dailyAvgSales30d,
      estimatedDaysRemaining,
      stockStatus,
      lastSaleDate,
      daysSinceLastSale,
      recent14dUnits,
      prior14dUnits,
    };
  });
}

export function calculatePeriodKPIs(
  sales: SaleRecord[],
  expenses: ExpenseRecord[],
  products: Product[],
  purchases: PurchaseRecord[],
  days: PeriodDays,
  todayISO: string = getTodayISO(),
): PeriodKPIs {
  const currStart = addDaysISO(todayISO, -(days - 1));
  const prevEnd = addDaysISO(currStart, -1);
  const prevStart = addDaysISO(prevEnd, -(days - 1));

  let revenue = 0;
  let cogs = 0;
  let prevRevenue = 0;
  let prevCogs = 0;

  for (const s of sales) {
    if (s.date >= currStart && s.date <= todayISO) {
      revenue += s.totalAmount;
      cogs += s.quantity * s.costPriceAtSale;
    } else if (s.date >= prevStart && s.date <= prevEnd) {
      prevRevenue += s.totalAmount;
      prevCogs += s.quantity * s.costPriceAtSale;
    }
  }

  let operatingExpenses = 0;
  let prevOperatingExpenses = 0;

  for (const e of expenses) {
    if (e.date >= currStart && e.date <= todayISO) {
      operatingExpenses += e.amount;
    } else if (e.date >= prevStart && e.date <= prevEnd) {
      prevOperatingExpenses += e.amount;
    }
  }

  const grossProfit = revenue - cogs;
  const prevGrossProfit = prevRevenue - prevCogs;
  const grossMarginPct = revenue > 0 ? (grossProfit / revenue) * 100 : 0;

  const netProfit = grossProfit - operatingExpenses;
  const prevNetProfit = prevGrossProfit - prevOperatingExpenses;

  const productPerf = getProductAnalytics(products, sales, days, todayISO);
  const criticalCount = productPerf.filter((p) => p.stockStatus === 'Critical').length;
  const lowCount = productPerf.filter((p) => p.stockStatus === 'Low').length;
  const restockNeededCount = criticalCount + lowCount;

  const totalInventoryCostValue = products.reduce(
    (sum, p) => sum + Math.max(0, p.currentStock) * p.costPrice,
    0,
  );

  const totalPurchaseOutflow = purchases
    .filter((p) => p.date >= currStart && p.date <= todayISO)
    .reduce((sum, p) => sum + p.grandTotal, 0);

  return {
    revenue,
    prevRevenue,
    revenueChangePct: pctChange(revenue, prevRevenue),
    cogs,
    grossProfit,
    prevGrossProfit,
    grossProfitChangePct: pctChange(grossProfit, prevGrossProfit),
    grossMarginPct,
    operatingExpenses,
    prevOperatingExpenses,
    netProfit,
    prevNetProfit,
    netProfitChangePct: pctChange(netProfit, prevNetProfit),
    restockNeededCount,
    criticalCount,
    lowCount,
    totalInventoryCostValue,
    totalPurchaseOutflow,
  };
}

export function getDailySalesSeries(
  sales: SaleRecord[],
  days: PeriodDays,
  todayISO: string = getTodayISO(),
): DailyChartPoint[] {
  const byDate = new Map<string, { revenue: number; cogs: number }>();

  for (let i = days - 1; i >= 0; i--) {
    const d = addDaysISO(todayISO, -i);
    byDate.set(d, { revenue: 0, cogs: 0 });
  }

  for (const s of sales) {
    const bucket = byDate.get(s.date);
    if (bucket) {
      bucket.revenue += s.totalAmount;
      bucket.cogs += s.quantity * s.costPriceAtSale;
    }
  }

  return Array.from(byDate.entries()).map(([date, vals]) => ({
    date,
    label: formatShortDate(date),
    revenue: vals.revenue,
    cogs: vals.cogs,
    grossProfit: vals.revenue - vals.cogs,
    isWeekend: isBangladeshWeekend(date),
  }));
}

export function getCategoryPerformance(
  products: Product[],
  sales: SaleRecord[],
  periodDays: number = 30,
  todayISO: string = getTodayISO(),
): CategoryPerformanceRow[] {
  const start = addDaysISO(todayISO, -(periodDays - 1));
  const prodMap = new Map(products.map((p) => [p.id, p]));
  const catMap = new Map<string, CategoryPerformanceRow>();

  for (const s of sales) {
    if (s.date < start || s.date > todayISO) continue;
    const prod = prodMap.get(s.productId);
    const category = prod?.category ?? 'Other';
    const existing = catMap.get(category) ?? {
      category,
      revenue: 0,
      cogs: 0,
      grossProfit: 0,
      marginPct: 0,
      unitsSold: 0,
    };
    const cogs = s.quantity * s.costPriceAtSale;
    existing.revenue += s.totalAmount;
    existing.cogs += cogs;
    existing.grossProfit += s.totalAmount - cogs;
    existing.unitsSold += s.quantity;
    catMap.set(category, existing);
  }

  return Array.from(catMap.values())
    .map((row) => ({
      ...row,
      marginPct: row.revenue > 0 ? (row.grossProfit / row.revenue) * 100 : 0,
    }))
    .sort((a, b) => b.grossProfit - a.grossProfit);
}

export function detectProfitLeaks(
  products: Product[],
  sales: SaleRecord[],
  expenses: ExpenseRecord[],
  todayISO: string = getTodayISO(),
): ProfitLeak[] {
  const leaks: ProfitLeak[] = [];
  const start30d = addDaysISO(todayISO, -29);
  const perf = getProductAnalytics(products, sales, 30, todayISO);

  // 1. Unusual expenses (e.g. >20% above historical average)
  for (const exp of expenses) {
    if (exp.date < start30d || exp.date > todayISO) continue;
    if (exp.historicalAverage && exp.historicalAverage > 0) {
      const ratio = (exp.amount - exp.historicalAverage) / exp.historicalAverage;
      if (ratio >= 0.2) {
        const pct = Math.round(ratio * 100);
        const excess = exp.amount - exp.historicalAverage;
        leaks.push({
          id: `leak-exp-${exp.id}`,
          type: 'unusual_expense',
          title: `${exp.category} spike (+${pct}%)`,
          severity: pct >= 40 ? 'High' : 'Medium',
          evidence: `${formatBDT(exp.amount)} spent vs ${formatBDT(exp.historicalAverage)} historical average (+${formatBDT(excess)}).`,
          estimatedImpactBDT: excess,
          recommendedAction: 'Audit meter readings, AC run hours, and peak-hour lighting.',
        });
      }
    }
  }

  // 2. Dead stock (0 sales in 45+ days)
  for (const row of perf) {
    const noSales45 = row.daysSinceLastSale === null || row.daysSinceLastSale >= 45;
    if (noSales45 && row.product.currentStock > 0) {
      const tiedCapital = row.product.currentStock * row.product.costPrice;
      leaks.push({
        id: `leak-dead-${row.product.id}`,
        type: 'dead_stock',
        title: `Dead stock: ${row.product.name}`,
        severity: tiedCapital >= 10000 ? 'High' : 'Medium',
        evidence: `0 units sold in ${row.daysSinceLastSale ?? '60+'} days; ${row.product.currentStock} units locking ${formatBDT(tiedCapital)} in capital.`,
        estimatedImpactBDT: tiedCapital,
        relatedProductId: row.product.id,
        recommendedAction: 'Bundle with bestsellers or discount 10–15% to recover working capital.',
      });
    }
  }

  // 3. Excess inventory (>30 days remaining, excluding already flagged dead stock)
  for (const row of perf) {
    if (
      row.stockStatus === 'Overstock' &&
      row.estimatedDaysRemaining !== null &&
      row.estimatedDaysRemaining > 40
    ) {
      const excessUnits = Math.max(0, Math.round(row.product.currentStock - row.dailyAvgSales30d * 30));
      const tiedValue = excessUnits * row.product.costPrice;
      leaks.push({
        id: `leak-over-${row.product.id}`,
        type: 'excess_inventory',
        title: `Excess stock: ${row.product.name}`,
        severity: 'Low',
        evidence: `${row.product.currentStock} units (~${Math.round(row.estimatedDaysRemaining)} days supply); ${excessUnits} excess units tie up ${formatBDT(tiedValue)}.`,
        estimatedImpactBDT: tiedValue,
        relatedProductId: row.product.id,
        recommendedAction: 'Halt reorders for this SKU until stock drops under 20 days of cover.',
      });
    }
  }

  // 4. Declining sales (>35% drop recent 14d vs prior 14d)
  for (const row of perf) {
    if (row.prior14dUnits >= 10) {
      const dropRatio = (row.prior14dUnits - row.recent14dUnits) / row.prior14dUnits;
      if (dropRatio >= 0.35) {
        const dropPct = Math.round(dropRatio * 100);
        const lostGrossProfit = Math.max(0, (row.prior14dUnits - row.recent14dUnits) * row.unitProfit);
        leaks.push({
          id: `leak-decline-${row.product.id}`,
          type: 'declining_sales',
          title: `Falling demand: ${row.product.name}`,
          severity: 'Medium',
          evidence: `Sold ${row.recent14dUnits} units in the last 14 days vs ${row.prior14dUnits} units in the prior 14 days (-${dropPct}%).`,
          estimatedImpactBDT: lostGrossProfit,
          relatedProductId: row.product.id,
          recommendedAction: 'Refresh display placement or run a weekend promotional pair.',
        });
      }
    }
  }

  // 5. Low profit margin products (<27% gross margin)
  for (const row of perf) {
    if (row.grossMarginPct < 27 && row.unitsSoldPeriod > 0) {
      leaks.push({
        id: `leak-margin-${row.product.id}`,
        type: 'low_margin',
        title: `Thin margin: ${row.product.name}`,
        severity: 'Low',
        evidence: `Gross margin is ${row.grossMarginPct.toFixed(1)}% (${formatBDT(row.unitProfit)} profit per ${formatBDT(row.product.sellingPrice)} sale).`,
        estimatedImpactBDT: Math.round(row.revenuePeriod * 0.05),
        relatedProductId: row.product.id,
        recommendedAction: 'Negotiate lower supplier cost or adjust retail price slightly.',
      });
    }
  }

  return leaks;
}

export function generateBusinessAlerts(
  products: Product[],
  sales: SaleRecord[],
  expenses: ExpenseRecord[],
  quotes: SupplierQuote[],
  todayISO: string = getTodayISO(),
): BusinessAlert[] {
  const alerts: BusinessAlert[] = [];
  const perf = getProductAnalytics(products, sales, 30, todayISO);
  const start30d = addDaysISO(todayISO, -29);

  // Critical & Upcoming Reorder alerts
  for (const row of perf) {
    if (row.stockStatus === 'Critical') {
      const daysText = row.estimatedDaysRemaining !== null
        ? `${row.estimatedDaysRemaining.toFixed(1)} days`
        : '0 days';
      alerts.push({
        id: `alert-crit-${row.product.id}`,
        category: 'Critical low stock',
        title: `Critical stock: ${row.product.name}`,
        description: `Only ${row.product.currentStock} units remaining (${daysText} of stock at ${row.dailyAvgSales30d.toFixed(1)}/day).`,
        priority: 'High',
        relatedEntity: row.product.name,
        suggestedAction: `Order ${Math.max(10, Math.ceil(row.dailyAvgSales30d * (row.product.leadTimeDays + 10) - row.product.currentStock))} units from ${row.product.supplier}`,
        date: todayISO,
        routeTarget: 'inventory',
        read: false,
        dismissed: false,
      });
    } else if (row.stockStatus === 'Low') {
      alerts.push({
        id: `alert-low-${row.product.id}`,
        category: 'Upcoming reorder requirement',
        title: `Reorder soon: ${row.product.name}`,
        description: `${row.product.currentStock} units remaining (~${row.estimatedDaysRemaining?.toFixed(1)} days supply). Lead time is ${row.product.leadTimeDays} days.`,
        priority: 'Medium',
        relatedEntity: row.product.name,
        suggestedAction: 'Create a purchase order in Demand Forecast before weekend peak.',
        date: todayISO,
        routeTarget: 'forecast',
        read: false,
        dismissed: false,
      });
    }

    // Dead stock
    if ((row.daysSinceLastSale === null || row.daysSinceLastSale >= 45) && row.product.currentStock > 0) {
      alerts.push({
        id: `alert-dead-${row.product.id}`,
        category: 'Dead stock',
        title: `No sales in 45+ days: ${row.product.name}`,
        description: `${row.product.currentStock} units idle in stock (${formatBDT(row.product.currentStock * row.product.costPrice)} tied capital).`,
        priority: 'Medium',
        relatedEntity: row.product.name,
        suggestedAction: 'Launch a combo discount or clearance shelf placement.',
        date: todayISO,
        routeTarget: 'inventory',
        read: false,
        dismissed: false,
      });
    }

    // Falling sales
    if (row.prior14dUnits >= 10 && (row.prior14dUnits - row.recent14dUnits) / row.prior14dUnits >= 0.35) {
      alerts.push({
        id: `alert-fall-${row.product.id}`,
        category: 'Falling product sales',
        title: `Sales slowdown: ${row.product.name}`,
        description: `Sales dropped from ${row.prior14dUnits} units to ${row.recent14dUnits} units over the last 14 days.`,
        priority: 'Medium',
        relatedEntity: row.product.name,
        suggestedAction: 'Review pricing competitiveness and hold off new orders.',
        date: todayISO,
        routeTarget: 'sales',
        read: false,
        dismissed: false,
      });
    }
  }

  // Unusual expenses
  for (const exp of expenses) {
    if (exp.date >= start30d && exp.historicalAverage && exp.amount >= exp.historicalAverage * 1.2) {
      const pct = Math.round(((exp.amount - exp.historicalAverage) / exp.historicalAverage) * 100);
      alerts.push({
        id: `alert-exp-${exp.id}`,
        category: 'Unusual expense',
        title: `${exp.category} up ${pct}% vs average`,
        description: `${formatBDT(exp.amount)} recorded vs historical average of ${formatBDT(exp.historicalAverage)}.`,
        priority: 'High',
        relatedEntity: exp.category,
        suggestedAction: 'Inspect utility usage and operating hours.',
        date: exp.date,
        routeTarget: 'overview',
        read: false,
        dismissed: false,
      });
    }
  }

  // Supplier purchase price increases
  for (const q of quotes) {
    if (q.unitPurchasePrice > q.previousPurchasePrice) {
      const diff = q.unitPurchasePrice - q.previousPurchasePrice;
      alerts.push({
        id: `alert-price-${q.id}`,
        category: 'Purchase price increase',
        title: `Supplier rate hike: ${q.productName}`,
        description: `${q.supplier} increased unit rate from ${formatBDT(q.previousPurchasePrice)} to ${formatBDT(q.unitPurchasePrice)} (+${formatBDT(diff)}).`,
        priority: 'Low',
        relatedEntity: q.productName,
        suggestedAction: 'Compare alternative wholesale quotes in Sales & Profit.',
        date: addDaysISO(todayISO, -1),
        routeTarget: 'sales',
        read: false,
        dismissed: false,
      });
    }
  }

  const order: Record<PriorityLevel, number> = { High: 0, Medium: 1, Low: 2 };
  const categoryOrder: Record<AlertCategory, number> = {
    'Critical low stock': 0,
    'Unusual expense': 1,
    'Dead stock': 2,
    'Falling product sales': 3,
    'Upcoming reorder requirement': 4,
    'Purchase price increase': 5,
  };

  return alerts.sort(
    (a, b) => order[a.priority] - order[b.priority] || categoryOrder[a.category] - categoryOrder[b.category],
  );
}

/**
 * Transparent demand forecasting using recent sales averages + Bangladesh Fri/Sat weekend seasonality.
 */
export function buildProductForecast(
  product: Product,
  sales: SaleRecord[],
  historicalDays: number = 30,
  leadTimeDays: number = product.leadTimeDays,
  todayISO: string = getTodayISO(),
): ForecastSummary {
  const start = addDaysISO(todayISO, -(historicalDays - 1));
  const dailyMap = new Map<string, number>();

  for (let i = historicalDays - 1; i >= 0; i--) {
    dailyMap.set(addDaysISO(todayISO, -i), 0);
  }

  for (const s of sales) {
    if (s.productId === product.id && s.date >= start && s.date <= todayISO) {
      dailyMap.set(s.date, (dailyMap.get(s.date) ?? 0) + s.quantity);
    }
  }

  let weekdaySum = 0;
  let weekdayCount = 0;
  let weekendSum = 0;
  let weekendCount = 0;
  let totalSum = 0;

  for (const [date, qty] of dailyMap.entries()) {
    totalSum += qty;
    if (isBangladeshWeekend(date)) {
      weekendSum += qty;
      weekendCount++;
    } else {
      weekdaySum += qty;
      weekdayCount++;
    }
  }

  const recentDailyAvg = historicalDays > 0 ? totalSum / historicalDays : 0;
  const avgWeekday = weekdayCount > 0 ? weekdaySum / weekdayCount : recentDailyAvg;
  const avgWeekend = weekendCount > 0 ? weekendSum / weekendCount : recentDailyAvg;
  const weekendLiftPercent = avgWeekday > 0 ? ((avgWeekend - avgWeekday) / avgWeekday) * 100 : 0;

  const series: ForecastPoint[] = [];

  for (const [date, qty] of dailyMap.entries()) {
    series.push({
      date,
      label: formatShortDate(date),
      historicalSales: qty,
      forecastSales: null,
      upperBand: null,
      lowerBand: null,
      isWeekend: isBangladeshWeekend(date),
    });
  }

  // Bridge last historical point into forecast line cleanly
  if (series.length > 0) {
    const last = series[series.length - 1];
    last.forecastSales = last.historicalSales;
    last.upperBand = last.historicalSales;
    last.lowerBand = last.historicalSales;
  }

  // Next 14 days predicted sales
  for (let ahead = 1; ahead <= 14; ahead++) {
    const fDate = addDaysISO(todayISO, ahead);
    const weekend = isBangladeshWeekend(fDate);
    const basePred = weekend ? avgWeekend : avgWeekday;
    const expected = Math.max(0, Number(basePred.toFixed(1)));
    const margin = Math.max(0.5, expected * 0.28);

    series.push({
      date: fDate,
      label: formatShortDate(fDate),
      historicalSales: null,
      forecastSales: expected,
      upperBand: Number((expected + margin).toFixed(1)),
      lowerBand: Math.max(0, Number((expected - margin).toFixed(1))),
      isWeekend: weekend,
    });
  }

  const expectedLeadTimeDemand = Math.round(recentDailyAvg * leadTimeDays);
  const safetyStock = Math.ceil(recentDailyAvg * 3); // 3-day demand buffer
  const recommendedReorderQty = Math.max(
    0,
    Math.ceil(recentDailyAvg * leadTimeDays + safetyStock - product.currentStock),
  );
  const estimatedPurchaseCost = recommendedReorderQty * product.costPrice;

  return {
    product,
    recentDailyAvg,
    expectedLeadTimeDemand,
    safetyStock,
    recommendedReorderQty,
    estimatedPurchaseCost,
    weekendLiftPercent,
    series,
  };
}

export function buildCompactAIContext(
  shopInfo: { name: string; location: string; shopType: string },
  products: Product[],
  sales: SaleRecord[],
  expenses: ExpenseRecord[],
  purchases: PurchaseRecord[],
  todayISO: string = getTodayISO(),
) {
  const kpis30 = calculatePeriodKPIs(sales, expenses, products, purchases, 30, todayISO);
  const kpis7 = calculatePeriodKPIs(sales, expenses, products, purchases, 7, todayISO);
  const perf30 = getProductAnalytics(products, sales, 30, todayISO);
  const categories30 = getCategoryPerformance(products, sales, 30, todayISO);
  const leaks = detectProfitLeaks(products, sales, expenses, todayISO);

  const start30d = addDaysISO(todayISO, -29);
  const currentExpenses = expenses
    .filter((e) => e.date >= start30d && e.date <= todayISO)
    .map((e) => ({
      date: e.date,
      category: e.category,
      amountBDT: e.amount,
      historicalAverageBDT: e.historicalAverage ?? null,
      description: e.description,
    }));

  return {
    asOfDate: todayISO,
    business: shopInfo,
    metricsLast30Days: {
      revenueBDT: kpis30.revenue,
      previous30DaysRevenueBDT: kpis30.prevRevenue,
      revenueChangePercent: Number(kpis30.revenueChangePct.toFixed(1)),
      cogsBDT: kpis30.cogs,
      grossProfitBDT: kpis30.grossProfit,
      grossMarginPercent: Number(kpis30.grossMarginPct.toFixed(1)),
      operatingExpensesBDT: kpis30.operatingExpenses,
      previous30DaysExpensesBDT: kpis30.prevOperatingExpenses,
      netProfitBDT: kpis30.netProfit,
      previous30DaysNetProfitBDT: kpis30.prevNetProfit,
      totalInventoryValueAtCostBDT: kpis30.totalInventoryCostValue,
      recentPurchasesOutflowBDT: kpis30.totalPurchaseOutflow,
    },
    metricsLast7Days: {
      revenueBDT: kpis7.revenue,
      grossProfitBDT: kpis7.grossProfit,
      operatingExpensesBDT: kpis7.operatingExpenses,
      netProfitBDT: kpis7.netProfit,
    },
    products: perf30.map((p) => ({
      name: p.product.name,
      category: p.product.category,
      costPriceBDT: p.product.costPrice,
      sellingPriceBDT: p.product.sellingPrice,
      unitProfitBDT: p.unitProfit,
      currentStock: p.product.currentStock,
      dailyAvgSales30d: Number(p.dailyAvgSales30d.toFixed(2)),
      estimatedDaysRemaining: p.estimatedDaysRemaining !== null ? Number(p.estimatedDaysRemaining.toFixed(1)) : null,
      stockStatus: p.stockStatus,
      unitsSold30d: p.unitsSoldPeriod,
      revenue30dBDT: p.revenuePeriod,
      grossProfit30dBDT: p.grossProfitPeriod,
      recent14dUnits: p.recent14dUnits,
      prior14dUnits: p.prior14dUnits,
      daysSinceLastSale: p.daysSinceLastSale,
      supplier: p.product.supplier,
    })),
    categoryPerformance30d: categories30,
    expensesLast30Days: currentExpenses,
    recentPurchases: purchases.slice(0, 5).map((p) => ({
      date: p.date,
      supplier: p.supplierName,
      invoiceNumber: p.invoiceNumber,
      grandTotalBDT: p.grandTotal,
      itemCount: p.items.length,
    })),
    detectedLeaks: leaks.map((l) => ({
      type: l.type,
      title: l.title,
      severity: l.severity,
      evidence: l.evidence,
    })),
  };
}
