import { useState } from 'react';
import {
  ChevronRight,
  CreditCard,
  GraduationCap,
  Moon,
  PlayCircle,
  Send,
  Shield,
  ShoppingBag,
  Sun,
  User,
} from 'lucide-react';

export type CommercialTabId =
  | 'live-stream'
  | 'billing'
  | 'courses'
  | 'indicators'
  | 'merch-store'
  | 'settings'
  | 'profile';

interface CommercialCategoryTabProps {
  tabId: CommercialTabId;
  isDark?: boolean;
  onToggleTheme?: () => void;
  onNavigate?: (tabId: string) => void;
}

const PLAN_CARDS = [
  { id: 'plan-10k', name: 'Challenge 10K', cap: 'Limită cumulată conturi: $300,000 / persoană' },
  { id: 'plan-50k', name: 'Challenge 50K', cap: 'Regulă risc combinat: max 2% active corelate' },
  { id: 'plan-100k', name: 'Challenge 100K', cap: 'Interviu compliance înainte de payout mare' },
];

const COURSE_MODULES = [
  { id: 'c1', title: 'Managementul riscului & regula de 2%', progress: 0 },
  { id: 'c2', title: 'Conformitate T&C: Anti-Martingale & Anti-Moonshot', progress: 0 },
  { id: 'c3', title: 'Utilizare Backtester & Saved Configs', progress: 0 },
];

const INDICATOR_ITEMS = [
  { id: 'i1', name: 'Risk Guard 2% Overlay', status: 'Pregătit cTrader' },
  { id: 'i2', name: 'Anti-Martingale Lot Monitor', status: 'Pregătit Hermes' },
  { id: 'i3', name: 'Whale Volume Spike Alert', status: 'Specificație VPS' },
];

const MERCH_SLOTS = [
  { id: 'm1', title: 'G4 Markets Hoodie' },
  { id: 'm2', title: 'AMX Risk Desk Mat' },
  { id: 'm3', title: 'Trading Journal Fizic' },
  { id: 'm4', title: 'G4 Cap Edition' },
];

