import type {
  AIRecommendation,
  DemoUser,
  ExpenseRecord,
  Product,
  PurchaseRecord,
  SaleRecord,
  SupplierQuote,
} from '../types/business';
import { addDaysISO, getTodayISO, isBangladeshWeekend } from '../utils/date';

export const DEMO_BUSINESS_INFO = {
  name: 'Tuli Cosmetics & Lifestyle',
  location: 'Dhaka, Bangladesh',
  ownerName: 'Tuli Rahman',
  shopType: 'Cosmetics & Lifestyle Retail',
  mobile: '01711-004829',
};

export const DEMO_USER: DemoUser = {
  id: 'demo-user-tuli',
  name: DEMO_BUSINESS_INFO.ownerName,
  shopName: DEMO_BUSINESS_INFO.name,
  shopType: DEMO_BUSINESS_INFO.shopType,
  location: DEMO_BUSINESS_INFO.location,
  mobile: DEMO_BUSINESS_INFO.mobile,
  isDemoAccount: true,
  createdAt: '2026-01-15T09:00:00.000Z',
};

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod-vitc-serum',
    sku: 'TCL-SKN-01',
    name: 'Vitamin C Serum 30ml',
    category: 'Skincare',
    costPrice: 600,
    sellingPrice: 890,
    currentStock: 6,
    supplier: 'GlowCraft Distributors',
    reorderPointDays: 7,
    leadTimeDays: 4,
  },
  {
    id: 'prod-matte-lipstick',
    sku: 'TCL-MKP-02',
    name: 'Matte Lipstick – Rose',
    category: 'Makeup',
    costPrice: 290,
    sellingPrice: 450,
    currentStock: 14,
    supplier: 'Rahman Cosmetics BD',
    reorderPointDays: 7,
    leadTimeDays: 3,
  },
  {
    id: 'prod-sunscreen',
    sku: 'TCL-SKN-03',
    name: 'Sunscreen SPF50',
    category: 'Skincare',
    costPrice: 450,
    sellingPrice: 620,
    currentStock: 5,
    supplier: 'GlowCraft Distributors',
    reorderPointDays: 7,
    leadTimeDays: 4,
  },
  {
    id: 'prod-kajal',
    sku: 'TCL-MKP-04',
    name: 'Kajal Pencil',
    category: 'Makeup',
    costPrice: 78,
    sellingPrice: 120,
    currentStock: 18,
    supplier: 'Rahman Cosmetics BD',
    reorderPointDays: 7,
    leadTimeDays: 3,
  },
  {
    id: 'prod-coconut-oil',
    sku: 'TCL-HAR-05',
    name: 'Coconut Hair Oil 200ml',
    category: 'Haircare',
    costPrice: 118,
    sellingPrice: 160,
    currentStock: 38,
    supplier: 'Bengal Naturals Ltd',
    reorderPointDays: 7,
    leadTimeDays: 5,
  },
  {
    id: 'prod-face-wash',
    sku: 'TCL-SKN-06',
    name: 'Face Wash 100ml',
    category: 'Skincare',
    costPrice: 205,
    sellingPrice: 290,
    currentStock: 29,
    supplier: 'Dhaka Beauty Supply',
    reorderPointDays: 7,
    leadTimeDays: 4,
  },
  {
    id: 'prod-body-lotion',
    sku: 'TCL-BDY-07',
    name: 'Body Lotion 400ml',
    category: 'Bodycare',
    costPrice: 360,
    sellingPrice: 480,
    currentStock: 42,
    supplier: 'Dhaka Beauty Supply',
    reorderPointDays: 7,
    leadTimeDays: 5,
  },
  {
    id: 'prod-body-mist',
    sku: 'TCL-FRG-08',
    name: 'Body Mist',
    category: 'Fragrance',
    costPrice: 380,
    sellingPrice: 520,
    currentStock: 54,
    supplier: 'Aroma House Dhaka',
    reorderPointDays: 7,
    leadTimeDays: 5,
  },
  {
    id: 'prod-nail-polish',
    sku: 'TCL-MKP-09',
    name: 'Nail Polish Set',
    category: 'Makeup',
    costPrice: 280,
    sellingPrice: 380,
    currentStock: 22,
    supplier: 'Rahman Cosmetics BD',
    reorderPointDays: 7,
    leadTimeDays: 3,
  },
  {
    id: 'prod-aloe-gel',
    sku: 'TCL-SKN-10',
    name: 'Aloe Vera Gel',
    category: 'Skincare',
    costPrice: 150,
    sellingPrice: 220,
    currentStock: 34,
    supplier: 'Bengal Naturals Ltd',
    reorderPointDays: 7,
    leadTimeDays: 4,
  },
];

