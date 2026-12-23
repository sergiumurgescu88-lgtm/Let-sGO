import { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  AlertTriangle,
  Bot,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Database,
  Download,
  FileCode2,
  Info,
  ShieldAlert,
  ShieldCheck,
  Webhook,
} from 'lucide-react';
import {
  HERMES_BLUEPRINT,
  serializeBlueprintJson,
  serializeBlueprintYaml,
} from '../data/hermesBlueprint';

const AGENT_STATE_STORAGE_KEY = 'g4_amx_hermes_agent_states_v1';

const SPRING_TRANSITION = {
  type: 'spring',
  stiffness: 360,
  damping: 30,
  mass: 0.85,
};

function loadInitialStates() {
  const defaults = {};
  for (const agent of HERMES_BLUEPRINT.subAgents) {
    defaults[agent.id] = agent.defaultEnabled;
  }
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(AGENT_STATE_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return { ...defaults, ...parsed };
    }
  } catch {
    // Ignore storage availability errors
  }
  return defaults;
}

function getToneMeta(tone) {
  switch (tone) {
    case 'critical':
      return {
        badge:
          'border-rose-500/30 bg-rose-500/12 text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300',
        Icon: ShieldAlert,
      };
    case 'warning':
      return {
        badge:
          'border-amber-400/40 bg-amber-400/15 text-amber-800 dark:border-amber-400/35 dark:bg-amber-400/15 dark:text-amber-300',
        Icon: AlertTriangle,
      };
    case 'ok':
      return {
        badge:
          'border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300',
        Icon: CheckCircle2,
      };
    default:
      return {
        badge:
          'border-blue-500/30 bg-blue-500/12 text-blue-700 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-300',
        Icon: Info,
      };
  }
}

function downloadTextFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function HermesCronMap() {
  const [agentStates, setAgentStates] = useState(loadInitialStates);
  const [expandedId, setExpandedId] = useState(null);
  const [copiedFormat, setCopiedFormat] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(
        AGENT_STATE_STORAGE_KEY,
        JSON.stringify(agentStates)
      );
    } catch {
      // Ignore storage errors
    }
  }, [agentStates]);

  const activeCount = HERMES_BLUEPRINT.subAgents.filter(
    (a) => agentStates[a.id]
  ).length;

  const toggleAgent = (id) => {
    setAgentStates((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleCopyJson = async () => {
    const json = serializeBlueprintJson();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(json);
      } else {
        const helper = document.createElement('textarea');
        helper.value = json;
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        document.execCommand('copy');
        document.body.removeChild(helper);
      }
      setCopiedFormat('json');
      setTimeout(() => setCopiedFormat(''), 2500);
    } catch {
      setCopiedFormat('');
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={SPRING_TRANSITION}
        aria-label="Harta cron job-urilor și sub-agenților Hermes"
        className="rounded-2xl border border-white/20 bg-white/70 p-4 shadow-xl shadow-blue-500/5 ring-1 ring-slate-900/5 backdrop-blur-xl transition-all duration-300 dark:border-slate-700/50 dark:bg-slate-900/70 dark:ring-white/5 md:p-8"
      >
        {/* Header */}
        <div className="flex flex-col gap-4 border-b border-slate-200/70 pb-5 dark:border-slate-700/50 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-blue-500/20 bg-blue-500/10 text-blue-600 dark:border-blue-400/25 dark:bg-blue-500/15 dark:text-blue-400">
              <Bot className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-bold tracking-tight text-slate-900 md:text-2xl dark:text-slate-100">
                  Orchestrare Hermes &amp; Cron Map
                </h2>
                <span className="inline-flex items-center rounded-lg border border-slate-200/80 bg-slate-100/80 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300">
                  {activeCount}/{HERMES_BLUEPRINT.subAgents.length} activi
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Structură pregătită pentru VPS Node.js ({HERMES_BLUEPRINT.timezone}) · Luni–Vineri, exclus sărbătorile legale G4.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyJson}
              className="inline-flex h-12 min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/80 px-3.5 text-xs font-semibold text-slate-700 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-md md:h-10 md:min-h-[40px] dark:border-slate-700/70 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {copiedFormat === 'json' ? (
                <>
                  <Check className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                  <span className="text-emerald-600 dark:text-emerald-400">Copiat JSON</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  <span>Copiază VPS JSON</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  serializeBlueprintJson(),
                  'hermes-blueprint.json',
                  'application/json;charset=utf-8;'
                )
              }
              className="inline-flex h-12 min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/80 px-3.5 text-xs font-semibold text-slate-700 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-md md:h-10 md:min-h-[40px] dark:border-slate-700/70 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span>JSON</span>
            </button>

            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  serializeBlueprintYaml(),
                  'hermes-blueprint.yaml',
                  'text/yaml;charset=utf-8;'
                )
              }
              className="inline-flex h-12 min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/80 px-3.5 text-xs font-semibold text-slate-700 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-md md:h-10 md:min-h-[40px] dark:border-slate-700/70 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <FileCode2 className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span>YAML</span>
            </button>
          </div>
        </div>

        {/* Watcher Security Guardrail Banner */}
        <div className="mt-5 flex items-start gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-4 py-3 text-xs leading-relaxed text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
          <p>
            <strong className="font-semibold">Gardă de securitate (Observator / Watcher):</strong>{' '}
            Sub-agenții doar observă, clasifică și propun intrări sau drafturi. Nicio automatizare nu aprobă și nu modifică{' '}
            <span className="font-mono">g4trade.com</span> ori T&amp;C fără decizia{' '}
            <strong className="font-semibold">{HERMES_BLUEPRINT.decisionAuthority}</strong>.
          </p>
        </div>

        {/* Sub-Agents Responsive Cards (Mobile-First -> Desktop 2-col or list) */}
        <div className="mt-5 flex flex-col gap-3">
          {HERMES_BLUEPRINT.subAgents.map((agent, index) => {
            const isEnabled = Boolean(agentStates[agent.id]);
            const isExpanded = expandedId === agent.id;
            const tone = getToneMeta(agent.simulatedLastRun.tone);
            const ToneIcon = tone.Icon;

            return (
              <motion.article
                key={agent.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  ...SPRING_TRANSITION,
                  delay: Math.min(index * 0.04, 0.2),
                }}
                className={`overflow-hidden rounded-2xl border backdrop-blur-md transition-all duration-300 ${
                  isEnabled
                    ? 'border-white/30 bg-white/75 shadow-lg shadow-blue-500/5 ring-1 ring-slate-900/5 hover:-translate-y-0.5 hover:shadow-xl dark:border-slate-700/60 dark:bg-slate-950/55 dark:ring-white/5'
                    : 'border-slate-200/70 bg-slate-100/50 opacity-75 dark:border-slate-800 dark:bg-slate-950/30'
                }`}
              >
                <div className="flex flex-col gap-4 p-4 lg:grid lg:grid-cols-12 lg:items-center lg:gap-4 md:p-5">
                  {/* Agent Identity */}
                  <div className="min-w-0 lg:col-span-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-sm font-bold text-slate-900 md:text-base dark:text-slate-100">
                        {agent.name}
                      </h3>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {agent.id}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {agent.responsibility}
                    </p>
                  </div>

                  {/* Cron & Next Run */}
                  <div className="flex flex-col gap-1 lg:col-span-3">
                    <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                      <CalendarClock
                        className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400"
                        aria-hidden="true"
                      />
                      <span>{agent.cronExpression}</span>
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {agent.scheduleLabel}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Următoarea execuție: {isEnabled ? agent.nextRunSample : 'Oprit'}
                    </span>
                  </div>

                  {/* Last Simulated Result */}
                  <div className="lg:col-span-3">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium ${tone.badge}`}
                    >
                      <ToneIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{agent.simulatedLastRun.result}</span>
                    </span>
                    <p className="mt-1 font-mono text-[10px] text-slate-400 tabular-nums dark:text-slate-500">
                      Simulat · {agent.simulatedLastRun.timestamp}
                    </p>
                  </div>

                  {/* Status Toggle & Details */}
                  <div className="flex items-center justify-between gap-2 lg:col-span-2 lg:justify-end">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isEnabled}
                      onClick={() => toggleAgent(agent.id)}
                      className={`inline-flex h-11 min-h-[44px] cursor-pointer items-center justify-center rounded-xl border px-3 text-xs font-semibold whitespace-nowrap transition-all duration-200 md:h-9 md:min-h-[36px] ${
                        isEnabled
                          ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400'
                          : 'border-slate-300/80 bg-white/80 text-slate-600 hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                      }`}
                    >
                      {isEnabled ? 'Activ' : 'Inactiv'}
                    </button>

                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : agent.id)}
                      aria-expanded={isExpanded}
                      aria-label={`Detalii tehnice pentru ${agent.name}`}
                      className="inline-flex h-11 min-h-[44px] w-11 min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-slate-200/80 bg-white/80 text-slate-600 transition-colors hover:bg-white hover:text-slate-900 md:h-9 md:min-h-[36px] md:w-9 md:min-w-[36px] dark:border-slate-700/80 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <ChevronDown
                        className={`h-4 w-4 transition-transform duration-200 ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>

                {/* Expandable VPS Integration Details */}
                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      key={`${agent.id}-details`}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.22 }}
                      className="overflow-hidden border-t border-slate-200/70 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/60"
                    >
                      <div className="grid grid-cols-1 gap-4 p-4 text-xs md:grid-cols-3 md:p-5">
                        <div>
                          <p className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                            <Webhook className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                            <span>Endpoint-uri apelate</span>
                          </p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {agent.endpoints.map((ep) => (
                              <code
                                key={ep}
                                className="rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-[11px] text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-sky-300"
                              >
                                {ep}
                              </code>
                            ))}
                          </div>
                        </div>

                        <div>
                          <p className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                            <Database className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                            <span>Funcții g4Database.js</span>
                          </p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {agent.databaseCalls.map((fn) => (
                              <code
                                key={fn}
                                className="rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-[11px] text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-emerald-300"
                              >
                                {fn}
                              </code>
                            ))}
                          </div>
                        </div>

                        <div>
                          <p className="font-semibold text-slate-700 dark:text-slate-200">
                            Politică &amp; Escaladare
                          </p>
                          <p className="mt-2 text-slate-600 dark:text-slate-300">
                            Mod: <code className="font-mono font-semibold">{agent.outputPolicy}</code>
                          </p>
                          <p className="mt-1 text-slate-600 dark:text-slate-300">
                            Escaladare: <strong>{agent.escalateTo}</strong>
                          </p>
                        </div>

                        {Array.isArray(agent.watchQueries) && agent.watchQueries.length > 0 && (
                          <div className="md:col-span-3">
                            <p className="font-semibold text-slate-700 dark:text-slate-200">
                              Termeni monitorizați (Google Search)
                            </p>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {agent.watchQueries.map((q) => (
                                <span
                                  key={q}
                                  className="rounded-lg border border-indigo-400/30 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-medium text-indigo-800 dark:border-indigo-400/35 dark:bg-indigo-500/15 dark:text-indigo-200"
                                >
                                  {q}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="md:col-span-3">
                          <p className="font-semibold text-slate-700 dark:text-slate-200">
                            Directivă sistem (Prompt sub-agent)
                          </p>
                          <p className="mt-1.5 rounded-xl border border-slate-200/80 bg-white/80 p-3 leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-300">
                            {agent.promptDirective}
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.article>
            );
          })}
        </div>
      </motion.section>
    </MotionConfig>
  );
}
