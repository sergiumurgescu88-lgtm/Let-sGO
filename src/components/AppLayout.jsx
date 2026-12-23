import { useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import {
  Calendar,
  FilePlus2,
  FileText,
  LayoutDashboard,
  Moon,
  ShieldAlert,
  Sun,
} from 'lucide-react';
import Plan90Dashboard from './Plan90Dashboard';

const THEME_STORAGE_KEY = 'g4_amx_theme';

/**
 * Configurația unificată de navigare mobile-first:
 * - Prezentare -> Plan90Dashboard (grafice Recharts, cronologie, matrice 90z)
 * - Etape      -> Tabel interactiv cu slider zile parcurse
 * - Raportare  -> DailyReportModule (formular 4 câmpuri + istoric + email)
 * - Audit      -> AuditJournal + HermesRiskWidget (side-by-side pe desktop)
 */
const NAV_TABS = [
  { id: 'prezentare', label: 'Prezentare', Icon: LayoutDashboard },
  { id: 'etape', label: 'Etape', Icon: Calendar },
  { id: 'raportare', label: 'Raportare', Icon: FileText },
  { id: 'audit', label: 'Audit', Icon: ShieldAlert },
];

export default function AppLayout() {
  const [activeTab, setActiveTab] = useState('prezentare');
  const [openNewReportSignal, setOpenNewReportSignal] = useState(0);
  const [isDark, setIsDark] = useState(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.classList.contains('dark');
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage quota/availability errors
    }
  }, [isDark]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="g4-ambient-canvas flex min-h-screen flex-col bg-gray-50 text-slate-900 transition-colors duration-200 dark:bg-slate-900 dark:text-slate-100">
        {/* Top Header: Compact on mobile, full tabbed navigation on md/lg desktop */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/85">
          <div className="mx-auto flex min-h-[64px] max-w-7xl items-center justify-between gap-4 px-4 py-2 md:px-8">
            <button
              type="button"
              onClick={() => setActiveTab('prezentare')}
              className="inline-flex min-h-[48px] items-center font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-100 cursor-pointer"
            >
              AMX Team
            </button>

            {/* Desktop Tab Navigation (hidden on mobile where bottom bar is primary) */}
            <nav
              className="hidden items-center gap-2 md:flex"
              aria-label="Navigare principală desktop"
            >
              {NAV_TABS.map(({ id, label, Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`inline-flex h-12 min-h-[48px] items-center gap-2 rounded-xl px-4 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 text-blue-700 font-semibold dark:bg-blue-950/60 dark:text-blue-400'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'fill-blue-600/20 text-blue-600 dark:fill-blue-400/25 dark:text-blue-400' : ''
                      }`}
                      strokeWidth={isActive ? 2.25 : 1.75}
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Theme Switch & Touch-Friendly Primary Action */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                role="switch"
                aria-checked={isDark}
                aria-label={isDark ? 'Comută la tema Light' : 'Comută la tema Dark'}
                onClick={() => setIsDark((prev) => !prev)}
                className="inline-flex h-12 min-h-[48px] w-12 min-w-[48px] items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 transition-colors hover:bg-slate-200/70 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-300 dark:hover:bg-slate-700 cursor-pointer"
              >
                {isDark ? (
                  <Sun className="h-5 w-5 text-amber-400" aria-hidden="true" />
                ) : (
                  <Moon className="h-5 w-5 text-slate-700" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setOpenNewReportSignal((prev) => prev + 1)}
                className="inline-flex h-12 min-h-[48px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer"
              >
                <FilePlus2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Raport nou</span>
                <span className="sm:hidden">Raport</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Container (shared unified localStorage state across all 4 tabs) */}
        <div className="flex-1">
          <Plan90Dashboard
            externalTab={activeTab}
            onTabChange={setActiveTab}
            externalIsDark={isDark}
            hideHeader
            openNewReportSignal={openNewReportSignal}
          />
        </div>

        {/* Mobile Bottom Tab Bar — Primary Navigation on Small Screens */}
        <nav
          aria-label="Navigare principală mobilă"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-950/90"
        >
          <div className="grid grid-cols-4">
            {NAV_TABS.map(({ id, label, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex h-14 min-h-[48px] flex-col items-center justify-center gap-1 px-1 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-slate-500 active:bg-slate-100 dark:text-slate-400 dark:active:bg-slate-900'
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 shrink-0 ${
                      isActive
                        ? 'fill-blue-600/20 text-blue-600 dark:fill-blue-400/25 dark:text-blue-400'
                        : ''
                    }`}
                    strokeWidth={isActive ? 2.25 : 1.75}
                    aria-hidden="true"
                  />
                  <span
                    className={`text-[11px] leading-none ${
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
      </div>
    </MotionConfig>
  );
}
