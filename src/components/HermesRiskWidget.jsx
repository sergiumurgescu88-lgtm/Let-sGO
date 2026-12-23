import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  ChevronRight,
  CornerDownLeft,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';

const INITIAL_ALERTS = [
  {
    id: 'h-init-1',
    type: 'risk',
    timestamp: '09:12:04',
    text: '🚨 ALERTĂ RISC: Cont ID #4492 a depășit expunerea de 2% (Anti-Martingale).',
  },
  {
    id: 'h-init-2',
    type: 'compliance',
    timestamp: '09:18:42',
    text: '⚠️ COMPLIANCE: Licența FSCA 47701 este încă vizibilă pe g4trade.com.',
  },
  {
    id: 'h-init-3',
    type: 'success',
    timestamp: '09:25:10',
    text: '✅ HERMES: Raportul zilnic a fost generat și pregătit pentru email către adi@ și ionut@.',
  },
];

const QUICK_COMMANDS = [
  { cmd: '/status', label: '/status' },
  { cmd: '/raport', label: '/raport' },
  { cmd: '/risc', label: '/risc' },
  { cmd: '/compliance', label: '/compliance' },
  { cmd: '/urgente', label: '/urgente' },
  { cmd: '/help', label: '/help' },
];

const ENTRY_STYLES = {
  success: {
    text: 'text-emerald-400',
    card: 'border-emerald-500/20 bg-emerald-500/[0.04]',
    accent: 'bg-emerald-400/70',
    label: 'SUCCES',
  },
  risk: {
    text: 'text-rose-400',
    card: 'border-rose-500/25 bg-rose-500/[0.05]',
    accent: 'bg-rose-400/80',
    label: 'RISC',
  },
  compliance: {
    text: 'text-amber-400',
    card: 'border-amber-500/25 bg-amber-500/[0.04]',
    accent: 'bg-amber-400/80',
    label: 'COMPLIANCE',
  },
  command: {
    text: 'text-sky-300',
    card: 'border-sky-500/20 bg-sky-500/[0.05]',
    accent: 'bg-sky-300/80',
    label: 'COMANDĂ',
  },
  info: {
    text: 'text-slate-300',
    card: 'border-slate-700/70 bg-slate-900/50',
    accent: 'bg-slate-400/60',
    label: 'INFO',
  },
};

function getTimeStamp() {
  const now = new Date();
  return [now.getHours(), now.getMinutes(), now.getSeconds()]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}

function buildSimulatedResponse(rawCommand, context) {
  const cmd = rawCommand.trim().toLowerCase();
  const {
    totalProgress = 45,
    totalDays = 90,
    reportsCount = 0,
    auditCount = 0,
    blockedCount = 0,
    currentDay = 'Ziua 3 · 23.12.2026',
  } = context;

  if (cmd === '/status') {
    return {
      type: 'success',
      text: `✅ HERMES [STATUS]: Plan G4 ${currentDay} | Progres ${totalProgress}/${totalDays} zile | Rapoarte: ${reportsCount}/${totalDays} | Note audit: ${auditCount}.`,
    };
  }

  if (cmd === '/raport') {
    return {
      type: 'success',
      text: `✅ HERMES [RAPORT]: Raport zilnic pregătit (${reportsCount} înregistrări, ${blockedCount} blocaje). Destinatari: adi@g4trade.online, ionut@g4trade.online.`,
    };
  }

  if (cmd === '/risc') {
    return {
      type: 'risk',
      text: '🚨 ALERTĂ RISC: Reguli G4 monitorizate — Anti-Martingale (max 2%), Anti-Moonshot, Anti-Farming (max 300k). Cont #4492 rămâne în atenție.',
    };
  }

  if (cmd === '/compliance') {
    return {
      type: 'compliance',
      text: '⚠️ COMPLIANCE: Verificare pendinte pentru oprirea afișării licenței FSCA 47701 (g4trade.com) și flag-are spam Trustpilot. Decizie finală: Ionuț / Legal.',
    };
  }

  if (cmd === '/urgente') {
    return {
      type: 'compliance',
      text: '⚠️ URGENȚE G4: (1) Oprire afișare FSCA 47701 · (2) Flag spam Trustpilot · (3) Clauze Anti-Martingale, Anti-Moonshot, Anti-Farming (max 300k).',
    };
  }

  if (cmd === '/help') {
    return {
      type: 'info',
      text: 'ℹ️ HERMES [COMENZI]: /status · /raport · /risc · /compliance · /urgente · /clear · /help',
    };
  }

  return {
    type: 'risk',
    text: `✖ HERMES: Comandă necunoscută "${rawCommand.trim()}". Încearcă /status, /raport, /risc, /compliance, /urgente sau /help.`,
  };
}

