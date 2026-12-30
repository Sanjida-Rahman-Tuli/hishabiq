export type AppRoute =
  | 'landing'
  | 'login'
  | 'overview'
  | 'sales'
  | 'inventory'
  | 'forecast'
  | 'receipt'
  | 'voice'
  | 'chat'
  | 'alerts'
  | 'settings';

export type ThemeMode = 'light' | 'dark';

export type PeriodDays = 7 | 14 | 30;

export type StockStatus = 'Critical' | 'Low' | 'Healthy' | 'Overstock';

export type PriorityLevel = 'High' | 'Medium' | 'Low';

export interface DemoUser {
  id: string;
  name: string;
  shopName: string;
  shopType: string;
  location: string;
  mobile: string;
  isDemoAccount: boolean;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  costPrice: number;
  sellingPrice: number;
  currentStock: number;
  supplier: string;
  reorderPointDays: number;
  leadTimeDays: number;
  sku: string;
}

export interface SaleRecord {
  id: string;
  date: string; // YYYY-MM-DD
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  costPriceAtSale: number;
  totalAmount: number;
  source: 'pos' | 'voice' | 'manual';
  createdAt: string;
}

export type ExpenseCategory =
  | 'Shop rent'
  | 'Staff salary'
  | 'Electricity'
  | 'Other expenses'
  | 'Transport & delivery'
  | 'Packaging';

export interface ExpenseRecord {
  id: string;
  date: string; // YYYY-MM-DD
  category: string;
  description: string;
  amount: number;
  historicalAverage?: number;
  source: 'manual' | 'voice' | 'recurring';
  createdAt: string;
}

export interface PurchaseLineItem {
  productId?: string;
  productName: string;
  quantity: number;
  unitRate: number;
  lineTotal: number;
  previousRate?: number;
  uncertain?: boolean;
}

export interface PurchaseRecord {
  id: string;
  date: string; // YYYY-MM-DD
  supplierName: string;
  invoiceNumber: string;
  items: PurchaseLineItem[];
  grandTotal: number;
  source: 'receipt_scan' | 'forecast_po' | 'manual';
  status: 'received' | 'ordered';
  createdAt: string;
}

export interface SupplierQuote {
  id: string;
  productId: string;
  productName: string;
  supplier: string;
  unitPurchasePrice: number;
  previousPurchasePrice: number;
  leadTimeDays: number;
  isRecommended: boolean;
}

export interface AIRecommendation {
  priority: PriorityLevel;
  category: string;
  problem: string;
  evidence: string;
  action: string;
  impact: string;
}

export interface ProfitLeak {
  id: string;
  type: 'low_margin' | 'dead_stock' | 'unusual_expense' | 'excess_inventory' | 'declining_sales';
  title: string;
  severity: PriorityLevel;
  evidence: string;
  estimatedImpactBDT: number;
  relatedProductId?: string;
  recommendedAction: string;
}

export type AlertCategory =
  | 'Critical low stock'
  | 'Unusual expense'
  | 'Dead stock'
  | 'Falling product sales'
  | 'Purchase price increase'
  | 'Upcoming reorder requirement';

export interface BusinessAlert {
  id: string;
  category: AlertCategory;
  title: string;
  description: string;
  priority: PriorityLevel;
  relatedEntity: string;
  suggestedAction: string;
  date: string;
  routeTarget: AppRoute;
  read: boolean;
  dismissed: boolean;
}

export interface ForecastPoint {
  date: string;
  label: string;
  historicalSales: number | null;
  forecastSales: number | null;
  upperBand: number | null;
  lowerBand: number | null;
  isWeekend: boolean;
}

export interface ForecastSummary {
  product: Product;
  recentDailyAvg: number;
  expectedLeadTimeDemand: number;
  safetyStock: number;
  recommendedReorderQty: number;
  estimatedPurchaseCost: number;
  weekendLiftPercent: number;
  series: ForecastPoint[];
}

export interface ExtractedReceipt {
  supplierName: string;
  invoiceNumber: string;
  invoiceDate: string;
  lineItems: PurchaseLineItem[];
  grandTotal: number;
  warnings: string[];
}

export interface ExtractedVoiceTx {
  type: 'sale' | 'expense';
  item: string;
  quantity: number;
  unit_price: number;
  amount: number;
  category: string;
  uncertainFields: string[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  isError?: boolean;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
}
