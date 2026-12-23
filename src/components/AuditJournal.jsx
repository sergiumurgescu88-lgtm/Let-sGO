import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle,
  Clock,
  Download,
  FileJson,
  Filter,
  Info,
  Loader2,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { AUDIT_SEVERITIES, formatTimestampRo } from '../data/planG4';
import {
  addAuditEntry,
  deleteAuditEntry,
  getAuditEntriesSync,
} from '../services/g4Database';
import VoiceMicButton from './VoiceMicButton';

const AUDIT_AUTHORS = ['Sergiu', 'Ionuț', 'Legal', 'IT'];

const AUDIT_STAGES = [
  { value: '1', label: 'Etapa 1' },
  { value: '2', label: 'Etapa 2' },
  { value: '3', label: 'Etapa 3' },
];

const AUDIT_ACTION_FILTERS = [
  'Toate',
  'Notă audit',
  'Raport creat',
  'Raport actualizat',
  'Raport șters',
  'Email generat',
  'Export date',
  'Import snapshot',
];

const SPRING_TRANSITION = {
  type: 'spring',
  stiffness: 350,
  damping: 28,
  mass: 0.85,
};

const CONTROL_CLASS =
  'mt-1.5 h-12 min-h-[48px] w-full rounded-xl border border-slate-200/90 bg-white/80 px-3 text-base font-medium text-slate-900 transition-all duration-200 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 md:text-sm dark:border-slate-700/70 dark:bg-slate-950/60 dark:text-slate-100 dark:focus:bg-slate-950';

function getStatusBadgeMeta(severity) {
  switch (severity) {
    case 'Critic':
      return {
        label: 'Critic',
        wrapper:
          'bg-rose-500/12 text-rose-600 border border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/35',
        cardTint: 'bg-rose-500/8 dark:bg-rose-500/12',
        Icon: ShieldAlert,
      };
    case 'Atenție':
      return {
        label: 'Atenție',
        wrapper:
          'bg-amber-400/15 text-amber-700 border border-amber-400/35 dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/30',
        cardTint: 'bg-amber-400/10 dark:bg-amber-400/10',
        Icon: AlertTriangle,
      };
    case 'Validare':
      return {
        label: 'Validare',
        wrapper:
          'bg-emerald-500/12 text-emerald-700 border border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/35',
        cardTint: 'bg-emerald-500/8 dark:bg-emerald-500/10',
        Icon: CheckCircle,
      };
    default:
      return {
        label: 'Info',
        wrapper:
          'bg-blue-500/12 text-blue-700 border border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-400 dark:border-blue-500/35',
        cardTint: 'bg-slate-500/5 dark:bg-slate-950/45',
        Icon: Info,
      };
  }
}