export default function HermesRiskWidget({
  totalProgress = 45,
  totalDays = 90,
  reportsCount = 0,
  auditCount = 0,
  blockedCount = 0,
  currentDay = 'Ziua 3 · 23.12.2026',
}) {
  const [alerts, setAlerts] = useState(INITIAL_ALERTS);
  const [command, setCommand] = useState('');
  const feedRef = useRef(null);

  useEffect(() => {
    const el = feedRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [alerts]);

  const runCommand = (rawInput) => {
    const trimmed = rawInput.trim();
    if (!trimmed) return;

    if (trimmed.toLowerCase() === '/clear') {
      setAlerts([]);
      setCommand('');
      return;
    }

    const nowTs = getTimeStamp();
    const userEntry = {
      id: `h-cmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'command',
      timestamp: nowTs,
      text: `> ${trimmed}`,
    };

    const reply = buildSimulatedResponse(trimmed, {
      totalProgress,
      totalDays,
      reportsCount,
      auditCount,
      blockedCount,
      currentDay,
    });

    const responseEntry = {
      id: `h-res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: reply.type,
      timestamp: nowTs,
      text: reply.text,
    };

    setAlerts((prev) => [...prev, userEntry, responseEntry]);
    setCommand('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    runCommand(command);
  };

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-label="Hermes Business Command Center"
        className="relative flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/80 text-slate-100 shadow-2xl ring-1 ring-white/5 backdrop-blur-md transition-all duration-300"
      >
        {/* Top subtle ambient accent line */}
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-emerald-400/50 to-transparent"
        />

        {/* Command Center Header */}
        <header className="flex flex-col gap-3 border-b border-slate-800/80 bg-slate-900/40 px-4 py-4 sm:flex-row sm:items-center sm:justify-between md:px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900/90 text-emerald-400 shadow-inner">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold tracking-tight text-slate-100 md:text-base">
                Hermes Command Center
              </h2>
              <p className="truncate text-xs text-slate-400">
                Risc &amp; Compliance G4 · Simulare pentru Observator (Watcher)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAlerts(INITIAL_ALERTS)}
              className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-700/90 bg-slate-900/70 px-3 text-xs font-medium text-slate-300 transition-all duration-200 hover:border-emerald-500/40 hover:text-emerald-400 md:min-h-[34px]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={() => setAlerts([])}
              className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-700/90 bg-slate-900/70 px-3 text-xs font-medium text-slate-300 transition-all duration-200 hover:border-rose-500/40 hover:text-rose-400 md:min-h-[34px]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Golește</span>
            </button>
          </div>
        </header>

        {/* Compact Executive Context Bar */}
        <div className="grid grid-cols-2 gap-px border-b border-slate-800/80 bg-slate-800/60 sm:grid-cols-4">
          <div className="bg-slate-950/70 px-3.5 py-2.5 md:px-4">
            <p className="text-[11px] text-slate-400">Progres</p>
            <p className="font-mono text-xs font-semibold tabular-nums text-emerald-400">
              {totalProgress}/{totalDays}z
            </p>
          </div>
          <div className="bg-slate-950/70 px-3.5 py-2.5 md:px-4">
            <p className="text-[11px] text-slate-400">Rapoarte</p>
            <p className="font-mono text-xs font-semibold tabular-nums text-sky-300">
              {reportsCount}/{totalDays}
            </p>
          </div>
          <div className="bg-slate-950/70 px-3.5 py-2.5 md:px-4">
            <p className="text-[11px] text-slate-400">Note audit</p>
            <p className="font-mono text-xs font-semibold tabular-nums text-slate-200">
              {auditCount}
            </p>
          </div>
          <div className="bg-slate-950/70 px-3.5 py-2.5 md:px-4">
            <p className="text-[11px] text-slate-400">Blocaje</p>
            <p
              className={`font-mono text-xs font-semibold tabular-nums ${
                blockedCount > 0 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {blockedCount}
            </p>
          </div>
        </div>

        {/* Refined Feed Area */}
        <div
          ref={feedRef}
          role="log"
          aria-live="polite"
          className="max-h-80 min-h-56 space-y-2.5 overflow-y-auto px-4 py-4 font-mono text-xs leading-relaxed md:px-5"
        >
          {alerts.length === 0 ? (
            <div className="flex min-h-40 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-900/30 px-4 py-8 text-center">
              <p className="text-xs text-slate-400">
                Fluxul de evenimente este gol.
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Selectează o comandă rapidă sau apasă Reset pentru alertele G4.
              </p>
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {alerts.map((alert) => {
                const style = ENTRY_STYLES[alert.type] || ENTRY_STYLES.info;
                return (
                  <motion.article
                    key={alert.id}
                    layout
                    initial={{ opacity: 0, y: 12, scale: 0.985 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.985 }}
                    transition={{
                      type: 'spring',
                      stiffness: 420,
                      damping: 32,
                      mass: 0.8,
                    }}
                    className={`relative overflow-hidden rounded-xl border px-3.5 py-2.5 backdrop-blur-sm ${style.card}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute inset-y-2 left-0 w-0.5 rounded-full ${style.accent}`}
                    />
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-semibold tracking-wider uppercase ${style.text} opacity-85`}
                      >
                        {style.label}
                      </span>
                      <time className="text-[11px] tabular-nums text-slate-500">
                        {alert.timestamp}
                      </time>
                    </div>
                    <p className={`break-words text-xs leading-relaxed ${style.text}`}>
                      {alert.text}
                    </p>
                  </motion.article>
                );
              })}
            </AnimatePresence>
          )}
        </div>

        {/* Interactive Quick Command Chips */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-800/80 bg-slate-900/35 px-4 py-3 md:px-5">
          {QUICK_COMMANDS.map(({ cmd, label }) => (
            <motion.button
              key={cmd}
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => runCommand(cmd)}
              className="inline-flex min-h-[38px] cursor-pointer items-center rounded-lg border border-slate-700 bg-slate-900/60 px-3 font-mono text-xs text-slate-300 transition-all duration-200 hover:border-green-500/50 hover:text-green-400 hover:shadow-[0_0_14px_rgba(34,197,94,0.16)] md:min-h-[32px] md:text-[11px]"
            >
              {label}
            </motion.button>
          ))}
        </div>

        {/* Sleek Borderless Command Input */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border-t border-slate-800 bg-slate-950/75 px-4 py-2 transition-colors duration-200 focus-within:bg-slate-900/70 md:px-5"
        >
          <ChevronRight
            className="h-4 w-4 shrink-0 text-sky-300"
            aria-hidden="true"
          />
          <input
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder="Scrie o comandă (/status, /raport, /risc, /compliance)..."
            aria-label="Comandă Hermes Command Center"
            className="min-h-[48px] flex-1 border-none bg-transparent font-mono text-base text-sky-300 placeholder:text-slate-500 focus:border-none focus:outline-none focus:ring-0 md:min-h-[42px] md:text-xs"
          />
          <button
            type="submit"
            disabled={!command.trim()}
            aria-label="Execută comanda"
            className="inline-flex min-h-[48px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/80 px-3.5 font-mono text-xs font-medium text-emerald-400 transition-all duration-200 hover:border-green-500/50 hover:text-green-400 hover:shadow-[0_0_12px_rgba(34,197,94,0.18)] disabled:cursor-not-allowed disabled:opacity-40 md:min-h-[36px] md:text-[11px]"
          >
            <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Enter</span>
          </button>
        </form>
      </section>
    </MotionConfig>
  );
}
