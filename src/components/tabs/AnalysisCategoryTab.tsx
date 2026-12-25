import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Wand2,
} from 'lucide-react';

export type AnalysisTabId =
  | 'analytics'
  | 'ai-analysis'
  | 'ai-insights'
  | 'risk-lab'
  | 'backtester'
  | 'saved-configs';

interface SavedConfigItem {
  id: string;
  name: string;
  symbol: string;
  timeframe: string;
  riskPct: string;
  createdAt: string;
}

const SAVED_CONFIGS_KEY = 'g4_saved_backtest_configs_v1';

function readSavedConfigs(): SavedConfigItem[] {
  try {
    const raw = localStorage.getItem(SAVED_CONFIGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface SwipeableConfigRowProps {
  config: SavedConfigItem;
  onDelete: (id: string) => void;
}

function SwipeableConfigRow({ config, onDelete }: SwipeableConfigRowProps) {
  const startXRef = useRef<number | null>(null);
  const [offsetX, setOffsetX] = useState(0);

  const handleTouchStart = (clientX: number) => {
    startXRef.current = clientX;
  };

  const handleTouchMove = (clientX: number) => {
    if (startXRef.current === null) return;
    const delta = clientX - startXRef.current;
    if (delta < 0) {
      setOffsetX(Math.max(delta, -96));
    } else {
      setOffsetX(0);
    }
  };

  const handleTouchEnd = () => {
    if (offsetX <= -64) {
      setOffsetX(-88);
    } else {
      setOffsetX(0);
    }
    startXRef.current = null;
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-rose-600 dark:border-slate-800">
      <button
        type="button"
        onClick={() => onDelete(config.id)}
        aria-label={`Șterge configurația ${config.name}`}
        className="absolute inset-y-0 right-0 flex w-[88px] cursor-pointer flex-col items-center justify-center gap-1 bg-rose-600 text-xs font-semibold text-white"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
        <span>Șterge</span>
      </button>

      <div
        onTouchStart={(e) => handleTouchStart(e.touches[0].clientX)}
        onTouchMove={(e) => handleTouchMove(e.touches[0].clientX)}
        onTouchEnd={handleTouchEnd}
        style={{ transform: `translateX(${offsetX}px)` }}
        className="relative flex items-center justify-between gap-3 bg-white p-4 transition-transform duration-200 ease-out dark:bg-slate-900"
      >
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            {config.name}
          </p>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {config.symbol} · {config.timeframe} · Risc {config.riskPct}%
          </p>
          <p className="mt-0.5 font-mono text-xs text-slate-400">{config.createdAt}</p>
        </div>

        <button
          type="button"
          onClick={() => onDelete(config.id)}
          aria-label={`Șterge ${config.name}`}
          className="inline-flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-rose-950/40"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

interface AnalysisCategoryTabProps {
  tabId: AnalysisTabId;
}

const METRIC_TITLES: Record<Exclude<AnalysisTabId, 'backtester' | 'saved-configs'>, string[]> = {
  analytics: ['Win Rate', 'Max Drawdown', 'Profit Factor', 'Expectancy'],
  'ai-analysis': ['Structură trend', 'Volatilitate sesiune', 'Bias multi-timeframe', 'Calitate setup'],
  'ai-insights': ['Risc corelație', 'Tipare Martingale', 'Sesiuni optime', 'Alerte comportament'],
  'risk-lab': ['Limită risc combinat (2%)', 'Soft Flag (Faza 1)', 'Anti-Moonshot (3× / 10)', 'Plafon Anti-Farming ($300k)'],
};

export default function AnalysisCategoryTab({ tabId }: AnalysisCategoryTabProps) {
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [configName, setConfigName] = useState('');
  const [symbol, setSymbol] = useState('XAUUSD');
  const [timeframe, setTimeframe] = useState('15m');
  const [riskPct, setRiskPct] = useState('1.0');
  const [savedConfigs, setSavedConfigs] = useState<SavedConfigItem[]>(readSavedConfigs);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_CONFIGS_KEY, JSON.stringify(savedConfigs));
    } catch {
      // Ignore storage errors
    }
  }, [savedConfigs]);

  const handleSaveConfig = () => {
    const cleanName = configName.trim() || `${symbol} ${timeframe} (${riskPct}%)`;
    const item: SavedConfigItem = {
      id: `cfg-${Date.now()}`,
      name: cleanName,
      symbol,
      timeframe,
      riskPct,
      createdAt: new Date().toLocaleDateString('ro-RO'),
    };
    setSavedConfigs((prev) => [item, ...prev]);
    setConfigName('');
    setWizardStep(1);
    setFeedback(`Configurația „${cleanName}” a fost salvată local în Saved Configs.`);
  };

  const handleDeleteConfig = (id: string) => {
    setSavedConfigs((prev) => prev.filter((item) => item.id !== id));
  };

  if (tabId === 'backtester') {
    return (
      <div className="mx-auto max-w-2xl space-y-4 p-4 pb-28 md:p-8">
        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Wand2 className="h-5 w-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                Backtester Wizard
              </h2>
            </div>
            <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
              Pasul {wizardStep} / 3
            </span>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            {[1, 2, 3].map((step) => (
              <div
                key={step}
                className={`h-1.5 rounded-full ${
                  step <= wizardStep ? 'bg-blue-600 dark:bg-blue-500' : 'bg-slate-200 dark:bg-slate-800'
                }`}
              />
            ))}
          </div>

          {wizardStep === 1 && (
            <div className="mt-5 space-y-4">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Instrument
                <select
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  className="mt-1.5 h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="XAUUSD">XAUUSD (Gold)</option>
                  <option value="GC=F">GC=F (Yahoo Futures)</option>
                  <option value="EURUSD">EURUSD</option>
                  <option value="NAS100">NAS100</option>
                </select>
              </label>

              <div>
                <p className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                  Timeframe
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {['5m', '15m', '1H', '4H', '1D', '1W'].map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => setTimeframe(tf)}
                      className={`min-h-[44px] cursor-pointer rounded-xl border text-sm font-semibold ${
                        timeframe === tf
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                      }`}
                    >
                      {tf}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {wizardStep === 2 && (
            <div className="mt-5 space-y-4">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Risc maxim per trade (%)
                <input
                  type="text"
                  inputMode="decimal"
                  value={riskPct}
                  onChange={(e) => setRiskPct(e.target.value)}
                  className="mt-1.5 h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </label>
              <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                Regulă T&amp;C G4: riscul combinat pe active corelate nu trebuie să depășească 2%.
              </p>
            </div>
          )}

          {wizardStep === 3 && (
            <div className="mt-5 space-y-4">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Nume configurație
                <input
                  type="text"
                  value={configName}
                  onChange={(e) => setConfigName(e.target.value)}
                  placeholder={`${symbol} ${timeframe} (${riskPct}%)`}
                  className="mt-1.5 h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </label>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                Rezumat: <strong>{symbol}</strong> · <strong>{timeframe}</strong> · Risc{' '}
                <strong>{riskPct}%</strong>
              </div>
            </div>
          )}

          <div className="mt-6 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={wizardStep === 1}
              onClick={() => setWizardStep((prev) => (prev === 3 ? 2 : 1))}
              className="inline-flex h-12 min-h-[48px] cursor-pointer items-center justify-center gap-1 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Înapoi</span>
            </button>

            {wizardStep < 3 ? (
              <button
                type="button"
                onClick={() => setWizardStep((prev) => (prev === 1 ? 2 : 3))}
                className="inline-flex h-12 min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white dark:bg-blue-600"
              >
                <span>Pasul următor</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSaveConfig}
                className="inline-flex h-12 min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Salvează configurația</span>
              </button>
            )}
          </div>

          {feedback && (
            <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
              {feedback}
            </p>
          )}
        </div>
      </div>
    );
  }

  if (tabId === 'saved-configs') {
    return (
      <div className="mx-auto max-w-3xl space-y-4 p-4 pb-28 md:p-8">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Saved Configs ({savedConfigs.length})
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Glisează spre stânga pe mobil (swipe-to-delete) sau apasă butonul coș de gunoi.
          </p>
        </div>

        {savedConfigs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/80 p-6 text-center text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-400">
            Nu ai încă configurații salvate. Deschide tab-ul <strong>Backtester</strong> pentru a
            salva prima configurație.
          </div>
        ) : (
          <div className="space-y-3">
            {savedConfigs.map((cfg) => (
              <SwipeableConfigRow key={cfg.id} config={cfg} onDelete={handleDeleteConfig} />
            ))}
          </div>
        )}
      </div>
    );
  }

  const metrics = METRIC_TITLES[tabId];

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 pb-28 md:p-8">
      {/* Strictly 1 metric per card stacked on mobile; expands to 2/4 cols on md/lg */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
        {metrics.map((title) => (
          <article
            key={title}
            className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80"
          >
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <p className="text-sm font-medium">{title}</p>
              <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />
            </div>
            <p className="mt-2 font-mono text-xl font-semibold text-slate-900 dark:text-slate-100">
              —
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Așteaptă date cTrader / GC=F
            </p>
          </article>
        ))}
      </div>

      <section className="flex h-[240px] w-full flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/80 p-5 text-center dark:border-slate-700 dark:bg-slate-900/60">
        <p className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
          Vizualizare pregătită (fără legendă complexă, tooltip la tap)
        </p>
        <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
          Nu sunt afișate date simulate. Conectează sursa live din server pentru graficele reale.
        </p>
      </section>
    </div>
  );
}
