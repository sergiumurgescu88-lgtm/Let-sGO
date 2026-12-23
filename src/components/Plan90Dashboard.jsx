import React, { useEffect, useMemo, useState } from 'react';
import { MotionConfig, motion } from 'framer-motion';
import {
  ArrowUpDown,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FilePlus2,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  Search,
  Sun,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  DEPARTMENTS,
  EXCLUDED_HOLIDAYS,
  G4_STAGES,
  PLAN_META,
  STRATEGIC_KPI_DEFAULTS,
  formatTimestampRo,
  getCurrentWorkingDay,
  getElapsedWorkingDays,
  getTodayIso,
} from '../data/planG4';
import AuditJournal from './AuditJournal';
import { ComplianceMatrix90 } from './ComplianceMatrix90';
import DailyReportModule from './DailyReportModule';
import DocumentAnalyzer from './DocumentAnalyzer';
import HermesCronMap from './HermesCronMap';
import HermesRiskWidget from './HermesRiskWidget';
import { ReportModal } from './ReportModal';

const STORAGE_KEYS = {
  theme: 'g4_amx_theme',
  reports: 'g4_amx_reports_v2',
  audit: 'g4_amx_audit_journal_v1',
  auditLegacy: 'g4_amx_audit_v2',
  stageDays: 'g4_amx_stage_days_v1',
  meetingsHeld: 'g4_amx_meetings_held_v1',
};

const FADE_SLIDE_TRANSITION = {
  duration: 0.35,
  ease: [0.16, 1, 0.3, 1],
};

const DEFAULT_STAGE_DAYS = STRATEGIC_KPI_DEFAULTS.stageDays;

const ETAPA_1_MEETINGS_PLANNED = STRATEGIC_KPI_DEFAULTS.meetingsPlannedEtapa1;

const NAV_ITEMS = [
  { id: 'prezentare', label: 'Prezentare' },
  { id: 'etape', label: 'Etape' },
  { id: 'raportare', label: 'Raportare' },
  { id: 'audit', label: 'Audit' },
];

const STATUS_FILTER_OPTIONS = ['Toate', 'Finalizat', 'În desfășurare', 'Planificat'];

function readStorageArray(key, fallbackKey = null) {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
    if (fallbackKey) {
      const legacyRaw = localStorage.getItem(fallbackKey);
      if (legacyRaw) {
        const legacyParsed = JSON.parse(legacyRaw);
        return Array.isArray(legacyParsed) ? legacyParsed : [];
      }
    }
    return [];
  } catch {
    return [];
  }
}

function readStageDays() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.stageDays);
    if (!raw) return { ...DEFAULT_STAGE_DAYS };
    const parsed = JSON.parse(raw);
    return {
      1: Math.max(0, Math.min(30, Number(parsed?.[1] ?? DEFAULT_STAGE_DAYS[1]))),
      2: Math.max(0, Math.min(45, Number(parsed?.[2] ?? DEFAULT_STAGE_DAYS[2]))),
      3: Math.max(0, Math.min(15, Number(parsed?.[3] ?? DEFAULT_STAGE_DAYS[3]))),
    };
  } catch {
    return { ...DEFAULT_STAGE_DAYS };
  }
}

function readMeetingsHeld() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.meetingsHeld);
    if (raw === null) return 7;
    const parsed = Number(raw);
    if (Number.isNaN(parsed)) return 7;
    return Math.max(0, Math.min(ETAPA_1_MEETINGS_PLANNED, Math.round(parsed)));
  } catch {
    return 7;
  }
}

function deriveStageStatus(zileParcurse, zileLucratoare) {
  if (zileParcurse >= zileLucratoare) return 'Finalizat';
  if (zileParcurse > 0) return 'În desfășurare';
  return 'Planificat';
}

function getStageStatusMeta(status) {
  switch (status) {
    case 'Finalizat':
      return {
        label: 'Finalizat',
        Icon: CheckCircle2,
        textClass: 'text-emerald-700 dark:text-emerald-400',
        iconClass: 'text-emerald-600 dark:text-emerald-400',
        barClass: 'bg-emerald-600 dark:bg-emerald-500',
      };
    case 'În desfășurare':
      return {
        label: 'În desfășurare',
        Icon: Clock,
        textClass: 'text-blue-700 dark:text-blue-400',
        iconClass: 'text-blue-600 dark:text-blue-400',
        barClass: 'bg-blue-600 dark:bg-blue-500',
      };
    default:
      return {
        label: 'Planificat',
        Icon: CalendarClock,
        textClass: 'text-slate-600 dark:text-slate-400',
        iconClass: 'text-slate-500 dark:text-slate-400',
        barClass: 'bg-slate-400 dark:bg-slate-500',
      };
  }
}

function formatShare(days, total) {
  if (!total) return '0,0%';
  return `${((days / total) * 100).toFixed(1).replace('.', ',')}%`;
}

