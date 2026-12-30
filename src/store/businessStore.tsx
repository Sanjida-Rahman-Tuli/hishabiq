import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEMO_AI_INSIGHTS,
  DEMO_BUSINESS_INFO,
  DEMO_SUPPLIER_QUOTES,
  DEMO_USER,
  INITIAL_PRODUCTS,
  generateInitialExpenses,
  generateInitialPurchases,
  generateInitialSales,
} from '../data/demoData';
import type {
  AIRecommendation,
  AppRoute,
  BusinessAlert,
  ChatMessage,
  DemoUser,
  ExpenseRecord,
  PeriodDays,
  Product,
  PurchaseLineItem,
  PurchaseRecord,
  SaleRecord,
  SupplierQuote,
  ThemeMode,
  ToastMessage,
} from '../types/business';
import { generateBusinessAlerts } from '../utils/calculations';
import { formatBDT } from '../utils/currency';
import { getTodayISO } from '../utils/date';

const STORAGE_KEYS = {
  USER: 'hishabiq_demo_user_v1',
  THEME: 'hishabiq_theme_v1',
  DATA: 'hishabiq_business_data_v1',
  INSIGHTS: 'hishabiq_ai_insights_v1',
  CHAT: 'hishabiq_chat_history_v1',
  ALERTS: 'hishabiq_alert_state_v1',
};

interface PersistedBusinessData {
  products: Product[];
  sales: SaleRecord[];
  expenses: ExpenseRecord[];
  purchases: PurchaseRecord[];
  quotes: SupplierQuote[];
  seedDate: string;
}

interface PersistedInsightsState {
  items: AIRecommendation[];
  isDemo: boolean;
  generatedAt: string | null;
}

interface PersistedAlertState {
  readIds: string[];
  dismissedIds: string[];
}

function createSeedData(): PersistedBusinessData {
  const today = getTodayISO();
  return {
    products: INITIAL_PRODUCTS.map((p) => ({ ...p })),
    sales: generateInitialSales(today),
    expenses: generateInitialExpenses(today),
    purchases: generateInitialPurchases(today),
    quotes: DEMO_SUPPLIER_QUOTES.map((q) => ({ ...q })),
    seedDate: today,
  };
}

function safeLoadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface BusinessContextValue {
  user: DemoUser | null;
  route: AppRoute;
  setRoute: (route: AppRoute) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
  periodDays: PeriodDays;
  setPeriodDays: (days: PeriodDays) => void;

  // Auth
  loginDemoUser: (mobile?: string) => void;
  registerDemoAccount: (input: {
    name: string;
    shopName: string;
    shopType: string;
    mobile: string;
  }) => void;
  openDemoShopDirectly: () => void;
  logout: () => void;
  updateShopProfile: (updates: Partial<Pick<DemoUser, 'name' | 'shopName' | 'shopType' | 'location' | 'mobile'>>) => void;

  // Core data
  products: Product[];
  sales: SaleRecord[];
  expenses: ExpenseRecord[];
  purchases: PurchaseRecord[];
  quotes: SupplierQuote[];

  // Inventory & Product CRUD
  addProduct: (input: Omit<Product, 'id'>) => void;
  updateProduct: (id: string, updates: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  adjustProductStock: (id: string, newStock: number) => void;
  reorderProductStock: (productId: string, quantity: number, supplierName?: string, unitRate?: number) => void;

  // Sales, Expenses, Purchases
  recordSale: (input: {
    productId?: string;
    productName: string;
    quantity: number;
    unitPrice: number;
    source: 'pos' | 'voice' | 'manual';
    date?: string;
  }) => { ok: boolean; warning?: string };
  recordExpense: (input: {
    category: string;
    description: string;
    amount: number;
    source: 'manual' | 'voice' | 'recurring';
    date?: string;
  }) => void;
  savePurchase: (input: {
    supplierName: string;
    invoiceNumber: string;
    date: string;
    items: PurchaseLineItem[];
    source: 'receipt_scan' | 'forecast_po' | 'manual';
    updateStock: boolean;
    updateCostPrices: boolean;
  }) => void;

  // AI Insights
  aiInsights: PersistedInsightsState;
  setLiveAIInsights: (items: AIRecommendation[], generatedAt: string) => void;

  // Chat
  chatHistory: ChatMessage[];
  appendChatMessage: (msg: ChatMessage) => void;
  clearChatHistory: () => void;

  // Alerts
  alerts: BusinessAlert[];
  unreadAlertCount: number;
  markAlertRead: (id: string) => void;
  markAllAlertsRead: () => void;
  dismissAlert: (id: string) => void;

  // Toasts
  toasts: ToastMessage[];
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Reset
  resetDemoWorkspace: () => void;
}

const BusinessContext = createContext<BusinessContextValue | null>(null);

export const BusinessProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<DemoUser | null>(() =>
    safeLoadJSON<DemoUser | null>(STORAGE_KEYS.USER, null),
  );

  const [route, setRouteState] = useState<AppRoute>(() =>
    safeLoadJSON<DemoUser | null>(STORAGE_KEYS.USER, null) ? 'overview' : 'landing',
  );

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME);
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [periodDays, setPeriodDays] = useState<PeriodDays>(30);

  const [data, setData] = useState<PersistedBusinessData>(() => {
    const loaded = safeLoadJSON<PersistedBusinessData | null>(STORAGE_KEYS.DATA, null);
    if (loaded && Array.isArray(loaded.products) && loaded.products.length > 0 && loaded.seedDate === getTodayISO()) {
      return loaded;
    }
    // Re-seed if missing or if calendar date rolled over so 30d/14d/7d charts stay aligned with today
    if (loaded && loaded.seedDate && loaded.seedDate !== getTodayISO()) {
      return createSeedData();
    }
    return loaded ?? createSeedData();
  });

  const [aiInsights, setAiInsights] = useState<PersistedInsightsState>(() =>
    safeLoadJSON<PersistedInsightsState>(STORAGE_KEYS.INSIGHTS, {
      items: DEMO_AI_INSIGHTS,
      isDemo: true,
      generatedAt: null,
    }),
  );

  const [chatHistory, setChatHistory] = useState<ChatMessage[]>(() =>
    safeLoadJSON<ChatMessage[]>(STORAGE_KEYS.CHAT, []),
  );

  const [alertState, setAlertState] = useState<PersistedAlertState>(() =>
    safeLoadJSON<PersistedAlertState>(STORAGE_KEYS.ALERTS, {
      readIds: [],
      dismissedIds: [],
    }),
  );

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  }, [theme]);

  // Persist user
  useEffect(() => {
    if (user) {
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEYS.USER);
    }
  }, [user]);

  // Persist core data
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.DATA, JSON.stringify(data));
  }, [data]);

  // Persist insights
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.INSIGHTS, JSON.stringify(aiInsights));
  }, [aiInsights]);

  // Persist chat
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CHAT, JSON.stringify(chatHistory));
  }, [chatHistory]);

  // Persist alert states
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ALERTS, JSON.stringify(alertState));
  }, [alertState]);

  const addToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setRoute = useCallback(
    (next: AppRoute) => {
      if (!user && next !== 'landing' && next !== 'login') {
        setRouteState('login');
        return;
      }
      setRouteState(next);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [user],
  );

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
  }, []);

  const loginDemoUser = useCallback(
    (mobile?: string) => {
      const loggedUser: DemoUser = {
        ...DEMO_USER,
        mobile: mobile?.trim() || DEMO_USER.mobile,
      };
      setUser(loggedUser);
      setRouteState('overview');
      addToast({
        type: 'success',
        title: `Welcome back to ${loggedUser.shopName}`,
        message: 'Demo workspace loaded with live financial calculations.',
      });
    },
    [addToast],
  );

  const registerDemoAccount = useCallback(
    (input: { name: string; shopName: string; shopType: string; mobile: string }) => {
      const created: DemoUser = {
        id: `demo-user-${Date.now()}`,
        name: input.name.trim(),
        shopName: input.shopName.trim(),
        shopType: input.shopType.trim(),
        location: DEMO_BUSINESS_INFO.location,
        mobile: input.mobile.trim(),
        isDemoAccount: true,
        createdAt: new Date().toISOString(),
      };
      setUser(created);
      setRouteState('overview');
      addToast({
        type: 'success',
        title: `Demo workspace ready for ${created.shopName}`,
        message: 'Preloaded with sample Bangladeshi retail records for exploration.',
      });
    },
    [addToast],
  );

  const openDemoShopDirectly = useCallback(() => {
    setUser({ ...DEMO_USER });
    setRouteState('overview');
    addToast({
      type: 'info',
      title: 'Opened Tuli Cosmetics & Lifestyle',
      message: 'Exploring Dhaka demo shop dataset.',
    });
  }, [addToast]);

  const logout = useCallback(() => {
    setUser(null);
    setRouteState('landing');
    addToast({
      type: 'info',
      title: 'Signed out',
      message: 'Your demo session has ended.',
    });
  }, [addToast]);

  const updateShopProfile = useCallback(
    (updates: Partial<Pick<DemoUser, 'name' | 'shopName' | 'shopType' | 'location' | 'mobile'>>) => {
      setUser((prev) => (prev ? { ...prev, ...updates } : prev));
      addToast({
        type: 'success',
        title: 'Shop profile updated',
      });
    },
    [addToast],
  );

  const addProduct = useCallback(
    (input: Omit<Product, 'id'>) => {
      const newProduct: Product = {
        ...input,
        id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      setData((prev) => ({
        ...prev,
        products: [newProduct, ...prev.products],
      }));
      addToast({
        type: 'success',
        title: 'Product added',
        message: `${newProduct.name} (${newProduct.currentStock} units) added to inventory.`,
      });
    },
    [addToast],
  );

  const updateProduct = useCallback(
    (id: string, updates: Partial<Product>) => {
      setData((prev) => ({
        ...prev,
        products: prev.products.map((p) => (p.id === id ? { ...p, ...updates } : p)),
      }));
      addToast({
        type: 'success',
        title: 'Product updated',
      });
    },
    [addToast],
  );

  const deleteProduct = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== id),
      }));
      addToast({
        type: 'info',
        title: 'Product removed from catalog',
      });
    },
    [addToast],
  );

  const adjustProductStock = useCallback(
    (id: string, newStock: number) => {
      if (newStock < 0) {
        addToast({
          type: 'warning',
          title: 'Negative inventory blocked',
          message: 'Stock quantity cannot be set below zero.',
        });
        return;
      }
      setData((prev) => ({
        ...prev,
        products: prev.products.map((p) => (p.id === id ? { ...p, currentStock: newStock } : p)),
      }));
      addToast({
        type: 'success',
        title: 'Stock level updated',
      });
    },
    [addToast],
  );

  const reorderProductStock = useCallback(
    (productId: string, quantity: number, supplierName?: string, unitRate?: number) => {
      if (quantity <= 0) return;
      const today = getTodayISO();
      let orderedProductName = '';
      let totalCost = 0;

      setData((prev) => {
        const target = prev.products.find((p) => p.id === productId);
        if (!target) return prev;
        orderedProductName = target.name;
        const rate = unitRate ?? target.costPrice;
        totalCost = quantity * rate;

        const newPO: PurchaseRecord = {
          id: `po-${Date.now()}`,
          date: today,
          supplierName: supplierName || target.supplier,
          invoiceNumber: `PO-${Math.floor(1000 + Math.random() * 9000)}`,
          items: [
            {
              productId: target.id,
              productName: target.name,
              quantity,
              unitRate: rate,
              lineTotal: totalCost,
              previousRate: target.costPrice,
            },
          ],
          grandTotal: totalCost,
          source: 'forecast_po',
          status: 'received',
          createdAt: new Date().toISOString(),
        };

        return {
          ...prev,
          products: prev.products.map((p) =>
            p.id === productId ? { ...p, currentStock: p.currentStock + quantity } : p,
          ),
          purchases: [newPO, ...prev.purchases],
        };
      });

      if (orderedProductName) {
        addToast({
          type: 'success',
          title: `Restocked +${quantity} ${orderedProductName}`,
          message: `Purchase order (${formatBDT(totalCost)}) recorded and inventory updated.`,
        });
      }
    },
    [addToast],
  );

  const recordSale = useCallback(
    (input: {
      productId?: string;
      productName: string;
      quantity: number;
      unitPrice: number;
      source: 'pos' | 'voice' | 'manual';
      date?: string;
    }): { ok: boolean; warning?: string } => {
      const qty = Math.max(1, Math.round(input.quantity));
      const saleDate = input.date || getTodayISO();

      const matchedProduct =
        (input.productId && data.products.find((p) => p.id === input.productId)) ||
        data.products.find((p) => p.name.toLowerCase() === input.productName.trim().toLowerCase()) ||
        data.products.find((p) =>
          p.name.toLowerCase().includes(input.productName.trim().toLowerCase()) ||
          input.productName.trim().toLowerCase().includes(p.name.toLowerCase().split(' ')[0]),
        );

      if (matchedProduct && matchedProduct.currentStock < qty) {
        const warning = `Insufficient stock for ${matchedProduct.name}: only ${matchedProduct.currentStock} left in inventory (tried to sell ${qty}).`;
        addToast({
          type: 'warning',
          title: 'Low stock warning',
          message: warning,
        });
        return { ok: false, warning };
      }

      const costPriceAtSale = matchedProduct ? matchedProduct.costPrice : Math.round(input.unitPrice * 0.68);
      const totalAmount = qty * input.unitPrice;
      const newSale: SaleRecord = {
        id: `sale-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: saleDate,
        productId: matchedProduct?.id ?? `custom-${Date.now()}`,
        productName: matchedProduct?.name ?? input.productName,
        quantity: qty,
        unitPrice: input.unitPrice,
        costPriceAtSale,
        totalAmount,
        source: input.source,
        createdAt: new Date().toISOString(),
      };

      setData((prev) => ({
        ...prev,
        sales: [newSale, ...prev.sales],
        products: matchedProduct
          ? prev.products.map((p) =>
              p.id === matchedProduct.id ? { ...p, currentStock: Math.max(0, p.currentStock - qty) } : p,
            )
          : prev.products,
      }));

      addToast({
        type: 'success',
        title: `Sale recorded: ${formatBDT(totalAmount)}`,
        message: matchedProduct
          ? `${qty} × ${matchedProduct.name} deducted from inventory.`
          : `${qty} × ${input.productName} added to sales ledger.`,
      });

      return { ok: true };
    },
    [data.products, addToast],
  );

  const recordExpense = useCallback(
    (input: {
      category: string;
      description: string;
      amount: number;
      source: 'manual' | 'voice' | 'recurring';
      date?: string;
    }) => {
      const amount = Math.max(0, Number(input.amount) || 0);
      const newExpense: ExpenseRecord = {
        id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: input.date || getTodayISO(),
        category: input.category || 'Other expenses',
        description: input.description,
        amount,
        source: input.source,
        createdAt: new Date().toISOString(),
      };

      setData((prev) => ({
        ...prev,
        expenses: [newExpense, ...prev.expenses],
      }));

      addToast({
        type: 'success',
        title: `Expense recorded: ${formatBDT(amount)}`,
        message: `${newExpense.category} added to operating expenses.`,
      });
    },
    [addToast],
  );

  const savePurchase = useCallback(
    (input: {
      supplierName: string;
      invoiceNumber: string;
      date: string;
      items: PurchaseLineItem[];
      source: 'receipt_scan' | 'forecast_po' | 'manual';
      updateStock: boolean;
      updateCostPrices: boolean;
    }) => {
      const grandTotal = input.items.reduce((sum, item) => sum + item.lineTotal, 0);

      setData((prev) => {
        const nextProducts = prev.products.map((p) => ({ ...p }));
        const normalizedItems = input.items.map((item) => {
          const matchIdx = nextProducts.findIndex(
            (p) =>
              (item.productId && p.id === item.productId) ||
              p.name.toLowerCase() === item.productName.trim().toLowerCase() ||
              p.name.toLowerCase().includes(item.productName.trim().toLowerCase()),
          );

          if (matchIdx >= 0) {
            const matched = nextProducts[matchIdx];
            const prevRate = matched.costPrice;
            if (input.updateStock) {
              matched.currentStock += item.quantity;
            }
            if (input.updateCostPrices && item.unitRate > 0) {
              matched.costPrice = item.unitRate;
            }
            return {
              ...item,
              productId: matched.id,
              previousRate: prevRate,
            };
          }
          return item;
        });

        const record: PurchaseRecord = {
          id: `po-${Date.now()}`,
          date: input.date || getTodayISO(),
          supplierName: input.supplierName || 'Wholesale Supplier',
          invoiceNumber: input.invoiceNumber || `INV-${Math.floor(1000 + Math.random() * 9000)}`,
          items: normalizedItems,
          grandTotal,
          source: input.source,
          status: 'received',
          createdAt: new Date().toISOString(),
        };

        return {
          ...prev,
          products: nextProducts,
          purchases: [record, ...prev.purchases],
        };
      });

      addToast({
        type: 'success',
        title: `Purchase saved: ${formatBDT(grandTotal)}`,
        message: input.updateStock
          ? 'Inventory stock levels updated (recorded as inventory purchase, not double-counted in expenses).'
          : 'Recorded in purchase ledger without modifying stock.',
      });
    },
    [addToast],
  );

  const setLiveAIInsights = useCallback((items: AIRecommendation[], generatedAt: string) => {
    setAiInsights({
      items,
      isDemo: false,
      generatedAt,
    });
  }, []);

  const appendChatMessage = useCallback((msg: ChatMessage) => {
    setChatHistory((prev) => [...prev, msg]);
  }, []);

  const clearChatHistory = useCallback(() => {
    setChatHistory([]);
    addToast({ type: 'info', title: 'Chat history cleared' });
  }, [addToast]);

  const alerts = useMemo(() => {
    const raw = generateBusinessAlerts(
      data.products,
      data.sales,
      data.expenses,
      data.quotes,
      getTodayISO(),
    );
    const readSet = new Set(alertState.readIds);
    const dismissedSet = new Set(alertState.dismissedIds);
    return raw
      .filter((a) => !dismissedSet.has(a.id))
      .map((a) => ({
        ...a,
        read: readSet.has(a.id),
      }));
  }, [data.products, data.sales, data.expenses, data.quotes, alertState]);

  const unreadAlertCount = useMemo(() => alerts.filter((a) => !a.read).length, [alerts]);

  const markAlertRead = useCallback((id: string) => {
    setAlertState((prev) =>
      prev.readIds.includes(id) ? prev : { ...prev, readIds: [...prev.readIds, id] },
    );
  }, []);

  const markAllAlertsRead = useCallback(() => {
    setAlertState((prev) => ({
      ...prev,
      readIds: Array.from(new Set([...prev.readIds, ...alerts.map((a) => a.id)])),
    }));
    addToast({ type: 'info', title: 'All alerts marked as read' });
  }, [alerts, addToast]);

  const dismissAlert = useCallback(
    (id: string) => {
      setAlertState((prev) => ({
        ...prev,
        dismissedIds: prev.dismissedIds.includes(id) ? prev.dismissedIds : [...prev.dismissedIds, id],
      }));
      addToast({ type: 'info', title: 'Alert dismissed' });
    },
    [addToast],
  );

  const resetDemoWorkspace = useCallback(() => {
    const fresh = createSeedData();
    setData(fresh);
    setAiInsights({
      items: DEMO_AI_INSIGHTS,
      isDemo: true,
      generatedAt: null,
    });
    setChatHistory([]);
    setAlertState({ readIds: [], dismissedIds: [] });
    addToast({
      type: 'success',
      title: 'Demo dataset reset',
      message: 'Restored original Tuli Cosmetics & Lifestyle 60-day records.',
    });
  }, [addToast]);

  const value: BusinessContextValue = {
    user,
    route,
    setRoute,
    theme,
    toggleTheme,
    setTheme,
    periodDays,
    setPeriodDays,
    loginDemoUser,
    registerDemoAccount,
    openDemoShopDirectly,
    logout,
    updateShopProfile,
    products: data.products,
    sales: data.sales,
    expenses: data.expenses,
    purchases: data.purchases,
    quotes: data.quotes,
    addProduct,
    updateProduct,
    deleteProduct,
    adjustProductStock,
    reorderProductStock,
    recordSale,
    recordExpense,
    savePurchase,
    aiInsights,
    setLiveAIInsights,
    chatHistory,
    appendChatMessage,
    clearChatHistory,
    alerts,
    unreadAlertCount,
    markAlertRead,
    markAllAlertsRead,
    dismissAlert,
    toasts,
    addToast,
    dismissToast,
    resetDemoWorkspace,
  };

  return <BusinessContext.Provider value={value}>{children}</BusinessContext.Provider>;
};

export function useBusiness(): BusinessContextValue {
  const ctx = useContext(BusinessContext);
  if (!ctx) {
    throw new Error('useBusiness must be used inside BusinessProvider');
  }
  return ctx;
}
