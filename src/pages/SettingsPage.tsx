import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, LogOut, Moon, RotateCcw, Sun } from 'lucide-react';
import { ConfirmDialog } from '../components/shared/BadgesAndDialogs';
import { checkAIHealth } from '../services/geminiService';
import { useBusiness } from '../store/businessStore';

export const SettingsPage: React.FC = () => {
  const {
    user,
    updateShopProfile,
    theme,
    setTheme,
    resetDemoWorkspace,
    logout,
  } = useBusiness();

  const [name, setName] = useState(user?.name ?? '');
  const [shopName, setShopName] = useState(user?.shopName ?? '');
  const [shopType, setShopType] = useState(user?.shopType ?? 'Cosmetics & Lifestyle');
  const [location, setLocation] = useState(user?.location ?? 'Dhaka, Bangladesh');
  const [mobile, setMobile] = useState(user?.mobile ?? '');

  const [aiStatus, setAiStatus] = useState<{ apiKeyConfigured: boolean; model: string } | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    void checkAIHealth()
      .then((res) => setAiStatus({ apiKeyConfigured: res.apiKeyConfigured, model: res.model }))
      .catch(() => setAiStatus({ apiKeyConfigured: false, model: 'gemini-4-hydrogen' }));
  }, []);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !shopName.trim()) return;
    updateShopProfile({
      name: name.trim(),
      shopName: shopName.trim(),
      shopType: shopType.trim(),
      location: location.trim(),
      mobile: mobile.trim(),
    });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Shop Profile */}
      <section className="rounded-xl border border-[#E1E7F0] bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
          Business profile (Demo workspace)
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Updates are saved locally in your browser via localStorage.
        </p>

        <form onSubmit={handleSaveProfile} className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="st-owner" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Owner name
            </label>
            <input
              id="st-owner"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              required
            />
          </div>
          <div>
            <label htmlFor="st-shop" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Shop name
            </label>
            <input
              id="st-shop"
              type="text"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              required
            />
          </div>
          <div>
            <label htmlFor="st-type" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Business type
            </label>
            <input
              id="st-type"
              type="text"
              value={shopType}
              onChange={(e) => setShopType(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="st-loc" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Location
            </label>
            <input
              id="st-loc"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="st-mobile" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Mobile number
            </label>
            <input
              id="st-mobile"
              type="tel"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              className="rounded-lg bg-[#0E9F92] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c8b80]"
            >
              Save profile
            </button>
          </div>
        </form>
      </section>

      {/* Appearance & AI Server Info */}
      <section className="rounded-xl border border-[#E1E7F0] bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-5">
        <div>
          <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
            Appearance
          </h2>
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold ${
                theme === 'light'
                  ? 'border-[#0E9F92] bg-[#0E9F92]/10 text-[#0E9F92]'
                  : 'border-[#E1E7F0] text-slate-600 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <Sun className="h-4 w-4" />
              <span>Light theme</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold ${
                theme === 'dark'
                  ? 'border-[#0E9F92] bg-[#0E9F92]/10 text-[#0E9F92]'
                  : 'border-[#E1E7F0] text-slate-600 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <Moon className="h-4 w-4" />
              <span>Dark theme</span>
            </button>
          </div>
        </div>

        <div className="border-t border-[#E1E7F0] pt-5 dark:border-slate-800">
          <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">
            AI server integration
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            All Gemini requests run securely through the backend proxy using environment variables.
          </p>
          {aiStatus && (
            <div className="mt-3 flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <CheckCircle2
                className={`h-4 w-4 ${aiStatus.apiKeyConfigured ? 'text-[#13804F]' : 'text-[#C97619]'}`}
              />
              <span>
                {aiStatus.apiKeyConfigured
                  ? `Server Gemini API connected (${aiStatus.model})`
                  : 'Server GEMINI_API_KEY not detected in environment secrets'}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Demo Data Management & Session */}
      <section className="rounded-xl border border-[#E1E7F0] bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
          Demo data &amp; session
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Resetting restores the original 60-day dataset for Tuli Cosmetics &amp; Lifestyle (Dhaka, Bangladesh).
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <a
            href="/api/download-source"
            download="hishabiq-source.zip"
            className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132d52] dark:bg-[#0E9F92] dark:hover:bg-[#0c8b80]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download source (.zip)</span>
          </a>

          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-[#E1E7F0] bg-white px-4 py-2 text-xs font-semibold text-[#0B1F3A] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset demo dataset</span>
          </button>

          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-[#C93C3C] hover:bg-red-100 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out of demo</span>
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset demo workspace?"
        description="This will restore all original products, 60 days of sales, ৳72,800 monthly expenses, and clear custom chat or invoice history."
        confirmLabel="Reset data"
        variant="danger"
        onConfirm={() => {
          resetDemoWorkspace();
          setConfirmResetOpen(false);
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
};
