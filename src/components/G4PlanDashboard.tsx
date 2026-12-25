import { useEffect, useMemo, useState } from 'react';
import { MotionConfig, motion } from 'framer-motion';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Target,
  Terminal,
  TrendingUp,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

type UrgencyStatus = 'critical' | 'high' | 'medium';
type DecisionStatus = 'pending' | 'approved' | 'rejected';

interface PlanMeta {
  title: string;
  source?: string;
  periodLabel?: string;
  startDate: string;
  endDate: string;
  workingDays: number;
  excludedHolidaysCount?: number;
  holidays: string[];
  holidayLabels?: string[];
}

interface PlanOverview {
  startingPoint: {
    trustpilot: {
      deletedReviews: string;
      cause: string;
    };
    wikifx: {
      g4Markets: {
        score: number;
        maxScore: number;
      };
      g4Trade: {
        score: number;
        maxScore: number;
        regulationScore: string;
      };
    };
  };
  technicalFoundation: {
    dashboard: string;
    tabsCount: number;
    highlightedTabs: string[];
    dataSources: string[];
  };
  budget: {
    monthly: {
      label: string;
      minUsd: number;
      maxUsd: number;
      items: Array<{ name: string; estimate: string }>;
    };
    oneTime: {
      name: string;
      label: string;
      minUsd: number;
      maxUsd: number;
      requiresSeparateApproval: boolean;
      note: string;
    };
  };
}

interface UrgencyPhase {
  phase: number;
  name: string;
  days: string;
  description: string;
  actions: string[];
}

interface UrgencySolution {
  name: string;
  description: string;
  math?: string;
  impact?: string;
}

interface TcGapItem {
  id: number;
  ruleKey: string;
  gap: string;
  risk: string;
  solution: string;
  enforcement: string;
  hermesCheck: string;
}

interface AdditionalClauseItem {
  id: string;
  ruleKey: string;
  name: string;
  rule: string;
  hermesParameter?: Record<string, string | number | boolean>;
}

interface ImplementationPhaseItem {
  phase: number;
  window: string;
  title: string;
  cost: string;
}

interface UrgencyItem {
  id: number;
  title: string;
  status: UrgencyStatus;
  description?: string;
  actions?: string[];
  deadline?: string;
  responsible?: string;
  tcGaps?: TcGapItem[];
  additionalClauses?: AdditionalClauseItem[];
  implementationPhases?: ImplementationPhaseItem[];
  phases?: UrgencyPhase[];
  targets?: Record<string, string>;
  solutions?: UrgencySolution[];
}

interface WikiFxSolution {
  name: string;
  category: string;
  currentScore?: number;
  targetScore?: number;
  actions: string[];
}

interface WikiFxData {
  currentScore: number;
  targetScore: number;
  solutions: WikiFxSolution[];
}

interface TimelineItem {
  week: string;
  actions: string[];
  responsible: string;
}

interface BudgetData {
  monthly: {
    trustpilot: number;
    email: number;
    ai: number;
    total: number;
  };
  oneTime: {
    riskFlags: string;
    legal: string;
  };
}

interface DecisionItem {
  id: number;
  decision: string;
  who: string;
  deadline: string;
  status: DecisionStatus;
}

interface TrustpilotStrategy {
  benchmarks: Array<{ brand: string; rating: number; reviews: string }>;
  targets: Array<{ horizon: string; reviews: string; rating: string }>;
  invitationRules: {
    allowedTriggers: Array<{ key: string; description: string }>;
    neutralText: string;
    incentivesAllowed: boolean;
    incentivesPolicy: string;
    requireNeutralTone: boolean;
  };
}

interface WikiFxStrategy {
  currentBreakdown: {
    reglementare: number;
    controlRisc: number;
    software: number;
    business: string;
    reputatie: number;
  };
  targetScore: string;
  actionPlan: Array<{
    step: number;
    action: string;
    softwareHighlights?: string[];
    incentivesAllowed?: boolean;
    maxResponseHours?: number;
  }>;
}

interface RiskMitigationItem {
  id: number;
  risk: string;
  probability: 'Mare' | 'Medie' | 'Mică' | string;
  mitigation: string;
}

interface PostMeetingActions {
  source: string;
  status: string;
  sergiu: string[];
  ionut_echipa_g4: string[];
}

interface SystemLogicData {
  source_of_truth: string;
  roles: {
    observer: string;
    admin: string;
  };
  hermes_commands: {
    existing: Array<{ command: string; purpose: string }>;
    plan_management: Array<{ command: string; auth: string; effect: string }>;
  };
  system_rules: Array<{
    id: string;
    name: string;
    trigger: string;
    phase: string;
    block_immediately: boolean;
    actions: string[];
    badge_color?: string;
    db_record_type?: string;
  }>;
  user_stories: Array<{
    id: string;
    as_a: string;
    i_want: string;
    so_that: string;
    acceptance_criteria: string[];
  }>;
  api_contracts: Array<{
    method: string;
    endpoint: string;
    auth: string;
    body?: string;
    status: string;
    purpose: string;
  }>;
}

interface G4PlanData {
  meta: PlanMeta;
  overview?: PlanOverview;
  urgencies: UrgencyItem[];
  wikifx: WikiFxData;
  trustpilot_strategy?: TrustpilotStrategy;
  wikifx_strategy?: WikiFxStrategy;
  timeline: TimelineItem[];
  timeline_90_days?: TimelineItem[];
  risk_mitigation?: RiskMitigationItem[];
  action_items_post_meeting?: PostMeetingActions;
  system_logic?: SystemLogicData;
  budget: BudgetData;
  decisions: DecisionItem[];
}

interface G4PlanDashboardProps {
  externalIsDark?: boolean;
}

const DECISIONS_STORAGE_KEY = 'g4_amx_strategic_decisions_v1';
const TIMELINE_PROGRESS_KEY = 'g4_amx_strategic_timeline_v1';

const FADE_TRANSITION = {
  duration: 0.3,
  ease: [0.16, 1, 0.3, 1] as const,
};

function readStoredMap<T extends Record<string, unknown>>(key: string): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {} as T;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as T) : ({} as T);
  } catch {
    return {} as T;
  }
}

