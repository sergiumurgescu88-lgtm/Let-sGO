import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  AlertTriangle,
  Building2,
  Calendar,
  Check,
  CheckCircle,
  Clock,
  Copy,
  Filter,
  Loader2,
  Mail,
  Pencil,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEPARTMENTS,
  REPORT_STATUS_OPTIONS,
  findWorkingDayByIso,
  formatIsoToRo,
  getTodayIso,
  getWeekdayRo,
  inferStageIdFromDate,
} from '../data/planG4';
import {
  deleteReport,
  getAllReportsSync,
  saveReport,
} from '../services/g4Database';
import VoiceMicButton from './VoiceMicButton';

const MANAGEMENT_RECIPIENTS = 'adi@g4trade.online, ionut@g4trade.online';

const SPRING_TRANSITION = {
  type: 'spring',
  stiffness: 360,
  damping: 30,
  mass: 0.8,
};

function getCurrentTimeLabel() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function getStatusBadgeStyles(status) {
  if (status === 'Blocked') {
    return {
      wrapper:
        'bg-rose-500/12 text-rose-600 border border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/35',
      Icon: AlertTriangle,
    };
  }
  return {
    wrapper:
      'bg-emerald-500/12 text-emerald-700 border border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/35',
    Icon: CheckCircle,
  };
}

function buildManagementEmail(report) {
  const dateLabel = report.displayDate || formatIsoToRo(report.date);
  const statusLabel = report.status || 'On Track';
  const subject = `Raport Zilnic G4 - ${dateLabel} - ${statusLabel}`;

  const body = `Bună,

Iată statusul zilnic pentru proiectul G4 (Plan 90 Zile):

✅ CE S-A LUCRAT AZI:
${report.lucratAzi?.trim() || '[Necompletat]'}

🏁 CE S-A ÎNCHIS:
${report.inchis?.trim() || '[Necompletat]'}

⚠️ CE ESTE BLOCAT (și de cine depinde):
${report.blocat?.trim() || '[Necompletat]'} - Departament: ${report.department || 'IT'}${
    typeof report.riskScore === 'number' ? `\n📊 Risk Score (AI): ${report.riskScore}/10` : ''
  }

📅 CE URMEAZĂ MÂINE:
${report.urmeazaMaine?.trim() || '[Necompletat]'}

Toate cele bune,
Sergiu | Observator (Watcher) AMX Team`;

  return {
    recipients: MANAGEMENT_RECIPIENTS,
    subject,
    body,
    fullText: `SUBIECT: ${subject}\n\n${body}`,
    stageId: report.stageId ?? inferStageIdFromDate(report.date),
    dateLabel,
  };
}

const INPUT_CLASS =
  'mt-1.5 h-12 min-h-[48px] w-full rounded-xl border border-slate-200/90 bg-white/80 px-3 text-base text-slate-900 placeholder:text-slate-400 transition-all duration-200 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 md:text-sm dark:border-slate-700/70 dark:bg-slate-950/60 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-950';

