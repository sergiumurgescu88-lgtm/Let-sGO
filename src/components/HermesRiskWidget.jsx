import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  ChevronRight,
  CornerDownLeft,
  ExternalLink,
  FilePlus2,
  Globe,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { HERMES_BLUEPRINT } from '../data/hermesBlueprint';

const MARKET_RESEARCHER_AGENT = HERMES_BLUEPRINT.subAgents.find(
  (agent) => agent.id === 'market-researcher'
);

const RESEARCH_WATCH_QUERIES = MARKET_RESEARCHER_AGENT?.watchQueries || [
  'G4 Markets Trustpilot review nou',
  'FSCA 47701 update',
  'FundingPips T&C changes',
];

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
  { cmd: '/plan status', label: '/plan status' },
  { cmd: '/status', label: '/status' },
  { cmd: '/raport', label: '/raport' },
  { cmd: '/risc', label: '/risc' },
  { cmd: '/compliance', label: '/compliance' },
  { cmd: '/research', label: '/research' },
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
  research: {
    text: 'text-indigo-200',
    card: 'border-indigo-400/30 bg-indigo-500/[0.08]',
    accent: 'bg-indigo-400/80',
    label: 'MARKET RESEARCH',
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
      text: 'ℹ️ HERMES [COMENZI]: /plan status · /plan approve <id> · /plan reject <id> · /plan pending <id> · /status · /raport · /risc · /compliance · /research · /urgente · /clear · /help',
    };
  }

  return {
    type: 'risk',
    text: `✖ HERMES: Comandă necunoscută "${rawCommand.trim()}". Încearcă /plan status, /status, /raport, /risc, /compliance, /urgente sau /help.`,
  };
}

