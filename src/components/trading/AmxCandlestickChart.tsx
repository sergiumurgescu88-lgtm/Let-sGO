import { useEffect, useRef, useState } from 'react';
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts';
import { isChartObjectDisposed, safeRemoveChart } from '../../lib/chartLifecycle';
import type { CandlePoint, TradingSymbol } from '../../lib/tradingTypes';

interface AmxCandlestickChartProps {
  candles: CandlePoint[];
  symbol: TradingSymbol;
  height: number;
  isDark: boolean;
}

function formatPriceValue(value: number, symbol: TradingSymbol): string {
  if (symbol === 'EURUSD=X') return value.toFixed(5);
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function AmxCandlestickChart({
  candles,
  symbol,
  height,
  isDark,
}: AmxCandlestickChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const [activeOhlc, setActiveOhlc] = useState<CandlePoint | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const chart = createChart(el, {
      width: Math.max(1, el.clientWidth),
      height: Math.max(1, height),
      layout: {
        background: {
          type: ColorType.Solid,
          color: isDark ? '#0f172a' : '#ffffff',
        },
        textColor: isDark ? '#94a3b8' : '#475569',
        fontFamily: 'IBM Plex Mono, monospace',
        fontSize: 11,
      },
      grid: {
        vertLines: {
          color: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(15, 23, 42, 0.06)',
        },
        horzLines: {
          color: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(15, 23, 42, 0.06)',
        },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: 'rgba(37, 99, 235, 0.55)',
          labelBackgroundColor: isDark ? '#1e293b' : '#0f172a',
        },
        horzLine: {
          color: 'rgba(37, 99, 235, 0.55)',
          labelBackgroundColor: isDark ? '#1e293b' : '#0f172a',
        },
      },
      rightPriceScale: {
        borderColor: isDark ? '#1e293b' : '#e2e8f0',
        scaleMargins: {
          top: 0.08,
          bottom: 0.24,
        },
      },
      timeScale: {
        borderColor: isDark ? '#1e293b' : '#e2e8f0',
        timeVisible: true,
        secondsVisible: false,
      },
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#10b981',
      downColor: '#ef4444',
      borderVisible: false,
      wickUpColor: '#10b981',
      wickDownColor: '#ef4444',
      priceFormat: {
        type: 'price',
        precision: symbol === 'EURUSD=X' ? 5 : 2,
        minMove: symbol === 'EURUSD=X' ? 0.00001 : 0.01,
      },
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: '',
    });
    volumeSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.78, bottom: 0 },
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;

    const handleCrosshair = (param: { time?: unknown }) => {
      if (!param.time || typeof param.time !== 'number') {
        setActiveOhlc(null);
        return;
      }
      const match = candles.find((c) => c.time === param.time);
      setActiveOhlc(match ?? null);
    };

    chart.subscribeCrosshairMove(handleCrosshair);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || isChartObjectDisposed(chart)) return;
      chart.applyOptions({
        width: Math.max(1, Math.floor(entry.contentRect.width)),
        height: Math.max(1, height),
      });
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      chart.unsubscribeCrosshairMove(handleCrosshair);
      safeRemoveChart(chart, candleSeries, volumeSeries);
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
    };
  }, [height, isDark, symbol, candles]);

  useEffect(() => {
    const candleSeries = candleSeriesRef.current;
    const volumeSeries = volumeSeriesRef.current;
    const chart = chartRef.current;
    if (!candleSeries || !volumeSeries || !chart || isChartObjectDisposed(chart)) return;

    if (candles.length === 0) {
      candleSeries.setData([]);
      volumeSeries.setData([]);
      return;
    }

    const sorted = [...candles].sort((a, b) => a.time - b.time);
    const deduped: CandlePoint[] = [];
    for (const item of sorted) {
      if (deduped.length === 0 || deduped[deduped.length - 1].time < item.time) {
        deduped.push(item);
      }
    }

    candleSeries.setData(
      deduped.map((c) => ({
        time: c.time as UTCTimestamp,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }))
    );

    volumeSeries.setData(
      deduped.map((c) => ({
        time: c.time as UTCTimestamp,
        value: c.volume,
        color:
          c.close >= c.open
            ? 'rgba(16, 185, 129, 0.35)'
            : 'rgba(239, 68, 68, 0.35)',
      }))
    );

    chart.timeScale().fitContent();
  }, [candles]);

  const readout = activeOhlc ?? (candles.length > 0 ? candles[candles.length - 1] : null);

  return (
    <div className="w-full space-y-2">
      {readout && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-600 tabular-nums dark:text-slate-300">
          <span>
            O: <strong className="text-slate-900 dark:text-slate-100">{formatPriceValue(readout.open, symbol)}</strong>
          </span>
          <span>
            H: <strong className="text-emerald-600 dark:text-emerald-400">{formatPriceValue(readout.high, symbol)}</strong>
          </span>
          <span>
            L: <strong className="text-rose-600 dark:text-rose-400">{formatPriceValue(readout.low, symbol)}</strong>
          </span>
          <span>
            C: <strong className="text-slate-900 dark:text-slate-100">{formatPriceValue(readout.close, symbol)}</strong>
          </span>
        </div>
      )}
      <div
        ref={containerRef}
        className="w-full overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-800"
        style={{ height }}
      />
    </div>
  );
}
