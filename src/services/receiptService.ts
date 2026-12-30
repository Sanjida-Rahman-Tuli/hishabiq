import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { getTodayISO } from '../utils/date';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PreparedReceiptFile {
  fileName: string;
  fileType: 'image' | 'pdf';
  previewDataUrl: string;
  imageBase64: string;
  mimeType: string;
  extractedText?: string;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export async function prepareReceiptFile(file: File): Promise<PreparedReceiptFile> {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  if (!isPdf) {
    if (!file.type.startsWith('image/')) {
      throw new Error('Unsupported file format. Please upload a PNG, JPG, WEBP image or a PDF invoice.');
    }
    const dataUrl = await readFileAsDataUrl(file);
    return {
      fileName: file.name,
      fileType: 'image',
      previewDataUrl: dataUrl,
      imageBase64: dataUrl,
      mimeType: file.type || 'image/png',
    };
  }

  // Handle PDF: extract text + render page 1 to PNG so Gemini multimodal sees scanned or vector PDFs
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  const pageCount = pdf.numPages;

  let extractedText = '';
  const maxTextPages = Math.min(pageCount, 3);
  for (let p = 1; p <= maxTextPages; p++) {
    const page = await pdf.getPage(p);
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ');
    if (pageText.trim()) {
      extractedText += `Page ${p}: ${pageText.trim()}\n`;
    }
  }

  const firstPage = await pdf.getPage(1);
  const viewport = firstPage.getViewport({ scale: 1.8 });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas to render PDF page.');
  }
  await firstPage.render({ canvasContext: ctx, viewport, canvas }).promise;
  const pngDataUrl = canvas.toDataURL('image/png');

  return {
    fileName: file.name,
    fileType: 'pdf',
    previewDataUrl: pngDataUrl,
    imageBase64: pngDataUrl,
    mimeType: 'image/png',
    extractedText: extractedText.trim() || undefined,
  };
}

/**
 * Generates a realistic, high-resolution sample supplier invoice PNG image on canvas
 * for testing Gemini multimodal OCR end-to-end without static hardcoded parsing.
 */
export function generateSampleInvoiceDataUrl(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1040;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Clean paper background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle top accent bar
  ctx.fillStyle = '#0B1F3A';
  ctx.fillRect(0, 0, canvas.width, 18);

  // Supplier Header
  ctx.fillStyle = '#0B1F3A';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('GLOWCRAFT DISTRIBUTORS BD', 56, 86);

  ctx.fillStyle = '#475569';
  ctx.font = '18px sans-serif';
  ctx.fillText('House 18, Chawk Bazaar Wholesale Market, Dhaka-1211', 56, 118);
  ctx.fillText('Phone: +880 1712-908411   |   VAT Reg: 00419284-0102', 56, 144);

  // Invoice badge box
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.strokeRect(580, 56, 264, 102);
  ctx.fillStyle = '#0E9F92';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('WHOLESALE INVOICE', 600, 88);
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('INV NO: GC-2026-1142', 600, 118);
  ctx.font = '17px monospace';
  ctx.fillText(`DATE:   ${getTodayISO()}`, 600, 144);

  // Divider
  ctx.strokeStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(56, 185);
  ctx.lineTo(844, 185);
  ctx.stroke();

  // Bill To
  ctx.fillStyle = '#64748B';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('BILLED TO:', 56, 222);
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Tuli Cosmetics & Lifestyle', 56, 252);
  ctx.fillStyle = '#475569';
  ctx.font = '17px sans-serif';
  ctx.fillText('Road 27, Dhanmondi, Dhaka, Bangladesh', 56, 278);

  // Table header
  const tableTop = 330;
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(56, tableTop, 788, 48);
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('ITEM DESCRIPTION', 74, tableTop + 30);
  ctx.fillText('QTY', 470, tableTop + 30);
  ctx.fillText('RATE (BDT)', 565, tableTop + 30);
  ctx.fillText('TOTAL (BDT)', 715, tableTop + 30);

  const rows = [
    { name: 'Vitamin C Serum 30ml', qty: '15', rate: '625', total: '9,375' },
    { name: 'Sunscreen SPF50', qty: '12', rate: '450', total: '5,400' },
    { name: 'Matte Lipstick – Rose', qty: '10', rate: '305', total: '3,050' },
    { name: 'Face Wash 100ml', qty: '10', rate: '205', total: '2,050' },
  ];

  let y = tableTop + 90;
  rows.forEach((r, idx) => {
    ctx.fillStyle = '#0F172A';
    ctx.font = '19px sans-serif';
    ctx.fillText(`${idx + 1}. ${r.name}`, 74, y);
    ctx.font = '19px monospace';
    ctx.fillText(r.qty, 478, y);
    ctx.fillText(r.rate, 585, y);
    ctx.fillText(r.total, 735, y);

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(56, y + 26);
    ctx.lineTo(844, y + 26);
    ctx.stroke();
    y += 66;
  });

  // Note on price revision
  ctx.fillStyle = '#64748B';
  ctx.font = '15px sans-serif';
  ctx.fillText('Note: Vitamin C Serum & Matte Lipstick wholesale rates revised due to import batch.', 56, y + 32);

  // Totals box
  const totalBoxTop = y + 70;
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(510, totalBoxTop, 334, 128);
  ctx.strokeStyle = '#CBD5E1';
  ctx.strokeRect(510, totalBoxTop, 334, 128);

  ctx.fillStyle = '#475569';
  ctx.font = '17px sans-serif';
  ctx.fillText('Subtotal:', 532, totalBoxTop + 40);
  ctx.font = '17px monospace';
  ctx.fillText('BDT 19,875', 706, totalBoxTop + 40);

  ctx.fillStyle = '#0B1F3A';
  ctx.font = 'bold 21px sans-serif';
  ctx.fillText('GRAND TOTAL:', 532, totalBoxTop + 92);
  ctx.font = 'bold 22px monospace';
  ctx.fillText('BDT 19,875', 698, totalBoxTop + 92);

  // Signature line
  ctx.strokeStyle = '#94A3B8';
  ctx.beginPath();
  ctx.moveTo(56, 950);
  ctx.lineTo(280, 950);
  ctx.stroke();
  ctx.fillStyle = '#64748B';
  ctx.font = '15px sans-serif';
  ctx.fillText('Authorized Supplier Signature', 56, 976);

  return canvas.toDataURL('image/png');
}