export default function HermesRiskWidget({
  totalProgress = 45,
  totalDays = 90,
  reportsCount = 0,
  auditCount = 0,
  blockedCount = 0,
  currentDay = 'Ziua 3 · 23.12.2026',
  onProposeAuditNote,
}) {
  const [alerts, setAlerts] = useState(INITIAL_ALERTS);
  const [command, setCommand] = useState('');
  const [activeResearchQuery, setActiveResearchQuery] = useState('');
  const [proposedIds, setProposedIds] = useState(() => new Set());
  const feedRef = useRef(null);

  useEffect(() => {
    const el = feedRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [alerts]);

  const runMarketResearch = async (query) => {
    const trimmedQuery = query.trim();
    if (!trimmedQuery || activeResearchQuery) return;

    const nowTs = getTimeStamp();
    setActiveResearchQuery(trimmedQuery);
    setAlerts((prev) => [
      ...prev,
      {
        id: `h-rs-start-${Date.now()}`,
        type: 'command',
        timestamp: nowTs,
        text: `> /research "${trimmedQuery}"`,
      },
      {
        id: `h-rs-wait-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        type: 'info',
        timestamp: nowTs,
        text: `🔎 MARKET RESEARCHER: Se verifică Google Search pentru „${trimmedQuery}”...`,
      },
    ]);

    try {
      const response = await fetch('/api/market-research-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmedQuery }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.summary) {
        throw new Error(
          data.error || 'Nu am putut obține rezultate de pe Google Search momentan.'
        );
      }

      const resultId = `h-rs-done-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setAlerts((prev) => [
        ...prev,
        {
          id: resultId,
          type: 'research',
          timestamp: getTimeStamp(),
          text: data.summary,
          research: {
            query: trimmedQuery,
            summary: data.summary,
            sources: Array.isArray(data.sources) ? data.sources : [],
            suggestedSeverity: data.suggestedSeverity || 'Atenție',
            needsValidationBy: data.needsValidationBy || 'Sergiu',
          },
        },
      ]);
    } catch (err) {
      setAlerts((prev) => [
        ...prev,
        {
          id: `h-rs-err-${Date.now()}`,
          type: 'risk',
          timestamp: getTimeStamp(),
          text: `✖ MARKET RESEARCHER: ${
            err instanceof Error
              ? err.message
              : 'Eroare la interogarea Google Search.'
          }`,
        },
      ]);
    } finally {
      setActiveResearchQuery('');
    }
  };

  const handleProposeToAudit = (alertId, research) => {
    if (!research || typeof onProposeAuditNote !== 'function') return;
    const sourcesBlock =
      research.sources.length > 0
        ? `\nSurse:\n${research.sources.map((s) => `- ${s.title}: ${s.url}`).join('\n')}`
        : '\nSurse: Fără linkuri directe returnate.';

    onProposeAuditNote({
      id: `mr-${Date.now()}`,
      stageId: 1,
      severitate: research.suggestedSeverity || 'Atenție',
      observatie: `[Market Researcher · Google Search] „${research.query}”\n\nRezumat:\n${research.summary}${sourcesBlock}\n\nStatus: Propunere generată automat — necesită validarea lui Sergiu (Observator) înainte de escaladare către Ionuț / Legal.`,
    });

    setProposedIds((prev) => {
      const next = new Set(prev);
      next.add(alertId);
      return next;
    });
  };

  const runPlanCommand = async (rawCommand) => {
    const match = /^\/plan(?:\s+(status|approve|reject|pending)(?:\s+(\d+))?)?$/i.exec(
      rawCommand.trim()
    );
    const nowTs = getTimeStamp();
    const userEntry = {
      id: `h-plan-cmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'command',
      timestamp: nowTs,
      text: `> ${rawCommand.trim()}`,
    };

    if (!match) {
      setAlerts((prev) => [
        ...prev,
        userEntry,
        {
          id: `h-plan-help-${Date.now()}`,
          type: 'info',
          timestamp: nowTs,
          text: 'ℹ️ Comenzi /plan disponibile: /plan status · /plan approve <id> · /plan reject <id> · /plan pending <id>',
        },
      ]);
      return;
    }

    const sub = (match[1] || 'status').toLowerCase();
    const targetId = match[2] ? Number(match[2]) : null;

    setAlerts((prev) => [...prev, userEntry]);

    try {
      const response = await fetch('/api/g4-plan', { cache: 'no-cache' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} la citirea /api/g4-plan`);
      }
      const data = await response.json();
      const decisions = Array.isArray(data.decisions) ? data.decisions : [];

      if (sub === 'status') {
        const iconMap = { approved: '✅', rejected: '❌', pending: '⏳' };
        const approved = decisions.filter((d) => d.status === 'approved').length;
        const pending = decisions.filter((d) => d.status === 'pending').length;
        const rejected = decisions.filter((d) => d.status === 'rejected').length;
        const lines = decisions.map(
          (d) => `${iconMap[d.status] || '•'} #${d.id} [${d.status}] ${d.decision} (${d.who} · ${d.deadline})`
        );

        setAlerts((prev) => [
          ...prev,
          {
            id: `h-plan-status-${Date.now()}`,
            type: 'info',
            timestamp: getTimeStamp(),
            text: `📋 HERMES [/plan status] · Aprobate: ${approved} · În așteptare: ${pending} · Respinse: ${rejected}\n${lines.join('\n')}`,
          },
        ]);
        return;
      }

      if (!targetId) {
        setAlerts((prev) => [
          ...prev,
          {
            id: `h-plan-err-${Date.now()}`,
            type: 'compliance',
            timestamp: getTimeStamp(),
            text: `⚠️ Lipsește ID-ul deciziei. Exemplu: /plan ${sub} 3`,
          },
        ]);
        return;
      }

      const target = decisions.find((d) => d.id === targetId);
      if (!target) {
        setAlerts((prev) => [
          ...prev,
          {
            id: `h-plan-404-${Date.now()}`,
            type: 'risk',
            timestamp: getTimeStamp(),
            text: `✖ Decizia #${targetId} nu a fost găsită în g4_plan.json.`,
          },
        ]);
        return;
      }

      const actionLabel = {
        approve: 'approved',
        reject: 'rejected',
        pending: 'pending',
      }[sub];

      const actionRo = {
        approve: 'aprobată',
        reject: 'respinsă',
        pending: 'pusă în așteptare',
      }[sub];

      setAlerts((prev) => [
        ...prev,
        {
          id: `h-plan-prop-${Date.now()}`,
          type: 'compliance',
          timestamp: getTimeStamp(),
          text: `🛡️ GUARDRAIL [PROPOSE ONLY]: Decizia #${target.id} („${target.decision}”) este propusă ca "${actionLabel}" (${actionRo}). Pentru scriere în g4_plan.json, confirmă în tab-ul Plan G4 → Admin Panel (necesită JWT admin) sau trimite comanda pe botul Telegram autorizat de pe VPS (scripts/hermesPlanCommands.js).`,
        },
      ]);
    } catch (err) {
      setAlerts((prev) => [
        ...prev,
        {
          id: `h-plan-fail-${Date.now()}`,
          type: 'risk',
          timestamp: getTimeStamp(),
          text: `✖ HERMES [/plan]: ${err instanceof Error ? err.message : 'Eroare la citirea planului G4.'}`,
        },
      ]);
    }
  };

  const runCommand = (rawInput) => {
    const trimmed = rawInput.trim();
    if (!trimmed) return;

    const lower = trimmed.toLowerCase();
    if (lower === '/clear') {
      setAlerts([]);
      setCommand('');
      return;
    }

    if (lower === '/plan' || lower.startsWith('/plan ')) {
      setCommand('');
      runPlanCommand(trimmed);
      return;
    }

    if (lower === '/research' || lower.startsWith('/research ')) {
      const customQuery = trimmed.slice(9).trim();
      setCommand('');
      runMarketResearch(customQuery || RESEARCH_WATCH_QUERIES[0]);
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
                    <p className={`whitespace-pre-wrap break-words text-xs leading-relaxed ${style.text}`}>
                      {alert.text}
                    </p>

                    {alert.research && (
                      <div className="mt-3 space-y-2.5 border-t border-indigo-400/20 pt-2.5">
                        {alert.research.sources.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-[10px] font-semibold tracking-wider text-indigo-300/90 uppercase">
                              Surse citate (Google Search)
                            </p>
                            <ul className="space-y-1">
                              {alert.research.sources.map((src) => (
                                <li key={src.url}>
                                  <a
                                    href={src.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex max-w-full items-center gap-1 text-[11px] text-sky-300 underline decoration-sky-400/40 underline-offset-2 transition-colors hover:text-sky-200"
                                  >
                                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                                    <span className="truncate">{src.title}</span>
                                  </a>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[10px] text-amber-300/90">
                            Necesită validare: {alert.research.needsValidationBy} · Severitate propusă:{' '}
                            <strong>{alert.research.suggestedSeverity}</strong>
                          </span>

                          {typeof onProposeAuditNote === 'function' && (
                            <button
                              type="button"
                              onClick={() => handleProposeToAudit(alert.id, alert.research)}
                              className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-all duration-200 md:min-h-[30px] ${
                                proposedIds.has(alert.id)
                                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                  : 'border-indigo-400/40 bg-indigo-500/20 text-indigo-100 hover:border-indigo-300/70 hover:bg-indigo-500/30'
                              }`}
                            >
                              <FilePlus2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>
                                {proposedIds.has(alert.id)
                                  ? 'Propunere trimisă în Audit'
                                  : 'Propune notă în Audit'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </motion.article>
                );
              })}
            </AnimatePresence>
          )}
        </div>

        {/* Market Researcher (Google Search Grounding) Bar */}
        <div className="border-t border-slate-800/80 bg-indigo-950/20 px-4 py-3 md:px-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-indigo-300">
              <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>market-researcher · Google Search</span>
            </span>
            <span className="font-mono text-[10px] text-slate-400">
              Cron: Luni 10:00
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {RESEARCH_WATCH_QUERIES.map((q) => {
              const isRunning = activeResearchQuery === q;
              return (
                <motion.button
                  key={q}
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  disabled={Boolean(activeResearchQuery)}
                  onClick={() => runMarketResearch(q)}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-indigo-400/30 bg-slate-900/75 px-2.5 text-[11px] font-medium text-indigo-200 transition-all duration-200 hover:border-indigo-400/60 hover:bg-indigo-500/20 hover:text-white disabled:cursor-wait disabled:opacity-60 md:min-h-[30px]"
                >
                  {isRunning ? (
                    <Loader2 className="h-3 w-3 shrink-0 animate-spin" aria-hidden="true" />
                  ) : (
                    <Globe className="h-3 w-3 shrink-0 text-indigo-400" aria-hidden="true" />
                  )}
                  <span>{q}</span>
                </motion.button>
              );
            })}
          </div>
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
