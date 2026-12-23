import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { CornerDownLeft, RotateCcw, Terminal, Trash2 } from 'lucide-react';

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
    text: '⚠️ COMPLIANCE: Licența FSCA 47701 este încă vizibilă pe g4trade.com. Acțiune necesară.',
  },
  {
    id: 'h-init-3',
    type: 'success',
    timestamp: '09:25:10',
    text: '✅ HERMES: Raportul zilnic a fost generat și pregătit pentru email.',
  },
];

const QUICK_COMMANDS = ['/status', '/raport', '/risc', '/compliance', '/urgente', '/help'];

function getTimeStamp() {
  const now = new Date();
  return [now.getHours(), now.getMinutes(), now.getSeconds()]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}

function getLineColorClass(type) {
  switch (type) {
    case 'risk':
      return 'text-rose-400';
    case 'compliance':
      return 'text-amber-300';
    case 'success':
      return 'text-green-400';
    case 'command':
      return 'text-sky-300';
    default:
      return 'text-slate-300';
  }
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
      text: '🚨 ALERTĂ RISC: Reguli G4 monitorizate (simulare) — Anti-Martingale (max 2%), Anti-Moonshot, Anti-Farming (max 300k). Cont #4492 rămâne în atenție.',
    };
  }

  if (cmd === '/compliance') {
    return {
      type: 'compliance',
      text: '⚠️ COMPLIANCE: Verificare pendinte pentru licența FSCA 47701 (g4trade.com) și flag-are spam Trustpilot. Decizie finală: Ionuț / Legal.',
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
    text: `✖ HERMES: Comandă necunoscută "${rawCommand.trim()}". Folosește /status, /raport, /risc, /compliance, /urgente sau /help.`,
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
    el.scrollTop = el.scrollHeight;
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
    const userLine = {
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

    const responseLine = {
      id: `h-res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: reply.type,
      timestamp: nowTs,
      text: reply.text,
    };

    setAlerts((prev) => [...prev, userLine, responseLine]);
    setCommand('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    runCommand(command);
  };

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-label="Hermes Risk și Compliance Terminal"
        className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-xl"
      >
        {/* Terminal Header */}
        <div className="flex flex-col gap-3 border-b border-slate-700 bg-slate-950/80 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between md:px-5">
          <div className="flex items-center gap-2.5">
            <Terminal className="h-4 w-4 shrink-0 text-green-400" aria-hidden="true" />
            <div>
              <h2 className="font-mono text-xs font-semibold tracking-wide text-slate-100">
                HERMES_AGENT // RISK &amp; COMPLIANCE
              </h2>
              <p className="font-mono text-[11px] text-slate-400">
                Terminal simulat G4 · Observator (Watcher)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAlerts(INITIAL_ALERTS)}
              className="inline-flex h-10 min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 font-mono text-xs text-slate-300 transition-colors hover:border-slate-500 hover:text-white md:h-8 md:min-h-[32px] md:text-[11px] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={() => setAlerts([])}
              className="inline-flex h-10 min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 font-mono text-xs text-slate-300 transition-colors hover:border-rose-500/70 hover:text-rose-400 md:h-8 md:min-h-[32px] md:text-[11px] cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Golește</span>
            </button>
          </div>
        </div>

        {/* Simulated Alerts Feed */}
        <div
          ref={feedRef}
          className="max-h-72 min-h-48 space-y-3 overflow-y-auto px-4 py-4 font-mono text-xs leading-relaxed md:px-5"
          role="log"
          aria-live="polite"
        >
          {alerts.length === 0 ? (
            <p className="text-slate-500">
              // Feed gol. Tastează /status, /raport, /urgente sau apasă Reset.
            </p>
          ) : (
            <AnimatePresence initial={false}>
              {alerts.map((alert) => (
                <motion.div
                  key={alert.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="flex items-start gap-2.5"
                >
                  <span className="shrink-0 select-none text-slate-500 tabular-nums">
                    [{alert.timestamp}]
                  </span>
                  <p className={`min-w-0 break-words ${getLineColorClass(alert.type)}`}>
                    {alert.text}
                  </p>
                </motion.div>
              ))}
            </AnimatePresence>
          )}
        </div>

        {/* Quick Command Buttons (Touch-Friendly) */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-800 bg-slate-950/50 px-4 py-2.5 md:px-5">
          {QUICK_COMMANDS.map((cmd) => (
            <button
              key={cmd}
              type="button"
              onClick={() => runCommand(cmd)}
              className="inline-flex h-9 min-h-[36px] items-center rounded-lg border border-slate-700 bg-slate-900 px-2.5 font-mono text-[11px] text-slate-300 transition-colors hover:border-green-500/60 hover:text-green-400 cursor-pointer"
            >
              {cmd}
            </button>
          ))}
        </div>

        {/* Command Line Input */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border-t border-slate-700 bg-slate-950 px-4 py-2.5 md:px-5"
        >
          <span
            className="select-none font-mono text-xs font-semibold text-green-400"
            aria-hidden="true"
          >
            hermes&gt;
          </span>
          <input
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder="/status, /raport, /urgente..."
            aria-label="Linie de comandă Hermes"
            className="h-12 min-h-[48px] flex-1 bg-transparent font-mono text-base text-slate-100 placeholder:text-slate-500 focus:outline-none md:h-10 md:min-h-[40px] md:text-xs"
          />
          <button
            type="submit"
            disabled={!command.trim()}
            aria-label="Trimite comanda Hermes"
            className="inline-flex h-12 min-h-[48px] items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 font-mono text-xs text-green-400 transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 md:h-9 md:min-h-[36px] md:text-[11px] cursor-pointer"
          >
            <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Enter</span>
          </button>
        </form>
      </section>
    </MotionConfig>
  );
}