// Deterministic pseudo-random helper so demo data is stable across reloads
function seededNoise(dayOffset: number, productIdx: number): number {
  const x = Math.sin((dayOffset + 13) * 12.9898 + (productIdx + 7) * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Generates 60 days of deterministic sales records anchored at `todayISO`.
 * - Weekend (Fri/Sat in Bangladesh) lift ~1.45x
 * - Body Lotion 400ml has 0 sales in the last 45+ days (dead stock demo)
 * - Nail Polish Set declines sharply in the most recent 14 days
 * - Realistic high/low demand days included
 */
export function generateInitialSales(todayISO: string = getTodayISO()): SaleRecord[] {
  const sales: SaleRecord[] = [];
  let seq = 1;

  for (let daysAgo = 59; daysAgo >= 0; daysAgo--) {
    const date = addDaysISO(todayISO, -daysAgo);
    const weekend = isBangladeshWeekend(date);

    // Special seasonal / campaign spike & dip days
    const isPaydaySpike = daysAgo === 4 || daysAgo === 19 || daysAgo === 34 || daysAgo === 49;
    const isRainyDip = daysAgo === 9 || daysAgo === 25 || daysAgo === 42;

    const dayMultiplier =
      (weekend ? 1.48 : 0.92) *
      (isPaydaySpike ? 1.35 : 1) *
      (isRainyDip ? 0.62 : 1);

    INITIAL_PRODUCTS.forEach((product, idx) => {
      const noise = seededNoise(daysAgo, idx);
      let baseRate = 0;

      switch (product.id) {
        case 'prod-vitc-serum':
          baseRate = 2.4;
          break;
        case 'prod-matte-lipstick':
          baseRate = 2.9;
          break;
        case 'prod-sunscreen':
          baseRate = 2.0;
          break;
        case 'prod-kajal':
          baseRate = 3.2;
          break;
        case 'prod-coconut-oil':
          baseRate = 2.1;
          break;
        case 'prod-face-wash':
          baseRate = 1.8;
          break;
        case 'prod-body-lotion':
          // Dead stock: 0 sales during the last 45 days (daysAgo < 47)
          if (daysAgo < 47) {
            baseRate = 0;
          } else {
            baseRate = noise > 0.65 ? 1 : 0;
          }
          break;
        case 'prod-body-mist':
          baseRate = 0.85;
          break;
        case 'prod-nail-polish':
          // Declining product sales: strong 15-60 days ago, sharp drop in last 14 days
          baseRate = daysAgo < 14 ? 0.55 : 2.15;
          break;
        case 'prod-aloe-gel':
          baseRate = 1.65;
          break;
      }

      if (baseRate <= 0) return;

      const rawQty = baseRate * dayMultiplier + (noise - 0.45) * 1.4;
      const quantity = Math.max(0, Math.round(rawQty));
      if (quantity === 0) return;

      sales.push({
        id: `sale-${date}-${seq++}`,
        date,
        productId: product.id,
        productName: product.name,
        quantity,
        unitPrice: product.sellingPrice,
        costPriceAtSale: product.costPrice,
        totalAmount: quantity * product.sellingPrice,
        source: 'pos',
        createdAt: `${date}T16:30:00.000Z`,
      });
    });
  }

  return sales;
}

/**
 * Generates current 30-day expenses totaling exactly ৳72,800
 * plus previous 30-day baseline expenses totaling ৳69,205
 * so Electricity (+53% above ৳6,405 average) and period comparisons are mathematically verifiable.
 */
export function generateInitialExpenses(todayISO: string = getTodayISO()): ExpenseRecord[] {
  return [
    // Current 30-day period (sum = 72,800)
    {
      id: 'exp-curr-electricity',
      date: addDaysISO(todayISO, -2),
      category: 'Electricity',
      description: 'DESCO monthly electricity bill (53% above ৳6,405 avg)',
      amount: 9800,
      historicalAverage: 6405,
      source: 'recurring',
      createdAt: `${addDaysISO(todayISO, -2)}T11:00:00.000Z`,
    },
    {
      id: 'exp-curr-other',
      date: addDaysISO(todayISO, -5),
      category: 'Other expenses',
      description: 'Packaging bags, display lighting maintenance & misc supplies',
      amount: 8000,
      historicalAverage: 7800,
      source: 'manual',
      createdAt: `${addDaysISO(todayISO, -5)}T14:20:00.000Z`,
    },
    {
      id: 'exp-curr-salary',
      date: addDaysISO(todayISO, -15),
      category: 'Staff salary',
      description: 'Two sales associates monthly payroll',
      amount: 30000,
      historicalAverage: 30000,
      source: 'recurring',
      createdAt: `${addDaysISO(todayISO, -15)}T10:00:00.000Z`,
    },
    {
      id: 'exp-curr-rent',
      date: addDaysISO(todayISO, -22),
      category: 'Shop rent',
      description: 'Monthly showroom rent – Dhanmondi Road 27',
      amount: 25000,
      historicalAverage: 25000,
      source: 'recurring',
      createdAt: `${addDaysISO(todayISO, -22)}T09:30:00.000Z`,
    },
    // Previous 30-day period (sum = 69,205)
    {
      id: 'exp-prev-electricity',
      date: addDaysISO(todayISO, -33),
      category: 'Electricity',
      description: 'DESCO monthly electricity bill (previous month)',
      amount: 6405,
      historicalAverage: 6405,
      source: 'recurring',
      createdAt: `${addDaysISO(todayISO, -33)}T11:00:00.000Z`,
    },
    {
      id: 'exp-prev-other',
      date: addDaysISO(todayISO, -36),
      category: 'Other expenses',
      description: 'Carry bags, courier & cleaning supplies',
      amount: 7800,
      historicalAverage: 7800,
      source: 'manual',
      createdAt: `${addDaysISO(todayISO, -36)}T14:00:00.000Z`,
    },
    {
      id: 'exp-prev-salary',
      date: addDaysISO(todayISO, -45),
      category: 'Staff salary',
      description: 'Two sales associates monthly payroll',
      amount: 30000,
      historicalAverage: 30000,
      source: 'recurring',
      createdAt: `${addDaysISO(todayISO, -45)}T10:00:00.000Z`,
    },
    {
      id: 'exp-prev-rent',
      date: addDaysISO(todayISO, -52),
      category: 'Shop rent',
      description: 'Monthly showroom rent – Dhanmondi Road 27',
      amount: 25000,
      historicalAverage: 25000,
      source: 'recurring',
      createdAt: `${addDaysISO(todayISO, -52)}T09:30:00.000Z`,
    },
  ];
}

export function generateInitialPurchases(todayISO: string = getTodayISO()): PurchaseRecord[] {
  return [
    {
      id: 'po-init-01',
      date: addDaysISO(todayISO, -12),
      supplierName: 'GlowCraft Distributors',
      invoiceNumber: 'GC-2026-884',
      items: [
        {
          productId: 'prod-vitc-serum',
          productName: 'Vitamin C Serum 30ml',
          quantity: 20,
          unitRate: 600,
          lineTotal: 12000,
          previousRate: 590,
        },
        {
          productId: 'prod-sunscreen',
          productName: 'Sunscreen SPF50',
          quantity: 15,
          unitRate: 450,
          lineTotal: 6750,
          previousRate: 445,
        },
      ],
      grandTotal: 18750,
      source: 'manual',
      status: 'received',
      createdAt: `${addDaysISO(todayISO, -12)}T12:15:00.000Z`,
    },
    {
      id: 'po-init-02',
      date: addDaysISO(todayISO, -18),
      supplierName: 'Rahman Cosmetics BD',
      invoiceNumber: 'RCB-4410',
      items: [
        {
          productId: 'prod-matte-lipstick',
          productName: 'Matte Lipstick – Rose',
          quantity: 30,
          unitRate: 290,
          lineTotal: 8700,
          previousRate: 285,
        },
        {
          productId: 'prod-kajal',
          productName: 'Kajal Pencil',
          quantity: 40,
          unitRate: 78,
          lineTotal: 3120,
          previousRate: 75,
        },
      ],
      grandTotal: 11820,
      source: 'manual',
      status: 'received',
      createdAt: `${addDaysISO(todayISO, -18)}T15:40:00.000Z`,
    },
  ];
}

export const DEMO_SUPPLIER_QUOTES: SupplierQuote[] = [
  {
    id: 'sq-1',
    productId: 'prod-vitc-serum',
    productName: 'Vitamin C Serum 30ml',
    supplier: 'GlowCraft Distributors',
    unitPurchasePrice: 600,
    previousPurchasePrice: 590,
    leadTimeDays: 4,
    isRecommended: false,
  },
  {
    id: 'sq-2',
    productId: 'prod-vitc-serum',
    productName: 'Vitamin C Serum 30ml',
    supplier: 'ChawkBazar Direct Wholesale',
    unitPurchasePrice: 575,
    previousPurchasePrice: 580,
    leadTimeDays: 5,
    isRecommended: true,
  },
  {
    id: 'sq-3',
    productId: 'prod-matte-lipstick',
    productName: 'Matte Lipstick – Rose',
    supplier: 'Rahman Cosmetics BD',
    unitPurchasePrice: 290,
    previousPurchasePrice: 285,
    leadTimeDays: 3,
    isRecommended: true,
  },
  {
    id: 'sq-4',
    productId: 'prod-matte-lipstick',
    productName: 'Matte Lipstick – Rose',
    supplier: 'Metro Beauty Traders',
    unitPurchasePrice: 302,
    previousPurchasePrice: 295,
    leadTimeDays: 2,
    isRecommended: false,
  },
  {
    id: 'sq-5',
    productId: 'prod-sunscreen',
    productName: 'Sunscreen SPF50',
    supplier: 'GlowCraft Distributors',
    unitPurchasePrice: 450,
    previousPurchasePrice: 445,
    leadTimeDays: 4,
    isRecommended: false,
  },
  {
    id: 'sq-6',
    productId: 'prod-sunscreen',
    productName: 'Sunscreen SPF50',
    supplier: 'Dhaka Beauty Supply',
    unitPurchasePrice: 432,
    previousPurchasePrice: 440,
    leadTimeDays: 4,
    isRecommended: true,
  },
  {
    id: 'sq-7',
    productId: 'prod-coconut-oil',
    productName: 'Coconut Hair Oil 200ml',
    supplier: 'Bengal Naturals Ltd',
    unitPurchasePrice: 118,
    previousPurchasePrice: 115,
    leadTimeDays: 5,
    isRecommended: true,
  },
  {
    id: 'sq-8',
    productId: 'prod-face-wash',
    productName: 'Face Wash 100ml',
    supplier: 'Dhaka Beauty Supply',
    unitPurchasePrice: 205,
    previousPurchasePrice: 200,
    leadTimeDays: 4,
    isRecommended: true,
  },
];

export const DEMO_AI_INSIGHTS: AIRecommendation[] = [
  {
    priority: 'High',
    category: 'Expense Control',
    problem: 'Your electricity expense is 53% higher than its previous average.',
    evidence: 'Current 30-day DESCO bill is ৳9,800 vs historical average of ৳6,405 (+৳3,395 variance).',
    action: 'Review AC schedule, display lighting timers, and after-hours equipment usage to cut unnecessary consumption.',
    impact: 'Potential monthly savings of ৳2,500–৳3,400 directly improving net profit.',
  },
  {
    priority: 'High',
    category: 'Stockout Risk',
    problem: 'Two high-margin skincare bestsellers face imminent stockout within 3 days.',
    evidence: 'Vitamin C Serum 30ml has 6 units left (~2.4 days) and Sunscreen SPF50 has 5 units left (~2.5 days).',
    action: 'Place immediate restock orders for at least 25 units of Vitamin C Serum and 20 units of Sunscreen SPF50.',
    impact: 'Protects ~৳42,000 in projected 14-day revenue and avoids weekend stockouts.',
  },
  {
    priority: 'Medium',
    category: 'Dead Stock',
    problem: 'Body Lotion 400ml has recorded zero sales for over 45 days, locking up working capital.',
    evidence: '42 units in stock valued at ৳15,120 (cost) with 0 units sold in the past 45 days.',
    action: 'Bundle Body Lotion 400ml with Face Wash 100ml at a 10% combo discount or run a weekend clearance offer.',
    impact: 'Frees up to ৳15,120 in tied-up cash for faster-moving skincare items.',
  },
  {
    priority: 'Low',
    category: 'Demand Shift',
    problem: 'Nail Polish Set sales velocity dropped sharply over the past two weeks.',
    evidence: 'Daily demand fell from ~2.1 units/day in the prior period to ~0.6 units/day in the last 14 days.',
    action: 'Pause reorders on Nail Polish Set until existing 22 units drop below 8 units, and feature newer shades near checkout.',
    impact: 'Prevents overstock buildup and saves ~৳6,160 in unnecessary restocking.',
  },
];
