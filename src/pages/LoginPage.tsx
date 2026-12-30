import React, { useState } from 'react';
import { ArrowLeft, Info, Store } from 'lucide-react';
import { useBusiness } from '../store/businessStore';

export const LoginPage: React.FC = () => {
  const { setRoute, loginDemoUser, registerDemoAccount, openDemoShopDirectly } = useBusiness();
  const [mode, setMode] = useState<'login' | 'register'>('login');

  // Login fields
  const [loginMobile, setLoginMobile] = useState('01711-004829');
  const [loginPassword, setLoginPassword] = useState('demo1234');

  // Create account fields
  const [name, setName] = useState('');
  const [shopName, setShopName] = useState('');
  const [shopType, setShopType] = useState('Cosmetics & Lifestyle');
  const [regMobile, setRegMobile] = useState('');
  const [regPassword, setRegPassword] = useState('');

  const [error, setError] = useState<string | null>(null);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!loginMobile.trim() || !loginPassword.trim()) {
      setError('Please enter both your mobile number and password.');
      return;
    }
    if (loginPassword.trim().length < 4) {
      setError('Password must be at least 4 characters for demo sign-in.');
      return;
    }
    loginDemoUser(loginMobile.trim());
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !shopName.trim() || !shopType.trim() || !regMobile.trim() || !regPassword.trim()) {
      setError('Please complete all required fields to create your demo workspace.');
      return;
    }
    if (regPassword.trim().length < 4) {
      setError('Please enter a password of at least 4 characters.');
      return;
    }
    registerDemoAccount({
      name,
      shopName,
      shopType,
      mobile: regMobile,
    });
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F4F7FB] px-4 py-10 dark:bg-[#07111F]">
      <div className="mx-auto w-full max-w-md">
        <button
          type="button"
          onClick={() => setRoute('landing')}
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-[#0B1F3A] dark:text-slate-300 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to HishabIQ home</span>
        </button>

        <div className="rounded-xl border border-[#E1E7F0] bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0B1F3A] text-sm font-bold text-white dark:bg-[#0E9F92]">
              H
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#0B1F3A] dark:text-white">
                {mode === 'login' ? 'Sign in to HishabIQ' : 'Create demo shop'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Local browser demo session · No real account server required
              </p>
            </div>
          </div>

          {/* Mode Tabs */}
          <div className="mt-6 grid grid-cols-2 gap-1 rounded-lg bg-[#F4F7FB] p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`rounded-md py-2 text-sm font-semibold transition-colors ${
                mode === 'login'
                  ? 'bg-white text-[#0B1F3A] shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-[#0B1F3A] dark:text-slate-300'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`rounded-md py-2 text-sm font-semibold transition-colors ${
                mode === 'register'
                  ? 'bg-white text-[#0B1F3A] shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-[#0B1F3A] dark:text-slate-300'
              }`}
            >
              Create account
            </button>
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0E9F92]" />
            <span>
              Demo authentication: enter any credentials below to launch a persisted local workspace, or open the preloaded shop immediately.
            </span>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#C93C3C] dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
            >
              {error}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
              <div>
                <label htmlFor="login-mobile" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Mobile number
                </label>
                <input
                  id="login-mobile"
                  type="tel"
                  value={loginMobile}
                  onChange={(e) => setLoginMobile(e.target.value)}
                  placeholder="01711-000000"
                  className="mt-1.5 w-full rounded-lg border border-[#E1E7F0] bg-white px-3.5 py-2.5 text-sm text-[#0B1F3A] focus:border-[#0E9F92] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter any demo password"
                  className="mt-1.5 w-full rounded-lg border border-[#E1E7F0] bg-white px-3.5 py-2.5 text-sm text-[#0B1F3A] focus:border-[#0E9F92] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-[#0B1F3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#132d52] dark:bg-[#0E9F92] dark:hover:bg-[#0c8b80]"
              >
                Sign in to demo workspace
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-3.5">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Your name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Nusrat Jahan"
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3.5 py-2 text-sm text-[#0B1F3A] focus:border-[#0E9F92] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
              </div>

              <div>
                <label htmlFor="reg-shop" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Shop name
                </label>
                <input
                  id="reg-shop"
                  type="text"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="e.g., Mayer Doa Store"
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3.5 py-2 text-sm text-[#0B1F3A] focus:border-[#0E9F92] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
              </div>

              <div>
                <label htmlFor="reg-type" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Shop type
                </label>
                <select
                  id="reg-type"
                  value={shopType}
                  onChange={(e) => setShopType(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3.5 py-2 text-sm text-[#0B1F3A] focus:border-[#0E9F92] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="Cosmetics & Lifestyle">Cosmetics &amp; Lifestyle</option>
                  <option value="Grocery & Convenience Store">Grocery &amp; Convenience Store</option>
                  <option value="Clothing & Fashion">Clothing &amp; Fashion</option>
                  <option value="Bakery & Food Business">Bakery &amp; Food Business</option>
                  <option value="Wholesale & Distribution">Wholesale &amp; Distribution</option>
                </select>
              </div>

              <div>
                <label htmlFor="reg-mobile" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Mobile number
                </label>
                <input
                  id="reg-mobile"
                  type="tel"
                  value={regMobile}
                  onChange={(e) => setRegMobile(e.target.value)}
                  placeholder="01812-000000"
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3.5 py-2 text-sm text-[#0B1F3A] focus:border-[#0E9F92] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Password
                </label>
                <input
                  id="reg-password"
                  type="password"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Minimum 4 characters"
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3.5 py-2 text-sm text-[#0B1F3A] focus:border-[#0E9F92] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-[#0B1F3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#132d52] dark:bg-[#0E9F92] dark:hover:bg-[#0c8b80]"
              >
                Create demo shop account
              </button>
            </form>
          )}

          <div className="mt-6 border-t border-[#E1E7F0] pt-5 dark:border-slate-800">
            <button
              type="button"
              onClick={openDemoShopDirectly}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#0E9F92]/40 bg-[#0E9F92]/10 px-4 py-2.5 text-sm font-semibold text-[#0E9F92] hover:bg-[#0E9F92]/15 dark:text-teal-300"
            >
              <Store className="h-4 w-4" />
              <span>One-click demo: Tuli Cosmetics &amp; Lifestyle</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