function createId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function getCurrentTimeLabel() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export default function Plan90Dashboard({
  externalTab,
  onTabChange,
  externalIsDark,
  hideHeader = false,
  openNewReportSignal = 0,
}) {
  const [internalTab, setInternalTab] = useState('prezentare');
  const activeTab = externalTab ?? internalTab;
  const setActiveTab = (nextTab) => {
    if (typeof onTabChange === 'function') {
      onTabChange(nextTab);
    } else {
      setInternalTab(nextTab);
    }
  };

  const [internalIsDark, setInternalIsDark] = useState(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.classList.contains('dark');
  });
  const isDark = typeof externalIsDark === 'boolean' ? externalIsDark : internalIsDark;
  const setIsDark = setInternalIsDark;

  // Single unified source of truth persisted in localStorage
  const [reports, setReports] = useState(() => readStorageArray(STORAGE_KEYS.reports));
  const [auditEntries, setAuditEntries] = useState(() =>
    readStorageArray(STORAGE_KEYS.audit, STORAGE_KEYS.auditLegacy)
  );
  const [stageDays, setStageDays] = useState(readStageDays);
  const [meetingsHeld, setMeetingsHeld] = useState(readMeetingsHeld);

  // Stages view controls
  const [stageStatusFilter, setStageStatusFilter] = useState('Toate');
  const [stageSearch, setStageSearch] = useState('');
  const [stageSort, setStageSort] = useState({ key: 'id', direction: 'asc' });
  const [expandedStageId, setExpandedStageId] = useState(2);

  // Snapshot import feedback & document-to-audit draft passed to AuditJournal
  const [importFeedback, setImportFeedback] = useState('');
  const [auditDraft, setAuditDraft] = useState(null);

  // Report modal state
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [editingReport, setEditingReport] = useState(null);
  const [modalDefaultDay, setModalDefaultDay] = useState(1);

  const todayIso = useMemo(() => getTodayIso(), []);
  const elapsedTotal = useMemo(() => getElapsedWorkingDays(todayIso), [todayIso]);
  const currentWorkingDay = useMemo(() => getCurrentWorkingDay(todayIso), [todayIso]);

  useEffect(() => {
    if (openNewReportSignal > 0) {
      setEditingReport(null);
      setModalDefaultDay(currentWorkingDay ? currentWorkingDay.dayNumber : 1);
      setIsReportModalOpen(true);
    }
  }, [openNewReportSignal, currentWorkingDay]);

  useEffect(() => {
    if (typeof externalIsDark === 'boolean') return;
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark, externalIsDark]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.reports, JSON.stringify(reports));
    } catch {
      // Ignore storage errors
    }
  }, [reports]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.audit, JSON.stringify(auditEntries));
    } catch {
      // Ignore storage errors
    }
  }, [auditEntries]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.stageDays, JSON.stringify(stageDays));
    } catch {
      // Ignore storage errors
    }
  }, [stageDays]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.meetingsHeld, String(meetingsHeld));
    } catch {
      // Ignore storage errors
    }
  }, [meetingsHeld]);

  const appendAudit = (actiune, stageId, autor, detalii, severitate = 'Info') => {
    const entry = {
      id: createId('aud'),
      timestamp: new Date().toISOString(),
      actiune,
      severitate,
      stageId,
      autor,
      detalii,
    };
    setAuditEntries((prev) => [entry, ...prev]);
  };

  const handleUpdateStageDays = (stageId, nextValue) => {
    const targetStage = G4_STAGES.find((s) => s.id === stageId);
    if (!targetStage) return;
    const clamped = Math.max(0, Math.min(targetStage.zileLucratoare, Math.round(nextValue)));
    setStageDays((prev) => ({ ...prev, [stageId]: clamped }));
  };

  const isStageDaysModified =
    stageDays[1] !== DEFAULT_STAGE_DAYS[1] ||
    stageDays[2] !== DEFAULT_STAGE_DAYS[2] ||
    stageDays[3] !== DEFAULT_STAGE_DAYS[3];

  const handleResetStageDays = () => {
    setStageDays({ ...DEFAULT_STAGE_DAYS });
  };

  const enrichedStages = useMemo(() => {
    return G4_STAGES.map((stage) => {
      const stageReports = reports.filter((r) => r.stageId === stage.id);
      const uniqueReportedDays = new Set(
        stageReports.map((r) => r.dayNumber ?? r.date)
      ).size;
      const zileParcurse = stageDays[stage.id] ?? 0;
      const status = deriveStageStatus(zileParcurse, stage.zileLucratoare);
      const progressPct = (zileParcurse / stage.zileLucratoare) * 100;

      return {
        ...stage,
        reportsCount: stageReports.length,
        uniqueReportedDays,
        zileParcurse,
        status,
        progressPct,
      };
    });
  }, [reports, stageDays]);

  const totalZileParcurse = useMemo(
    () => enrichedStages.reduce((sum, s) => sum + s.zileParcurse, 0),
    [enrichedStages]
  );

  const globalProgressPct = Math.round((totalZileParcurse / PLAN_META.totalZile) * 100);

  const totalUniqueReportedDays = useMemo(
    () => new Set(reports.map((r) => r.dayNumber ?? r.date)).size,
    [reports]
  );

  const departmentBreakdown = useMemo(() => {
    return DEPARTMENTS.map((dept) => {
      const deptReports = reports.filter((r) => r.department === dept);
      const blockedCount = deptReports.filter((r) => r.status === 'Blocked').length;
      return {
        dept,
        total: deptReports.length,
        blocked: blockedCount,
      };
    });
  }, [reports]);

  const stackedChartData = useMemo(() => {
    return enrichedStages.map((stage) => {
      const finalizat = stage.zileParcurse;
      const inDesfasurare =
        stage.status === 'În desfășurare' ? stage.zileLucratoare - stage.zileParcurse : 0;
      const planificat = stage.status === 'Planificat' ? stage.zileLucratoare : 0;

      return {
        name: stage.cod,
        titlu: stage.titlu,
        total: stage.zileLucratoare,
        Finalizat: finalizat,
        'În desfășurare': inDesfasurare,
        Planificat: planificat,
      };
    });
  }, [enrichedStages]);

  const meetingsDonutData = useMemo(() => {
    const held = Math.max(0, Math.min(ETAPA_1_MEETINGS_PLANNED, meetingsHeld));
    const remaining = Math.max(0, ETAPA_1_MEETINGS_PLANNED - held);
    return [
      { name: 'Ședințe ținute', value: held },
      { name: 'Ședințe rămase', value: remaining },
    ];
  }, [meetingsHeld]);

  const meetingsPct = Math.round((meetingsHeld / ETAPA_1_MEETINGS_PLANNED) * 100);

  const chartPalette = useMemo(
    () =>
      isDark
        ? {
            grid: 'rgba(148, 163, 184, 0.14)',
            axis: '#94a3b8',
            tooltipBg: 'rgba(15, 23, 42, 0.96)',
            tooltipBorder: 'rgba(148, 163, 184, 0.25)',
            tooltipText: '#f1f5f9',
            finalizat: '#10b981',
            inDesfasurare: '#3b82f6',
            planificat: '#475569',
            donutRemaining: '#1e293b',
          }
        : {
            grid: 'rgba(15, 23, 42, 0.08)',
            axis: '#64748b',
            tooltipBg: 'rgba(255, 255, 255, 0.98)',
            tooltipBorder: 'rgba(203, 213, 225, 0.9)',
            tooltipText: '#0f172a',
            finalizat: '#16a34a',
            inDesfasurare: '#2563eb',
            planificat: '#cbd5e1',
            donutRemaining: '#e2e8f0',
          },
    [isDark]
  );

  const filteredStages = useMemo(() => {
    const q = stageSearch.trim().toLowerCase();
    const filtered = enrichedStages.filter((stage) => {
      const matchesStatus = stageStatusFilter === 'Toate' || stage.status === stageStatusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      return (
        stage.cod.toLowerCase().includes(q) ||
        stage.titlu.toLowerCase().includes(q) ||
        stage.responsabil.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      const valA = a[stageSort.key];
      const valB = b[stageSort.key];
      if (valA < valB) return stageSort.direction === 'asc' ? -1 : 1;
      if (valA > valB) return stageSort.direction === 'asc' ? 1 : -1;
      return 0;
    });
  }, [enrichedStages, stageStatusFilter, stageSearch, stageSort]);

  const openNewReportModalForDay = (dayNum) => {
    setEditingReport(null);
    setModalDefaultDay(dayNum ?? (currentWorkingDay ? currentWorkingDay.dayNumber : 1));
    setIsReportModalOpen(true);
  };

  const openNewReportModalForStage = (stageId) => {
    const stage = G4_STAGES.find((s) => s.id === stageId);
    if (stage) {
      const preferredDay =
        currentWorkingDay && currentWorkingDay.stageId === stageId
          ? currentWorkingDay.dayNumber
          : stage.ziStart;
      openNewReportModalForDay(preferredDay);
    } else {
      openNewReportModalForDay();
    }
  };

  const handleSaveModalReport = (payload, editingId) => {
    const nowIso = new Date().toISOString();
    if (editingId) {
      setReports((prev) =>
        prev.map((item) =>
          item.id === editingId ? { ...item, ...payload, updatedAt: nowIso } : item
        )
      );
      appendAudit(
        'Raport actualizat',
        payload.stageId,
        payload.author,
        `Actualizat raport Ziua ${payload.dayNumber ?? '-'} (${payload.displayDate}) · ${payload.status} · ${payload.department}.`,
        payload.status === 'Blocked' ? 'Atenție' : 'Info'
      );
    } else {
      const newReport = {
        id: createId('rep'),
        ...payload,
        time: getCurrentTimeLabel(),
        createdAt: nowIso,
      };
      setReports((prev) => [newReport, ...prev]);
      appendAudit(
        'Raport creat',
        payload.stageId,
        payload.author,
        `Depus raport pentru Ziua ${payload.dayNumber ?? '-'} (${payload.displayDate}) · ${payload.status} · dependență ${payload.department}.`,
        payload.status === 'Blocked' ? 'Critic' : 'Validare'
      );
    }
  };

  const handleAddInlineReport = (newReport) => {
    setReports((prev) => [newReport, ...prev]);
    const riskSuffix =
      typeof newReport.riskScore === 'number'
        ? ` · Risk Score AI: ${newReport.riskScore}/10`
        : '';
    appendAudit(
      'Raport creat',
      newReport.stageId,
      newReport.author,
      `Depus raport zilnic (${newReport.status} · dependență ${newReport.department}${riskSuffix}) pentru ${newReport.displayDate}.`,
      newReport.status === 'Blocked' ? 'Critic' : 'Validare'
    );
  };

  const handleDeleteReport = (report) => {
    setReports((prev) => prev.filter((item) => item.id !== report.id));
    appendAudit(
      'Raport șters',
      report.stageId,
      report.author,
      `Șters raport din ${report.displayDate}.`,
      'Atenție'
    );
  };

  const handleEmailGenerated = (emailPayload) => {
    appendAudit(
      'Email generat',
      emailPayload.stageId ?? null,
      PLAN_META.echipa,
      `Email management copiat pentru ${emailPayload.dateLabel} către ${emailPayload.recipients}.`,
      'Info'
    );
  };

  const handleAddAuditEntry = (newEntry) => {
    setAuditEntries((prev) => [newEntry, ...prev]);
  };

  const handleDeleteAuditEntry = (entry) => {
    setAuditEntries((prev) => prev.filter((item) => item.id !== entry.id));
  };

  const handleStageSort = (key) => {
    setStageSort((prev) =>
      prev.key === key
        ? { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' }
    );
  };

  const downloadFile = (filename, content, mimeType, auditLabel) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    appendAudit('Export date', null, PLAN_META.echipa, `Export realizat: ${auditLabel}.`, 'Info');
  };

  const handleExportStagesCsv = () => {
    const headers = [
      'Etapa',
      'Titlu',
      'Responsabil',
      'Perioada',
      'Zile lucratoare',
      'Zile parcurse',
      'Zile raportate',
      'Status',
    ];
    const rows = enrichedStages.map((s) => [
      s.cod,
      s.titlu,
      s.responsabil,
      `${s.dataStart} - ${s.dataFinal}`,
      s.zileLucratoare,
      s.zileParcurse,
      s.uniqueReportedDays,
      s.status,
    ]);
    const csv = [
      headers.join(','),
      ...rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')),
    ].join('\n');
    downloadFile('g4-plan-90-etape-amx.csv', `\uFEFF${csv}`, 'text/csv;charset=utf-8;', 'Etape CSV');
  };

  const handleExportAuditCsv = () => {
    const headers = ['Data/Ora', 'Actiune', 'Severitate', 'Etapa', 'Autor', 'Detalii'];
    const rows = auditEntries.map((a) => [
      formatTimestampRo(a.timestamp),
      a.actiune,
      a.severitate ?? 'Info',
      a.stageId ? `Etapa ${a.stageId}` : 'General',
      a.autor,
      a.detalii,
    ]);
    const csv = [
      headers.join(','),
      ...rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')),
    ].join('\n');
    downloadFile('g4-plan-90-audit-amx.csv', `\uFEFF${csv}`, 'text/csv;charset=utf-8;', 'Audit CSV');
  };

  const handleExportSnapshotJson = () => {
    const snapshot = {
      schema: 'g4-plan-90-amx-v2',
      exportedAt: new Date().toISOString(),
      meta: PLAN_META,
      stageDays,
      meetingsHeld,
      reports,
      auditEntries,
    };
    downloadFile(
      `g4-plan-90-snapshot-${todayIso}.json`,
      JSON.stringify(snapshot, null, 2),
      'application/json;charset=utf-8;',
      'Snapshot JSON complet'
    );
  };

  const handleImportSnapshotFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (parsed.stageDays && typeof parsed.stageDays === 'object') {
        setStageDays({
          1: Math.max(0, Math.min(30, Number(parsed.stageDays[1] ?? DEFAULT_STAGE_DAYS[1]))),
          2: Math.max(0, Math.min(45, Number(parsed.stageDays[2] ?? DEFAULT_STAGE_DAYS[2]))),
          3: Math.max(0, Math.min(15, Number(parsed.stageDays[3] ?? DEFAULT_STAGE_DAYS[3]))),
        });
      }
      if (typeof parsed.meetingsHeld === 'number') {
        setMeetingsHeld(Math.max(0, Math.min(ETAPA_1_MEETINGS_PLANNED, Math.round(parsed.meetingsHeld))));
      }
      if (Array.isArray(parsed.reports)) {
        setReports(parsed.reports);
      }
      if (Array.isArray(parsed.auditEntries)) {
        setAuditEntries([
          {
            id: createId('aud'),
            timestamp: new Date().toISOString(),
            actiune: 'Import snapshot',
            severitate: 'Validare',
            stageId: null,
            autor: PLAN_META.echipa,
            detalii: `Snapshot restaurat din ${file.name}.`,
          },
          ...parsed.auditEntries,
        ]);
      }
      setImportFeedback(`Snapshot importat cu succes din ${file.name}.`);
    } catch {
      setImportFeedback('Fișier JSON invalid. Verifică structura snapshot-ului.');
    } finally {
      e.target.value = '';
    }
  };

  const renderStagesTable = (compact = false) => (
    <section className="rounded-2xl border border-slate-200/80 bg-white/85 shadow-sm backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/70">
      <div className="flex flex-col gap-4 border-b border-slate-200/80 p-5 dark:border-slate-800/80 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100/90 p-1 dark:bg-slate-800/70"
          role="tablist"
          aria-label="Filtrează etapele după status"
        >
          {STATUS_FILTER_OPTIONS.map((option) => {
            const active = stageStatusFilter === option;
            const count =
              option === 'Toate'
                ? enrichedStages.length
                : enrichedStages.filter((s) => s.status === option).length;
            return (
              <button
                key={option}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStageStatusFilter(option)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <span>{option}</span>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {!compact && (
            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={stageSearch}
                onChange={(e) => setStageSearch(e.target.value)}
                placeholder="Caută etapă sau responsabil..."
                aria-label="Caută etapă sau responsabil"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>
          )}
          <button
            type="button"
            onClick={handleExportStagesCsv}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Exportă CSV</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-medium text-slate-600 dark:border-slate-800/80 dark:bg-slate-950/40 dark:text-slate-400">
              <th scope="col" className="px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => handleStageSort('id')}
                  className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap transition-colors hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                >
                  <span>Etapă & Responsabil</span>
                  <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </th>
              <th scope="col" className="px-6 py-3.5 text-right">
                <button
                  type="button"
                  onClick={() => handleStageSort('zileLucratoare')}
                  className="inline-flex items-center justify-end gap-1.5 font-medium whitespace-nowrap transition-colors hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                >
                  <span>Zile lucrătoare</span>
                  <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </th>
              <th scope="col" className="px-6 py-3.5">
                Status
              </th>
              <th scope="col" className="w-72 px-6 py-3.5">
                Progres & raportare
              </th>
              <th scope="col" className="w-16 px-4 py-3.5 text-right">
                <span className="sr-only">Detalii</span>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
            {filteredStages.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Nicio etapă nu corespunde filtrului curent.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setStageStatusFilter('Toate');
                      setStageSearch('');
                    }}
                    className="mt-3 inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Resetează filtrele
                  </button>
                </td>
              </tr>
            ) : (
              filteredStages.map((stage, rowIndex) => {
                const isExpanded = expandedStageId === stage.id;
                const statusMeta = getStageStatusMeta(stage.status);
                const StatusIcon = statusMeta.Icon;
                const stageReports = reports.filter((r) => r.stageId === stage.id);

                return (
                  <React.Fragment key={stage.id}>
                    <motion.tr
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ ...FADE_SLIDE_TRANSITION, delay: rowIndex * 0.06 }}
                      onClick={() =>
                        setExpandedStageId((prev) => (prev === stage.id ? null : stage.id))
                      }
                      className={`transition-colors cursor-pointer ${
                        isExpanded
                          ? 'bg-slate-50/80 dark:bg-slate-800/40'
                          : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/25'
                      }`}
                    >
                      <td className="px-6 py-4 align-middle">
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 font-mono text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
                            0{stage.id}
                          </span>
                          <div>
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {stage.cod}: {stage.titlu}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {stage.responsabil} <span aria-hidden="true">·</span>{' '}
                              <span className="font-mono tabular-nums">
                                {stage.dataStart} – {stage.dataFinal}
                              </span>
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 text-right align-middle">
                        <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                          {stage.zileLucratoare}{' '}
                          <span className="font-sans text-xs font-normal text-slate-500 dark:text-slate-400">
                            zile
                          </span>
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                          {formatShare(stage.zileLucratoare, PLAN_META.totalZile)} din plan
                        </p>
                      </td>

                      <td className="px-6 py-4 align-middle">
                        <span
                          className={`inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap ${statusMeta.textClass}`}
                        >
                          <StatusIcon
                            className={`h-4 w-4 shrink-0 ${statusMeta.iconClass}`}
                            aria-hidden="true"
                          />
                          <span>{statusMeta.label}</span>
                        </span>
                      </td>

                      <td className="px-6 py-4 align-middle">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono text-slate-600 tabular-nums dark:text-slate-300">
                            {stage.zileParcurse} / {stage.zileLucratoare} zile
                          </span>
                          <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                            {Math.round(stage.progressPct)}%
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                          <div
                            className={`h-full w-full origin-left rounded-full transition-transform duration-200 ease-out ${statusMeta.barClass}`}
                            style={{ transform: `scaleX(${stage.zileParcurse / stage.zileLucratoare})` }}
                          />
                        </div>
                        <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                          Raportate: {stage.uniqueReportedDays} / {stage.zileLucratoare} zile
                        </p>
                      </td>

                      <td className="px-4 py-4 text-right align-middle">
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          aria-label={isExpanded ? `Restrânge ${stage.cod}` : `Extinde ${stage.cod}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedStageId((prev) => (prev === stage.id ? null : stage.id));
                          }}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
                        >
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </td>
                    </motion.tr>

                    {isExpanded && (
                      <tr className="bg-slate-50/70 dark:bg-slate-950/35">
                        <td colSpan={5} className="px-6 py-5">
                          <div className="grid gap-6 md:grid-cols-12 md:pl-7">
                            <div className="md:col-span-5">
                              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                                Interval operațional ({stage.cod}):{' '}
                                <span className="font-mono text-slate-900 tabular-nums dark:text-slate-100">
                                  Ziua {stage.ziStart} ({stage.dataStart}) — Ziua {stage.ziFinal} ({stage.dataFinal})
                                </span>
                              </p>

                              <div className="mt-4">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      document.getElementById(`stage-days-slider-${stage.id}`)?.focus()
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-blue-500/25 bg-blue-500/10 px-2.5 py-1 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-500/15 dark:border-blue-400/30 dark:bg-blue-500/15 dark:text-blue-300"
                                  >
                                    <span>Editează zilele parcurse</span>
                                  </button>
                                  <span className="font-mono text-slate-900 tabular-nums dark:text-slate-100">
                                    {stage.zileParcurse} / {stage.zileLucratoare} zile
                                  </span>
                                </div>
                                <div className="mt-2.5 flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateStageDays(stage.id, stage.zileParcurse - 1)
                                    }
                                    disabled={stage.zileParcurse <= 0}
                                    aria-label={`Scade o zi la ${stage.cod}`}
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                                  >
                                    <Minus className="h-4 w-4" aria-hidden="true" />
                                  </button>

                                  <input
                                    id={`stage-days-slider-${stage.id}`}
                                    type="range"
                                    min={0}
                                    max={stage.zileLucratoare}
                                    step={1}
                                    value={stage.zileParcurse}
                                    onChange={(e) =>
                                      handleUpdateStageDays(stage.id, Number(e.target.value))
                                    }
                                    className="h-2 flex-1 cursor-pointer appearance-none rounded-full bg-slate-200 accent-blue-600 dark:bg-slate-700 dark:accent-blue-500"
                                  />

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateStageDays(stage.id, stage.zileParcurse + 1)
                                    }
                                    disabled={stage.zileParcurse >= stage.zileLucratoare}
                                    aria-label={`Adaugă o zi la ${stage.cod}`}
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                                  >
                                    <Plus className="h-4 w-4" aria-hidden="true" />
                                  </button>
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-col justify-between gap-4 border-t border-slate-200/80 pt-4 md:col-span-7 md:border-t-0 md:border-l md:pt-0 md:pl-6 dark:border-slate-800/80">
                              <div>
                                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                  Rapoarte zilnice în {stage.cod}
                                </p>
                                {stageReports.length === 0 ? (
                                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                                    Nu există încă rapoarte depuse pentru {stage.cod}.
                                  </p>
                                ) : (
                                  <ul className="mt-2 divide-y divide-slate-200/80 dark:divide-slate-800">
                                    {stageReports
                                      .sort((a, b) => b.date.localeCompare(a.date))
                                      .slice(0, 4)
                                      .map((rep) => (
                                        <li
                                          key={rep.id}
                                          className="flex items-start justify-between gap-4 py-2 text-sm"
                                        >
                                          <div className="min-w-0">
                                            <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                                              {rep.displayDate} · {rep.department}
                                            </span>
                                            <p className="truncate text-slate-800 dark:text-slate-200">
                                              {rep.lucratAzi}
                                            </p>
                                          </div>
                                          <span
                                            className={`shrink-0 text-xs font-medium ${
                                              rep.status === 'Blocked'
                                                ? 'text-rose-700 dark:text-rose-400'
                                                : 'text-emerald-700 dark:text-emerald-400'
                                            }`}
                                          >
                                            {rep.status}
                                          </span>
                                        </li>
                                      ))}
                                  </ul>
                                )}
                              </div>

                              <div>
                                <button
                                  type="button"
                                  onClick={() => openNewReportModalForStage(stage.id)}
                                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer"
                                >
                                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Adaugă raport ({stage.cod})</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>

          <tfoot>
            <tr className="border-t border-slate-300/80 bg-slate-50/80 text-sm dark:border-slate-700 dark:bg-slate-950/50">
              <td className="px-6 py-4 font-semibold text-slate-900 dark:text-slate-100">
                Total Plan G4 ({PLAN_META.displayStart} – {PLAN_META.displayEnd})
              </td>
              <td className="px-6 py-4 text-right font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                {PLAN_META.totalZile}{' '}
                <span className="font-sans text-xs font-normal text-slate-500 dark:text-slate-400">
                  zile
                </span>
              </td>
              <td className="px-6 py-4 font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
                {totalZileParcurse} / {PLAN_META.totalZile} ({globalProgressPct}%)
              </td>
              <td className="px-6 py-4 font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                {totalUniqueReportedDays} / {PLAN_META.totalZile} zile raportate
              </td>
              <td className="px-4 py-4" />
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={
          hideHeader
            ? 'text-slate-900 dark:text-slate-100'
            : 'g4-ambient-canvas min-h-screen bg-gray-50 text-slate-900 transition-colors duration-200 dark:bg-slate-900 dark:text-slate-100'
        }
      >
        {/* Top Bar — 3-zone contract */}
        {!hideHeader && (
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/80 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/80">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-6">
            <button
              type="button"
              onClick={() => setActiveTab('prezentare')}
              className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-100 cursor-pointer"
            >
              AMX Team
            </button>

            <nav
              className="hidden items-center gap-6 text-sm font-medium md:flex"
              aria-label="Navigare principală"
            >
              {NAV_ITEMS.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
                      isActive
                        ? 'border-b-2 border-blue-600 text-slate-900 dark:border-blue-400 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-3 shrink-0">
              {/* Light / Dark Toggle Switch */}
              <button
                type="button"
                role="switch"
                aria-checked={isDark}
                aria-label={isDark ? 'Comută la tema Light' : 'Comută la tema Dark'}
                onClick={() => setIsDark((prev) => !prev)}
                className="relative inline-flex h-9 w-16 items-center rounded-full border border-slate-200 bg-slate-100 p-1 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-800 cursor-pointer"
              >
                <Sun
                  className="ml-1 h-3.5 w-3.5 text-amber-500 transition-opacity dark:opacity-40"
                  aria-hidden="true"
                />
                <Moon
                  className="ml-auto mr-1 h-3.5 w-3.5 text-slate-500 transition-opacity dark:text-sky-300"
                  aria-hidden="true"
                />
                <span
                  className={`absolute top-1 left-1 flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-sm transition-transform duration-200 dark:bg-slate-950 ${
                    isDark ? 'translate-x-7' : 'translate-x-0'
                  }`}
                  aria-hidden="true"
                >
                  {isDark ? (
                    <Moon className="h-3.5 w-3.5 text-sky-400" />
                  ) : (
                    <Sun className="h-3.5 w-3.5 text-amber-500" />
                  )}
                </span>
              </button>

              <button
                type="button"
                onClick={() => openNewReportModalForDay()}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer"
              >
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                <span>Raport nou</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto border-t border-slate-200/70 px-6 py-2 md:hidden dark:border-slate-800/70">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white dark:bg-blue-600'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </header>
        )}

        <main className="mx-auto max-w-7xl p-4 pb-24 md:p-8 md:pb-12">
          {/* Hero Header */}
          <section className="mb-8">
            <p className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              {PLAN_META.rol} <span aria-hidden="true">·</span> {PLAN_META.domeniu}{' '}
              <span aria-hidden="true">·</span>{' '}
              <span className="font-mono tabular-nums">
                {PLAN_META.displayStart} – {PLAN_META.displayEnd}
              </span>
            </p>
            <h1
              className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-100"
              style={{ textWrap: 'balance' }}
            >
              {PLAN_META.proiect}
            </h1>
          </section>

          {/* 5-Column KPI Strip — exact strategic document values & live updates */}
          <section
            aria-label="Indicatori Plan G4"
            className="mb-8 grid grid-cols-2 rounded-2xl border border-slate-200/80 bg-white/85 shadow-sm backdrop-blur-md md:grid-cols-3 lg:grid-cols-5 dark:border-slate-800/80 dark:bg-slate-900/70"
          >
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...FADE_SLIDE_TRANSITION, delay: 0 }}
              className="border-r border-b border-slate-200/80 p-5 lg:border-b-0 dark:border-slate-800/80"
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Orizont plan</p>
              <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
                {PLAN_META.totalZile}{' '}
                <span className="font-sans text-xs font-medium text-slate-500 dark:text-slate-400">
                  zile
                </span>
              </p>
              <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                (30 + 45 + 15 lucrătoare)
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...FADE_SLIDE_TRANSITION, delay: 0.04 }}
              className="border-b border-slate-200/80 p-5 md:border-r lg:border-b-0 dark:border-slate-800/80"
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Progres zile parcurse
              </p>
              <p className="mt-2 font-mono text-xl font-semibold tracking-tight text-slate-900 tabular-nums sm:text-2xl dark:text-slate-100">
                {totalZileParcurse} / {PLAN_META.totalZile}
              </p>
              <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                ({globalProgressPct}%)
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...FADE_SLIDE_TRANSITION, delay: 0.08 }}
              className="border-r border-b border-slate-200/80 p-5 lg:border-b-0 dark:border-slate-800/80"
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Calendar</p>
              <p className="mt-2 font-mono text-lg font-semibold tracking-tight text-slate-900 tabular-nums sm:text-xl dark:text-slate-100">
                Ziua {elapsedTotal > 0 ? elapsedTotal : 1} ·{' '}
                {currentWorkingDay ? currentWorkingDay.displayDate : PLAN_META.displayStart}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Plan 21.12.2026 – 29.04.2027
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...FADE_SLIDE_TRANSITION, delay: 0.12 }}
              className="border-b border-slate-200/80 p-5 md:border-r md:border-b-0 dark:border-slate-800/80"
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Rapoarte zilnice depuse
              </p>
              <p className="mt-2 font-mono text-xl font-semibold tracking-tight text-slate-900 tabular-nums sm:text-2xl dark:text-slate-100">
                {reports.length} / {PLAN_META.totalZile}
              </p>
              <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                {totalUniqueReportedDays === reports.length
                  ? 'zile acoperite'
                  : `${totalUniqueReportedDays} zile acoperite`}
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...FADE_SLIDE_TRANSITION, delay: 0.16 }}
              className="col-span-2 p-5 md:col-span-1"
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Intrări jurnal audit
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
                {auditEntries.length}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Salvat în localStorage
              </p>
            </motion.div>
          </section>

          {/* Active View Content */}
          {activeTab === 'prezentare' && (
            <div className="space-y-8">
              {/* Proportional Timeline */}
              <section className="rounded-2xl border border-slate-200/80 bg-white/85 p-6 shadow-sm backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/70">
                <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    Cronologia celor 90 de zile lucrătoare
                  </h2>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Excluzând weekendurile și {EXCLUDED_HOLIDAYS.length} sărbători legale (
                    {EXCLUDED_HOLIDAYS.map((h) => h.iso.slice(5).split('-').reverse().join('.')).join(', ')}
                    )
                  </span>
                </div>

                <div className="flex w-full gap-2">
                  {enrichedStages.map((stage) => {
                    const weightPct = (stage.zileLucratoare / PLAN_META.totalZile) * 100;
                    const meta = getStageStatusMeta(stage.status);
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        onClick={() => {
                          setExpandedStageId(stage.id);
                          setActiveTab('etape');
                        }}
                        style={{ width: `${weightPct}%` }}
                        className="group flex flex-col text-left cursor-pointer"
                      >
                        <div className="mb-1.5 flex items-baseline justify-between gap-2 overflow-hidden">
                          <span className="truncate text-xs font-semibold text-slate-800 group-hover:text-blue-600 dark:text-slate-200 dark:group-hover:text-blue-400">
                            {stage.cod}
                          </span>
                          <span className="hidden font-mono text-xs text-slate-500 tabular-nums sm:inline dark:text-slate-400">
                            {stage.zileParcurse}/{stage.zileLucratoare}z
                          </span>
                        </div>
                        <div className="h-3 w-full overflow-hidden rounded-sm bg-slate-200/80 dark:bg-slate-800">
                          <div
                            className={`h-full w-full origin-left transition-transform duration-200 ease-out ${meta.barClass}`}
                            style={{
                              transform: `scaleX(${stage.zileParcurse / stage.zileLucratoare})`,
                            }}
                          />
                        </div>
                        <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="truncate">{stage.responsabil}</span>
                          <span className="hidden font-mono tabular-nums lg:inline">
                            {Math.round(stage.progressPct)}%
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Stacked Bar Chart + Donut Chart */}
              <section className="grid gap-6 lg:grid-cols-12">
                <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white/85 p-6 shadow-sm backdrop-blur-md lg:col-span-7 dark:border-slate-800/80 dark:bg-slate-900/70">
                  <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                        Distribuția celor 90 de zile pe etape și status
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Actualizat dinamic la editarea zilelor parcurse (30 · 45 · 15 zile).
                      </p>
                    </div>
                    {isStageDaysModified && (
                      <button
                        type="button"
                        onClick={handleResetStageDays}
                        className="inline-flex h-8 items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Resetează</span>
                      </button>
                    )}
                  </div>

                  <div className="h-[260px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={stackedChartData}
                        margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
                        barCategoryGap="24%"
                      >
                        <CartesianGrid
                          stroke={chartPalette.grid}
                          strokeDasharray="3 3"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="name"
                          tick={{ fill: chartPalette.axis, fontSize: 12 }}
                          axisLine={{ stroke: chartPalette.grid }}
                          tickLine={false}
                        />
                        <YAxis
                          domain={[0, 50]}
                          ticks={[0, 15, 30, 45]}
                          tick={{ fill: chartPalette.axis, fontSize: 12 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{
                            fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.04)',
                          }}
                          contentStyle={{
                            backgroundColor: chartPalette.tooltipBg,
                            borderColor: chartPalette.tooltipBorder,
                            borderRadius: 12,
                            color: chartPalette.tooltipText,
                            fontSize: 12,
                            boxShadow: '0 10px 28px rgba(15, 23, 42, 0.14)',
                          }}
                          labelFormatter={(label, payload) => {
                            const total = payload?.[0]?.payload?.total;
                            const titlu = payload?.[0]?.payload?.titlu;
                            return titlu ? `${label} · ${titlu} (${total} zile)` : String(label);
                          }}
                          formatter={(value, name) => [`${value} zile`, String(name)]}
                        />
                        <Bar
                          dataKey="Finalizat"
                          stackId="status"
                          fill={chartPalette.finalizat}
                          maxBarSize={64}
                        />
                        <Bar
                          dataKey="În desfășurare"
                          stackId="status"
                          fill={chartPalette.inDesfasurare}
                          maxBarSize={64}
                        />
                        <Bar
                          dataKey="Planificat"
                          stackId="status"
                          fill={chartPalette.planificat}
                          radius={[6, 6, 0, 0]}
                          maxBarSize={64}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs dark:border-slate-800/80">
                    <div className="flex flex-wrap items-center gap-4 text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 rounded-xs"
                          style={{ backgroundColor: chartPalette.finalizat }}
                          aria-hidden="true"
                        />
                        Finalizat
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 rounded-xs"
                          style={{ backgroundColor: chartPalette.inDesfasurare }}
                          aria-hidden="true"
                        />
                        În desfășurare
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 rounded-xs"
                          style={{ backgroundColor: chartPalette.planificat }}
                          aria-hidden="true"
                        />
                        Planificat
                      </span>
                    </div>
                    <span className="font-mono text-slate-500 tabular-nums dark:text-slate-400">
                      {totalZileParcurse} / {PLAN_META.totalZile} zile ({globalProgressPct}%)
                    </span>
                  </div>
                </div>

                {/* Donut Chart */}
                <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white/85 p-6 shadow-sm backdrop-blur-md lg:col-span-5 dark:border-slate-800/80 dark:bg-slate-900/70">
                  <div className="mb-2">
                    <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                      Ședințe ținute vs. planificate
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Etapa 1 (Sergiu + Ionuț) <span aria-hidden="true">·</span> {meetingsHeld} /{' '}
                      {ETAPA_1_MEETINGS_PLANNED}
                    </p>
                  </div>

                  <div className="relative h-[220px] w-full flex-1">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={meetingsDonutData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={64}
                          outerRadius={92}
                          paddingAngle={
                            meetingsHeld > 0 && meetingsHeld < ETAPA_1_MEETINGS_PLANNED ? 3 : 0
                          }
                          startAngle={90}
                          endAngle={-270}
                          stroke="none"
                        >
                          <Cell fill={chartPalette.finalizat} />
                          <Cell fill={chartPalette.donutRemaining} />
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: chartPalette.tooltipBg,
                            borderColor: chartPalette.tooltipBorder,
                            borderRadius: 12,
                            color: chartPalette.tooltipText,
                            fontSize: 12,
                            boxShadow: '0 10px 28px rgba(15, 23, 42, 0.14)',
                          }}
                          formatter={(value, name) => [`${value} ședințe`, String(name)]}
                        />
                      </PieChart>
                    </ResponsiveContainer>

                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="font-mono text-3xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
                        {meetingsPct}%
                      </span>
                      <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {meetingsHeld} / {ETAPA_1_MEETINGS_PLANNED} ținute
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs dark:border-slate-800/80">
                    <div className="flex items-center gap-4 text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: chartPalette.finalizat }}
                          aria-hidden="true"
                        />
                        Ținute ({meetingsHeld})
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: chartPalette.donutRemaining }}
                          aria-hidden="true"
                        />
                        Rămase ({ETAPA_1_MEETINGS_PLANNED - meetingsHeld})
                      </span>
                    </div>

                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setMeetingsHeld((prev) => Math.max(0, prev - 1))}
                        disabled={meetingsHeld <= 0}
                        aria-label="Scade numărul de ședințe ținute"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Minus className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setMeetingsHeld((prev) => Math.min(ETAPA_1_MEETINGS_PLANNED, prev + 1))
                        }
                        disabled={meetingsHeld >= ETAPA_1_MEETINGS_PLANNED}
                        aria-label="Crește numărul de ședințe ținute"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* Prop-Firm-Grade Compliance Matrix (90 real working days) */}
              <ComplianceMatrix90
                reports={reports}
                todayIso={todayIso}
                onSelectDay={(dayNumber) => openNewReportModalForDay(dayNumber)}
              />

              {/* Real Department Dependencies Summary (0 initially, zero fake data) */}
              <section className="rounded-2xl border border-slate-200/80 bg-white/85 p-6 shadow-sm backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/70">
                <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    Dependențe și blocaje pe departamente
                  </h2>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Agregat exclusiv din rapoartele reale depuse ({reports.length})
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {departmentBreakdown.map((item) => (
                    <div
                      key={item.dept}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50"
                    >
                      <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                        {item.dept}
                      </p>
                      <p className="mt-2 font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                        {item.total}{' '}
                        <span className="font-sans text-xs font-normal text-slate-500 dark:text-slate-400">
                          rapoarte
                        </span>
                      </p>
                      <p
                        className={`mt-1 text-xs font-medium ${
                          item.blocked > 0
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {item.blocked} {item.blocked === 1 ? 'blocaj raportat' : 'blocaje raportate'}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {renderStagesTable(true)}
            </div>
          )}

          {activeTab === 'etape' && renderStagesTable(false)}

          {activeTab === 'raportare' && (
            <DailyReportModule
              reports={reports}
              onReportAdded={handleAddInlineReport}
              onReportDeleted={handleDeleteReport}
              onReportEditRequest={(report) => {
                setEditingReport(report);
                setModalDefaultDay(report.dayNumber ?? 1);
                setIsReportModalOpen(true);
              }}
              onEmailGenerated={handleEmailGenerated}
            />
          )}

          {activeTab === 'audit' && (
            <div className="flex flex-col gap-6">
              <div className="flex flex-col gap-6 md:grid md:grid-cols-12 md:items-start">
                <div className="flex flex-col gap-6 md:col-span-7">
                  <DocumentAnalyzer onConvertToAuditNote={setAuditDraft} />
                  <AuditJournal
                    entries={auditEntries}
                    onAddEntry={handleAddAuditEntry}
                    onDeleteEntry={handleDeleteAuditEntry}
                    onExportCsv={handleExportAuditCsv}
                    onExportSnapshotJson={handleExportSnapshotJson}
                    onImportSnapshotFile={handleImportSnapshotFile}
                    importFeedback={importFeedback}
                    prefillDraft={auditDraft}
                  />
                </div>

                <div className="md:sticky md:top-24 md:col-span-5">
                  <HermesRiskWidget
                    totalProgress={totalZileParcurse}
                    totalDays={PLAN_META.totalZile}
                    reportsCount={reports.length}
                    auditCount={auditEntries.length}
                    blockedCount={reports.filter((r) => r.status === 'Blocked').length}
                    currentDay={`Ziua ${elapsedTotal > 0 ? elapsedTotal : 1} · ${
                      currentWorkingDay ? currentWorkingDay.displayDate : PLAN_META.displayStart
                    }`}
                    onProposeAuditNote={setAuditDraft}
                  />
                </div>
              </div>

              <HermesCronMap />
            </div>
          )}
        </main>

        <ReportModal
          isOpen={isReportModalOpen}
          onClose={() => {
            setIsReportModalOpen(false);
            setEditingReport(null);
          }}
          onSave={handleSaveModalReport}
          defaultDayNumber={modalDefaultDay}
          editingReport={editingReport}
        />
      </div>
    </MotionConfig>
  );
}