export default function DailyReportModule({
  reports: externalReports,
  onReportAdded,
  onReportDeleted,
  onReportEditRequest,
  onEmailGenerated,
}) {
  const isControlled = Array.isArray(externalReports);
  const [internalReports, setInternalReports] = useState(getAllReportsSync);
  const reports = isControlled ? externalReports : internalReports;

  const defaultToday = useMemo(() => {
    const iso = getTodayIso();
    if (iso >= '2026-12-21' && iso <= '2027-04-29') return iso;
    return '2026-12-23';
  }, []);

  const [reportDate, setReportDate] = useState(defaultToday);
  const [author, setAuthor] = useState('Sergiu');
  const [status, setStatus] = useState('On Track');
  const [department, setDepartment] = useState('IT');
  const [departmentManuallySelected, setDepartmentManuallySelected] = useState(false);
  const [lucratAzi, setLucratAzi] = useState('');
  const [inchis, setInchis] = useState('');
  const [blocat, setBlocat] = useState('');
  const [urmeazaMaine, setUrmeazaMaine] = useState('');
  const [errors, setErrors] = useState({});
  const [successMessage, setSuccessMessage] = useState('');
  const [isScoringRisk, setIsScoringRisk] = useState(false);
  const [riskAnalysisError, setRiskAnalysisError] = useState('');

  const [statusFilter, setStatusFilter] = useState('Toate');
  const [deptFilter, setDeptFilter] = useState('Toate');

  const [emailModal, setEmailModal] = useState(null);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const copyTimerRef = useRef(null);
  const successTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
    };
  }, []);

  const copyTextToClipboard = async (text) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const helper = document.createElement('textarea');
        helper.value = text;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        document.execCommand('copy');
        document.body.removeChild(helper);
      }
      setCopiedNotice(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedNotice(false), 3000);
    } catch {
      setCopiedNotice(false);
    }
  };

  const handleOpenManagementEmail = async (report) => {
    const emailPayload = buildManagementEmail(report);
    setEmailModal(emailPayload);
    await copyTextToClipboard(emailPayload.fullText);
    if (typeof onEmailGenerated === 'function') {
      onEmailGenerated(emailPayload);
    }
  };

  const filteredReports = useMemo(() => {
    return reports.filter((item) => {
      const matchesStatus = statusFilter === 'Toate' || item.status === statusFilter;
      const matchesDept = deptFilter === 'Toate' || item.department === deptFilter;
      return matchesStatus && matchesDept;
    });
  }, [reports, statusFilter, deptFilter]);

  const groupedReports = useMemo(() => {
    const map = new Map();
    for (const report of filteredReports) {
      if (!map.has(report.date)) {
        map.set(report.date, {
          date: report.date,
          displayDate: report.displayDate || formatIsoToRo(report.date),
          weekday: report.weekday || getWeekdayRo(report.date),
          dayNumber: report.dayNumber ?? findWorkingDayByIso(report.date)?.dayNumber ?? null,
          items: [],
        });
      }
      map.get(report.date).items.push(report);
    }
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredReports]);

  const stats = useMemo(() => {
    const total = reports.length;
    const onTrack = reports.filter((r) => r.status === 'On Track').length;
    const blocked = reports.filter((r) => r.status === 'Blocked').length;
    return { total, onTrack, blocked };
  }, [reports]);

  const validate = () => {
    const nextErrors = {};
    if (!lucratAzi.trim()) nextErrors.lucratAzi = 'Câmp obligatoriu.';
    if (!inchis.trim()) nextErrors.inchis = 'Câmp obligatoriu.';
    if (!blocat.trim()) {
      nextErrors.blocat = 'Câmp obligatoriu (menționează dacă nu există blocaje).';
    }
    if (!urmeazaMaine.trim()) nextErrors.urmeazaMaine = 'Câmp obligatoriu.';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSuccessMessage('');
    setRiskAnalysisError('');

    if (!validate()) return;

    const wd = findWorkingDayByIso(reportDate);
    const nowIso = new Date().toISOString();

    let resolvedDepartment = department;
    let riskScore = null;
    let riskConfidence = null;
    let suggestedDepartment = null;
    let departmentConfidence = null;
    let departmentAutoAssigned = false;

    if (status === 'Blocked') {
      setIsScoringRisk(true);
      try {
        const response = await fetch('/api/score-blocked-report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lucratAzi: lucratAzi.trim(),
            inchis: inchis.trim(),
            blocat: blocat.trim(),
            urmeazaMaine: urmeazaMaine.trim(),
          }),
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok || typeof data.riskScore !== 'number') {
          throw new Error(data.error || 'Nu am putut calcula Risk Score AI.');
        }

        riskScore = data.riskScore;
        riskConfidence =
          typeof data.riskConfidence === 'number' ? data.riskConfidence : null;
        suggestedDepartment =
          typeof data.suggestedDepartment === 'string' &&
          DEPARTMENTS.includes(data.suggestedDepartment)
            ? data.suggestedDepartment
            : null;
        departmentConfidence =
          typeof data.departmentConfidence === 'number'
            ? data.departmentConfidence
            : null;

        if (!departmentManuallySelected && suggestedDepartment) {
          resolvedDepartment = suggestedDepartment;
          departmentAutoAssigned = true;
        }
      } catch (err) {
        setRiskAnalysisError(
          err instanceof Error
            ? `${err.message} Raportul a fost salvat fără Risk Score AI.`
            : 'Nu am putut calcula Risk Score AI. Raportul a fost salvat.'
        );
      } finally {
        setIsScoringRisk(false);
      }
    }

    const newReport = {
      id: `dr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dayNumber: wd ? wd.dayNumber : null,
      date: reportDate,
      displayDate: formatIsoToRo(reportDate),
      weekday: wd ? wd.weekdayLabel : getWeekdayRo(reportDate),
      time: getCurrentTimeLabel(),
      stageId: wd ? wd.stageId : inferStageIdFromDate(reportDate),
      author: author.trim() || 'Sergiu',
      status,
      department: resolvedDepartment,
      lucratAzi: lucratAzi.trim(),
      inchis: inchis.trim(),
      blocat: blocat.trim(),
      urmeazaMaine: urmeazaMaine.trim(),
      createdAt: nowIso,
      ...(riskScore !== null
        ? {
            riskScore,
            riskConfidence,
            suggestedDepartment,
            departmentConfidence,
            departmentAutoAssigned,
          }
        : {}),
    };

    if (isControlled) {
      if (typeof onReportAdded === 'function') onReportAdded(newReport);
    } else {
      setInternalReports((prev) => [newReport, ...prev]);
      saveReport(newReport).catch(() => {});
      if (typeof onReportAdded === 'function') onReportAdded(newReport);
    }

    setLucratAzi('');
    setInchis('');
    setBlocat('');
    setUrmeazaMaine('');
    setDepartmentManuallySelected(false);
    setErrors({});
    setSuccessMessage(
      riskScore !== null
        ? `Raport salvat (${newReport.displayDate}) · Risk Score: ${riskScore}/10${
            departmentAutoAssigned ? ` · Dept. AI: ${resolvedDepartment}` : ''
          }.`
        : `Raportul pentru ${newReport.displayDate} a fost salvat.`
    );
    if (successTimerRef.current) clearTimeout(successTimerRef.current);
    successTimerRef.current = setTimeout(() => setSuccessMessage(''), 4500);
  };

  const handleDelete = (report) => {
    if (isControlled) {
      if (typeof onReportDeleted === 'function') onReportDeleted(report);
    } else {
      setInternalReports((prev) => prev.filter((item) => item.id !== report.id));
      deleteReport(report.id).catch(() => {});
      if (typeof onReportDeleted === 'function') onReportDeleted(report);
    }
  };

  const appendTranscript = (setter, errorKey, transcript) => {
    setter((prev) => {
      const base = prev.trimEnd();
      return base ? `${base} ${transcript}` : transcript;
    });
    if (errors[errorKey]) {
      setErrors((prev) => ({ ...prev, [errorKey]: undefined }));
    }
  };

  const textareaClass = (hasError) =>
    `w-full resize-none rounded-xl border bg-white/80 py-3 pr-16 pl-4 text-base text-slate-900 placeholder:text-slate-400 transition-all duration-200 focus:bg-white focus:outline-none focus:ring-2 md:pr-14 md:text-sm dark:bg-slate-950/60 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-950 ${
      hasError
        ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20'
        : 'border-slate-200/90 focus:border-blue-500 focus:ring-blue-500/20 dark:border-slate-700/70'
    }`;

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col gap-6 md:gap-8">
        {/* Form Card — Antigravitational Glassmorphism */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRING_TRANSITION}
          className="rounded-2xl border border-white/20 bg-white/70 p-4 shadow-xl shadow-blue-500/5 ring-1 ring-slate-900/5 backdrop-blur-xl transition-all duration-300 dark:border-slate-700/50 dark:bg-slate-900/70 dark:ring-white/5 md:p-8"
        >
          <div className="flex flex-col gap-4 border-b border-slate-200/70 pb-5 dark:border-slate-700/50 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                g4trade.online · Observator (Watcher) AMX Team
              </p>
              <h2 className="mt-1 font-display text-xl font-bold tracking-tight text-slate-900 md:text-2xl dark:text-slate-100">
                Adaugă raport zilnic
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Completează cele 4 secțiuni obligatorii ale Planului G4 (21.12.2026 – 29.04.2027).
              </p>
            </div>

            <div className="flex items-center gap-5 self-start text-xs md:self-auto">
              <div>
                <p className="text-slate-500 dark:text-slate-400">Depuse</p>
                <p className="mt-0.5 font-mono text-lg font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {stats.total}
                </p>
              </div>
              <div className="h-8 w-px bg-slate-200/80 dark:bg-slate-700/60" aria-hidden="true" />
              <div>
                <p className="text-emerald-600 dark:text-emerald-400">On Track</p>
                <p className="mt-0.5 font-mono text-lg font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                  {stats.onTrack}
                </p>
              </div>
              <div className="h-8 w-px bg-slate-200/80 dark:bg-slate-700/60" aria-hidden="true" />
              <div>
                <p className="text-rose-600 dark:text-rose-400">Blocked</p>
                <p className="mt-0.5 font-mono text-lg font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                  {stats.blocked}
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-5" noValidate>
            <div className="flex flex-col gap-4 md:grid md:grid-cols-3">
              <div>
                <label
                  htmlFor="dr-date"
                  className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  <Calendar className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  <span>Data raportului</span>
                </label>
                <input
                  id="dr-date"
                  type="date"
                  min="2026-12-21"
                  max="2027-04-29"
                  value={reportDate}
                  onChange={(e) => setReportDate(e.target.value)}
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>

              <div>
                <label
                  htmlFor="dr-author"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Raportat de
                </label>
                <input
                  id="dr-author"
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="ex: Sergiu"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Status raport
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {REPORT_STATUS_OPTIONS.map((option) => {
                    const isActive = status === option;
                    const isBlocked = option === 'Blocked';
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setStatus(option)}
                        className={`inline-flex h-12 min-h-[48px] items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                          isActive
                            ? isBlocked
                              ? 'border-rose-500 bg-rose-500 text-white shadow-lg shadow-rose-500/20'
                              : 'border-emerald-500 bg-emerald-500 text-white shadow-lg shadow-emerald-500/20'
                            : 'border-slate-200/90 bg-white/75 text-slate-700 hover:bg-white dark:border-slate-700/70 dark:bg-slate-950/60 dark:text-slate-300 dark:hover:bg-slate-800/80'
                        }`}
                      >
                        {isBlocked ? (
                          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <CheckCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>{option}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-5 md:grid md:grid-cols-2">
              <div>
                <label
                  htmlFor="dr-lucrat"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  1. Ce s-a lucrat azi <span className="text-rose-500">*</span>
                </label>
                <div className="relative mt-2">
                  <textarea
                    id="dr-lucrat"
                    rows={4}
                    required
                    value={lucratAzi}
                    onChange={(e) => {
                      setLucratAzi(e.target.value);
                      if (errors.lucratAzi) setErrors((prev) => ({ ...prev, lucratAzi: undefined }));
                    }}
                    placeholder="Activitățile observate și executate astăzi..."
                    className={textareaClass(Boolean(errors.lucratAzi))}
                  />
                  <VoiceMicButton
                    fieldLabel="Ce s-a lucrat azi"
                    onTranscript={(text) => appendTranscript(setLucratAzi, 'lucratAzi', text)}
                    className="absolute top-2.5 right-2.5 z-10"
                  />
                </div>
                {errors.lucratAzi && (
                  <p className="mt-1 text-xs font-medium text-rose-500">{errors.lucratAzi}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="dr-inchis"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  2. Ce s-a închis <span className="text-rose-500">*</span>
                </label>
                <div className="relative mt-2">
                  <textarea
                    id="dr-inchis"
                    rows={4}
                    required
                    value={inchis}
                    onChange={(e) => {
                      setInchis(e.target.value);
                      if (errors.inchis) setErrors((prev) => ({ ...prev, inchis: undefined }));
                    }}
                    placeholder="Livrabile finalizate, verificări închise..."
                    className={textareaClass(Boolean(errors.inchis))}
                  />
                  <VoiceMicButton
                    fieldLabel="Ce s-a închis"
                    onTranscript={(text) => appendTranscript(setInchis, 'inchis', text)}
                    className="absolute top-2.5 right-2.5 z-10"
                  />
                </div>
                {errors.inchis && (
                  <p className="mt-1 text-xs font-medium text-rose-500">{errors.inchis}</p>
                )}
              </div>

              <div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <label
                    htmlFor="dr-blocat"
                    className="text-sm font-medium text-slate-800 dark:text-slate-200"
                  >
                    3. Ce este blocat și de cine depinde <span className="text-rose-500">*</span>
                  </label>
                  <div className="inline-flex items-center gap-1.5">
                    <Building2 className="h-4 w-4 text-slate-500" aria-hidden="true" />
                    <select
                      id="dr-department"
                      aria-label="Selectează departamentul de care depinde"
                      value={department}
                      onChange={(e) => {
                        setDepartment(e.target.value);
                        setDepartmentManuallySelected(true);
                      }}
                      className="h-12 min-h-[48px] rounded-xl border border-slate-200/90 bg-white/80 px-3 text-base font-semibold text-slate-700 transition-all duration-200 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 md:h-9 md:min-h-[36px] md:text-xs dark:border-slate-700/70 dark:bg-slate-950/60 dark:text-slate-200"
                    >
                      {DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                    {status === 'Blocked' && (
                      <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400">
                        {departmentManuallySelected ? 'Manual' : 'Auto AI'}
                      </span>
                    )}
                  </div>
                </div>
                <div className="relative mt-2">
                  <textarea
                    id="dr-blocat"
                    rows={4}
                    required
                    value={blocat}
                    onChange={(e) => {
                      setBlocat(e.target.value);
                      if (errors.blocat) setErrors((prev) => ({ ...prev, blocat: undefined }));
                    }}
                    placeholder="Blocaje active (FSCA 47701, Trustpilot, clauze Anti-Martingale/Moonshot/Farming)..."
                    className={textareaClass(Boolean(errors.blocat))}
                  />
                  <VoiceMicButton
                    fieldLabel="Ce este blocat"
                    onTranscript={(text) => appendTranscript(setBlocat, 'blocat', text)}
                    className="absolute top-2.5 right-2.5 z-10"
                  />
                </div>
                {errors.blocat && (
                  <p className="mt-1 text-xs font-medium text-rose-500">{errors.blocat}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="dr-maine"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  4. Ce urmează mâine <span className="text-rose-500">*</span>
                </label>
                <div className="relative mt-2">
                  <textarea
                    id="dr-maine"
                    rows={4}
                    required
                    value={urmeazaMaine}
                    onChange={(e) => {
                      setUrmeazaMaine(e.target.value);
                      if (errors.urmeazaMaine) {
                        setErrors((prev) => ({ ...prev, urmeazaMaine: undefined }));
                      }
                    }}
                    placeholder="Prioritățile clare pentru următoarea zi lucrătoare..."
                    className={textareaClass(Boolean(errors.urmeazaMaine))}
                  />
                  <VoiceMicButton
                    fieldLabel="Ce urmează mâine"
                    onTranscript={(text) => appendTranscript(setUrmeazaMaine, 'urmeazaMaine', text)}
                    className="absolute top-2.5 right-2.5 z-10"
                  />
                </div>
                {errors.urmeazaMaine && (
                  <p className="mt-1 text-xs font-medium text-rose-500">{errors.urmeazaMaine}</p>
                )}
              </div>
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
                {riskAnalysisError && (
                  <p role="alert" className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-300">
                    {riskAnalysisError}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() =>
                    handleOpenManagementEmail({
                      date: reportDate,
                      displayDate: formatIsoToRo(reportDate),
                      status,
                      department,
                      lucratAzi,
                      inchis,
                      blocat,
                      urmeazaMaine,
                    })
                  }
                  className="inline-flex h-12 min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/80 px-5 text-sm font-semibold text-slate-800 shadow-sm ring-1 ring-slate-900/5 backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-lg sm:w-auto dark:border-slate-700/60 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Mail className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  <span>Generează Email pentru Management</span>
                </button>

                <button
                  type="submit"
                  disabled={isScoringRisk}
                  className="inline-flex h-12 min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white shadow-lg shadow-blue-500/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-500 hover:shadow-xl disabled:cursor-wait disabled:opacity-75 sm:w-auto cursor-pointer"
                >
                  {isScoringRisk ? (
                    <>
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                      <span>Analizez riscul (AI)...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Publică raportul zilnic</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </motion.section>

        {/* Historical Feed Grouped by Date */}
        <section className="flex flex-col gap-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h3 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Istoric rapoarte zilnice
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Grupate cronologic pe date · {filteredReports.length} din {reports.length} înregistrări
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/20 bg-white/60 p-1 backdrop-blur-md ring-1 ring-slate-900/5 dark:border-slate-700/50 dark:bg-slate-900/60">
                {['Toate', ...REPORT_STATUS_OPTIONS].map((option) => {
                  const active = statusFilter === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setStatusFilter(option)}
                      className={`h-10 min-h-[40px] rounded-lg px-3 text-xs font-medium whitespace-nowrap transition-all duration-200 md:h-9 md:min-h-[36px] cursor-pointer ${
                        active
                          ? 'bg-white text-blue-600 shadow-sm dark:bg-slate-950 dark:text-blue-400'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>

              <div className="relative inline-flex items-center">
                <Filter
                  className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <select
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  aria-label="Filtrează după departament"
                  className="h-12 min-h-[48px] w-full rounded-xl border border-slate-200/80 bg-white/75 pr-3 pl-9 text-base font-medium text-slate-700 backdrop-blur-md transition-all duration-200 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:w-auto md:h-10 md:min-h-[40px] md:text-xs dark:border-slate-700/60 dark:bg-slate-900/75 dark:text-slate-200"
                >
                  <option value="Toate">Toate departamentele</option>
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {reports.length === 0 ? (
            <div className="rounded-2xl border border-white/20 bg-white/70 px-6 py-14 text-center shadow-xl shadow-blue-500/5 ring-1 ring-slate-900/5 backdrop-blur-xl dark:border-slate-700/50 dark:bg-slate-900/70">
              <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Niciun raport zilnic înregistrat încă
              </p>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
                Completează formularul de mai sus pentru a adăuga primul raport real în Planul G4.
              </p>
            </div>
          ) : groupedReports.length === 0 ? (
            <div className="rounded-2xl border border-white/20 bg-white/70 px-6 py-14 text-center shadow-xl shadow-blue-500/5 ring-1 ring-slate-900/5 backdrop-blur-xl dark:border-slate-700/50 dark:bg-slate-900/70">
              <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Niciun raport nu corespunde filtrelor selectate
              </p>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('Toate');
                  setDeptFilter('Toate');
                }}
                className="mt-4 h-12 min-h-[48px] rounded-xl border border-slate-200 bg-white/80 px-5 text-sm font-medium text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-200 cursor-pointer"
              >
                Resetează filtrele
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {groupedReports.map((group) => (
                <div key={group.date} className="flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      <Calendar className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                      <span className="font-mono tabular-nums">{group.displayDate}</span>
                      {group.dayNumber && (
                        <span className="font-mono text-xs font-normal text-slate-500 tabular-nums dark:text-slate-400">
                          · Ziua {group.dayNumber}
                        </span>
                      )}
                    </div>
                    <div className="h-px flex-1 bg-slate-200/80 dark:bg-slate-700/60" aria-hidden="true" />
                    <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {group.items.length}
                    </span>
                  </div>

                  <AnimatePresence initial={false}>
                    {group.items.map((report, index) => {
                      const badge = getStatusBadgeStyles(report.status);
                      const StatusIcon = badge.Icon;

                      return (
                        <motion.article
                          key={report.id}
                          layout
                          initial={{ opacity: 0, y: 16 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10, scale: 0.98 }}
                          transition={{
                            ...SPRING_TRANSITION,
                            delay: Math.min(index * 0.04, 0.24),
                          }}
                          className="rounded-2xl border border-white/20 bg-white/70 p-4 shadow-xl shadow-blue-500/5 ring-1 ring-slate-900/5 backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 hover:shadow-2xl dark:border-slate-700/50 dark:bg-slate-900/70 dark:ring-white/5 md:p-6"
                        >
                          <div className="flex flex-col gap-3 border-b border-slate-200/60 pb-4 dark:border-slate-700/50 md:flex-row md:items-center md:justify-between">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${badge.wrapper}`}
                              >
                                <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span>{report.status}</span>
                              </span>

                              {typeof report.riskScore === 'number' && (
                                <span
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-xs font-bold tabular-nums ${
                                    report.riskScore >= 7
                                      ? 'border-rose-500/35 bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                      : report.riskScore >= 4
                                      ? 'border-amber-400/40 bg-amber-400/15 text-amber-800 dark:text-amber-300'
                                      : 'border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  }`}
                                >
                                  <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  <span>Risk Score: {report.riskScore}/10</span>
                                </span>
                              )}

                              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {report.author}
                              </span>

                              <span className="text-xs text-slate-500 dark:text-slate-400">
                                Etapa {report.stageId ?? inferStageIdFromDate(report.date)}
                              </span>

                              <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{report.time}</span>
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleOpenManagementEmail(report)}
                                className="inline-flex h-12 min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/80 px-3 text-xs font-semibold text-slate-700 transition-all duration-200 hover:bg-white hover:shadow-md sm:flex-none md:h-9 md:min-h-[36px] dark:border-slate-700/70 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <Mail className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                                <span>Email Management</span>
                              </button>

                              {typeof onReportEditRequest === 'function' && (
                                <button
                                  type="button"
                                  onClick={() => onReportEditRequest(report)}
                                  aria-label={`Editează raportul din ${report.displayDate}`}
                                  className="inline-flex h-12 min-h-[48px] w-12 min-w-[48px] items-center justify-center rounded-xl border border-slate-200/80 bg-white/80 text-slate-500 transition-colors hover:bg-white hover:text-slate-900 md:h-9 md:min-h-[36px] md:w-9 md:min-w-[36px] dark:border-slate-700/70 dark:bg-slate-950/60 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <Pencil className="h-4 w-4" aria-hidden="true" />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handleDelete(report)}
                                aria-label={`Șterge raportul din ${report.displayDate}`}
                                className="inline-flex h-12 min-h-[48px] w-12 min-w-[48px] items-center justify-center rounded-xl border border-slate-200/80 bg-white/80 text-slate-500 transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-500 md:h-9 md:min-h-[36px] md:w-9 md:min-w-[36px] dark:border-slate-700/70 dark:bg-slate-950/60 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                          </div>

                          <div className="mt-4 flex flex-col gap-3 md:grid md:grid-cols-2 md:gap-4">
                            <div className="rounded-xl bg-slate-500/5 p-4 dark:bg-slate-950/45">
                              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                Ce s-a lucrat azi
                              </p>
                              <p className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                                {report.lucratAzi}
                              </p>
                            </div>

                            <div className="rounded-xl bg-emerald-500/8 p-4 dark:bg-emerald-500/10">
                              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                Ce s-a închis
                              </p>
                              <p className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                                {report.inchis}
                              </p>
                            </div>

                            <div
                              className={`rounded-xl p-4 ${
                                report.status === 'Blocked'
                                  ? 'bg-rose-500/10 dark:bg-rose-500/12'
                                  : 'bg-slate-500/5 dark:bg-slate-950/45'
                              }`}
                            >
                              <p
                                className={`text-xs font-semibold ${
                                  report.status === 'Blocked'
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                Blocat / dependență ({report.department}
                                {report.departmentAutoAssigned ? ' · sugerat AI' : ''})
                              </p>
                              <p className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                                {report.blocat}
                              </p>
                              {report.suggestedDepartment &&
                                report.suggestedDepartment !== report.department && (
                                  <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 dark:text-blue-300">
                                    <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                                    <span>
                                      AI a sugerat departamentul: <strong>{report.suggestedDepartment}</strong>
                                    </span>
                                  </p>
                                )}
                            </div>

                            <div className="rounded-xl bg-blue-500/8 p-4 dark:bg-blue-500/10">
                              <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                                Ce urmează mâine
                              </p>
                              <p className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                                {report.urmeazaMaine}
                              </p>
                            </div>
                          </div>
                        </motion.article>
                      );
                    })}
                  </AnimatePresence>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Glassmorphic Management Email Modal with backdrop-blur & Spring Entrance */}
        <AnimatePresence>
          {emailModal && (
            <motion.div
              key="email-modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xl"
              role="dialog"
              aria-modal="true"
              aria-labelledby="management-email-modal-title"
              onClick={() => setEmailModal(null)}
            >
              <motion.div
                key="email-modal-panel"
                initial={{ opacity: 0, y: 20, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.97 }}
                transition={SPRING_TRANSITION}
                className="w-full max-w-2xl rounded-2xl border border-white/25 bg-white/85 shadow-2xl shadow-blue-500/10 ring-1 ring-slate-900/10 backdrop-blur-xl dark:border-slate-700/60 dark:bg-slate-900/85"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b border-slate-200/70 px-5 py-4 dark:border-slate-700/60">
                  <div>
                    <h4
                      id="management-email-modal-title"
                      className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
                    >
                      Email pentru Management
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Către: <span className="font-mono">{emailModal.recipients}</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEmailModal(null)}
                    aria-label="Închide fereastra email"
                    className="inline-flex h-12 min-h-[48px] w-12 min-w-[48px] items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-200/60 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>

                <div className="space-y-3 p-5">
                  <div className="rounded-xl border border-slate-200/80 bg-white/70 px-4 py-2.5 text-xs text-slate-700 dark:border-slate-700/60 dark:bg-slate-950/60 dark:text-slate-300">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      Subiect:
                    </span>{' '}
                    {emailModal.subject}
                  </div>

                  <pre className="max-h-[45vh] overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200/80 bg-white/70 p-4 font-sans text-sm leading-relaxed text-slate-800 dark:border-slate-700/60 dark:bg-slate-950/70 dark:text-slate-200">
                    {emailModal.fullText}
                  </pre>
                </div>

                <div className="flex flex-col gap-3 border-t border-slate-200/70 p-5 dark:border-slate-700/60 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-h-5">
                    {copiedNotice && (
                      <motion.p
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        role="status"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400"
                      >
                        <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Copiat cu succes!</span>
                      </motion.p>
                    )}
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <button
                      type="button"
                      onClick={() => setEmailModal(null)}
                      className="h-12 min-h-[48px] rounded-xl border border-slate-200/90 bg-white/80 px-5 text-sm font-medium text-slate-700 transition-colors hover:bg-white dark:border-slate-700/70 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Închide
                    </button>
                    <button
                      type="button"
                      onClick={() => copyTextToClipboard(emailModal.fullText)}
                      className="inline-flex h-12 min-h-[48px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-lg shadow-blue-500/20 transition-all duration-200 hover:bg-blue-500 cursor-pointer"
                    >
                      {copiedNotice ? (
                        <>
                          <Check className="h-4 w-4" aria-hidden="true" />
                          <span>Copiat cu succes!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4" aria-hidden="true" />
                          <span>Copiază emailul</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {copiedNotice && !emailModal && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={SPRING_TRANSITION}
              role="status"
              className="fixed right-4 bottom-24 z-50 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-white shadow-2xl shadow-emerald-500/25 md:right-6 md:bottom-6"
            >
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Copiat cu succes!</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
