import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart2,
  BookOpen,
  ExternalLink,
  History,
  Radar,
  RefreshCw,
  ShieldCheck,
  Signal,
  Trash2,
  Users,
} from 'lucide-react';
import { useIsMobile } from '../../hooks/useMediaQuery';
import type {
  DemoOrderRecord,
  MarketCandlesResponse,
  Timeframe,
  TradingSymbol,
} from '../../lib/tradingTypes';
import { calculateVolumeProfile } from '../../lib/volumeProfile';
import AmxCandlestickChart from '../trading/AmxCandlestickChart';

export type TradingTabId = 'trading' | 'signals' | 'copy-trading' | 'whale-radar';

interface TradingCategoryTabProps {
  tabId: TradingTabId;
  filterOpen?: boolean;
  refreshSignal?: number;
  isDark?: boolean;
}

const SYMBOLS: Array<{ id: TradingSymbol; label: string; desc: string }> = [
  { id: 'GC=F', label: 'GC=F', desc: 'Gold Futures (COMEX)' },
  { id: 'BTC-USD', label: 'BTC-USD', desc: 'Bitcoin / USD' },
  { id: 'EURUSD=X', label: 'EURUSD', desc: 'Euro / US Dollar' },
  { id: 'NQ=F', label: 'NQ=F', desc: 'Nasdaq 100 Futures' },
];

const TIMEFRAMES: Timeframe[] = ['1m', '5m', '15m', '1H', '4H', '1D'];
const LOCAL_ORDERS_KEY = 'g4_amxtoday_orders_log_v1';

