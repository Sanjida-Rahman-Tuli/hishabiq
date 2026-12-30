import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  Moon,
  Package,
  ReceiptText,
  Settings,
  Sun,
  TrendingUp,
  X,
} from 'lucide-react';
import type { AppRoute } from '../../types/business';
import { useBusiness } from '../../store/businessStore';

interface NavItem {
  id: AppRoute;
  label: string;
  shortLabel: string;
  group: 'Analytics' | 'Operations' | 'AI Tools' | 'Account';
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', shortLabel: 'Overview', group: 'Analytics', icon: LayoutDashboard },
  { id: 'sales', label: 'Sales & Profit', shortLabel: 'Sales', group: 'Analytics', icon: BarChart3 },
  { id: 'inventory', label: 'Inventory', shortLabel: 'Inventory', group: 'Operations', icon: Package },
  { id: 'forecast', label: 'Forecast', shortLabel: 'Forecast', group: 'Operations', icon: TrendingUp },
  { id: 'receipt', label: 'Receipt Scanner', shortLabel: 'Receipts', group: 'AI Tools', icon: ReceiptText },
  { id: 'voice', label: 'Voice Accountant', shortLabel: 'Voice', group: 'AI Tools', icon: Mic },
  { id: 'chat', label: 'Ask HishabIQ', shortLabel: 'Ask AI', group: 'AI Tools', icon: MessageSquare },
  { id: 'alerts', label: 'Alerts & Notifications', shortLabel: 'Alerts', group: 'Account', icon: Bell },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', group: 'Account', icon: Settings },
];

const NAV_GROUPS: Array<NavItem['group']> = ['Analytics', 'Operations', 'AI Tools', 'Account'];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, route, setRoute, theme, toggleTheme, unreadAlertCount, logout } = useBusiness();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activeNav = NAV_ITEMS.find((item) => item.id === route) ?? NAV_ITEMS[0];

  const handleNav = (id: AppRoute) => {
    setRoute(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-[#0B1F3A] dark:bg-[#07111F] dark:text-slate-100">
      {/* Desktop Deep Navy Sidebar */}
      <aside
        aria-label="Primary navigation"
        className="fixed inset-y-0 left-0 z-30 hidden w-[256px] flex-col border-r border-[#122A4D] bg-[#0B1F3A] text-white lg:flex"
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <button
            type="button"
            onClick={() => handleNav('overview')}
            className="flex items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-[#0E9F92] rounded-md"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0E9F92] text-sm font-extrabold text-white shadow-sm">
              H
            </div>
            <span className="text-lg font-extrabold tracking-tight text-white whitespace-nowrap">
              HishabIQ
            </span>
          </button>
        </div>

        <div className="mx-3 mt-4 rounded-xl border border-white/10 bg-white/5 px-3.5 py-3">
          <p className="truncate text-sm font-semibold text-white">
            {user?.shopName ?? 'Tuli Cosmetics & Lifestyle'}
          </p>
          <p className="mt-0.5 truncate text-xs text-slate-300">
            {user?.location ?? 'Dhaka, Bangladesh'}
          </p>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
          {NAV_GROUPS.map((group) => {
            const items = NAV_ITEMS.filter((i) => i.group === group);
            return (
              <div key={group}>
                <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-wide text-slate-400">
                  {group}
                </p>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active = route === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNav(item.id)}
                        aria-current={active ? 'page' : undefined}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#0E9F92] ${
                          active
                            ? 'bg-[#0E9F92] text-white shadow-sm'
                            : 'text-slate-300 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.id === 'alerts' && unreadAlertCount > 0 && (
                          <span
                            className={`ml-2 inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                              active ? 'bg-white text-[#0B1F3A]' : 'bg-[#C93C3C] text-white'
                            }`}
                          >
                            {unreadAlertCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3 space-y-1">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span>{theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}</span>
          </button>
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-col lg:pl-[256px]">
        {/* Top Application Header */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-[#E1E7F0] bg-white/95 px-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 sm:h-16 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setRoute('overview')}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0B1F3A] text-sm font-bold text-white lg:hidden shrink-0"
              aria-label="Go to Overview"
            >
              H
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="hidden text-xs font-medium text-slate-500 dark:text-slate-400 sm:inline truncate max-w-[190px]">
                {user?.shopName ?? 'Tuli Cosmetics & Lifestyle'}
              </span>
              <ChevronRight className="hidden h-3.5 w-3.5 text-slate-400 sm:inline shrink-0" aria-hidden="true" />
              <h1 className="truncate text-base font-bold tracking-tight text-[#0B1F3A] dark:text-white sm:text-lg">
                {activeNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleNav('voice')}
              className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] px-3 py-2 text-xs font-semibold text-[#0B1F3A] hover:border-[#0E9F92] hover:bg-[#0E9F92]/10 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
            >
              <Mic className="h-3.5 w-3.5 text-[#0E9F92]" />
              <span>Voice entry</span>
            </button>

            <button
              type="button"
              onClick={() => handleNav('alerts')}
              aria-label={`Alerts and notifications (${unreadAlertCount} unread)`}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E1E7F0] bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#0E9F92] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Bell className="h-4 w-4" />
              {unreadAlertCount > 0 && (
                <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#C93C3C] px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadAlertCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E1E7F0] bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#0E9F92] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => handleNav('settings')}
              className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-xs font-semibold text-[#0B1F3A] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0E9F92]/15 text-[11px] font-bold text-[#0E9F92]">
                {(user?.name ?? 'T').charAt(0).toUpperCase()}
              </span>
              <span>{user?.name ?? 'Tuli Rahman'}</span>
            </button>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 px-4 py-5 pb-24 sm:px-6 lg:px-8 lg:py-6 lg:pb-8">
          <div className="mx-auto max-w-[1280px]">{children}</div>
        </main>
      </div>

      {/* Mobile Compact Bottom Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-[#E1E7F0] bg-white px-2 dark:border-slate-800 dark:bg-slate-900 lg:hidden"
      >
        {[
          NAV_ITEMS[0], // Overview
          NAV_ITEMS[2], // Inventory
          NAV_ITEMS[5], // Voice
          NAV_ITEMS[6], // Ask AI
        ].map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`flex min-w-[60px] flex-col items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors ${
                active
                  ? 'text-[#0E9F92]'
                  : 'text-slate-600 hover:text-[#0B1F3A] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="whitespace-nowrap">{item.shortLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className={`flex min-w-[60px] flex-col items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium ${
            ['sales', 'forecast', 'receipt', 'alerts', 'settings'].includes(route)
              ? 'text-[#0E9F92]'
              : 'text-slate-600 dark:text-slate-400'
          }`}
          aria-label="Open all navigation pages"
        >
          <Menu className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/50 lg:hidden" role="dialog" aria-modal="true">
          <div className="flex h-full w-72 flex-col bg-[#0B1F3A] text-white shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
              <span className="text-base font-bold">HishabIQ Menu</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="border-b border-white/10 px-4 py-3">
              <p className="text-sm font-semibold">{user?.shopName}</p>
              <p className="text-xs text-slate-300">{user?.mobile}</p>
            </div>
            <div className="flex-1 space-y-1 overflow-y-auto p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active ? 'bg-[#0E9F92] text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'alerts' && unreadAlertCount > 0 && (
                      <span className="rounded-full bg-[#C93C3C] px-2 py-0.5 text-xs font-bold text-white tabular-nums">
                        {unreadAlertCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="border-t border-white/10 p-3">
              <button
                type="button"
                onClick={logout}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
