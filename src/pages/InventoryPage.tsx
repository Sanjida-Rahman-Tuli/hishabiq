import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Edit3,
  PackagePlus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog, StockStatusPill } from '../components/shared/BadgesAndDialogs';
import { useBusiness } from '../store/businessStore';
import type { Product, StockStatus } from '../types/business';
import { getProductAnalytics } from '../utils/calculations';
import { formatBDT } from '../utils/currency';
import { getTodayISO } from '../utils/date';

type SortField = 'name' | 'currentStock' | 'sellingPrice' | 'daysRemaining';

export const InventoryPage: React.FC = () => {
  const {
    products,
    sales,
    addProduct,
    updateProduct,
    deleteProduct,
    reorderProductStock,
  } = useBusiness();

  const today = getTodayISO();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | StockStatus>('All');
  const [sortField, setSortField] = useState<SortField>('daysRemaining');
  const [sortAsc, setSortAsc] = useState(true);

  // Add/Edit Product Modal
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('Skincare');
  const [formSku, setFormSku] = useState('');
  const [formCost, setFormCost] = useState('');
  const [formSelling, setFormSelling] = useState('');
  const [formStock, setFormStock] = useState('');
  const [formSupplier, setFormSupplier] = useState('');
  const [formLeadTime, setFormLeadTime] = useState('4');
  const [formError, setFormError] = useState<string | null>(null);

  // Delete Confirmation
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const productRows = useMemo(
    () => getProductAnalytics(products, sales, 30, today),
    [products, sales, today],
  );

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(products.map((p) => p.category)))],
    [products],
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return productRows
      .filter((row) => {
        if (categoryFilter !== 'All' && row.product.category !== categoryFilter) return false;
        if (statusFilter !== 'All' && row.stockStatus !== statusFilter) return false;
        if (!q) return true;
        return (
          row.product.name.toLowerCase().includes(q) ||
          row.product.supplier.toLowerCase().includes(q) ||
          row.product.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === 'name') {
          cmp = a.product.name.localeCompare(b.product.name);
        } else if (sortField === 'currentStock') {
          cmp = a.product.currentStock - b.product.currentStock;
        } else if (sortField === 'sellingPrice') {
          cmp = a.product.sellingPrice - b.product.sellingPrice;
        } else {
          const dA = a.estimatedDaysRemaining ?? 9999;
          const dB = b.estimatedDaysRemaining ?? 9999;
          cmp = dA - dB;
        }
        return sortAsc ? cmp : -cmp;
      });
  }, [productRows, search, categoryFilter, statusFilter, sortField, sortAsc]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const openAddModal = () => {
    setModalMode('add');
    setEditingId(null);
    setFormName('');
    setFormCategory('Skincare');
    setFormSku(`TCL-${Math.floor(100 + Math.random() * 900)}`);
    setFormCost('');
    setFormSelling('');
    setFormStock('20');
    setFormSupplier('GlowCraft Distributors');
    setFormLeadTime('4');
    setFormError(null);
  };

  const openEditModal = (product: Product) => {
    setModalMode('edit');
    setEditingId(product.id);
    setFormName(product.name);
    setFormCategory(product.category);
    setFormSku(product.sku);
    setFormCost(String(product.costPrice));
    setFormSelling(String(product.sellingPrice));
    setFormStock(String(product.currentStock));
    setFormSupplier(product.supplier);
    setFormLeadTime(String(product.leadTimeDays));
    setFormError(null);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cost = Number(formCost);
    const selling = Number(formSelling);
    const stock = Number(formStock);
    const lead = Math.max(1, Number(formLeadTime) || 4);

    if (!formName.trim() || !formSupplier.trim()) {
      setFormError('Product name and supplier are required.');
      return;
    }
    if (!Number.isFinite(cost) || cost <= 0 || !Number.isFinite(selling) || selling <= 0) {
      setFormError('Cost price and selling price must be positive numbers.');
      return;
    }
    if (!Number.isFinite(stock) || stock < 0) {
      setFormError('Negative inventory is not allowed. Please enter 0 or greater.');
      return;
    }

    if (modalMode === 'add') {
      addProduct({
        name: formName.trim(),
        category: formCategory,
        sku: formSku.trim() || `TCL-${Date.now().toString().slice(-4)}`,
        costPrice: cost,
        sellingPrice: selling,
        currentStock: Math.round(stock),
        supplier: formSupplier.trim(),
        reorderPointDays: 7,
        leadTimeDays: lead,
      });
    } else if (modalMode === 'edit' && editingId) {
      updateProduct(editingId, {
        name: formName.trim(),
        category: formCategory,
        sku: formSku.trim(),
        costPrice: cost,
        sellingPrice: selling,
        currentStock: Math.round(stock),
        supplier: formSupplier.trim(),
        leadTimeDays: lead,
      });
    }

    setModalMode(null);
  };

  const calculateRecommendedOrder = (dailyAvg: number, leadTimeDays: number, currentStock: number): number => {
    const safety = Math.ceil(dailyAvg * 3);
    const targetCover = Math.ceil(dailyAvg * (leadTimeDays + 10) + safety);
    return Math.max(10, targetCover - currentStock);
  };

  const summaryCounts = useMemo(() => {
    return {
      total: productRows.length,
      critical: productRows.filter((r) => r.stockStatus === 'Critical').length,
      low: productRows.filter((r) => r.stockStatus === 'Low').length,
      healthy: productRows.filter((r) => r.stockStatus === 'Healthy').length,
      overstock: productRows.filter((r) => r.stockStatus === 'Overstock').length,
    };
  }, [productRows]);

  return (
    <div className="space-y-6">
      {/* Status Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <button
          type="button"
          onClick={() => setStatusFilter('All')}
          className={`rounded-xl border p-3.5 text-left transition-colors ${
            statusFilter === 'All'
              ? 'border-[#0B1F3A] bg-white shadow-sm dark:border-[#0E9F92] dark:bg-slate-900'
              : 'border-[#E1E7F0] bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
          }`}
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Total SKUs</p>
          <p className="mt-1 text-xl font-bold text-[#0B1F3A] dark:text-white tabular-nums">
            {summaryCounts.total}
          </p>
        </button>

        {(['Critical', 'Low', 'Healthy', 'Overstock'] as StockStatus[]).map((st) => {
          const count =
            st === 'Critical'
              ? summaryCounts.critical
              : st === 'Low'
                ? summaryCounts.low
                : st === 'Healthy'
                  ? summaryCounts.healthy
                  : summaryCounts.overstock;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(statusFilter === st ? 'All' : st)}
              className={`rounded-xl border p-3.5 text-left transition-colors ${
                statusFilter === st
                  ? 'border-[#0B1F3A] bg-white shadow-sm dark:border-[#0E9F92] dark:bg-slate-900'
                  : 'border-[#E1E7F0] bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <div className="flex items-center justify-between">
                <StockStatusPill status={st} />
              </div>
              <p className="mt-2 text-xl font-bold text-[#0B1F3A] dark:text-white tabular-nums">
                {count}
              </p>
            </button>
          );
        })}
      </div>

      {/* Filters & Add Action */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E1E7F0] bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products or suppliers..."
              aria-label="Search inventory products"
              className="w-64 rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] py-2 pl-9 pr-3 text-sm text-[#0B1F3A] focus:border-[#0E9F92] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] px-3 py-2 text-sm text-[#0B1F3A] focus:border-[#0E9F92] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === 'All' ? 'All categories' : c}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | StockStatus)}
            aria-label="Filter by stock status"
            className="rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] px-3 py-2 text-sm text-[#0B1F3A] focus:border-[#0E9F92] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="All">All statuses</option>
            <option value="Critical">Critical (≤3 days)</option>
            <option value="Low">Low (4–7 days)</option>
            <option value="Healthy">Healthy (8–30 days)</option>
            <option value="Overstock">Overstock (&gt;30 days)</option>
          </select>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0E9F92] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0c8b80] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Add product</span>
        </button>
      </div>

      {/* Inventory Table */}
      <div className="rounded-xl border border-[#E1E7F0] bg-white dark:border-slate-800 dark:bg-slate-900">
        {filteredRows.length === 0 ? (
          <div className="p-10 text-center">
            <PackagePlus className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 text-sm font-semibold text-[#0B1F3A] dark:text-white">
              No matching products found
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Try clearing filters or add a new product to your shop catalog.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1020px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E1E7F0] text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-3 pl-5 pr-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('name')}
                      className="inline-flex items-center gap-1 hover:text-[#0B1F3A] dark:hover:text-white"
                    >
                      <span>Product</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('currentStock')}
                      className="inline-flex items-center gap-1 hover:text-[#0B1F3A] dark:hover:text-white"
                    >
                      <span>Current stock</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right">Daily avg sales</th>
                  <th className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('daysRemaining')}
                      className="inline-flex items-center gap-1 hover:text-[#0B1F3A] dark:hover:text-white"
                    >
                      <span>Est. days left</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-3 px-3">Stock status</th>
                  <th className="py-3 px-3 text-right">Cost price</th>
                  <th className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('sellingPrice')}
                      className="inline-flex items-center gap-1 hover:text-[#0B1F3A] dark:hover:text-white"
                    >
                      <span>Selling price</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-3 px-3">Supplier</th>
                  <th className="py-3 pl-3 pr-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1E7F0] dark:divide-slate-800">
                {filteredRows.map((row) => {
                  const recOrderQty = calculateRecommendedOrder(
                    row.dailyAvgSales30d,
                    row.product.leadTimeDays,
                    row.product.currentStock,
                  );
                  const needsOrder = row.stockStatus === 'Critical' || row.stockStatus === 'Low';

                  return (
                    <tr key={row.product.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3.5 pl-5 pr-3">
                        <p className="font-semibold text-[#0B1F3A] dark:text-white">{row.product.name}</p>
                        <p className="font-mono text-[11px] text-slate-400">{row.product.sku}</p>
                      </td>
                      <td className="py-3.5 px-3 text-slate-600 dark:text-slate-300">
                        {row.product.category}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono font-semibold tabular-nums text-[#0B1F3A] dark:text-white">
                        {row.product.currentStock}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {row.dailyAvgSales30d.toFixed(1)}/day
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        {row.estimatedDaysRemaining !== null
                          ? `${row.estimatedDaysRemaining.toFixed(1)}d`
                          : 'No recent sales'}
                      </td>
                      <td className="py-3.5 px-3">
                        <StockStatusPill status={row.stockStatus} />
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {formatBDT(row.product.costPrice)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#0B1F3A] dark:text-white">
                        {formatBDT(row.product.sellingPrice)}
                      </td>
                      <td className="py-3.5 px-3 text-xs text-slate-600 dark:text-slate-300">
                        {row.product.supplier}
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => reorderProductStock(row.product.id, recOrderQty)}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                              needsOrder
                                ? 'bg-[#0B1F3A] text-white hover:bg-[#132d52] dark:bg-[#0E9F92] dark:hover:bg-[#0c8b80]'
                                : 'border border-[#E1E7F0] bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                            }`}
                            title={`Order ${recOrderQty} units from ${row.product.supplier}`}
                          >
                            <ShoppingCart className="h-3 w-3" />
                            <span>Order {recOrderQty}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(row.product)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0B1F3A] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                            aria-label={`Edit ${row.product.name}`}
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(row.product)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-[#C93C3C] dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                            aria-label={`Delete ${row.product.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-xl border border-[#E1E7F0] bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-lg font-bold text-[#0B1F3A] dark:text-white">
              {modalMode === 'add' ? 'Add new product' : 'Edit product & stock'}
            </h3>

            {formError && (
              <div
                role="alert"
                className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-[#C93C3C] dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveProduct} className="mt-4 grid gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="prod-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Product name
                </label>
                <input
                  id="prod-name"
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
              </div>

              <div>
                <label htmlFor="prod-cat" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Category
                </label>
                <select
                  id="prod-cat"
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="Skincare">Skincare</option>
                  <option value="Makeup">Makeup</option>
                  <option value="Haircare">Haircare</option>
                  <option value="Bodycare">Bodycare</option>
                  <option value="Fragrance">Fragrance</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label htmlFor="prod-sku" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  SKU code
                </label>
                <input
                  id="prod-sku"
                  type="text"
                  value={formSku}
                  onChange={(e) => setFormSku(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label htmlFor="prod-cost" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Cost price (৳)
                </label>
                <input
                  id="prod-cost"
                  type="number"
                  min={1}
                  value={formCost}
                  onChange={(e) => setFormCost(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
              </div>

              <div>
                <label htmlFor="prod-sell" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Selling price (৳)
                </label>
                <input
                  id="prod-sell"
                  type="number"
                  min={1}
                  value={formSelling}
                  onChange={(e) => setFormSelling(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
              </div>

              <div>
                <label htmlFor="prod-stock" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Current stock (units)
                </label>
                <input
                  id="prod-stock"
                  type="number"
                  min={0}
                  value={formStock}
                  onChange={(e) => setFormStock(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
              </div>

              <div>
                <label htmlFor="prod-lead" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Supplier lead time (days)
                </label>
                <input
                  id="prod-lead"
                  type="number"
                  min={1}
                  max={30}
                  value={formLeadTime}
                  onChange={(e) => setFormLeadTime(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="prod-supplier" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Supplier name
                </label>
                <input
                  id="prod-supplier"
                  type="text"
                  value={formSupplier}
                  onChange={(e) => setFormSupplier(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
              </div>

              <div className="sm:col-span-2 flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="rounded-lg border border-[#E1E7F0] px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0E9F92] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c8b80]"
                >
                  {modalMode === 'add' ? 'Add product' : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.name ?? 'product'}?`}
        description="This removes the product from your active inventory catalog. Historical sales records remain preserved in your financial ledger."
        confirmLabel="Delete product"
        variant="danger"
        onConfirm={() => {
          if (deleteTarget) deleteProduct(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
