# HishabIQ — AI Business Decision Intelligence Platform

**Tagline:** *"Don't Just Manage Your Business. Let AI Understand It."*

HishabIQ is an AI-powered business decision assistant built for small retailers and distributors in Bangladesh. It transforms daily sales, expenses, supplier bills, and inventory records into clear financial visibility, demand forecasts, and actionable recommendations in English and Bangla.

---

## Architecture Overview

- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS v4 + Recharts + Lucide Icons
- **Backend Proxy:** Express (`server.ts`) running Vite middleware in development and serving static production assets in `dist/`
- **AI Engine:** Google Gemini (`@google/genai`, `gemini-4-hydrogen`) invoked exclusively server-side via `/api/ai/*` routes (`insights`, `chat`, `receipt`, `voice`)
- **State & Demo Persistence:** Centralized `BusinessProvider` (`src/store/businessStore.tsx`) backed by `localStorage`
- **Calculation Engine:** Centralized financial, inventory, profit-leak, alert, and forecasting utilities (`src/utils/calculations.ts`)
- **PDF & Voice Handling:**
  - `pdfjs-dist` (`src/services/receiptService.ts`) renders uploaded PDF invoices and extracts embedded text before multimodal Gemini extraction
  - Browser Web Speech API (`src/services/voiceService.ts`, `lang: "bn-BD"`) with manual transcript fallback

---

## Setup & Execution

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` (or configure secrets in your hosting environment) and set:
   ```env
   GEMINI_API_KEY="your-gemini-api-key"
   ```

3. **Run development server (port 3000):**
   ```bash
   npm run dev
   ```

4. **Type-check & build for production:**
   ```bash
   npm run lint
   npm run build
   npm start
   ```

---

## Known Limitations (Competition Prototype)

- **Demo Authentication & Persistence:** Login and account creation are local browser demo workflows stored in `localStorage`. No external user database or password hashing backend is connected.
- **Demonstration Dataset:** Preloaded business records for *Tuli Cosmetics & Lifestyle (Dhaka, Bangladesh)* are fictional demonstration data, including sample supplier quotations.
- **Demand Forecasting Model:** Uses a transparent moving-average and Bangladesh weekday/weekend (Fri–Sat) seasonality calculation rather than a trained deep-learning time-series model.
- **Browser Speech Recognition:** Bangla (`bn-BD`) live voice transcription relies on the browser's Web Speech API (supported primarily in Chromium-based browsers); unsupported browsers automatically fall back to manual Bangla/English text input and sample phrase chips.
