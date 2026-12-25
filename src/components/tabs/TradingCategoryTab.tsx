import { useState } from 'react';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  History,
  Radar,
  Signal,
  Users,
} from 'lucide-react';
import { useIsMobile } from '../../hooks/useMediaQuery';

export type TradingTabId = 'trading' | 'signals' | 'copy-trading' | 'whale-radar';

interface TradingCategoryTabProps {
  tabId: TradingTabId;
  filterOpen?: boolean;
  refreshSignal?: number;
}

const TAB_META: Record<
  TradingTabId,
  {
    title: string;
    subtitle: string;
    source: string;
    emptyTitle: string;
    emptyNote: string;
  }
> = {
  trading: {
    title: 'Trading Terminal',
    subtitle: 'XAUUSD / GC=F · Execuție Mobile-First',
    source: 'cTrader Open API + Yahoo Finance GC=F',
    emptyTitle: 'Feed piață neconectat în acest mediu',
    emptyNote:
      'Graficul ocupă 100% din lățime (height fix 240px pe mobil). Conectează feed-ul cTrader Open API sau Yahoo Finance GC=F pentru lumânări și prețuri live.',
  },
  signals: {
    title: 'Signals',
    subtitle: 'Flux de semnale filtrate pe instrument',
    source: 'Hermes + cTrader Open API',
    emptyTitle: 'Niciun semnal live conectat',
    emptyNote:
      'Alertele de intrare/ieșire vor apărea aici ca listă verticală de carduri cu buton rapid de deschidere în Trading.',
  },
  'copy-trading': {
    title: 'Copy Trading',
    subtitle: 'Alocare risc per strategie și limită Anti-Martingale',
    source: 'cTrader Open API',
    emptyTitle: 'Nicio strategie conectată încă',
    emptyNote:
      'Selectează o strategie după conectarea conturilor reale pentru a aplica plafonul de risc combinat de 2%.',
  },
  'whale-radar': {
    title: 'Whale Radar',
    subtitle: 'Monitorizare ordine instituționale și spike-uri de volum',
    source: 'cTrader Open API + GC=F',
    emptyTitle: 'Monitorizare volum pregătită',
    emptyNote:
      'Detectarea automată a pozițiilor fragmentate și spike-urilor de volum va popula graficul de 240px imediat ce fluxul live este activ.',
  },
};

const TIMEFRAMES = ['1m', '5m', '15m', '1H', '4H', '1D'];