function downloadSingleEntry(entry) {
  const stageLabel = entry.stageId ? `Etapa ${entry.stageId}` : 'General (G4)';
  const content = [
    'G4 PLAN 90 ZILE — NOTĂ DE AUDIT (AMX TEAM)',
    '------------------------------------------',
    `ID: ${entry.id}`,
    `Data/Ora: ${formatTimestampRo(entry.timestamp)}`,
    `Acțiune: ${entry.actiune || 'Notă audit'}`,
    `Status / Severitate: ${entry.severitate || 'Info'}`,
    `Autor: ${entry.autor}`,
    `Etapă vizată: ${stageLabel}`,
    '',
    'Observație de audit:',
    entry.detalii,
    '',
  ].join('\n');

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `g4-audit-${entry.id}.txt`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function AuditJournal({
  entries: externalEntries,
  onAddEntry,
  onDeleteEntry,
  onExportEntry,
  onExportCsv,
  onExportSnapshotJson,
  onImportSnapshotFile,
  importFeedback = '',
  prefillDraft = null,
}) {
  const isControlled = Array.isArray(externalEntries);
  const [internalEntries, setInternalEntries] = useState(getAuditEntriesSync);
  const entries = isControlled ? externalEntries : internalEntries;

  const [autor, setAutor] = useState(AUDIT_AUTHORS[0]);
  const [stageId, setStageId] = useState('1');
  const [severitate, setSeveritate] = useState('Info');
  const [observatie, setObservatie] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [exportedId, setExportedId] = useState(null);

  const [aiSuggestion, setAiSuggestion] = useState(null);
  const [isAnalyzingSeverity, setIsAnalyzingSeverity] = useState(false);
  const [aiAnalysisError, setAiAnalysisError] = useState('');
  const [appliedSuggestionKey, setAppliedSuggestionKey] = useState('');

  const [stageFilter, setStageFilter] = useState('Toate');
  const [actionFilter, setActionFilter] = useState('Toate');
  const [statusFilter, setStatusFilter] = useState('Toate');
  const [searchQuery, setSearchQuery] = useState('');
  const [semanticMatches, setSemanticMatches] = useState(null); // Map<id, score> | null
  const [semanticQueryLabel, setSemanticQueryLabel] = useState('');
  const [isSemanticSearching, setIsSemanticSearching] = useState(false);
  const [semanticError, setSemanticError] = useState('');

  const fileInputRef = useRef(null);
  const formSectionRef = useRef(null);
  const observationRef = useRef(null);
  const feedbackTimerRef = useRef(null);
  const exportTimerRef = useRef(null);
  const lastAnalyzedRef = useRef('');
  const analysisReqIdRef = useRef(0);
  const semanticReqIdRef = useRef(0);
  const lastPrefillIdRef = useRef(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
      if (exportTimerRef.current) clearTimeout(exportTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!prefillDraft || !prefillDraft.id || prefillDraft.id === lastPrefillIdRef.current) {
      return;
    }
    lastPrefillIdRef.current = prefillDraft.id;
    if (typeof prefillDraft.observatie === 'string') {
      setObservatie(prefillDraft.observatie);
      lastAnalyzedRef.current = prefillDraft.observatie.trim();
    }
    if (prefillDraft.severitate && AUDIT_SEVERITIES.includes(prefillDraft.severitate)) {
      setSeveritate(prefillDraft.severitate);
      setAiSuggestion({
        severity: prefillDraft.severitate,
        confidence: null,
        textSnapshot: (prefillDraft.observatie || '').trim(),
      });
      setAppliedSuggestionKey(
        `${(prefillDraft.observatie || '').trim()}::${prefillDraft.severitate}`
      );
    }
    if (prefillDraft.stageId) {
      setStageId(String(prefillDraft.stageId));
    }
    setError('');
    setAiAnalysisError('');
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => observationRef.current?.focus(), 250);
  }, [prefillDraft]);

  const analyzeObservationSeverity = async (rawText) => {
    const trimmed = rawText.trim();
    if (trimmed.length < 4) {
      setAiSuggestion(null);
      setAiAnalysisError('');
      lastAnalyzedRef.current = '';
      return;
    }

    if (trimmed === lastAnalyzedRef.current) return;

    const reqId = analysisReqIdRef.current + 1;
    analysisReqIdRef.current = reqId;
    setIsAnalyzingSeverity(true);
    setAiAnalysisError('');

    try {
      const response = await fetch('/api/audit-severity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed }),
      });

      const data = await response.json().catch(() => ({}));
      if (analysisReqIdRef.current !== reqId) return;

      if (!response.ok || !data.severity) {
        throw new Error(
          data.error || 'Nu am putut analiza severitatea acum.'
        );
      }

      lastAnalyzedRef.current = trimmed;
      setAiSuggestion({
        severity: data.severity,
        confidence:
          typeof data.confidence === 'number' ? data.confidence : null,
        textSnapshot: trimmed,
      });
    } catch (err) {
      if (analysisReqIdRef.current !== reqId) return;
      setAiSuggestion(null);
      setAiAnalysisError(
        err instanceof Error
          ? err.message
          : 'Eroare la clasificarea severității.'
      );
    } finally {
      if (analysisReqIdRef.current === reqId) {
        setIsAnalyzingSeverity(false);
      }
    }
  };

  const handleApplySuggestion = () => {
    if (!aiSuggestion) return;
    setSeveritate(aiSuggestion.severity);
    setAppliedSuggestionKey(`${aiSuggestion.textSnapshot}::${aiSuggestion.severity}`);
  };

  const sortedEntries = useMemo(() => {
    return [...entries].sort((a, b) =>
      String(b.timestamp || '').localeCompare(String(a.timestamp || ''))
    );
  }, [entries]);

  const runSemanticSearch = async (rawQuery) => {
    const trimmed = (rawQuery ?? searchQuery).trim();
    if (!trimmed) {
      setSemanticMatches(null);
      setSemanticQueryLabel('');
      setSemanticError('');
      return;
    }
    if (sortedEntries.length === 0) {
      setSemanticMatches(new Map());
      setSemanticQueryLabel(trimmed);
      return;
    }

    const reqId = semanticReqIdRef.current + 1;
    semanticReqIdRef.current = reqId;
    setIsSemanticSearching(true);
    setSemanticError('');

    try {
      const payloadEntries = sortedEntries.slice(0, 100).map((entry) => ({
        id: entry.id,
        text: `${entry.actiune || 'Notă audit'} | ${entry.severitate || 'Info'} | ${entry.autor || ''} | Etapa ${entry.stageId || ''} | ${entry.detalii || ''}`,
      }));

      const response = await fetch('/api/audit-semantic-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: trimmed,
          entries: payloadEntries,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (semanticReqIdRef.current !== reqId) return;

      if (!response.ok || !Array.isArray(data.matches)) {
        throw new Error(data.error || 'Nu am putut rula căutarea semantică AI.');
      }

      const map = new Map();
      for (const item of data.matches) {
        if (item && typeof item.id === 'string' && typeof item.score === 'number') {
          map.set(item.id, item.score);
        }
      }
      setSemanticMatches(map);
      setSemanticQueryLabel(trimmed);
    } catch (err) {
      if (semanticReqIdRef.current !== reqId) return;
      setSemanticMatches(null);
      setSemanticQueryLabel('');
      setSemanticError(
        err instanceof Error ? err.message : 'Eroare la căutarea semantică.'
      );
    } finally {
      if (semanticReqIdRef.current === reqId) {
        setIsSemanticSearching(false);
      }
    }
  };

  const clearSearch = () => {
    semanticReqIdRef.current += 1;
    setSearchQuery('');
    setSemanticMatches(null);
    setSemanticQueryLabel('');
    setSemanticError('');
    setIsSemanticSearching(false);
  };

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const baseFiltered = sortedEntries.filter((entry) => {
      if (stageFilter !== 'Toate' && String(entry.stageId) !== stageFilter) return false;
      if (actionFilter !== 'Toate' && (entry.actiune || 'Notă audit') !== actionFilter)
        return false;
      if (statusFilter !== 'Toate' && (entry.severitate || 'Info') !== statusFilter) return false;
      return true;
    });

    if (semanticMatches && semanticQueryLabel) {
      const scored = baseFiltered
        .map((entry) => {
          const score = semanticMatches.get(entry.id) ?? 0;
          const exactHit =
            q.length > 0 &&
            (String(entry.autor || '').toLowerCase().includes(q) ||
              String(entry.actiune || '').toLowerCase().includes(q) ||
              String(entry.detalii || '').toLowerCase().includes(q) ||
              String(entry.severitate || '').toLowerCase().includes(q));
          return { entry, score, exactHit };
        })
        .filter((item) => item.exactHit || item.score >= 0.42)
        .sort((a, b) => b.score - a.score);

      return scored.map((item) => item.entry);
    }

    if (!q) return baseFiltered;
    return baseFiltered.filter(
      (entry) =>
        String(entry.autor || '').toLowerCase().includes(q) ||
        String(entry.actiune || '').toLowerCase().includes(q) ||
        String(entry.detalii || '').toLowerCase().includes(q) ||
        String(entry.severitate || '').toLowerCase().includes(q)
    );
  }, [
    sortedEntries,
    stageFilter,
    actionFilter,
    statusFilter,
    searchQuery,
    semanticMatches,
    semanticQueryLabel,
  ]);

  const stats = useMemo(() => {
    const total = entries.length;
    const validari = entries.filter((e) => e.severitate === 'Validare').length;
    const alerte = entries.filter(
      (e) => e.severitate === 'Critic' || e.severitate === 'Atenție'
    ).length;
    return { total, validari, alerte };
  }, [entries]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSuccessMessage('');

    const trimmed = observatie.trim();
    if (!trimmed) {
      setError('Completează observația de audit înainte de înregistrare.');
      return;
    }

    const newEntry = {
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      actiune: 'Notă audit',
      severitate,
      stageId: Number(stageId),
      autor,
      detalii: trimmed,
    };

    if (isControlled) {
      if (typeof onAddEntry === 'function') onAddEntry(newEntry);
    } else {
      setInternalEntries((prev) => [newEntry, ...prev]);
      addAuditEntry(newEntry).catch(() => {});
      if (typeof onAddEntry === 'function') onAddEntry(newEntry);
    }

    setObservatie('');
    setAiSuggestion(null);
    setAiAnalysisError('');
    setAppliedSuggestionKey('');
    lastAnalyzedRef.current = '';
    analysisReqIdRef.current += 1;
    setIsAnalyzingSeverity(false);
    setError('');
    setSuccessMessage(`Nota (${autor} · Etapa ${stageId}) a fost înregistrată.`);
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => setSuccessMessage(''), 3500);
  };

  const handleDelete = (entry) => {
    if (isControlled) {
      if (typeof onDeleteEntry === 'function') onDeleteEntry(entry);
    } else {
      setInternalEntries((prev) => prev.filter((item) => item.id !== entry.id));
      deleteAuditEntry(entry.id).catch(() => {});
      if (typeof onDeleteEntry === 'function') onDeleteEntry(entry);
    }
  };

  const handleExportSingle = (entry) => {
    downloadSingleEntry(entry);
    setExportedId(entry.id);
    if (exportTimerRef.current) clearTimeout(exportTimerRef.current);
    exportTimerRef.current = setTimeout(() => setExportedId(null), 2200);
    if (typeof onExportEntry === 'function') onExportEntry(entry);
  };

  const handleExportAllCsv = () => {
    if (typeof onExportCsv === 'function') {
      onExportCsv();
      return;
    }
    const headers = ['Data/Ora', 'Actiune', 'Status', 'Etapa', 'Autor', 'Observatie'];
    const rows = sortedEntries.map((a) => [
      formatTimestampRo(a.timestamp),
      a.actiune || 'Notă audit',
      a.severitate || 'Info',
      a.stageId ? `Etapa ${a.stageId}` : 'General',
      a.autor,
      a.detalii,
    ]);
    const csv = [
      headers.join(','),
      ...rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')),
    ].join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'g4-plan-90-audit-journal.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const hasActiveFilters =
    stageFilter !== 'Toate' ||
    actionFilter !== 'Toate' ||
    statusFilter !== 'Toate' ||
    searchQuery.trim().length > 0;

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col gap-6 md:gap-8">
        {/* Form Card — Antigravitational Glassmorphism */}
        <motion.section
          ref={formSectionRef}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRING_TRANSITION}
          className="scroll-mt-24 rounded-2xl border border-white/20 bg-white/70 p-4 shadow-xl shadow-blue-500/5 ring-1 ring-slate-900/5 backdrop-blur-xl transition-all duration-300 dark:border-slate-700/50 dark:bg-slate-900/70 dark:ring-white/5 md:p-8"
        >
          <div className="flex flex-col gap-4 border-b border-slate-200/70 pb-5 dark:border-slate-700/50 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>g4trade.online · Jurnal de Audit</span>
              </p>
              <h2 className="mt-1 font-display text-xl font-bold tracking-tight text-slate-900 md:text-2xl dark:text-slate-100">
                Adaugă notă de audit
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Documentează constatări, verificări (FSCA 47701, Trustpilot, clauze) sau recomandări.
              </p>
            </div>

            <div className="flex items-center gap-5 self-start text-xs md:self-auto">
              <div>
                <p className="text-slate-500 dark:text-slate-400">Total</p>
                <p className="mt-0.5 font-mono text-lg font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {stats.total}
                </p>
              </div>
              <div className="h-8 w-px bg-slate-200/80 dark:bg-slate-700/60" aria-hidden="true" />
              <div>
                <p className="text-emerald-600 dark:text-emerald-400">Validări</p>
                <p className="mt-0.5 font-mono text-lg font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                  {stats.validari}
                </p>
              </div>
              <div className="h-8 w-px bg-slate-200/80 dark:bg-slate-700/60" aria-hidden="true" />
              <div>
                <p className="text-rose-600 dark:text-rose-400">Alerte</p>
                <p className="mt-0.5 font-mono text-lg font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                  {stats.alerte}
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-5" noValidate>
            <div className="flex flex-col gap-4 md:grid md:grid-cols-3">
              <div>
                <label
                  htmlFor="aj-author"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Autor
                </label>
                <select
                  id="aj-author"
                  value={autor}
                  onChange={(e) => setAutor(e.target.value)}
                  className={CONTROL_CLASS}
                >
                  {AUDIT_AUTHORS.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="aj-stage"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Etapă vizată
                </label>
                <select
                  id="aj-stage"
                  value={stageId}
                  onChange={(e) => setStageId(e.target.value)}
                  className={CONTROL_CLASS}
                >
                  {AUDIT_STAGES.map((stage) => (
                    <option key={stage.value} value={stage.value}>
                      {stage.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="aj-severity"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Status / Severitate
                </label>
                <select
                  id="aj-severity"
                  value={severitate}
                  onChange={(e) => setSeveritate(e.target.value)}
                  className={CONTROL_CLASS}
                >
                  {AUDIT_SEVERITIES.map((sev) => (
                    <option key={sev} value={sev}>
                      {sev}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <label
                  htmlFor="aj-observation"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  Observație de audit <span className="text-rose-500">*</span>
                </label>

                <AnimatePresence mode="wait">
                  {isAnalyzingSeverity && (
                    <motion.div
                      key="ai-analyzing"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      className="inline-flex items-center gap-1.5 self-start rounded-xl border border-blue-500/20 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-700 backdrop-blur-md sm:self-auto dark:border-blue-400/25 dark:bg-blue-500/15 dark:text-blue-300"
                    >
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      <span>Analizez severitatea...</span>
                    </motion.div>
                  )}

                  {!isAnalyzingSeverity && aiSuggestion && (() => {
                    const suggestedMeta = getStatusBadgeMeta(aiSuggestion.severity);
                    const isApplied =
                      severitate === aiSuggestion.severity &&
                      appliedSuggestionKey ===
                        `${aiSuggestion.textSnapshot}::${aiSuggestion.severity}`;
                    const confidencePct =
                      typeof aiSuggestion.confidence === 'number'
                        ? Math.round(aiSuggestion.confidence * 100)
                        : null;

                    return (
                      <motion.div
                        key={`ai-suggestion-${aiSuggestion.severity}`}
                        initial={{ opacity: 0, scale: 0.96, y: 4 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        transition={SPRING_TRANSITION}
                        className={`inline-flex flex-wrap items-center gap-2 self-start rounded-xl px-2.5 py-1.5 text-xs font-medium backdrop-blur-md sm:self-auto ${suggestedMeta.wrapper}`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            🤖 AI Sugerează:{' '}
                            <strong className="font-semibold">
                              {aiSuggestion.severity}
                            </strong>
                            {confidencePct !== null && (
                              <span className="ml-1 font-mono text-[11px] opacity-80 tabular-nums">
                                ({confidencePct}%)
                              </span>
                            )}
                          </span>
                        </span>

                        <button
                          type="button"
                          onClick={handleApplySuggestion}
                          disabled={isApplied}
                          className={`inline-flex min-h-[34px] cursor-pointer items-center justify-center rounded-lg px-2.5 text-xs font-semibold transition-all duration-200 md:min-h-[28px] ${
                            isApplied
                              ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                              : 'bg-white/90 text-slate-900 shadow-sm hover:bg-white dark:bg-slate-900/90 dark:text-slate-100 dark:hover:bg-slate-950'
                          }`}
                        >
                          {isApplied ? 'Aplicat' : 'Aplică'}
                        </button>
                      </motion.div>
                    );
                  })()}
                </AnimatePresence>
              </div>

              <div className="relative mt-2">
                <textarea
                  ref={observationRef}
                  id="aj-observation"
                  rows={4}
                  required
                  value={observatie}
                  onChange={(e) => {
                    setObservatie(e.target.value);
                    if (error) setError('');
                    if (aiAnalysisError) setAiAnalysisError('');
                  }}
                  onBlur={(e) => analyzeObservationSeverity(e.target.value)}
                  placeholder="Constatare, verificare sau recomandare..."
                  className={`w-full resize-none rounded-xl border bg-white/80 py-3 pr-16 pl-4 text-base text-slate-900 placeholder:text-slate-400 transition-all duration-200 focus:bg-white focus:outline-none focus:ring-2 md:pr-14 md:text-sm dark:bg-slate-950/60 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-950 ${
                    error
                      ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20'
                      : 'border-slate-200/90 focus:border-blue-500 focus:ring-blue-500/20 dark:border-slate-700/70'
                  }`}
                />
                <VoiceMicButton
                  fieldLabel="Observație de audit"
                  onTranscript={(text) => {
                    setObservatie((prev) => {
                      const base = prev.trimEnd();
                      return base ? `${base} ${text}` : text;
                    });
                    if (error) setError('');
                    if (aiAnalysisError) setAiAnalysisError('');
                    observationRef.current?.focus();
                  }}
                  className="absolute top-2.5 right-2.5 z-10"
                />
              </div>
              {error && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-rose-500">
                  {error}
                </p>
              )}
              {!error && aiAnalysisError && (
                <p role="alert" className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                  {aiAnalysisError}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-200/70 pt-5 dark:border-slate-700/50 md:flex-row md:items-center md:justify-between">
              <div className="min-h-5">
                {successMessage && (
                  <motion.p
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    role="status"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400"
                  >
                    <CheckCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{successMessage}</span>
                  </motion.p>
                )}
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                {typeof onExportSnapshotJson === 'function' && (
                  <button
                    type="button"
                    onClick={onExportSnapshotJson}
                    className="inline-flex h-12 min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-white/80 px-4 text-sm font-semibold text-slate-700 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-md md:text-xs dark:border-slate-700/70 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <FileJson className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                    <span>Export JSON</span>
                  </button>
                )}

                {typeof onImportSnapshotFile === 'function' && (
                  <>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex h-12 min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-white/80 px-4 text-sm font-semibold text-slate-700 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-md md:text-xs dark:border-slate-700/70 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Upload className="h-4 w-4 text-slate-500" aria-hidden="true" />
                      <span>Import JSON</span>
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/json,.json"
                      onChange={onImportSnapshotFile}
                      className="sr-only"
                    />
                  </>
                )}

                <button
                  type="submit"
                  className="inline-flex h-12 min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white shadow-lg shadow-blue-500/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-500 hover:shadow-xl sm:w-auto cursor-pointer"
                >
                  <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Înregistrează nota</span>
                </button>
              </div>
            </div>

            {importFeedback && (
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {importFeedback}
              </p>
            )}
          </form>
        </motion.section>

        {/* Historical Feed — Reverse Chronological with Staggered Spring Cascade */}
        <section className="flex flex-col gap-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h3 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Jurnalul de audit
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ordine cronologică inversă · {filteredEntries.length} din {entries.length} intrări
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <div className="grid grid-cols-2 gap-2 sm:flex">
                <div className="relative flex items-center">
                  <Filter
                    className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400"
                    aria-hidden="true"
                  />
                  <select
                    value={stageFilter}
                    onChange={(e) => setStageFilter(e.target.value)}
                    aria-label="Filtrează jurnalul după etapă"
                    className="h-12 min-h-[48px] w-full rounded-xl border border-slate-200/80 bg-white/75 pr-3 pl-8 text-xs font-medium text-slate-700 backdrop-blur-md transition-all duration-200 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 md:h-10 md:min-h-[40px] dark:border-slate-700/60 dark:bg-slate-900/75 dark:text-slate-200"
                  >
                    <option value="Toate">Toate etapele</option>
                    {AUDIT_STAGES.map((stage) => (
                      <option key={stage.value} value={stage.value}>
                        {stage.label}
                      </option>
                    ))}
                  </select>
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filtrează jurnalul după status"
                  className="h-12 min-h-[48px] w-full rounded-xl border border-slate-200/80 bg-white/75 px-3 text-xs font-medium text-slate-700 backdrop-blur-md transition-all duration-200 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 md:h-10 md:min-h-[40px] dark:border-slate-700/60 dark:bg-slate-900/75 dark:text-slate-200"
                >
                  <option value="Toate">Toate statusurile</option>
                  {AUDIT_SEVERITIES.map((sev) => (
                    <option key={sev} value={sev}>
                      {sev}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2">
                <select
                  value={actionFilter}
                  onChange={(e) => setActionFilter(e.target.value)}
                  aria-label="Filtrează jurnalul după acțiune"
                  className="h-12 min-h-[48px] flex-1 rounded-xl border border-slate-200/80 bg-white/75 px-3 text-xs font-medium text-slate-700 backdrop-blur-md transition-all duration-200 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:flex-none md:h-10 md:min-h-[40px] dark:border-slate-700/60 dark:bg-slate-900/75 dark:text-slate-200"
                >
                  {AUDIT_ACTION_FILTERS.map((act) => (
                    <option key={act} value={act}>
                      {act === 'Toate' ? 'Toate acțiunile' : act}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  disabled={entries.length === 0}
                  onClick={handleExportAllCsv}
                  className="inline-flex h-12 min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/75 px-3 text-xs font-medium text-slate-700 backdrop-blur-md whitespace-nowrap transition-all duration-200 hover:bg-white disabled:cursor-not-allowed disabled:opacity-45 md:h-10 md:min-h-[40px] dark:border-slate-700/60 dark:bg-slate-900/75 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>CSV</span>
                </button>
              </div>

              <div className="flex flex-col gap-1.5 sm:w-auto">
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => {
                        const next = e.target.value;
                        setSearchQuery(next);
                        if (semanticError) setSemanticError('');
                        if (!next.trim()) {
                          setSemanticMatches(null);
                          setSemanticQueryLabel('');
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          runSemanticSearch(searchQuery);
                        }
                      }}
                      placeholder="Caută inteligent (ex: probleme cu banii)..."
                      aria-label="Caută semantic în jurnalul de audit"
                      className="h-12 min-h-[48px] w-full rounded-xl border border-slate-200/80 bg-white/75 pr-3 pl-9 text-base text-slate-900 placeholder:text-slate-400 backdrop-blur-md transition-all duration-200 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:w-64 md:h-10 md:min-h-[40px] md:text-xs dark:border-slate-700/60 dark:bg-slate-900/75 dark:text-slate-100 dark:placeholder:text-slate-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => runSemanticSearch(searchQuery)}
                    disabled={isSemanticSearching || !searchQuery.trim()}
                    title="Căutare semantică AI (potrivește după intenție)"
                    className="inline-flex h-12 min-h-[48px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-blue-500/30 bg-blue-600 px-3 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50 md:h-10 md:min-h-[40px]"
                  >
                    {isSemanticSearching ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span className="whitespace-nowrap">AI Match</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {(semanticQueryLabel || semanticError) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-500/20 bg-blue-500/8 px-3.5 py-2.5 text-xs dark:border-blue-400/25 dark:bg-blue-500/10">
              {semanticError ? (
                <p role="alert" className="font-medium text-rose-600 dark:text-rose-400">
                  {semanticError} (Se folosește potrivirea clasică.)
                </p>
              ) : (
                <p className="inline-flex flex-wrap items-center gap-1.5 text-blue-800 dark:text-blue-200">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  <span>
                    Căutare semantică pentru <strong>„{semanticQueryLabel}”</strong> ·{' '}
                    {filteredEntries.length} {filteredEntries.length === 1 ? 'rezultat' : 'rezultate'} ordonate după relevanță.
                  </span>
                </p>
              )}
              <button
                type="button"
                onClick={clearSearch}
                className="cursor-pointer font-semibold text-blue-700 underline-offset-2 hover:underline dark:text-blue-300"
              >
                Șterge căutarea
              </button>
            </div>
          )}

          {entries.length === 0 ? (
            <div className="rounded-2xl border border-white/20 bg-white/70 px-6 py-16 text-center shadow-xl shadow-blue-500/5 ring-1 ring-slate-900/5 backdrop-blur-xl dark:border-slate-700/50 dark:bg-slate-900/70">
              <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Jurnalul de audit este gol
              </p>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
                Folosește formularul de mai sus pentru a înregistra prima notă reală de audit.
              </p>
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="rounded-2xl border border-white/20 bg-white/70 px-6 py-14 text-center shadow-xl shadow-blue-500/5 ring-1 ring-slate-900/5 backdrop-blur-xl dark:border-slate-700/50 dark:bg-slate-900/70">
              <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Nicio notă nu corespunde filtrelor selectate
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setStageFilter('Toate');
                    setStatusFilter('Toate');
                    setActionFilter('Toate');
                    clearSearch();
                  }}
                  className="mt-4 h-12 min-h-[48px] rounded-xl border border-slate-200 bg-white/80 px-5 text-sm font-medium text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-200 cursor-pointer"
                >
                  Resetează filtrele
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <AnimatePresence initial={false} mode="popLayout">
                {filteredEntries.map((entry, index) => {
                  const badge = getStatusBadgeMeta(entry.severitate);
                  const BadgeIcon = badge.Icon;
                  const stageLabel = entry.stageId ? `Etapa ${entry.stageId}` : 'General';
                  const isExported = exportedId === entry.id;

                  return (
                    <motion.article
                      key={entry.id}
                      layout
                      initial={{ opacity: 0, y: 18, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -12, scale: 0.97 }}
                      transition={{
                        ...SPRING_TRANSITION,
                        delay: Math.min(index * 0.05, 0.35),
                      }}
                      className="rounded-2xl border border-white/20 bg-white/70 p-4 shadow-xl shadow-blue-500/5 ring-1 ring-slate-900/5 backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 hover:shadow-2xl dark:border-slate-700/50 dark:bg-slate-900/70 dark:ring-white/5 md:p-6"
                    >
                      <div className="flex flex-col gap-3 border-b border-slate-200/60 pb-4 dark:border-slate-700/50 md:flex-row md:items-center md:justify-between">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${badge.wrapper}`}
                          >
                            <BadgeIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{badge.label}</span>
                          </span>

                          {semanticMatches && semanticQueryLabel && semanticMatches.has(entry.id) && (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-blue-500/30 bg-blue-500/12 px-2 py-1 font-mono text-[11px] font-semibold text-blue-700 tabular-nums dark:border-blue-400/35 dark:bg-blue-500/20 dark:text-blue-300">
                              <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>{Math.round(semanticMatches.get(entry.id) * 100)}% potrivire</span>
                            </span>
                          )}

                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {entry.autor}
                          </span>

                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            {stageLabel} · {entry.actiune || 'Notă audit'}
                          </span>

                          <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{formatTimestampRo(entry.timestamp)}</span>
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 md:flex md:items-center">
                          <button
                            type="button"
                            onClick={() => handleExportSingle(entry)}
                            className="inline-flex h-12 min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/80 px-3 text-xs font-semibold text-slate-700 whitespace-nowrap transition-all duration-200 hover:bg-white hover:shadow-md md:h-9 md:min-h-[36px] dark:border-slate-700/70 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            {isExported ? (
                              <>
                                <CheckCircle
                                  className="h-4 w-4 text-emerald-500"
                                  aria-hidden="true"
                                />
                                <span className="text-emerald-600 dark:text-emerald-400">
                                  Exportat
                                </span>
                              </>
                            ) : (
                              <>
                                <Download
                                  className="h-4 w-4 text-blue-600 dark:text-blue-400"
                                  aria-hidden="true"
                                />
                                <span>Exportă</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(entry)}
                            aria-label={`Șterge nota de audit din ${formatTimestampRo(entry.timestamp)}`}
                            className="inline-flex h-12 min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/80 px-3 text-xs font-semibold text-slate-600 whitespace-nowrap transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-500 md:h-9 md:min-h-[36px] dark:border-slate-700/70 dark:bg-slate-950/60 dark:text-slate-300 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                            <span>Șterge</span>
                          </button>
                        </div>
                      </div>

                      <div className={`mt-4 rounded-xl p-4 ${badge.cardTint}`}>
                        <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                          {entry.detalii}
                        </p>
                      </div>
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </section>
      </div>
    </MotionConfig>
  );
}
