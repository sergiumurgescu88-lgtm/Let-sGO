import { Suspense, lazy, useEffect, useState } from 'react';
import { MotionConfig, motion } from 'framer-motion';
import {
  FilePlus2,
  Filter,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Sun,
} from 'lucide-react';
import G4AiAssistant from './G4AiAssistant';
import LoginGate from './LoginGate';
import MoreDrawer from './MoreDrawer';
import TabSkeleton from './TabSkeleton';
import { PRIMARY_NAV_TABS, getTabDefinition } from './navigationConfig';

// Lazy-load unvisited tabs for fast mobile initial load
const Plan90Dashboard = lazy(() => import('./Plan90Dashboard'));
const G4PlanDashboard = lazy(() => import('./G4PlanDashboard'));
const G4PlanAdmin = lazy(() => import('./G4PlanAdmin'));
const HermesRiskWidget = lazy(() => import('./HermesRiskWidget'));
const TradingCategoryTab = lazy(() => import('./tabs/TradingCategoryTab'));
const AnalysisCategoryTab = lazy(() => import('./tabs/AnalysisCategoryTab'));
const CommercialCategoryTab = lazy(() => import('./tabs/CommercialCategoryTab'));
const TradingChatTab = lazy(() => import('./tabs/TradingChatTab'));

const THEME_STORAGE_KEY = 'g4_amx_theme';
const SESSION_UNLOCK_KEY = 'g4_amx_session_unlocked';

const TAB_SPRING = {
  type: 'spring',
  stiffness: 420,
  damping: 34,
  mass: 0.75,
};

function getInitialTheme() {
  if (typeof window === 'undefined') return false;
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // Ignore storage availability errors
  }
  return document.documentElement.classList.contains('dark');
}

function getInitialAuth() {
  if (typeof window === 'undefined') return false;
  try {
    return sessionStorage.getItem(SESSION_UNLOCK_KEY) === 'true';
  } catch {
    return false;
  }
}

const TRADING_TAB_IDS = new Set(['trading', 'signals', 'copy-trading', 'whale-radar']);
const ANALYSIS_TAB_IDS = new Set([
  'analytics',
  'ai-analysis',
  'ai-insights',
  'risk-lab',
  'backtester',
  'saved-configs',
]);
const COMMERCIAL_TAB_IDS = new Set([
  'live-stream',
  'billing',
  'courses',
  'indicators',
  'merch-store',
  'settings',
  'profile',
]);