export default function TradingCategoryTab({
  tabId,
  filterOpen = false,
  refreshSignal = 0,
}: TradingCategoryTabProps) {
  const isMobile = useIsMobile();
  const [timeframe, setTimeframe] = useState('15m');
  const [panelTab, setPanelTab] = useState<'orderbook' | 'history'>('orderbook');
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [lotSize, setLotSize] = useState('0.10');

  const meta = TAB_META[tabId];

  const handleOrderPreview = (side: 'BUY' | 'SELL') => {
    setActionFeedback(
      `Acțiune ${side} (${lotSize} lot, ${timeframe}) înregistrată în preview. Execuția reală necesită conexiunea cTrader Open API.`
    );
  };

  const orderBookPanel = (
    <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
      <div className="mb-3 flex items-center gap-2">
        <BookOpen className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
          Order Book
        </h3>
      </div>
      <div className="grid grid-cols-3 border-b border-slate-200 pb-2 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <span>Preț</span>
        <span className="text-center">Volum</span>
        <span className="text-right">Parte</span>
      </div>
      <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
        Se așteaptă stream-ul Bid/Ask din {meta.source}.
      </p>
    </div>
  );

  const historyPanel = (
    <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
      <div className="mb-3 flex items-center gap-2">
        <History className="h-4 w-4 text-slate-600 dark:text-slate-300" aria-hidden="true" />
        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
          Trade History
        </h3>
      </div>
      <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
        Nicio tranzacție synchronizată pentru sesiunea curentă.
      </p>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 pb-44 md:p-8 md:pb-12">
      {/* Inline Filter Drawer (toggled from sticky header filter icon) */}
      {filterOpen && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            Timeframe &amp; mărime lot
          </p>
          <div className="flex flex-wrap gap-2">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setTimeframe(tf)}
                className={`min-h-[44px] min-w-[52px] cursor-pointer rounded-xl border px-3 text-sm font-semibold transition-colors ${
                  timeframe === tf
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
          <label className="mt-3 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Volum (lot)
            <input
              type="text"
              inputMode="decimal"
              value={lotSize}
              onChange={(e) => setLotSize(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </label>
        </div>
      )}

      {/* Primary Chart Container: 100% width, fixed 240px height on mobile */}
      <section className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              {meta.title}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">{meta.subtitle}</p>
          </div>
          <span className="font-mono text-xs font-medium text-slate-500 dark:text-slate-400">
            {timeframe}
            {refreshSignal > 0 ? ` · #${refreshSignal}` : ''}
          </span>
        </div>

        <div className="flex h-[240px] w-full flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/80 px-5 text-center md:h-[340px] dark:border-slate-700 dark:bg-slate-950/60">
          {tabId === 'whale-radar' ? (
            <Radar className="mb-2 h-7 w-7 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          ) : tabId === 'signals' ? (
            <Signal className="mb-2 h-7 w-7 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          ) : tabId === 'copy-trading' ? (
            <Users className="mb-2 h-7 w-7 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          ) : (
            <AlertCircle
              className="mb-2 h-7 w-7 text-blue-600 dark:text-blue-400"
              aria-hidden="true"
            />
          )}
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {meta.emptyTitle}
          </p>
          <p className="mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">
            {meta.emptyNote}
          </p>
        </div>

        {/* Desktop inline BUY/SELL row */}
        <div className="mt-4 hidden gap-3 md:grid md:grid-cols-2">
          <button
            type="button"
            onClick={() => handleOrderPreview('BUY')}
            className="inline-flex h-14 min-h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-base font-bold text-white transition-colors hover:bg-emerald-700"
          >
            <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
            <span>BUY ({lotSize})</span>
          </button>
          <button
            type="button"
            onClick={() => handleOrderPreview('SELL')}
            className="inline-flex h-14 min-h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-rose-600 text-base font-bold text-white transition-colors hover:bg-rose-700"
          >
            <ArrowDownRight className="h-5 w-5" aria-hidden="true" />
            <span>SELL ({lotSize})</span>
          </button>
        </div>
      </section>

      {actionFeedback && (
        <div
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-100"
        >
          {actionFeedback}
        </div>
      )}

      {/* Order Book & Trade History: Switchable tabs on mobile, side-by-side on md+ */}
      {isMobile ? (
        <section className="space-y-3">
          <div
            role="tablist"
            aria-label="Detalii piață"
            className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900"
          >
            <button
              type="button"
              role="tab"
              aria-selected={panelTab === 'orderbook'}
              onClick={() => setPanelTab('orderbook')}
              className={`min-h-[44px] cursor-pointer rounded-xl text-sm font-semibold transition-colors ${
                panelTab === 'orderbook'
                  ? 'bg-slate-900 text-white dark:bg-blue-600'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Order Book
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={panelTab === 'history'}
              onClick={() => setPanelTab('history')}
              className={`min-h-[44px] cursor-pointer rounded-xl text-sm font-semibold transition-colors ${
                panelTab === 'history'
                  ? 'bg-slate-900 text-white dark:bg-blue-600'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Trade History
            </button>
          </div>
          {panelTab === 'orderbook' ? orderBookPanel : historyPanel}
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {orderBookPanel}
          {historyPanel}
        </section>
      )}

      {/* Mobile Sticky Bottom BUY/SELL Bar — Full-width, 56px height, positioned above Bottom Nav */}
      <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+70px)] z-30 border-t border-slate-200/80 bg-white/95 px-3 py-2.5 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-950/95">
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => handleOrderPreview('BUY')}
            className="inline-flex h-14 min-h-[56px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 text-base font-bold text-white shadow-sm active:scale-[0.99]"
          >
            <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
            <span>BUY</span>
          </button>
          <button
            type="button"
            onClick={() => handleOrderPreview('SELL')}
            className="inline-flex h-14 min-h-[56px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-rose-600 text-base font-bold text-white shadow-sm active:scale-[0.99]"
          >
            <ArrowDownRight className="h-5 w-5" aria-hidden="true" />
            <span>SELL</span>
          </button>
        </div>
      </div>
    </div>
  );
}
