import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { AIBadge } from '../components/shared/BadgesAndDialogs';
import { extractReceiptWithAI, GeminiClientError } from '../services/geminiService';
import {
  generateSampleInvoiceDataUrl,
  prepareReceiptFile,
  type PreparedReceiptFile,
} from '../services/receiptService';
import { useBusiness } from '../store/businessStore';
import type { PurchaseLineItem } from '../types/business';
import { formatBDT } from '../utils/currency';
import { formatFullDate, getTodayISO } from '../utils/date';

export const ReceiptScannerPage: React.FC = () => {
  const { products, purchases, savePurchase, addToast } = useBusiness();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [preparedFile, setPreparedFile] = useState<PreparedReceiptFile | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [hasExtracted, setHasExtracted] = useState(false);

  // Editable extracted invoice state
  const [supplierName, setSupplierName] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(getTodayISO());
  const [lineItems, setLineItems] = useState<PurchaseLineItem[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);

  const [updateStockOnSave, setUpdateStockOnSave] = useState(true);
  const [updateCostOnSave, setUpdateCostOnSave] = useState(false);

  const computedGrandTotal = useMemo(
    () => lineItems.reduce((sum, item) => sum + (Number(item.lineTotal) || 0), 0),
    [lineItems],
  );

  const productLookup = useMemo(() => {
    const map = new Map<string, (typeof products)[number]>();
    for (const p of products) {
      map.set(p.name.toLowerCase(), p);
    }
    return map;
  }, [products]);

  const findMatchedProduct = (name: string) => {
    const clean = name.trim().toLowerCase();
    if (!clean) return undefined;
    const exact = productLookup.get(clean);
    if (exact) return exact;
    return products.find(
      (p) =>
        p.name.toLowerCase().includes(clean) ||
        clean.includes(p.name.toLowerCase().split(' ').slice(0, 2).join(' ')),
    );
  };

  const runExtraction = async (file: PreparedReceiptFile) => {
    setIsScanning(true);
    setScanError(null);
    setHasExtracted(false);

    try {
      const result = await extractReceiptWithAI({
        imageBase64: file.imageBase64,
        mimeType: file.mimeType,
        extractedText: file.extractedText,
        productCatalog: products.map((p) => p.name),
      });

      const items: PurchaseLineItem[] = (result.lineItems || []).map((li) => {
        const qty = Math.max(0, Number(li.quantity) || 0);
        const rate = Math.max(0, Number(li.unitRate) || 0);
        const total = Number(li.lineTotal) || qty * rate;
        const matched = findMatchedProduct(li.productName || '');
        return {
          productId: matched?.id,
          productName: li.productName || '',
          quantity: qty,
          unitRate: rate,
          lineTotal: total,
          previousRate: matched?.costPrice,
          uncertain: Boolean(li.uncertain) || !li.productName || qty <= 0 || rate <= 0,
        };
      });

      setSupplierName(result.supplierName || '');
      setInvoiceNumber(result.invoiceNumber || '');
      setInvoiceDate(result.invoiceDate || getTodayISO());
      setLineItems(items);
      setWarnings(Array.isArray(result.warnings) ? result.warnings : []);
      setHasExtracted(true);
      addToast({
        type: 'success',
        title: 'Invoice extracted with Gemini AI',
        message: `Found ${items.length} line items. Review values before saving.`,
      });
    } catch (err) {
      const msg =
        err instanceof GeminiClientError
          ? err.message
          : 'Could not extract receipt fields. Please retry or check file clarity.';
      setScanError(msg);
    } finally {
      setIsScanning(false);
    }
  };

  const handleFileSelected = async (file: File) => {
    setScanError(null);
    try {
      const prepared = await prepareReceiptFile(file);
      setPreparedFile(prepared);
      await runExtraction(prepared);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Unable to process selected file.');
    }
  };

  const handleUseSampleInvoice = async () => {
    const dataUrl = generateSampleInvoiceDataUrl();
    if (!dataUrl) {
      setScanError('Could not render sample invoice image.');
      return;
    }
    const sample: PreparedReceiptFile = {
      fileName: 'sample_glowcraft_invoice.png',
      fileType: 'image',
      previewDataUrl: dataUrl,
      imageBase64: dataUrl,
      mimeType: 'image/png',
    };
    setPreparedFile(sample);
    await runExtraction(sample);
  };

  const updateLineItem = (idx: number, patch: Partial<PurchaseLineItem>) => {
    setLineItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const next = { ...item, ...patch };
        if ('quantity' in patch || 'unitRate' in patch) {
          next.lineTotal = (Number(next.quantity) || 0) * (Number(next.unitRate) || 0);
        }
        if ('productName' in patch) {
          const matched = findMatchedProduct(next.productName);
          next.productId = matched?.id;
          next.previousRate = matched?.costPrice;
        }
        next.uncertain = !next.productName.trim() || next.quantity <= 0 || next.unitRate <= 0;
        return next;
      }),
    );
  };

  const addEmptyLineItem = () => {
    setLineItems((prev) => [
      ...prev,
      {
        productName: '',
        quantity: 1,
        unitRate: 0,
        lineTotal: 0,
        uncertain: true,
      },
    ]);
  };

  const removeLineItem = (idx: number) => {
    setLineItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSavePurchase = (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = lineItems.filter((li) => li.productName.trim() && li.quantity > 0);
    if (validItems.length === 0) {
      setScanError('Please include at least one valid line item with product name and quantity.');
      return;
    }

    savePurchase({
      supplierName: supplierName.trim() || 'Wholesale Supplier',
      invoiceNumber: invoiceNumber.trim() || `INV-${Math.floor(1000 + Math.random() * 9000)}`,
      date: invoiceDate || getTodayISO(),
      items: validItems,
      source: 'receipt_scan',
      updateStock: updateStockOnSave,
      updateCostPrices: updateCostOnSave,
    });

    setHasExtracted(false);
    setPreparedFile(null);
    setLineItems([]);
    setSupplierName('');
    setInvoiceNumber('');
    setWarnings([]);
  };

  return (
    <div className="space-y-6">
      {/* Upload & Sample Strip */}
      <section className="rounded-xl border border-[#E1E7F0] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
                Upload supplier invoice or receipt
              </h2>
              <AIBadge label="AI" />
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Supports JPG, PNG, WEBP images and PDF invoices. Extracted totals and price hikes are editable before saving.
            </p>
          </div>
          <button
            type="button"
            onClick={handleUseSampleInvoice}
            disabled={isScanning}
            className="inline-flex items-center gap-2 rounded-lg border border-[#0E9F92]/40 bg-[#0E9F92]/10 px-4 py-2 text-xs font-semibold text-[#0E9F92] hover:bg-[#0E9F92]/15 disabled:opacity-50 dark:text-teal-300 whitespace-nowrap self-start sm:self-center"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Use sample invoice</span>
          </button>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) void handleFileSelected(dropped);
          }}
          className={`mt-4 flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
            isDragging
              ? 'border-[#0E9F92] bg-[#0E9F92]/5'
              : 'border-[#E1E7F0] bg-[#F4F7FB]/60 dark:border-slate-700 dark:bg-slate-950/60'
          }`}
        >
          <Upload className="h-7 w-7 text-slate-400" />
          <p className="mt-2.5 text-sm font-semibold text-[#0B1F3A] dark:text-white">
            Drag and drop supplier invoice here, or browse files
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            PNG, JPG, WEBP, or PDF up to 10 MB
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf,application/pdf"
            className="sr-only"
            onChange={(e) => {
              const chosen = e.target.files?.[0];
              if (chosen) void handleFileSelected(chosen);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isScanning}
            className="mt-4 rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132d52] disabled:opacity-50 dark:bg-[#0E9F92] dark:hover:bg-[#0c8b80]"
          >
            Select image or PDF
          </button>
        </div>
      </section>

      {/* Error State */}
      {scanError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-[#C93C3C] dark:border-red-900 dark:bg-red-950/40 dark:text-red-300 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{scanError}</span>
          </div>
          {preparedFile && (
            <button
              type="button"
              onClick={() => void runExtraction(preparedFile)}
              className="inline-flex items-center gap-1.5 self-start rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#C93C3C] dark:border-red-800 dark:bg-slate-900"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry scan</span>
            </button>
          )}
        </div>
      )}

      {/* Preview + Editable Extraction Workspace */}
      {(preparedFile || isScanning || hasExtracted) && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Document Preview */}
          <div className="rounded-xl border border-[#E1E7F0] bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-[#E1E7F0] pb-3 dark:border-slate-800">
              <p className="truncate text-xs font-semibold text-[#0B1F3A] dark:text-white">
                {preparedFile?.fileName ?? 'Invoice preview'}
              </p>
              {preparedFile && (
                <button
                  type="button"
                  onClick={() => void runExtraction(preparedFile)}
                  disabled={isScanning}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E9F92] hover:underline disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${isScanning ? 'animate-spin' : ''}`} />
                  <span>Re-scan</span>
                </button>
              )}
            </div>
            {preparedFile?.previewDataUrl && (
              <div className="mt-3 overflow-hidden rounded-lg border border-[#E1E7F0] bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
                <img
                  src={preparedFile.previewDataUrl}
                  alt="Uploaded supplier invoice preview"
                  referrerPolicy="no-referrer"
                  className="max-h-[540px] w-full object-contain"
                />
              </div>
            )}
          </div>

          {/* Extraction Form */}
          <div className="rounded-xl border border-[#E1E7F0] bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
            {isScanning ? (
              <div className="space-y-4 py-8" aria-busy="true">
                <div className="flex items-center gap-3">
                  <RefreshCw className="h-5 w-5 animate-spin text-[#6D5BD0]" />
                  <div>
                    <p className="text-sm font-bold text-[#0B1F3A] dark:text-white">
                      Reading invoice with Gemini multimodal AI...
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Extracting supplier metadata, quantities, and wholesale unit rates.
                    </p>
                  </div>
                </div>
                <div className="animate-pulse space-y-3 pt-4">
                  <div className="h-9 rounded-lg bg-slate-100 dark:bg-slate-800" />
                  <div className="h-28 rounded-lg bg-slate-100 dark:bg-slate-800" />
                </div>
              </div>
            ) : (
              <form onSubmit={handleSavePurchase} className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E1E7F0] pb-3 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-[#0B1F3A] dark:text-white">
                      Extracted purchase details
                    </h3>
                    <AIBadge label="AI" />
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Review &amp; edit before posting
                  </span>
                </div>

                {warnings.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-[#C97619] dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                    <p className="font-semibold">OCR notes:</p>
                    <ul className="mt-1 list-disc pl-4 space-y-0.5">
                      {warnings.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid gap-3.5 sm:grid-cols-3">
                  <div>
                    <label htmlFor="rc-supplier" className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Supplier name {!supplierName.trim() && <span className="text-[#C97619]">(Missing)</span>}
                    </label>
                    <input
                      id="rc-supplier"
                      type="text"
                      value={supplierName}
                      onChange={(e) => setSupplierName(e.target.value)}
                      className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm text-[#0B1F3A] dark:bg-slate-950 dark:text-white ${
                        !supplierName.trim()
                          ? 'border-[#C97619] bg-amber-50/40 dark:border-amber-700'
                          : 'border-[#E1E7F0] bg-white dark:border-slate-700'
                      }`}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="rc-inv-no" className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Invoice number
                    </label>
                    <input
                      id="rc-inv-no"
                      type="text"
                      value={invoiceNumber}
                      onChange={(e) => setInvoiceNumber(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 font-mono text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="rc-date" className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Invoice date
                    </label>
                    <input
                      id="rc-date"
                      type="date"
                      value={invoiceDate}
                      onChange={(e) => setInvoiceDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                </div>

                {/* Line Items */}
                <div>
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Line items
                    </h4>
                    <button
                      type="button"
                      onClick={addEmptyLineItem}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E9F92] hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add item</span>
                    </button>
                  </div>

                  <datalist id="shop-product-catalog">
                    {products.map((p) => (
                      <option key={p.id} value={p.name} />
                    ))}
                  </datalist>

                  <div className="mt-2 space-y-2.5">
                    {lineItems.map((item, idx) => {
                      const prevCost = item.previousRate;
                      const priceDelta =
                        prevCost !== undefined && item.unitRate > 0
                          ? item.unitRate - prevCost
                          : 0;

                      return (
                        <div
                          key={idx}
                          className={`rounded-lg border p-3 ${
                            item.uncertain
                              ? 'border-amber-300 bg-amber-50/40 dark:border-amber-800 dark:bg-amber-950/20'
                              : 'border-[#E1E7F0] bg-[#F4F7FB]/50 dark:border-slate-800 dark:bg-slate-950/60'
                          }`}
                        >
                          <div className="grid gap-2.5 sm:grid-cols-12 sm:items-end">
                            <div className="sm:col-span-5">
                              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                Product name
                              </label>
                              <input
                                type="text"
                                list="shop-product-catalog"
                                value={item.productName}
                                onChange={(e) => updateLineItem(idx, { productName: e.target.value })}
                                className="mt-1 w-full rounded-md border border-[#E1E7F0] bg-white px-2.5 py-1.5 text-xs text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                                required
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                Qty
                              </label>
                              <input
                                type="number"
                                min={1}
                                value={item.quantity}
                                onChange={(e) =>
                                  updateLineItem(idx, { quantity: Math.max(0, Number(e.target.value) || 0) })
                                }
                                className="mt-1 w-full rounded-md border border-[#E1E7F0] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                                required
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                Rate (৳)
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={item.unitRate}
                                onChange={(e) =>
                                  updateLineItem(idx, { unitRate: Math.max(0, Number(e.target.value) || 0) })
                                }
                                className="mt-1 w-full rounded-md border border-[#E1E7F0] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                                required
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                Line total
                              </span>
                              <p className="mt-1.5 font-mono text-xs font-bold text-[#0B1F3A] dark:text-white tabular-nums">
                                {formatBDT(item.lineTotal)}
                              </p>
                            </div>
                            <div className="sm:col-span-1 flex justify-end">
                              <button
                                type="button"
                                onClick={() => removeLineItem(idx)}
                                className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-[#C93C3C] dark:hover:bg-red-950/40"
                                aria-label="Remove line item"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>

                          {/* Price Hike / Uncertainty Feedback */}
                          <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px]">
                            {priceDelta > 0 && prevCost !== undefined && (
                              <span className="inline-flex items-center gap-1 font-semibold text-[#C97619] dark:text-amber-400">
                                <AlertTriangle className="h-3 w-3" />
                                Price increased +{formatBDT(priceDelta)} vs previous cost ({formatBDT(prevCost)})
                              </span>
                            )}
                            {priceDelta < 0 && prevCost !== undefined && (
                              <span className="inline-flex items-center gap-1 font-semibold text-[#13804F] dark:text-emerald-400">
                                <CheckCircle2 className="h-3 w-3" />
                                Rate lower by {formatBDT(Math.abs(priceDelta))} vs {formatBDT(prevCost)}
                              </span>
                            )}
                            {item.uncertain && (
                              <span className="font-semibold text-[#C97619]">
                                Uncertain or incomplete field — please verify
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Accounting Controls */}
                <div className="space-y-2 rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950">
                  <label className="flex items-center gap-2 font-medium text-[#0B1F3A] dark:text-white">
                    <input
                      type="checkbox"
                      checked={updateStockOnSave}
                      onChange={(e) => setUpdateStockOnSave(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#0E9F92]"
                    />
                    <span>Add received quantities to inventory stock levels</span>
                  </label>
                  <label className="flex items-center gap-2 font-medium text-[#0B1F3A] dark:text-white">
                    <input
                      type="checkbox"
                      checked={updateCostOnSave}
                      onChange={(e) => setUpdateCostOnSave(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#0E9F92]"
                    />
                    <span>Update product cost prices to match new invoice rates</span>
                  </label>
                  <p className="pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Accounting rule: Saved as an inventory purchase (cash outflow / stock asset). COGS is recorded when items sell so profit is never double-counted.
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-[#E1E7F0] pt-4 dark:border-slate-800">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Calculated grand total</p>
                    <p className="font-mono text-xl font-extrabold text-[#0B1F3A] dark:text-white tabular-nums">
                      {formatBDT(computedGrandTotal)}
                    </p>
                  </div>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#0E9F92] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0c8b80]"
                  >
                    Save purchase
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Recent Purchase Records */}
      <section className="rounded-xl border border-[#E1E7F0] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
          Saved purchase records
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#E1E7F0] text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4">Date</th>
                <th className="py-2.5 px-4">Invoice #</th>
                <th className="py-2.5 px-4">Supplier</th>
                <th className="py-2.5 px-4">Items</th>
                <th className="py-2.5 pl-4 text-right">Total cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1E7F0] dark:divide-slate-800">
              {purchases.slice(0, 8).map((po) => (
                <tr key={po.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300">
                    {formatFullDate(po.date)}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-[#0B1F3A] dark:text-white">
                    {po.invoiceNumber}
                  </td>
                  <td className="py-3 px-4 font-medium text-[#0B1F3A] dark:text-white">
                    {po.supplierName}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                    {po.items.map((i) => `${i.productName} (×${i.quantity})`).join(', ')}
                  </td>
                  <td className="py-3 pl-4 text-right font-mono font-semibold tabular-nums text-[#0B1F3A] dark:text-white">
                    {formatBDT(po.grandTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
