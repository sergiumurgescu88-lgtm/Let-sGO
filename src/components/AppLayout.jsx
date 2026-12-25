import { useEffect, useState } from 'react';
import { MotionConfig, motion } from 'framer-motion';
import {
  Calendar,
  FilePlus2,
  FileText,
  LayoutDashboard,
  LogOut,
  Moon,
  ShieldAlert,
  Sun,
  Target,
} from 'lucide-react';
import Plan90Dashboard from './Plan90Dashboard';
import G4PlanDashboard from './G4PlanDashboard';
import G4PlanAdmin from './G4PlanAdmin';
import G4AiAssistant from './G4AiAssistant';
import LoginGate from './LoginGate';

const THEME_STORAGE_KEY = 'g4_amx_theme';
const SESSION_UNLOCK_KEY = 'g4_amx_session_unlocked';

/**
 * Configurația unificată de navigare Mobile-First (90%):
 * - Prezentare -> Plan90Dashboard (grafice Recharts, cronologie, matrice 90z)
 * - Etape      -> Tabel interactiv cu slider zile parcurse
 * - Raportare  -> DailyReportModule (formular 4 câmpuri + istoric + email)
 * - Audit      -> AuditJournal (7 cols) + HermesRiskWidget (5 cols) pe desktop
 */
const NAV_TABS = [
  { id: 'prezentare', label: 'Prezentare', Icon: LayoutDashboard },
  { id: 'strategic', label: 'Plan G4', Icon: Target },
  { id: 'etape', label: 'Etape', Icon: Calendar },
  { id: 'raportare', label: 'Raportare', Icon: FileText },
  { id: 'audit', label: 'Audit', Icon: ShieldAlert },
];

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

export default function AppLayout() {
  const [isAuthenticated, setIsAuthenticated] = useState(getInitialAuth);
  const [activeTab, setActiveTab] = useState('prezentare');
  const [strategicMode, setStrategicMode] = useState('view');
  const [openNewReportSignal, setOpenNewReportSignal] = useState(0);
  const [isDark, setIsDark] = useState(getInitialTheme);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage quota/availability errors
    }
  }, [isDark]);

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

  return (
    <MotionConfig reducedMotion="user">
      <div className="g4-ambient-canvas flex min-h-screen flex-col bg-gray-50 text-slate-900 transition-colors duration-300 dark:bg-slate-950 dark:text-slate-100">
        {/* Sticky Minimalist Header — Compact on mobile, full tabbed navigation on md/lg */}
        <header className="sticky top-0 z-30 border-b border-white/20 bg-white/80 shadow-sm shadow-slate-900/5 ring-1 ring-slate-900/5 backdrop-blur-xl transition-colors duration-300 dark:border-slate-800 dark:bg-slate-900/80 dark:ring-white/5">
          <div className="mx-auto flex min-h-[68px] max-w-7xl items-center justify-between gap-4 px-4 py-2 md:px-8">
            <button
              type="button"
              onClick={() => setActiveTab('prezentare')}
              className="inline-flex min-h-[48px] shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap font-display text-lg font-bold tracking-tight text-slate-900 transition-opacity hover:opacity-80 dark:text-slate-100"
            >
              <span>AMX Team</span>
              <span className="hidden rounded-lg border border-slate-200/80 bg-slate-100/80 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 lg:inline-flex dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-slate-300">
                G4 · 90z
              </span>
            </button>

            {/* Desktop Tab Navigation with fluid layoutId indicator */}
            <nav
              aria-label="Navigare principală desktop"
              className="hidden items-center gap-1 rounded-2xl border border-slate-200/70 bg-slate-100/70 p-1.5 backdrop-blur-md md:flex dark:border-slate-800/80 dark:bg-slate-950/60"
            >
              {NAV_TABS.map(({ id, label, Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative inline-flex h-11 min-h-[44px] shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm transition-colors duration-200 lg:px-5 ${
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

            {/* Theme Switch & Primary Action */}
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={isDark}
                aria-label={isDark ? 'Comută la tema Light' : 'Comută la tema Dark'}
                onClick={() => setIsDark((prev) => !prev)}
                className="inline-flex h-12 min-h-[48px] w-12 min-w-[48px] cursor-pointer items-center justify-center rounded-xl border border-slate-200/80 bg-white/80 text-slate-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-100 hover:shadow-md dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-amber-400 dark:hover:bg-slate-700/80"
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
                aria-label="Blochează și revino la pagina de login"
                title="Deconectare"
                className="inline-flex h-12 min-h-[48px] w-12 min-w-[48px] cursor-pointer items-center justify-center rounded-xl border border-slate-200/80 bg-white/80 text-slate-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-100 hover:shadow-md dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700/80"
              >
                <LogOut className="h-4.5 w-4.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setOpenNewReportSignal((prev) => prev + 1)}
                className="inline-flex h-12 min-h-[48px] shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white shadow-lg shadow-slate-900/15 transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-800 hover:shadow-xl dark:bg-blue-600 dark:shadow-blue-500/20 dark:hover:bg-blue-500"
              >
                <FilePlus2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Raport nou</span>
                <span className="sm:hidden">Raport</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Area — p-4 on mobile, md:p-8 on desktop inside Plan90Dashboard / G4PlanDashboard */}
        <div className="flex-1">
          {activeTab === 'strategic' ? (
            <div>
              <div className="mx-auto flex max-w-7xl justify-end px-4 pt-4 md:px-8 md:pt-6">
                <div
                  role="tablist"
                  aria-label="Mod afișare Plan G4"
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200/80 bg-white/80 p-1 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={strategicMode === 'view'}
                    onClick={() => setStrategicMode('view')}
                    className={`min-h-[34px] cursor-pointer whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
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
                    className={`min-h-[34px] cursor-pointer whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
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
                <G4PlanAdmin />
              ) : (
                <G4PlanDashboard externalIsDark={isDark} />
              )}
            </div>
          ) : (
            <Plan90Dashboard
              externalTab={activeTab}
              onTabChange={setActiveTab}
              externalIsDark={isDark}
              hideHeader
              openNewReportSignal={openNewReportSignal}
            />
          )}
        </div>

        {/* Mobile Bottom Navigation Bar — Fixed Glass with animated layoutId indicator */}
        <nav
          aria-label="Navigare principală mobilă"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-white/20 bg-white/80 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_rgba(15,23,42,0.08)] ring-1 ring-slate-900/5 backdrop-blur-xl transition-colors duration-300 md:hidden dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-[0_-8px_30px_rgba(0,0,0,0.35)] dark:ring-white/5"
        >
          <div className="grid grid-cols-5 px-1.5 py-1.5">
            {NAV_TABS.map(({ id, label, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative flex h-14 min-h-[48px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl px-1 transition-colors duration-200 ${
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
                        className="absolute -top-1.5 h-0.5 w-8 rounded-full bg-blue-600 dark:bg-blue-400"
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
                    className={`relative z-10 text-[11px] leading-none ${
                      isActive ? 'font-semibold' : 'font-medium'
                    }`}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Floating AI Assistant — positioned above mobile bottom nav bar */}
        <G4AiAssistant activeTab={activeTab} />
      </div>
    </MotionConfig>
  );
}