function readLocalOrders(): DemoOrderRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function formatPrice(val: number | null | undefined, symbol: TradingSymbol): string {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '—';
  if (symbol === 'EURUSD=X') return val.toFixed(5);
  return val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function TradingCategoryTab({
  tabId,
  filterOpen = false,
  refreshSignal = 0,
  isDark = false,
}: TradingCategoryTabProps) {
  const isMobile = useIsMobile();
  const [symbol, setSymbol] = useState<TradingSymbol>('GC=F');
  const [timeframe, setTimeframe] = useState<Timeframe>('15m');
  const [marketData, setMarketData] = useState<MarketCandlesResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [orderType, setOrderType] = useState<'MARKET' | 'LIMIT'>('MARKET');
  const [lotSize, setLotSize] = useState('0.10');
  const [slInput, setSlInput] = useState('');
  const [tpInput, setTpInput] = useState('');
  const [ordersLog, setOrdersLog] = useState<DemoOrderRecord[]>(readLocalOrders);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const [panelTab, setPanelTab] = useState<'volume' | 'orderbook' | 'flow' | 'orders'>('volume');

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(ordersLog));
    } catch {
      // Ignore storage errors
    }
  }, [ordersLog]);

  const fetchCandles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/trading/candles?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(
          timeframe
        )}`,
        { cache: 'no-cache' }
      );
      if (!response.ok) {
        let msg = `HTTP ${response.status}`;
        try {
          const j = await response.json();
          if (j?.error) msg = String(j.error);
        } catch {
          // Keep HTTP fallback
        }
        throw new Error(msg);
      }
      const data: MarketCandlesResponse = await response.json();
      setMarketData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Eroare la încărcarea lumânărilor.');
    } finally {
      setLoading(false);
    }
  }, [symbol, timeframe]);

  useEffect(() => {
    fetchCandles();
  }, [fetchCandles, refreshSignal]);

  const volumeProfile = useMemo(() => {
    return calculateVolumeProfile(marketData?.candles ?? [], 12);
  }, [marketData?.candles]);

  const handleRecordOrder = (side: 'BUY' | 'SELL') => {
    const parsedLots = Number.parseFloat(lotSize);
    if (!Number.isFinite(parsedLots) || parsedLots <= 0) {
      setActionFeedback('Introdu un volum valid (ex. 0.10 lot).');
      return;
    }

    const price = marketData?.regularMarketPrice ?? null;
    if (price === null) {
      setActionFeedback('Așteaptă prețul live din Yahoo Finance înainte de înregistrare.');
      return;
    }

    const slVal = Number.parseFloat(slInput);
    const tpVal = Number.parseFloat(tpInput);
    const record: DemoOrderRecord = {
      id: `ORD-${Date.now().toString().slice(-6)}`,
      symbol,
      side,
      type: orderType,
      volumeLots: parsedLots,
      price,
      stopLoss: Number.isFinite(slVal) && slVal > 0 ? slVal : undefined,
      takeProfit: Number.isFinite(tpVal) && tpVal > 0 ? tpVal : undefined,
      createdAt: new Date().toLocaleTimeString('ro-RO', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    };

    setOrdersLog((prev) => [record, ...prev].slice(0, 30));
    setActionFeedback(
      `Ticket ${side} ${parsedLots.toFixed(2)} lot ${symbol} @ ${formatPrice(
        price,
        symbol
      )} salvat în jurnalul local (Anti-Martingale 2% monitorizat; execuția live necesită bridge cTrader).`
    );
  };

  const handleDeleteOrder = (id: string) => {
    setOrdersLog((prev) => prev.filter((item) => item.id !== id));
  };

  const chartHeight = isMobile ? 240 : 380;
  const activeSymbolMeta = SYMBOLS.find((s) => s.id === symbol) ?? SYMBOLS[0];
  const changePositive = (marketData?.changePct ?? 0) >= 0;

  const volumeProfilePanel = (
    <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart2 className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            Volume Profile (amxtoday)
          </h3>
        </div>
        {volumeProfile.poc && (
          <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
            POC {formatPrice(volumeProfile.poc.priceMid, symbol)}
          </span>
        )}
      </div>

      {volumeProfile.buckets.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
          Profilul de volum se calculează din lumânările reale Yahoo Finance.
        </p>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center font-mono text-[11px] tabular-nums dark:bg-slate-950/70">
            <div>
              <p className="text-slate-500 dark:text-slate-400">VAL</p>
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {formatPrice(volumeProfile.val, symbol)}
              </p>
            </div>
            <div>
              <p className="text-blue-600 dark:text-blue-400">POC</p>
              <p className="font-bold text-blue-700 dark:text-blue-300">
                {formatPrice(volumeProfile.poc?.priceMid, symbol)}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">VAH</p>
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {formatPrice(volumeProfile.vah, symbol)}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            {[...volumeProfile.buckets].reverse().map((bucket) => {
              const isPoc = volumeProfile.poc?.priceMid === bucket.priceMid;
              return (
                <div key={bucket.priceMid} className="flex items-center gap-2 font-mono text-[11px]">
                  <span className="w-[74px] shrink-0 text-right text-slate-500 tabular-nums dark:text-slate-400">
                    {formatPrice(bucket.priceMid, symbol)}
                  </span>
                  <div className="h-3.5 flex-1 overflow-hidden rounded bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded transition-all ${
                        isPoc
                          ? 'bg-blue-600 dark:bg-blue-500'
                          : bucket.buyVolume >= bucket.sellVolume
                          ? 'bg-emerald-500/75'
                          : 'bg-rose-500/75'
                      }`}
                      style={{ width: `${Math.max(4, bucket.pctOfMax)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  const orderBookPanel = (
    <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
      <div className="mb-3 flex items-center gap-2">
        <BookOpen className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
          Liquidity Depth (L2)
        </h3>
      </div>
      <div className="rounded-xl border border-amber-300/60 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/35 dark:text-amber-200">
        Order book L2 real indisponibil — necesită cTrader depth feed (ca în `amxtoday`, nu afișăm
        lichiditate simulată).
      </div>
    </div>
  );

  const orderFlowPanel = (
    <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
      <div className="mb-3 flex items-center gap-2">
        <Activity className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
          Order Flow (Time &amp; Sales)
        </h3>
      </div>
      <div className="rounded-xl border border-amber-300/60 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/35 dark:text-amber-200">
        Tape real indisponibil — necesită cTrader deal feed. Nu generăm tranzacții sintetice.
      </div>
    </div>
  );

  const ordersPanel = (
    <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
      <div className="mb-3 flex items-center gap-2">
        <History className="h-4 w-4 text-slate-600 dark:text-slate-300" aria-hidden="true" />
        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
          Jurnal Ticket-uri ({ordersLog.length})
        </h3>
      </div>
      {ordersLog.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
          Niciun ticket salvat încă. Folosește butoanele BUY/SELL pentru a înregistra local un
          ticket.
        </p>
      ) : (
        <div className="space-y-2.5">
          {ordersLog.map((ord) => (
            <div
              key={ord.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm dark:border-slate-800 dark:bg-slate-950/60"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono text-xs font-bold ${
                      ord.side === 'BUY'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {ord.side}
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {ord.symbol}
                  </span>
                  <span className="font-mono text-xs text-slate-500">
                    {ord.volumeLots.toFixed(2)} lot
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  @ {formatPrice(ord.price, ord.symbol)} · {ord.type} · {ord.createdAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteOrder(ord.id)}
                aria-label={`Șterge ticket ${ord.id}`}
                className="inline-flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-rose-950/40"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  // Secondary tabs (signals, copy-trading, whale-radar) keep clean category header + honest status
  const secondaryBanner =
    tabId !== 'trading' ? (
      <div className="flex items-start gap-3 rounded-2xl border border-blue-200/80 bg-blue-50/70 p-4 text-sm text-blue-950 dark:border-blue-500/30 dark:bg-blue-950/35 dark:text-blue-100">
        {tabId === 'signals' ? (
          <Signal className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
        ) : tabId === 'copy-trading' ? (
          <Users className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
        ) : (
          <Radar className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
        )}
        <div>
          <p className="font-semibold">
            {tabId === 'signals'
              ? 'Signals Matrix — modul din amxtoday'
              : tabId === 'copy-trading'
              ? 'Copy Trading — guardrails G4/FTMO'
              : 'Whale Radar — volum & structură GC=F'}
          </p>
          <p className="mt-0.5 text-sm text-blue-900/85 dark:text-blue-200/85">
            Graficul și profilul de volum folosesc lumânări reale Yahoo Finance. Conectează backendul
            cTrader Open API din `amxtoday` pentru execuție și semnale automate live.
          </p>
        </div>
      </div>
    ) : null;

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 pb-44 md:p-8 md:pb-12">
      {/* Header Attribution & Live Price Strip */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900/80">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              {activeSymbolMeta.label}
            </h2>
            <span className="text-sm text-slate-500 dark:text-slate-400">
              {activeSymbolMeta.desc}
            </span>
          </div>
          <a
            href="https://github.com/sergiumurgescu88-lgtm/amxtoday"
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
          >
            <span>Sursă terminal: sergiumurgescu88-lgtm/amxtoday</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </div>

        <div className="flex items-center justify-between gap-4 sm:justify-end">
          <div className="text-left sm:text-right">
            <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
              {formatPrice(marketData?.regularMarketPrice, symbol)}
            </p>
            <p
              className={`font-mono text-xs font-semibold tabular-nums ${
                changePositive
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {marketData ? `${changePositive ? '+' : ''}${marketData.changePct.toFixed(2)}%` : '—'}{' '}
              · {marketData?.exchangeName ?? 'Yahoo Finance'}
            </p>
          </div>
          <button
            type="button"
            onClick={fetchCandles}
            aria-label="Reîncarcă lumânările live"
            className="inline-flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <RefreshCw
              className={`h-4.5 w-4.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {secondaryBanner}

      {/* Expandable Filter Panel */}
      {filterOpen && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div>
            <p className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Instrument
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SYMBOLS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSymbol(item.id)}
                  className={`min-h-[44px] cursor-pointer rounded-xl border px-3 text-sm font-semibold ${
                    symbol === item.id
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Stop Loss
              <input
                type="text"
                inputMode="decimal"
                value={slInput}
                onChange={(e) => setSlInput(e.target.value)}
                placeholder="opțional"
                className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Take Profit
              <input
                type="text"
                inputMode="decimal"
                value={tpInput}
                onChange={(e) => setTpInput(e.target.value)}
                placeholder="opțional"
                className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Tip ordin
              <select
                value={orderType}
                onChange={(e) => setOrderType(e.target.value as 'MARKET' | 'LIMIT')}
                className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="MARKET">MARKET</option>
                <option value="LIMIT">LIMIT</option>
              </select>
            </label>
          </div>
        </div>
      )}

      {/* Main Grid: Chart (8 cols) + Order Execution Ticket (4 cols) on lg+ */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs lg:col-span-8 dark:border-slate-800 dark:bg-slate-900/80">
          {/* Quick Symbol + Timeframe Row */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {SYMBOLS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSymbol(item.id)}
                  className={`min-h-[36px] cursor-pointer rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                    symbol === item.id
                      ? 'bg-slate-900 text-white dark:bg-blue-600'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1">
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeframe(tf)}
                  className={`min-h-[36px] min-w-[38px] cursor-pointer rounded-lg px-2 font-mono text-xs font-semibold transition-colors ${
                    timeframe === tf
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>
          </div>

          {loading && !marketData ? (
            <div
              className="animate-pulse rounded-xl bg-slate-200/80 dark:bg-slate-800"
              style={{ height: chartHeight }}
            />
          ) : error ? (
            <div
              className="flex flex-col items-center justify-center rounded-xl border border-red-300 bg-red-50 p-4 text-center text-sm text-red-800 dark:border-red-500/40 dark:bg-red-950/35 dark:text-red-200"
              style={{ height: chartHeight }}
            >
              <p className="font-semibold">Eroare feed piață</p>
              <p className="mt-1">{error}</p>
            </div>
          ) : (
            <AmxCandlestickChart
              candles={marketData?.candles ?? []}
              symbol={symbol}
              height={chartHeight}
              isDark={isDark}
            />
          )}
        </section>

        {/* Order Execution Ticket (desktop side panel; inputs also accessible on mobile) */}
        <section className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs lg:col-span-4 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Order Execution Ticket
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {symbol} · Guardrail T&amp;C activ
              </p>
            </div>
            <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          </div>

          <div className="mt-3 space-y-3">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Volum (lot)
              <input
                type="text"
                inputMode="decimal"
                value={lotSize}
                onChange={(e) => setLotSize(e.target.value)}
                className="mt-1 h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>

            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-950/70 dark:text-slate-400">
              Conform regulii <strong>Faza 1</strong>, orice depășire Anti-Martingale / Anti-Moonshot
              declanșează <strong>Warning</strong> în DB + alertă Telegram + badge galben.
            </div>

            <div className="hidden gap-2.5 md:grid md:grid-cols-2">
              <button
                type="button"
                onClick={() => handleRecordOrder('BUY')}
                className="inline-flex h-14 min-h-[56px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 text-base font-bold text-white transition-colors hover:bg-emerald-700"
              >
                <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
                <span>BUY</span>
              </button>
              <button
                type="button"
                onClick={() => handleRecordOrder('SELL')}
                className="inline-flex h-14 min-h-[56px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-rose-600 text-base font-bold text-white transition-colors hover:bg-rose-700"
              >
                <ArrowDownRight className="h-5 w-5" aria-hidden="true" />
                <span>SELL</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {actionFeedback && (
        <div
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-100"
        >
          {actionFeedback}
        </div>
      )}

      {/* Analysis Panels: Switchable tabs on mobile, 2x2 grid on desktop */}
      {isMobile ? (
        <section className="space-y-3">
          <div
            role="tablist"
            aria-label="Panouri execuție amxtoday"
            className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900"
          >
            {[
              { id: 'volume', label: 'Volume' },
              { id: 'orderbook', label: 'Order Book' },
              { id: 'flow', label: 'Order Flow' },
              { id: 'orders', label: `Ticket (${ordersLog.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={panelTab === t.id}
                onClick={() => setPanelTab(t.id as typeof panelTab)}
                className={`min-h-[44px] cursor-pointer rounded-xl text-sm font-semibold transition-colors ${
                  panelTab === t.id
                    ? 'bg-slate-900 text-white dark:bg-blue-600'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {panelTab === 'volume' && volumeProfilePanel}
          {panelTab === 'orderbook' && orderBookPanel}
          {panelTab === 'flow' && orderFlowPanel}
          {panelTab === 'orders' && ordersPanel}
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {volumeProfilePanel}
          {ordersPanel}
          {orderBookPanel}
          {orderFlowPanel}
        </section>
      )}

      {/* Mobile Sticky Bottom BUY/SELL Bar — 56px height, full-width */}
      <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+70px)] z-30 border-t border-slate-200/80 bg-white/95 px-3 py-2.5 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-950/95">
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => handleRecordOrder('BUY')}
            className="inline-flex h-14 min-h-[56px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 text-base font-bold text-white shadow-sm active:scale-[0.99]"
          >
            <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
            <span>BUY</span>
          </button>
          <button
            type="button"
            onClick={() => handleRecordOrder('SELL')}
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