export default function CommercialCategoryTab({
  tabId,
  isDark = false,
  onToggleTheme,
  onNavigate,
}: CommercialCategoryTabProps) {
  const [streamMessages, setStreamMessages] = useState<string[]>([]);
  const [streamDraft, setStreamDraft] = useState('');

  const sendStreamMessage = () => {
    const clean = streamDraft.trim();
    if (!clean) return;
    setStreamMessages((prev) => [...prev, clean]);
    setStreamDraft('');
  };

  if (tabId === 'live-stream') {
    return (
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 p-4 pb-28 md:p-8 lg:grid-cols-12">
        {/* Player full-width on mobile, 8 cols on desktop */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-950 text-white shadow-xs lg:col-span-8 dark:border-slate-800">
          <div className="flex aspect-video w-full flex-col items-center justify-center p-6 text-center">
            <PlayCircle className="mb-2 h-12 w-12 text-blue-400" aria-hidden="true" />
            <p className="font-display text-base font-bold">Live Stream</p>
            <p className="mt-1 max-w-sm text-sm text-slate-300">
              Player full-width pregătit pentru sesiunile live. Nu există transmisiune activă acum.
            </p>
          </div>
        </section>

        {/* Chat stacked below on mobile, right column on lg+ */}
        <section className="flex flex-col rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs lg:col-span-4 dark:border-slate-800 dark:bg-slate-900/80">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Chat sesiune
          </h2>
          <div className="my-3 min-h-[180px] flex-1 space-y-2 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-950/60">
            {streamMessages.length === 0 ? (
              <p className="text-slate-500 dark:text-slate-400">
                Scrie primul mesaj pentru sesiunea curentă.
              </p>
            ) : (
              streamMessages.map((msg, idx) => (
                <div
                  key={idx}
                  className="rounded-xl bg-white px-3 py-2 text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100"
                >
                  {msg}
                </div>
              ))
            )}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={streamDraft}
              onChange={(e) => setStreamDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendStreamMessage()}
              placeholder="Mesaj în chat..."
              className="h-11 min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={sendStreamMessage}
              aria-label="Trimite mesaj"
              className="inline-flex h-11 min-h-[44px] w-11 min-w-[44px] cursor-pointer items-center justify-center rounded-xl bg-blue-600 text-white"
            >
              <Send className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (tabId === 'billing') {
    return (
      <div className="mx-auto max-w-5xl space-y-4 p-4 pb-28 md:p-8">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {PLAN_CARDS.map((plan) => (
            <article
              key={plan.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80"
            >
              <div>
                <CreditCard className="h-5 w-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <h2 className="mt-3 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  {plan.name}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{plan.cap}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate?.('strategic')}
                className="mt-5 inline-flex h-12 min-h-[48px] w-full cursor-pointer items-center justify-center rounded-xl bg-slate-900 text-sm font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Vezi condiții T&amp;C
              </button>
            </article>
          ))}
        </div>
      </div>
    );
  }

  if (tabId === 'courses') {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-4 pb-28 md:p-8">
        {/* Strictly 1-col grid on mobile */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {COURSE_MODULES.map((course) => (
            <article
              key={course.id}
              className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white/90 shadow-xs dark:border-slate-800 dark:bg-slate-900/80"
            >
              <div className="flex h-36 w-full items-center justify-center bg-slate-100 dark:bg-slate-800/80">
                <GraduationCap
                  className="h-9 w-9 text-slate-400 dark:text-slate-500"
                  aria-hidden="true"
                />
              </div>
              <div className="p-4">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  {course.title}
                </h2>
                <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Progres</span>
                  <span className="font-mono tabular-nums">{course.progress}%</span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-blue-600"
                    style={{ width: `${course.progress}%` }}
                  />
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    );
  }

  if (tabId === 'indicators') {
    return (
      <div className="mx-auto max-w-4xl space-y-3 p-4 pb-28 md:p-8">
        {INDICATOR_ITEMS.map((item) => (
          <article
            key={item.id}
            className="flex min-h-[68px] items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/80"
          >
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                {item.name}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">{item.status}</p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
          </article>
        ))}
      </div>
    );
  }

  if (tabId === 'merch-store') {
    return (
      <div className="mx-auto max-w-7xl space-y-4 p-4 pb-28 md:p-8">
        {/* Strictly 2-col on mobile, 4-col on desktop */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          {MERCH_SLOTS.map((product) => (
            <article
              key={product.id}
              className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white/90 shadow-xs dark:border-slate-800 dark:bg-slate-900/80"
            >
              <div className="flex aspect-square w-full items-center justify-center bg-slate-100 dark:bg-slate-800/80">
                <ShoppingBag className="h-8 w-8 text-slate-400" aria-hidden="true" />
              </div>
              <div className="p-3">
                <h2 className="font-display text-sm font-bold leading-snug text-slate-900 dark:text-slate-100">
                  {product.title}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">În pregătire</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    );
  }

  // Settings & Profile: grouped iOS-style lists
  const isProfile = tabId === 'profile';

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 pb-28 md:p-8">
      {isProfile && (
        <section className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white dark:bg-blue-600">
            <User className="h-7 w-7" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              AMX Team Workspace
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Rol observator (Sergiu) · Aprobări: Ionuț / Legal
            </p>
          </div>
        </section>
      )}

      {/* Group 1: Aspect */}
      <section className="space-y-2">
        <h3 className="px-2 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
          Aspect &amp; Afișare
        </h3>
        <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/90 shadow-xs dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/80">
          <button
            type="button"
            onClick={onToggleTheme}
            className="flex min-h-[56px] w-full cursor-pointer items-center justify-between px-4 py-3 text-left text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            <span className="flex items-center gap-3">
              {isDark ? (
                <Sun className="h-5 w-5 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="h-5 w-5 text-slate-600" aria-hidden="true" />
              )}
              <span>Temă {isDark ? 'Dark' : 'Light'}</span>
            </span>
            <ChevronRight className="h-5 w-5 text-slate-400" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Group 2: Securitate & Plan */}
      <section className="space-y-2">
        <h3 className="px-2 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
          Securitate &amp; Administrare
        </h3>
        <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/90 shadow-xs dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/80">
          <button
            type="button"
            onClick={() => onNavigate?.('strategic')}
            className="flex min-h-[56px] w-full cursor-pointer items-center justify-between px-4 py-3 text-left text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            <span className="flex items-center gap-3">
              <Shield className="h-5 w-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              <span>Plan G4 &amp; Admin Panel (JWT)</span>
            </span>
            <ChevronRight className="h-5 w-5 text-slate-400" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate?.('settings')}
            className="flex min-h-[56px] w-full cursor-pointer items-center justify-between px-4 py-3 text-left text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            <span>Preferințe notificări Telegram (Hermes)</span>
            <ChevronRight className="h-5 w-5 text-slate-400" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