function formatDateRo(iso: string): string {
  if (!iso || !iso.includes('-')) return iso;
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

function parseWeekRange(weekLabel: string): { start: number; end: number } {
  const parts = weekLabel.split('-').map((p) => Number(p.trim()));
  if (parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
    return { start: parts[0], end: parts[1] };
  }
  const single = Number(weekLabel.trim());
  return { start: Number.isNaN(single) ? 1 : single, end: Number.isNaN(single) ? 1 : single };
}

function computeCalendarWeekProgress(startDateIso: string, weekLabel: string): number {
  const start = new Date(`${startDateIso}T00:00:00Z`).getTime();
  if (Number.isNaN(start)) return 0;
  const now = Date.now();
  const elapsedWeeks = (now - start) / (7 * 24 * 60 * 60 * 1000);
  const { start: wStart, end: wEnd } = parseWeekRange(weekLabel);
  const rangeStart = wStart - 1;
  const rangeEnd = wEnd;
  if (elapsedWeeks <= rangeStart) return 0;
  if (elapsedWeeks >= rangeEnd) return 100;
  return Math.round(((elapsedWeeks - rangeStart) / (rangeEnd - rangeStart)) * 100);
}

function getUrgencyStyles(status: UrgencyStatus) {
  switch (status) {
    case 'critical':
      return {
        card: 'bg-red-100 border-red-500 text-red-950 dark:bg-red-950/45 dark:border-red-500/80 dark:text-red-100',
        divider: 'border-red-300/80 dark:border-red-500/30',
        panel: 'bg-white/75 border-red-200 dark:bg-slate-950/60 dark:border-red-500/30',
        labelText: 'text-red-800 dark:text-red-300',
        subText: 'text-red-900/80 dark:text-red-200/85',
        icon: AlertTriangle,
        label: 'Critic',
      };
    case 'high':
      return {
        card: 'bg-yellow-100 border-yellow-500 text-yellow-950 dark:bg-amber-950/40 dark:border-amber-500/80 dark:text-amber-100',
        divider: 'border-yellow-300/80 dark:border-amber-500/30',
        panel: 'bg-white/75 border-yellow-200 dark:bg-slate-950/60 dark:border-amber-500/30',
        labelText: 'text-yellow-900 dark:text-amber-300',
        subText: 'text-yellow-950/80 dark:text-amber-200/85',
        icon: ShieldAlert,
        label: 'Prioritate ridicată',
      };
    default:
      return {
        card: 'bg-blue-100 border-blue-500 text-blue-950 dark:bg-blue-950/45 dark:border-blue-500/80 dark:text-blue-100',
        divider: 'border-blue-300/80 dark:border-blue-500/30',
        panel: 'bg-white/75 border-blue-200 dark:bg-slate-950/60 dark:border-blue-500/30',
        labelText: 'text-blue-900 dark:text-blue-300',
        subText: 'text-blue-950/80 dark:text-blue-200/85',
        icon: Clock,
        label: 'Mediu',
      };
  }
}

function getDecisionStatusMeta(status: DecisionStatus) {
  switch (status) {
    case 'approved':
      return {
        label: 'Aprobat',
        className:
          'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
        Icon: CheckCircle,
      };
    case 'rejected':
      return {
        label: 'Respins',
        className: 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300',
        Icon: XCircle,
      };
    default:
      return {
        label: 'În așteptare',
        className: 'bg-yellow-100 text-yellow-800 dark:bg-amber-500/20 dark:text-amber-300',
        Icon: Clock,
      };
  }
}

const TARGET_KEY_LABELS: Record<string, string> = {
  '30days': '30 zile',
  '90days': '90 zile',
  '6months': '6 luni',
};

export default function G4PlanDashboard({ externalIsDark }: G4PlanDashboardProps) {
  const [plan, setPlan] = useState<G4PlanData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedUrgencies, setExpandedUrgencies] = useState<Record<number, boolean>>({
    1: true,
  });
  const [decisionOverrides, setDecisionOverrides] = useState<Record<string, DecisionStatus>>(() =>
    readStoredMap<Record<string, DecisionStatus>>(DECISIONS_STORAGE_KEY)
  );
  const [completedWeeks, setCompletedWeeks] = useState<Record<string, boolean>>(() =>
    readStoredMap<Record<string, boolean>>(TIMELINE_PROGRESS_KEY)
  );

  const isDark =
    typeof externalIsDark === 'boolean'
      ? externalIsDark
      : typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

  const fetchPlan = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/g4-plan', { cache: 'no-cache' });
      if (!response.ok) {
        let detail = `HTTP ${response.status}`;
        try {
          const errJson = await response.json();
          if (errJson?.error) detail = String(errJson.error);
        } catch {
          // Keep HTTP status fallback
        }
        throw new Error(detail);
      }
      const data: G4PlanData = await response.json();
      setPlan(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Eroare necunoscută la încărcarea planului.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlan();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(DECISIONS_STORAGE_KEY, JSON.stringify(decisionOverrides));
    } catch {
      // Ignore storage errors
    }
  }, [decisionOverrides]);

  useEffect(() => {
    try {
      localStorage.setItem(TIMELINE_PROGRESS_KEY, JSON.stringify(completedWeeks));
    } catch {
      // Ignore storage errors
    }
  }, [completedWeeks]);

  const toggleUrgency = (id: number) => {
    setExpandedUrgencies((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const setDecisionStatus = (id: number, status: DecisionStatus) => {
    setDecisionOverrides((prev) => ({ ...prev, [String(id)]: status }));
  };

  const toggleDecisionCheckbox = (id: number, currentStatus: DecisionStatus) => {
    setDecisionStatus(id, currentStatus === 'approved' ? 'pending' : 'approved');
  };

  const toggleWeekCompleted = (week: string) => {
    setCompletedWeeks((prev) => ({ ...prev, [week]: !prev[week] }));
  };

  const effectiveDecisions = useMemo(() => {
    if (!plan) return [];
    return plan.decisions.map((item) => ({
      ...item,
      status: decisionOverrides[String(item.id)] ?? item.status,
    }));
  }, [plan, decisionOverrides]);

  const decisionCounts = useMemo(() => {
    return effectiveDecisions.reduce(
      (acc, d) => {
        acc[d.status] += 1;
        return acc;
      },
      { pending: 0, approved: 0, rejected: 0 }
    );
  }, [effectiveDecisions]);

  const wikiFxOverallData = useMemo(() => {
    if (!plan) return [];
    return [
      { name: 'Scor curent', scor: plan.wikifx.currentScore, fill: isDark ? '#f87171' : '#dc2626' },
      { name: 'Scor țintă', scor: plan.wikifx.targetScore, fill: isDark ? '#34d399' : '#16a34a' },
    ];
  }, [plan, isDark]);

  const wikiFxCategoriesData = useMemo(() => {
    if (!plan) return [];
    return plan.wikifx.solutions
      .filter((s) => typeof s.currentScore === 'number' && typeof s.targetScore === 'number')
      .map((s) => ({
        categorie: s.category,
        Curent: s.currentScore ?? 0,
        Țintă: s.targetScore ?? 0,
      }));
  }, [plan]);

  const hasLocalDecisionChanges = Object.keys(decisionOverrides).length > 0;

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl p-4 md:p-8" aria-busy="true">
        <div className="animate-pulse space-y-6">
          <div className="h-9 w-72 rounded-xl bg-slate-200 dark:bg-slate-800" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="h-24 rounded-2xl bg-slate-200/80 dark:bg-slate-800/70" />
            ))}
          </div>
          <div className="h-64 rounded-2xl bg-slate-200/80 dark:bg-slate-800/70" />
          <div className="h-56 rounded-2xl bg-slate-200/80 dark:bg-slate-800/70" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl p-4 md:p-8">
        <div
          role="alert"
          className="rounded-2xl border border-red-300 bg-red-50 p-6 text-red-900 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-100"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
            <div className="space-y-3">
              <div>
                <h2 className="font-display text-lg font-bold">Eroare la încărcarea planului G4</h2>
                <p className="mt-1 text-sm text-red-800 dark:text-red-200">{error}</p>
              </div>
              <button
                type="button"
                onClick={fetchPlan}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-800 dark:bg-red-600 dark:hover:bg-red-500"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Reîncearcă</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="mx-auto max-w-3xl p-4 md:p-8">
        <p className="text-sm text-slate-600 dark:text-slate-400">Planul nu a fost găsit.</p>
      </div>
    );
  }

  const wikiFxGap = (plan.wikifx.targetScore - plan.wikifx.currentScore).toFixed(2);
  const wikiFxProgressPct = Math.min(
    100,
    Math.round((plan.wikifx.currentScore / plan.wikifx.targetScore) * 100)
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto max-w-7xl space-y-10 p-4 pb-24 md:p-8 md:pb-12">
        {/* a) OVERVIEW (Meta + Buget + Timeline vizual) */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={FADE_TRANSITION}
          className="space-y-6"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Date live din API <span aria-hidden="true">·</span> `/api/g4-plan`
              </p>
              <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-100">
                {plan.meta.title}
              </h1>
            </div>

            <button
              type="button"
              onClick={fetchPlan}
              className="inline-flex h-10 min-h-[40px] shrink-0 cursor-pointer items-center justify-center gap-2 self-start whitespace-nowrap rounded-xl border border-slate-200 bg-white/90 px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:self-auto dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reîmprospătează</span>
            </button>
          </div>

          {/* KPI Summary Row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <p className="text-xs font-medium">Perioadă</p>
                <Calendar className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-base font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
                {formatDateRo(plan.meta.startDate)} – {formatDateRo(plan.meta.endDate)}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {plan.meta.holidays.length} sărbători legale excluse
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <p className="text-xs font-medium">Zile lucrătoare</p>
                <Clock className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
                {plan.meta.workingDays}
              </p>
              <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                {plan.meta.holidays.map((h) => formatDateRo(h).slice(0, 5)).join(', ')}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <p className="text-xs font-medium">Buget lunar</p>
                <Wallet className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
                {plan.overview?.budget.monthly.label ?? `$${plan.budget.monthly.total}`}
              </p>
              <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                {plan.overview
                  ? plan.overview.budget.monthly.items.map((i) => `${i.name} ${i.estimate}`).join(' · ')
                  : `TP $${plan.budget.monthly.trustpilot} · Email $${plan.budget.monthly.email} · AI $${plan.budget.monthly.ai}`}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <p className="text-xs font-medium">Costuri unice</p>
                <Target className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-lg font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
                {plan.overview?.budget.oneTime.label ?? `$${plan.budget.oneTime.riskFlags}`}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {plan.overview
                  ? `${plan.overview.budget.oneTime.name} · ${plan.overview.budget.oneTime.note}`
                  : `Risk flags · Legal: ${plan.budget.oneTime.legal}`}
              </p>
            </div>
          </div>

          {/* Starting Point + Technical Foundation (from G4 Markets presentation) */}
          {plan.overview && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Situația de start
                </h2>
                <div className="mt-4 space-y-4">
                  <div className="rounded-xl border border-red-200/80 bg-red-50/70 p-3.5 dark:border-red-500/30 dark:bg-red-950/35">
                    <p className="text-xs font-semibold text-red-900 dark:text-red-300">
                      Trustpilot · {plan.overview.startingPoint.trustpilot.deletedReviews} review-uri șterse
                    </p>
                    <p className="mt-0.5 text-xs text-red-800/90 dark:text-red-200/80">
                      Cauză: {plan.overview.startingPoint.trustpilot.cause}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          WikiFX G4 Markets
                        </span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                          {plan.overview.startingPoint.wikifx.g4Markets.score} /{' '}
                          {plan.overview.startingPoint.wikifx.g4Markets.maxScore}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className="h-full origin-left rounded-full bg-red-500"
                          style={{
                            transform: `scaleX(${
                              plan.overview.startingPoint.wikifx.g4Markets.score /
                              plan.overview.startingPoint.wikifx.g4Markets.maxScore
                            })`,
                          }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          WikiFX G4Trade (Reglementare:{' '}
                          {plan.overview.startingPoint.wikifx.g4Trade.regulationScore})
                        </span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                          {plan.overview.startingPoint.wikifx.g4Trade.score} /{' '}
                          {plan.overview.startingPoint.wikifx.g4Trade.maxScore}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className="h-full origin-left rounded-full bg-rose-600"
                          style={{
                            transform: `scaleX(${
                              plan.overview.startingPoint.wikifx.g4Trade.score /
                              plan.overview.startingPoint.wikifx.g4Trade.maxScore
                            })`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                    Bază tehnică existentă
                  </h2>
                  <span className="font-mono text-xs font-medium text-blue-700 dark:text-blue-400">
                    {plan.overview.technicalFoundation.dashboard}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                  Dashboard cu{' '}
                  <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                    {plan.overview.technicalFoundation.tabsCount} tab-uri
                  </span>{' '}
                  active deja în producție.
                </p>

                <div className="mt-3 text-xs text-slate-700 dark:text-slate-300">
                  <p className="mb-1.5 font-semibold text-slate-500 dark:text-slate-400">
                    Tab-uri cheie
                  </p>
                  <p className="leading-relaxed">
                    {plan.overview.technicalFoundation.highlightedTabs.join(' · ')}
                  </p>
                </div>

                <div className="mt-4 border-t border-slate-200/80 pt-3 text-xs dark:border-slate-800">
                  <p className="mb-1 font-semibold text-slate-500 dark:text-slate-400">
                    Surse de date integrate
                  </p>
                  <p className="font-mono text-slate-800 dark:text-slate-200">
                    {plan.overview.technicalFoundation.dataSources.join(' · ')}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Visual Timeline with Progress Bars per Week */}
          <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs backdrop-blur-md md:p-6 dark:border-slate-800 dark:bg-slate-900/75">
            <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                Timeline vizual (13 săptămâni)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Glisează orizontal pe mobil sau apasă pe bifă pentru a marca finalizarea.
              </p>
            </div>

            <div className="-mx-2 flex snap-x snap-mandatory gap-3 overflow-x-auto px-2 pb-2 md:mx-0 md:flex-col md:gap-4 md:overflow-visible md:px-0 md:pb-0">
              {plan.timeline.map((item) => {
                const isManuallyDone = Boolean(completedWeeks[item.week]);
                const calendarPct = computeCalendarWeekProgress(plan.meta.startDate, item.week);
                const progressPct = isManuallyDone ? 100 : calendarPct;

                return (
                  <div
                    key={item.week}
                    className="w-[82vw] max-w-[330px] shrink-0 snap-start rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 transition-colors md:w-full md:max-w-none md:shrink dark:border-slate-800 dark:bg-slate-950/50"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => toggleWeekCompleted(item.week)}
                          aria-pressed={isManuallyDone}
                          aria-label={`Marchează săptămâna ${item.week} ca finalizată`}
                          className={`inline-flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl border transition-colors ${
                            isManuallyDone
                              ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500'
                              : 'border-slate-300 bg-white text-transparent hover:border-blue-500 dark:border-slate-600 dark:bg-slate-900'
                          }`}
                        >
                          <Check className="h-5 w-5" aria-hidden="true" />
                        </button>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            Săptămâna {item.week}
                          </p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            Responsabil: {item.responsible}
                          </p>
                        </div>
                      </div>

                      <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-300">
                        {progressPct}%
                      </span>
                    </div>

                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className={`h-full origin-left rounded-full transition-transform duration-300 ease-out ${
                          isManuallyDone
                            ? 'bg-emerald-600 dark:bg-emerald-500'
                            : 'bg-blue-600 dark:bg-blue-500'
                        }`}
                        style={{ transform: `scaleX(${progressPct / 100})` }}
                      />
                    </div>

                    <ul className="mt-3 grid grid-cols-1 gap-1.5 text-sm text-slate-700 sm:grid-cols-3 md:text-xs dark:text-slate-300">
                      {item.actions.map((action, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span
                            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400 dark:bg-slate-500"
                            aria-hidden="true"
                          />
                          <span>{action}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        </motion.section>

        {/* b) URGENȚE (Expandable Cards) */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...FADE_TRANSITION, delay: 0.05 }}
          className="space-y-4"
        >
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Urgențe strategice
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Apasă pe orice card pentru a vedea acțiunile, fazele și țintele.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {plan.urgencies.map((urgency) => {
              const styles = getUrgencyStyles(urgency.status);
              const StatusIcon = styles.icon;
              const isExpanded = Boolean(expandedUrgencies[urgency.id]);

              return (
                <article
                  key={urgency.id}
                  className={`rounded-2xl border-2 transition-shadow duration-200 lg:col-span-2 ${styles.card}`}
                >
                  <button
                    type="button"
                    onClick={() => toggleUrgency(urgency.id)}
                    aria-expanded={isExpanded}
                    className="flex w-full cursor-pointer items-start justify-between gap-4 p-5 text-left"
                  >
                    <div className="flex items-start gap-3">
                      <StatusIcon
                        className={`mt-0.5 h-5 w-5 shrink-0 ${styles.labelText}`}
                        aria-hidden="true"
                      />
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                          <span className={styles.labelText}>{styles.label}</span>
                          {urgency.deadline && (
                            <>
                              <span aria-hidden="true" className={styles.subText}>
                                ·
                              </span>
                              <span className={`font-mono tabular-nums ${styles.subText}`}>
                                Termen: {formatDateRo(urgency.deadline)}
                              </span>
                            </>
                          )}
                          {urgency.responsible && (
                            <>
                              <span aria-hidden="true" className={styles.subText}>
                                ·
                              </span>
                              <span className={styles.subText}>{urgency.responsible}</span>
                            </>
                          )}
                        </div>
                        <h3 className="font-display text-lg font-bold tracking-tight sm:text-xl">
                          {urgency.title}
                        </h3>
                        {urgency.description && (
                          <p className={`text-sm ${styles.subText}`}>{urgency.description}</p>
                        )}
                      </div>
                    </div>

                    <span className={`mt-1 shrink-0 ${styles.labelText}`}>
                      {isExpanded ? (
                        <ChevronUp className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-5 w-5" aria-hidden="true" />
                      )}
                    </span>
                  </button>

                  {isExpanded && (
                    <div className={`border-t px-5 pt-4 pb-5 ${styles.divider}`}>
                      {urgency.actions && urgency.actions.length > 0 && (
                        <div>
                          <p className={`mb-2 text-xs font-semibold ${styles.labelText}`}>
                            Acțiuni necesare
                          </p>
                          <ul className="space-y-2 text-sm">
                            {urgency.actions.map((action, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <CheckCircle
                                  className={`mt-0.5 h-4 w-4 shrink-0 ${styles.labelText}`}
                                  aria-hidden="true"
                                />
                                <span>{action}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {urgency.tcGaps && urgency.tcGaps.length > 0 && (
                        <div className="mb-5">
                          <p className={`mb-2.5 text-xs font-semibold ${styles.labelText}`}>
                            Cele 6 goluri actuale în T&amp;C și soluția lor
                          </p>
                          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                            {urgency.tcGaps.map((item) => (
                              <div
                                key={item.id}
                                className={`rounded-xl border p-3.5 ${styles.panel}`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <h4 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                                    {item.id}. {item.gap}
                                  </h4>
                                </div>
                                <p className="mt-1.5 text-xs text-red-700 dark:text-red-300">
                                  <span className="font-semibold">Risc:</span> {item.risk}
                                </p>
                                <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                                  <span className="font-semibold">Soluție:</span> {item.solution}
                                </p>
                                <p className="mt-2 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                                  ruleKey: {item.ruleKey}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {urgency.additionalClauses && urgency.additionalClauses.length > 0 && (
                        <div className="mb-5">
                          <p className={`mb-2.5 text-xs font-semibold ${styles.labelText}`}>
                            Cele 3 clauze noi (nucleul de risc Hermes)
                          </p>
                          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                            {urgency.additionalClauses.map((clause) => (
                              <div
                                key={clause.id}
                                className={`rounded-xl border p-3.5 ${styles.panel}`}
                              >
                                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                                  {clause.name}
                                </h4>
                                <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                                  {clause.rule}
                                </p>
                                <p className="mt-2 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                                  {clause.ruleKey}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {urgency.implementationPhases && urgency.implementationPhases.length > 0 && (
                        <div className="mb-5">
                          <p className={`mb-2.5 text-xs font-semibold ${styles.labelText}`}>
                            Fazele de implementare T&amp;C &amp; Risk Flags
                          </p>
                          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                            {urgency.implementationPhases.map((imp) => (
                              <div
                                key={imp.phase}
                                className={`rounded-xl border p-3.5 ${styles.panel}`}
                              >
                                <div className="flex items-baseline justify-between gap-2">
                                  <span className="font-mono text-xs font-semibold text-amber-700 dark:text-amber-300">
                                    Faza {imp.phase} · {imp.window}
                                  </span>
                                  <span className="font-mono text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                                    {imp.cost}
                                  </span>
                                </div>
                                <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-slate-100">
                                  {imp.title}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {urgency.phases && urgency.phases.length > 0 && (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          {urgency.phases.map((phase) => (
                            <div
                              key={phase.phase}
                              className={`rounded-xl border p-4 ${styles.panel}`}
                            >
                              <div className="flex items-baseline justify-between gap-2">
                                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                                  Faza {phase.phase}: {phase.name}
                                </h4>
                                <span className="shrink-0 font-mono text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
                                  Zilele {phase.days}
                                </span>
                              </div>
                              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                                {phase.description}
                              </p>
                              <ul className="mt-3 space-y-1.5 text-xs text-slate-800 dark:text-slate-200">
                                {phase.actions.map((act, idx) => (
                                  <li key={idx} className="flex items-start gap-2">
                                    <span
                                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"
                                      aria-hidden="true"
                                    />
                                    <span>{act}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      )}

                      {urgency.targets && (
                        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                          {Object.entries(urgency.targets).map(([period, targetText]) => (
                            <div key={period} className={`rounded-xl border p-3 ${styles.panel}`}>
                              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                Țintă {TARGET_KEY_LABELS[period] ?? period}
                              </p>
                              <p className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                                {targetText}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      {urgency.solutions && urgency.solutions.length > 0 && (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                          {urgency.solutions.map((sol, idx) => (
                            <div key={idx} className={`rounded-xl border p-4 ${styles.panel}`}>
                              <h4 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                                {sol.name}
                              </h4>
                              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                                {sol.description}
                              </p>
                              {sol.math && (
                                <p className="mt-2 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                                  Calcul: {sol.math}
                                </p>
                              )}
                              {sol.impact && (
                                <p className="mt-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                  Impact: {sol.impact}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </motion.section>

        {/* c) WIKIFX (Scor curent vs target + soluții) */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...FADE_TRANSITION, delay: 0.08 }}
          className="space-y-5"
        >
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              WikiFX: Scor curent vs. țintă
            </h2>
            <p className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
              Diferență de recuperat: +{wikiFxGap} puncte
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Score Charts */}
            <div className="space-y-5 rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs backdrop-blur-md lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/75">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Scor actual WikiFX
                  </p>
                  <p className="mt-1 font-mono text-3xl font-bold text-red-600 tabular-nums dark:text-red-400">
                    {plan.wikifx.currentScore.toFixed(2)}
                  </p>
                </div>
                <TrendingUp className="mb-2 h-5 w-5 text-slate-400" aria-hidden="true" />
                <div className="text-right">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Obiectiv 90 zile
                  </p>
                  <p className="mt-1 font-mono text-3xl font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                    {plan.wikifx.targetScore.toFixed(2)}
                  </p>
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <span>Progres către țintă</span>
                  <span className="font-mono tabular-nums">{wikiFxProgressPct}%</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full origin-left rounded-full bg-amber-500 transition-transform duration-300"
                    style={{ transform: `scaleX(${wikiFxProgressPct / 100})` }}
                  />
                </div>
              </div>

              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={wikiFxOverallData}
                    margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke={isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.08)'}
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: isDark ? '#cbd5e1' : '#475569', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 5]}
                      ticks={[0, 1, 2, 3, 4, 5]}
                      tick={{ fill: isDark ? '#94a3b8' : '#64748b', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? '#0f172a' : '#ffffff',
                        borderColor: isDark ? '#334155' : '#e2e8f0',
                        borderRadius: 12,
                        fontSize: 12,
                        color: isDark ? '#f1f5f9' : '#0f172a',
                      }}
                      formatter={(value) => [`${Number(value).toFixed(2)} / 5`, 'Scor']}
                    />
                    <Bar dataKey="scor" radius={[8, 8, 0, 0]} maxBarSize={64}>
                      {wikiFxOverallData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {wikiFxCategoriesData.length > 0 && (
                <div className="border-t border-slate-200/80 pt-4 dark:border-slate-800">
                  <p className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Comparativ pe categorii (scară 1–10)
                  </p>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={wikiFxCategoriesData}
                        margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke={isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.08)'}
                        />
                        <XAxis
                          dataKey="categorie"
                          tick={{ fill: isDark ? '#cbd5e1' : '#475569', fontSize: 12 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          domain={[0, 10]}
                          tick={{ fill: isDark ? '#94a3b8' : '#64748b', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: isDark ? '#0f172a' : '#ffffff',
                            borderColor: isDark ? '#334155' : '#e2e8f0',
                            borderRadius: 12,
                            fontSize: 12,
                            color: isDark ? '#f1f5f9' : '#0f172a',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar
                          dataKey="Curent"
                          fill={isDark ? '#f59e0b' : '#d97706'}
                          radius={[6, 6, 0, 0]}
                          maxBarSize={36}
                        />
                        <Bar
                          dataKey="Țintă"
                          fill={isDark ? '#3b82f6' : '#2563eb'}
                          radius={[6, 6, 0, 0]}
                          maxBarSize={36}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>

            {/* WikiFX Solutions */}
            <div className="grid grid-cols-1 gap-4 lg:col-span-7">
              {plan.wikifx.solutions.map((sol, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
                        {sol.category}
                      </p>
                      <h3 className="mt-0.5 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                        {sol.name}
                      </h3>
                    </div>
                    {typeof sol.currentScore === 'number' && typeof sol.targetScore === 'number' && (
                      <p className="font-mono text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-300">
                        {sol.currentScore} → {sol.targetScore}
                      </p>
                    )}
                  </div>

                  <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                    {sol.actions.map((act, aIdx) => (
                      <li key={aIdx} className="flex items-start gap-2">
                        <CheckCircle
                          className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400"
                          aria-hidden="true"
                        />
                        <span>{act}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          {(plan.trustpilot_strategy || plan.wikifx_strategy) && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {plan.trustpilot_strategy && (
                <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75">
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                    Strategia Trustpilot (Benchmark &amp; Reguli stricte)
                  </h3>

                  <div className="mt-4 grid grid-cols-3 gap-2.5">
                    {plan.trustpilot_strategy.benchmarks.map((b) => (
                      <div
                        key={b.brand}
                        className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50"
                      >
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {b.brand}
                        </p>
                        <p className="mt-1 font-mono text-base font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                          {b.rating}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                          {b.reviews}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2.5">
                    {plan.trustpilot_strategy.targets.map((t) => (
                      <div
                        key={t.horizon}
                        className="rounded-xl border border-blue-200/70 bg-blue-50/60 p-3 dark:border-blue-500/25 dark:bg-blue-950/30"
                      >
                        <p className="text-[11px] font-medium text-blue-700 dark:text-blue-300">
                          Țintă {t.horizon}
                        </p>
                        <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {t.reviews}
                        </p>
                        <p className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                          Rating: {t.rating}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 border-t border-slate-200/80 pt-4 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Reguli stricte de invitare ({plan.trustpilot_strategy.invitationRules.incentivesPolicy})
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                      {plan.trustpilot_strategy.invitationRules.allowedTriggers.map((tr) => (
                        <li key={tr.key} className="flex items-start gap-2">
                          <CheckCircle
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                            aria-hidden="true"
                          />
                          <span>{tr.description}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
                      Text neutru: „{plan.trustpilot_strategy.invitationRules.neutralText}”
                    </p>
                  </div>
                </div>
              )}

              {plan.wikifx_strategy && (
                <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                      Strategia WikiFX (Detaliu scor &amp; Plan 4 pași)
                    </h3>
                    <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      Țintă: {plan.wikifx_strategy.targetScore}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                    {[
                      { label: 'Reglementare', val: plan.wikifx_strategy.currentBreakdown.reglementare },
                      { label: 'Control risc', val: plan.wikifx_strategy.currentBreakdown.controlRisc },
                      { label: 'Software', val: plan.wikifx_strategy.currentBreakdown.software },
                      { label: 'Business', val: plan.wikifx_strategy.currentBreakdown.business },
                      { label: 'Reputație', val: plan.wikifx_strategy.currentBreakdown.reputatie },
                    ].map((cat) => (
                      <div
                        key={cat.label}
                        className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 text-center dark:border-slate-800 dark:bg-slate-950/50"
                      >
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{cat.label}</p>
                        <p className="mt-1 font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100">
                          {cat.val}
                        </p>
                      </div>
                    ))}
                  </div>

                  <ol className="mt-4 space-y-2.5 border-t border-slate-200/80 pt-4 text-xs text-slate-700 dark:border-slate-800 dark:text-slate-300">
                    {plan.wikifx_strategy.actionPlan.map((step) => (
                      <li key={step.step} className="flex items-start gap-2.5">
                        <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-blue-500/10 font-mono text-[11px] font-bold text-blue-700 dark:bg-blue-500/20 dark:text-blue-300">
                          {step.step}
                        </span>
                        <div>
                          <p className="leading-relaxed">{step.action}</p>
                          {step.softwareHighlights && step.softwareHighlights.length > 0 && (
                            <p className="mt-1 font-mono text-[11px] text-blue-700 dark:text-blue-300">
                              {step.softwareHighlights.join(' · ')}
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          )}
        </motion.section>

        {/* d) DECIZII (Tabel cu checkbox-uri & selector status) */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...FADE_TRANSITION, delay: 0.12 }}
          className="space-y-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Decizii de aprobat
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Aprobate: {decisionCounts.approved} · În așteptare: {decisionCounts.pending} ·
                Respinse: {decisionCounts.rejected} (deciziile finale aparțin Ionuț / Legal)
              </p>
            </div>

            {hasLocalDecisionChanges && (
              <button
                type="button"
                onClick={() => setDecisionOverrides({})}
                className="inline-flex h-9 min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:self-auto dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Resetează statusurile</span>
              </button>
            )}
          </div>

          {/* Mobile stacked vertical cards (zero horizontal scroll at 375px) */}
          <div className="space-y-3 md:hidden">
            {effectiveDecisions.map((decision) => {
              const meta = getDecisionStatusMeta(decision.status);
              const StatusIcon = meta.Icon;
              const isChecked = decision.status === 'approved';

              return (
                <article
                  key={decision.id}
                  className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/80"
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleDecisionCheckbox(decision.id, decision.status)}
                      aria-label={`Marchează decizia "${decision.decision}" ca aprobată`}
                      className="mt-1 h-5 w-5 shrink-0 cursor-pointer rounded border-slate-300 accent-emerald-600 dark:border-slate-600 dark:accent-emerald-500"
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-semibold text-slate-900 dark:text-slate-100 ${
                          isChecked ? 'line-through opacity-75' : ''
                        }`}
                      >
                        <span className="mr-1.5 font-mono text-xs text-slate-400">
                          0{decision.id}
                        </span>
                        {decision.decision}
                      </p>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        {decision.who} · <span className="font-mono text-xs">{decision.deadline}</span>
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-200/70 pt-3 dark:border-slate-800">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${meta.className}`}
                    >
                      <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{meta.label}</span>
                    </span>
                    <select
                      value={decision.status}
                      onChange={(e) =>
                        setDecisionStatus(decision.id, e.target.value as DecisionStatus)
                      }
                      aria-label={`Schimbă statusul pentru "${decision.decision}"`}
                      className="h-11 min-h-[44px] cursor-pointer rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="pending">pending</option>
                      <option value="approved">approved</option>
                      <option value="rejected">rejected</option>
                    </select>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white/85 shadow-xs backdrop-blur-md md:block dark:border-slate-800 dark:bg-slate-900/75">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left">
                <thead className="border-b border-slate-200/80 bg-slate-50/90 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th scope="col" className="w-14 px-4 py-3.5 text-center">
                      Bifat
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      Decizie
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      Cine
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      Deadline
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 text-sm dark:divide-slate-800">
                  {effectiveDecisions.map((decision) => {
                    const meta = getDecisionStatusMeta(decision.status);
                    const StatusIcon = meta.Icon;
                    const isChecked = decision.status === 'approved';

                    return (
                      <tr
                        key={decision.id}
                        className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/35"
                      >
                        <td className="px-4 py-3.5 text-center align-middle">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleDecisionCheckbox(decision.id, decision.status)}
                            aria-label={`Marchează decizia "${decision.decision}" ca aprobată`}
                            className="h-4.5 w-4.5 cursor-pointer rounded border-slate-300 accent-emerald-600 dark:border-slate-600 dark:accent-emerald-500"
                          />
                        </td>
                        <td
                          className={`px-4 py-3.5 font-medium text-slate-900 dark:text-slate-100 ${
                            isChecked ? 'line-through opacity-75' : ''
                          }`}
                        >
                          <span className="mr-2 font-mono text-xs text-slate-400 tabular-nums">
                            0{decision.id}
                          </span>
                          {decision.decision}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {decision.who}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap text-slate-600 tabular-nums dark:text-slate-400">
                          {decision.deadline}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold ${meta.className}`}
                            >
                              <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{meta.label}</span>
                            </span>
                            <select
                              value={decision.status}
                              onChange={(e) =>
                                setDecisionStatus(decision.id, e.target.value as DecisionStatus)
                              }
                              aria-label={`Schimbă statusul pentru "${decision.decision}"`}
                              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                            >
                              <option value="pending">pending</option>
                              <option value="approved">approved</option>
                              <option value="rejected">rejected</option>
                            </select>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </motion.section>

        {/* e) RISCURI & REDUCERE + ACȚIUNI POST-ȘEDINȚĂ */}
        {plan.risk_mitigation && plan.risk_mitigation.length > 0 && (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...FADE_TRANSITION, delay: 0.14 }}
            className="space-y-4"
          >
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Riscuri și măsuri de reducere ({plan.risk_mitigation.length})
            </h2>

            {/* Mobile stacked vertical cards */}
            <div className="space-y-3 md:hidden">
              {plan.risk_mitigation.map((item) => {
                const probClass =
                  item.probability === 'Mare'
                    ? 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300'
                    : item.probability === 'Medie'
                    ? 'bg-yellow-100 text-yellow-800 dark:bg-amber-500/20 dark:text-amber-300'
                    : 'bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300';
                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/80"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        <span className="mr-1.5 font-mono text-xs text-slate-400">
                          0{item.id}
                        </span>
                        {item.risk}
                      </p>
                      <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold ${probClass}`}>
                        {item.probability}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                      {item.mitigation}
                    </p>
                  </article>
                );
              })}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white/85 shadow-xs backdrop-blur-md md:block dark:border-slate-800 dark:bg-slate-900/75">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left">
                  <thead className="border-b border-slate-200/80 bg-slate-50/90 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                    <tr>
                      <th scope="col" className="px-4 py-3.5">
                        Risc identificat
                      </th>
                      <th scope="col" className="px-4 py-3.5">
                        Probabilitate
                      </th>
                      <th scope="col" className="px-4 py-3.5">
                        Măsură de reducere
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 text-sm dark:divide-slate-800">
                    {plan.risk_mitigation.map((item) => {
                      const probClass =
                        item.probability === 'Mare'
                          ? 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300'
                          : item.probability === 'Medie'
                          ? 'bg-yellow-100 text-yellow-800 dark:bg-amber-500/20 dark:text-amber-300'
                          : 'bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300';

                      return (
                        <tr
                          key={item.id}
                          className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/35"
                        >
                          <td className="px-4 py-3.5 font-medium text-slate-900 dark:text-slate-100">
                            <span className="mr-2 font-mono text-xs text-slate-400 tabular-nums">
                              0{item.id}
                            </span>
                            {item.risk}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span className={`rounded-md px-2 py-1 text-xs font-semibold ${probClass}`}>
                              {item.probability}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-slate-700 dark:text-slate-300">
                            {item.mitigation}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.section>
        )}

        {plan.action_items_post_meeting && (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...FADE_TRANSITION, delay: 0.16 }}
            className="space-y-4"
          >
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Acțiuni post-ședință
            </h2>

            {plan.action_items_post_meeting.sergiu.length === 0 &&
            plan.action_items_post_meeting.ionut_echipa_g4.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-5 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-400">
                Structura pentru cele 5 acțiuni Sergiu și 5 acțiuni Ionuț / Echipa G4 este pregătită
                în JSON. Trimite textul din slide-ul 14 pentru completare exactă, fără date inventate.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/75">
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                    Sergiu (Observator)
                  </h3>
                  <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                    {plan.action_items_post_meeting.sergiu.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/75">
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                    Ionuț / Echipa G4
                  </h3>
                  <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                    {plan.action_items_post_meeting.ionut_echipa_g4.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </motion.section>
        )}

        {/* f) LOGICĂ DE SISTEM (Hermes & Admin Panel) */}
        {plan.system_logic && (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...FADE_TRANSITION, delay: 0.18 }}
            className="space-y-5"
          >
            <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
              <div className="flex items-center gap-2.5">
                <Terminal className="h-5 w-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  Logică de integrare: Hermes &amp; Admin Panel
                </h2>
              </div>
              <p className="break-all font-mono text-xs text-slate-500 dark:text-slate-400">
                {plan.system_logic.source_of_truth}
              </p>
            </div>

            {/* Comenzi Hermes */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/75">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Comenzi Hermes existente
                </h3>
                <ul className="mt-3 divide-y divide-slate-200/70 text-sm dark:divide-slate-800">
                  {plan.system_logic.hermes_commands.existing.map((cmd) => (
                    <li key={cmd.command} className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-baseline sm:gap-3">
                      <code className="shrink-0 font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                        {cmd.command}
                      </code>
                      <span className="text-xs text-slate-600 dark:text-slate-300">{cmd.purpose}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/75">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Comenzi noi administrare plan
                </h3>
                <ul className="mt-3 divide-y divide-slate-200/70 text-sm dark:divide-slate-800">
                  {plan.system_logic.hermes_commands.plan_management.map((cmd) => (
                    <li key={cmd.command} className="py-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <code className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          {cmd.command}
                        </code>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {cmd.auth === 'admin_only' ? 'Doar admin' : 'Observator / Admin'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{cmd.effect}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Reguli de sistem */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {plan.system_logic.system_rules.map((rule) => (
                <article
                  key={rule.id}
                  className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/75"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {rule.id} · {rule.phase}
                    </span>
                    {rule.badge_color === 'yellow' && (
                      <span className="rounded-md bg-yellow-100 px-2 py-0.5 text-[11px] font-semibold text-yellow-800 dark:bg-amber-500/20 dark:text-amber-300">
                        Badge galben · {rule.db_record_type || 'Warning'}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    {rule.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Trigger: {rule.trigger}
                  </p>
                  <ul className="mt-3 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                    {rule.actions.map((act, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400"
                          aria-hidden="true"
                        />
                        <span>{act}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>

            {/* User Stories */}
            <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/75">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                User stories
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-3">
                {plan.system_logic.user_stories.map((story) => (
                  <div
                    key={story.id}
                    className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50"
                  >
                    <p className="font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                      {story.id} · {story.as_a}
                    </p>
                    <p className="mt-1.5 text-xs font-medium text-slate-900 dark:text-slate-100">
                      {story.i_want}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Scop: {story.so_that}
                    </p>
                    <ul className="mt-2.5 space-y-1 text-[11px] text-slate-700 dark:text-slate-300">
                      {story.acceptance_criteria.map((ac, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span
                            className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-slate-400 dark:bg-slate-500"
                            aria-hidden="true"
                          />
                          <span>{ac}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>

            {/* Contracte API — stacked cards on mobile, table on md+ */}
            <div className="space-y-3 md:hidden">
              {plan.system_logic.api_contracts.map((api) => (
                <article
                  key={`${api.method}-${api.endpoint}-m`}
                  className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/80"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <code className="break-all font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                      <span className="mr-1.5 font-bold text-blue-700 dark:text-blue-400">
                        {api.method}
                      </span>
                      {api.endpoint}
                    </code>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        api.status === 'implemented'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                          : 'bg-yellow-100 text-yellow-800 dark:bg-amber-500/20 dark:text-amber-300'
                      }`}
                    >
                      {api.status === 'implemented' ? 'Implementat' : 'Planificat VPS'}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">{api.purpose}</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Auth: {api.auth}</p>
                </article>
              ))}
            </div>

            <div className="hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white/85 shadow-xs backdrop-blur-md md:block dark:border-slate-800 dark:bg-slate-900/75">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] border-collapse text-left">
                  <thead className="border-b border-slate-200/80 bg-slate-50/90 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                    <tr>
                      <th scope="col" className="px-4 py-3">
                        Endpoint
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Auth
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Stare
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Rol
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 text-xs dark:divide-slate-800">
                    {plan.system_logic.api_contracts.map((api) => (
                      <tr
                        key={`${api.method}-${api.endpoint}`}
                        className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/35"
                      >
                        <td className="px-4 py-3 font-mono whitespace-nowrap text-slate-900 dark:text-slate-100">
                          <span className="mr-2 font-bold text-blue-700 dark:text-blue-400">
                            {api.method}
                          </span>
                          {api.endpoint}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {api.auth}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                              api.status === 'implemented'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                                : 'bg-yellow-100 text-yellow-800 dark:bg-amber-500/20 dark:text-amber-300'
                            }`}
                          >
                            {api.status === 'implemented' ? 'Implementat' : 'Planificat VPS'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                          {api.purpose}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.section>
        )}
      </div>
    </MotionConfig>
  );
}