export default function AppLayout() {
  const [isAuthenticated, setIsAuthenticated] = useState(getInitialAuth);
  const [activeTab, setActiveTab] = useState('prezentare');
  const [strategicMode, setStrategicMode] = useState('view');
  const [openNewReportSignal, setOpenNewReportSignal] = useState(0);
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [filterOpen, setFilterOpen] = useState(false);
  const [moreDrawerOpen, setMoreDrawerOpen] = useState(false);
  const [isDark, setIsDark] = useState(getInitialTheme);

  const activeDef = getTabDefinition(activeTab);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage quota/availability errors
    }
  }, [isDark]);

  const handleSelectTab = (tabId) => {
    setActiveTab(tabId);
    setFilterOpen(false);
  };

  const handleAuthenticated = () => {
    setIsAuthenticated(true);
    try {
      sessionStorage.setItem(SESSION_UNLOCK_KEY, 'true');
    } catch {
      // Ignore storage quota/availability errors
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    try {
      sessionStorage.removeItem(SESSION_UNLOCK_KEY);
    } catch {
      // Ignore storage quota/availability errors
    }
  };

  if (!isAuthenticated) {
    return (
      <LoginGate
        onAuthenticated={handleAuthenticated}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
      />
    );
  }

  const renderTabContent = () => {
    if (activeTab === 'strategic') {
      return (
        <div>
          <div className="mx-auto flex max-w-7xl justify-end px-4 pt-4 md:px-8 md:pt-6">
            <div
              role="tablist"
              aria-label="Mod afișare Plan G4"
              className="inline-flex w-full items-center gap-1 rounded-xl border border-slate-200/80 bg-white/80 p-1 backdrop-blur-md sm:w-auto dark:border-slate-800 dark:bg-slate-900/80"
            >
              <button
                type="button"
                role="tab"
                aria-selected={strategicMode === 'view'}
                onClick={() => setStrategicMode('view')}
                className={`min-h-[44px] flex-1 cursor-pointer whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors sm:flex-initial ${
                  strategicMode === 'view'
                    ? 'bg-slate-900 text-white dark:bg-blue-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Plan Strategic
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={strategicMode === 'admin'}
                onClick={() => setStrategicMode('admin')}
                className={`min-h-[44px] flex-1 cursor-pointer whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors sm:flex-initial ${
                  strategicMode === 'admin'
                    ? 'bg-slate-900 text-white dark:bg-blue-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Admin Panel
              </button>
            </div>
          </div>
          {strategicMode === 'admin' ? (
            <G4PlanAdmin key={`admin-${refreshSignal}`} />
          ) : (
            <G4PlanDashboard key={`plan-${refreshSignal}`} externalIsDark={isDark} />
          )}
        </div>
      );
    }

    if (activeTab === 'hermes') {
      return (
        <div className="mx-auto max-w-4xl p-4 pb-28 md:p-8">
          <HermesRiskWidget key={`hermes-${refreshSignal}`} />
        </div>
      );
    }

    if (activeTab === 'trading-chat') {
      return <TradingChatTab />;
    }

    if (TRADING_TAB_IDS.has(activeTab)) {
      return (
        <TradingCategoryTab
          tabId={activeTab}
          filterOpen={filterOpen}
          refreshSignal={refreshSignal}
          isDark={isDark}
        />
      );
    }

    if (ANALYSIS_TAB_IDS.has(activeTab)) {
      return <AnalysisCategoryTab tabId={activeTab} />;
    }

    if (COMMERCIAL_TAB_IDS.has(activeTab)) {
      return (
        <CommercialCategoryTab
          tabId={activeTab}
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
          onNavigate={handleSelectTab}
        />
      );
    }

    // Existing AMX Team core tabs: prezentare, etape, raportare, audit
    return (
      <Plan90Dashboard
        externalTab={activeTab}
        onTabChange={handleSelectTab}
        externalIsDark={isDark}
        hideHeader
        openNewReportSignal={openNewReportSignal}
      />
    );
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="g4-ambient-canvas flex min-h-screen flex-col overflow-x-clip bg-gray-50 text-slate-900 transition-colors duration-300 dark:bg-slate-950 dark:text-slate-100">
        {/* Sticky Minimalist Header — Mobile shows active tab title + contextual icons + More hamburger */}
        <header className="sticky top-0 z-30 border-b border-white/20 bg-white/90 shadow-sm shadow-slate-900/5 ring-1 ring-slate-900/5 backdrop-blur-xl transition-colors duration-300 dark:border-slate-800 dark:bg-slate-900/90 dark:ring-white/5">
          <div className="mx-auto flex min-h-[64px] max-w-7xl items-center justify-between gap-2 px-3 py-2 md:min-h-[68px] md:gap-4 md:px-8">
            {/* Left: Active Tab Title on mobile, Brand on md+ */}
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => handleSelectTab('prezentare')}
                className="hidden min-h-[44px] shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap font-display text-lg font-bold tracking-tight text-slate-900 transition-opacity hover:opacity-80 md:inline-flex dark:text-slate-100"
              >
                <span>G4 Markets</span>
                <span className="hidden rounded-lg border border-slate-200/80 bg-slate-100/80 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 lg:inline-flex dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-slate-300">
                  90z
                </span>
              </button>

              <div className="min-w-0 md:hidden">
                <h1 className="truncate font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {activeDef.label}
                </h1>
              </div>
            </div>

            {/* Desktop Primary Navigation (5 main tabs) */}
            <nav
              aria-label="Navigare principală desktop"
              className="hidden items-center gap-1 rounded-2xl border border-slate-200/70 bg-slate-100/70 p-1 backdrop-blur-md md:flex dark:border-slate-800/80 dark:bg-slate-950/60"
            >
              {PRIMARY_NAV_TABS.map(({ id, label, Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelectTab(id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative inline-flex h-11 min-h-[44px] shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-3.5 text-sm transition-colors duration-200 lg:px-4 ${
                      isActive
                        ? 'font-semibold text-blue-700 dark:text-blue-300'
                        : 'font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="desktop-active-tab"
                        transition={TAB_SPRING}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-xl bg-white shadow-md shadow-blue-500/10 ring-1 ring-slate-900/5 dark:bg-slate-800/95 dark:shadow-blue-500/15 dark:ring-white/10"
                      />
                    )}
                    <Icon
                      className={`relative z-10 h-4 w-4 shrink-0 transition-colors ${
                        isActive
                          ? 'text-blue-600 dark:text-blue-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                      strokeWidth={isActive ? 2.25 : 1.75}
                      aria-hidden="true"
                    />
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Right Contextual Controls — All min 44x44px Apple HIG targets */}
            <div className="flex shrink-0 items-center gap-1.5">
              {activeDef.hasRefresh && (
                <button
                  type="button"
                  onClick={() => setRefreshSignal((prev) => prev + 1)}
                  aria-label="Reîmprospătează"
                  title="Reîmprospătează"
                  className="inline-flex h-11 min-h-[44px] w-11 min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-slate-200/80 bg-white/80 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700/80"
                >
                  <RefreshCw className="h-4.5 w-4.5" aria-hidden="true" />
                </button>
              )}

              {activeDef.hasFilter && (
                <button
                  type="button"
                  onClick={() => setFilterOpen((prev) => !prev)}
                  aria-pressed={filterOpen}
                  aria-label="Filtre"
                  title="Filtre"
                  className={`inline-flex h-11 min-h-[44px] w-11 min-w-[44px] cursor-pointer items-center justify-center rounded-xl border transition-colors ${
                    filterOpen
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200/80 bg-white/80 text-slate-700 hover:bg-slate-100 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700/80'
                  }`}
                >
                  <Filter className="h-4.5 w-4.5" aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                role="switch"
                aria-checked={isDark}
                aria-label={isDark ? 'Comută la tema Light' : 'Comută la tema Dark'}
                onClick={() => setIsDark((prev) => !prev)}
                className="hidden h-11 min-h-[44px] w-11 min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-slate-200/80 bg-white/80 text-slate-700 transition-colors hover:bg-slate-100 sm:inline-flex dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-amber-400 dark:hover:bg-slate-700/80"
              >
                {isDark ? (
                  <Sun className="h-5 w-5 text-amber-400" aria-hidden="true" />
                ) : (
                  <Moon className="h-5 w-5 text-slate-700" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={handleLogout}
                aria-label="Deconectare"
                title="Deconectare"
                className="hidden h-11 min-h-[44px] w-11 min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-slate-200/80 bg-white/80 text-slate-700 transition-colors hover:bg-slate-100 lg:inline-flex dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700/80"
              >
                <LogOut className="h-4.5 w-4.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => {
                  handleSelectTab('raportare');
                  setOpenNewReportSignal((prev) => prev + 1);
                }}
                className="hidden h-11 min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-slate-900 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 xl:inline-flex dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <FilePlus2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Raport nou</span>
              </button>

              {/* Top-Right Hamburger "More" Button (opens drawer with all remaining tabs) */}
              <button
                type="button"
                onClick={() => setMoreDrawerOpen(true)}
                aria-label="Mai multe tab-uri"
                title="More"
                className="inline-flex h-11 min-h-[44px] w-11 min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-slate-200/80 bg-white/90 text-slate-900 shadow-xs transition-colors hover:bg-slate-100 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>

        {/* Main Lazy-Loaded Content Area with Skeleton Loaders */}
        <main className="flex-1 min-w-0">
          <Suspense fallback={<TabSkeleton variant={activeDef.skeleton} />}>
            {renderTabContent()}
          </Suspense>
        </main>

        {/* Mobile Bottom Navigation Bar — Fixed EXACTLY 5 Primary Icons */}
        <nav
          aria-label="Navigare principală mobilă"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-white/20 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-900/5 backdrop-blur-xl transition-colors duration-300 md:hidden dark:border-slate-800 dark:bg-slate-900/95 dark:shadow-[0_-8px_30px_rgba(0,0,0,0.35)] dark:ring-white/5"
        >
          <div className="grid grid-cols-5 px-1 py-1">
            {PRIMARY_NAV_TABS.map(({ id, shortLabel, label, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectTab(id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative flex h-14 min-h-[48px] min-w-[44px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl px-0.5 transition-colors duration-200 ${
                    isActive
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-slate-500 active:scale-95 dark:text-slate-400'
                  }`}
                >
                  {isActive && (
                    <>
                      <motion.span
                        layoutId="mobile-active-tab-line"
                        transition={TAB_SPRING}
                        aria-hidden="true"
                        className="absolute -top-1 h-0.5 w-8 rounded-full bg-blue-600 dark:bg-blue-400"
                      />
                      <motion.span
                        layoutId="mobile-active-tab-bg"
                        transition={TAB_SPRING}
                        aria-hidden="true"
                        className="absolute inset-0.5 rounded-xl bg-blue-500/10 ring-1 ring-blue-500/15 dark:bg-blue-400/12 dark:ring-blue-400/20"
                      />
                    </>
                  )}
                  <Icon
                    className={`relative z-10 h-5 w-5 shrink-0 ${
                      isActive ? 'text-blue-600 dark:text-blue-400' : ''
                    }`}
                    strokeWidth={isActive ? 2.25 : 1.75}
                    aria-hidden="true"
                  />
                  <span
                    className={`relative z-10 truncate text-[11px] leading-none ${
                      isActive ? 'font-semibold' : 'font-medium'
                    }`}
                  >
                    {shortLabel || label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* "More" Drawer containing the remaining 13+ tabs as icon+label grid */}
        <MoreDrawer
          open={moreDrawerOpen}
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          onClose={() => setMoreDrawerOpen(false)}
        />

        {/* Floating AI Assistant — hidden on full-screen chat/trading tabs to avoid overlapping sticky bars */}
        {activeTab !== 'trading-chat' && !TRADING_TAB_IDS.has(activeTab) && (
          <G4AiAssistant activeTab={activeTab} />
        )}
      </div>
    </MotionConfig>
  );
}
