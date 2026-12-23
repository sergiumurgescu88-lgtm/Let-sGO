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
  Mail,
  Pencil,
  Send,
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

const STORAGE_KEY = 'g4_amx_reports_v2';
const MANAGEMENT_RECIPIENTS = 'adi@g4trade.online, ionut@g4trade.online';

const FADE_SLIDE_TRANSITION = {
  duration: 0.3,
  ease: [0.16, 1, 0.3, 1],
};

function getCurrentTimeLabel() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function getStatusBadgeStyles(status) {
  if (status === 'Blocked') {
    return {
      wrapper:
        'bg-rose-50 text-rose-700 border border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70',
      Icon: AlertTriangle,
    };
  }
  return {
    wrapper:
      'bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70',
    Icon: CheckCircle,
  };
}

function loadStandaloneReports() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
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
${report.blocat?.trim() || '[Necompletat]'} - Departament: ${report.department || 'IT'}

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

export default function DailyReportModule({
  reports: externalReports,
  onReportAdded,
  onReportDeleted,
  onReportEditRequest,
  onEmailGenerated,
}) {
  const isControlled = Array.isArray(externalReports);
  const [internalReports, setInternalReports] = useState(loadStandaloneReports);
  const reports = isControlled ? externalReports : internalReports;

  useEffect(() => {
    if (isControlled) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(internalReports));
    } catch {
      // Ignore storage quota/availability errors
    }
  }, [internalReports, isControlled]);

  const defaultToday = useMemo(() => {
    const iso = getTodayIso();
    if (iso >= '2026-12-21' && iso <= '2027-04-29') return iso;
    return '2026-12-23';
  }, []);

  const [reportDate, setReportDate] = useState(defaultToday);
  const [author, setAuthor] = useState('Sergiu');
  const [status, setStatus] = useState('On Track');
  const [department, setDepartment] = useState('IT');
  const [lucratAzi, setLucratAzi] = useState('');
  const [inchis, setInchis] = useState('');
  const [blocat, setBlocat] = useState('');
  const [urmeazaMaine, setUrmeazaMaine] = useState('');
  const [errors, setErrors] = useState({});
  const [successMessage, setSuccessMessage] = useState('');

  // Feed filters
  const [statusFilter, setStatusFilter] = useState('Toate');
  const [deptFilter, setDeptFilter] = useState('Toate');

  // Management email modal + clipboard toast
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

  const handleSubmit = (e) => {
    e.preventDefault();
    setSuccessMessage('');

    if (!validate()) return;

    const wd = findWorkingDayByIso(reportDate);
    const nowIso = new Date().toISOString();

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
      department,
      lucratAzi: lucratAzi.trim(),
      inchis: inchis.trim(),
      blocat: blocat.trim(),
      urmeazaMaine: urmeazaMaine.trim(),
      createdAt: nowIso,
    };

    if (isControlled) {
      if (typeof onReportAdded === 'function') onReportAdded(newReport);
    } else {
      setInternalReports((prev) => [newReport, ...prev]);
      if (typeof onReportAdded === 'function') onReportAdded(newReport);
    }

    setLucratAzi('');
    setInchis('');
    setBlocat('');
    setUrmeazaMaine('');
    setErrors({});
    setSuccessMessage(`Raportul pentru ${newReport.displayDate} a fost salvat.`);
    if (successTimerRef.current) clearTimeout(successTimerRef.current);
    successTimerRef.current = setTimeout(() => setSuccessMessage(''), 3500);
  };

  const handleDelete = (report) => {
    if (isControlled) {
      if (typeof onReportDeleted === 'function') onReportDeleted(report);
    } else {
      setInternalReports((prev) => prev.filter((item) => item.id !== report.id));
      if (typeof onReportDeleted === 'function') onReportDeleted(report);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col gap-6 md:gap-8">
        {/* Form Card — Mobile-First */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={FADE_SLIDE_TRANSITION}
          className="rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-sm backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/80 md:p-8"
        >
          <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-5 dark:border-slate-800/80 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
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
              <div className="h-8 w-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
              <div>
                <p className="text-emerald-700 dark:text-emerald-400">On Track</p>
                <p className="mt-0.5 font-mono text-lg font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                  {stats.onTrack}
                </p>
              </div>
              <div className="h-8 w-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
              <div>
                <p className="text-rose-700 dark:text-rose-400">Blocked</p>
                <p className="mt-0.5 font-mono text-lg font-semibold text-rose-700 tabular-nums dark:text-rose-400">
                  {stats.blocked}
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-5" noValidate>
            {/* Meta Fields */}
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
                  className="mt-1.5 h-12 min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 font-mono text-base text-slate-900 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15 md:text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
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
                  className="mt-1.5 h-12 min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15 md:text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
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
                        className={`inline-flex h-12 min-h-[48px] items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                          isActive
                            ? isBlocked
                              ? 'border-rose-600 bg-rose-600 text-white shadow-sm'
                              : 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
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

            {/* 4 Mandatory Textareas: flex-col on mobile, grid-cols-2 on md+ */}
            <div className="flex flex-col gap-5 md:grid md:grid-cols-2">
              <div>
                <label
                  htmlFor="dr-lucrat"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  1. Ce s-a lucrat azi <span className="text-rose-500">*</span>
                </label>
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
                  className={`mt-2 w-full resize-none rounded-xl border bg-slate-50/60 px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none focus:ring-2 md:text-sm dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 ${
                    errors.lucratAzi
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                      : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/15 dark:border-slate-700'
                  }`}
                />
                {errors.lucratAzi && (
                  <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {errors.lucratAzi}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="dr-inchis"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  2. Ce s-a închis <span className="text-rose-500">*</span>
                </label>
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
                  className={`mt-2 w-full resize-none rounded-xl border bg-slate-50/60 px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none focus:ring-2 md:text-sm dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 ${
                    errors.inchis
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                      : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/15 dark:border-slate-700'
                  }`}
                />
                {errors.inchis && (
                  <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {errors.inchis}
                  </p>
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
                      onChange={(e) => setDepartment(e.target.value)}
                      className="h-12 min-h-[48px] rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 focus:border-blue-500 focus:outline-none md:h-9 md:min-h-[36px] md:text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                    >
                      {DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <textarea
                  id="dr-blocat"
                  rows={4}
                  required
                  value={blocat}
                  onChange={(e) => {
                    setBlocat(e.target.value);
                    if (errors.blocat) setErrors((prev) => ({ ...prev, blocat: undefined }));
                  }}
                  placeholder="Blocaje active (ex: FSCA 47701, Trustpilot, clauze) și departamentul..."
                  className={`mt-2 w-full resize-none rounded-xl border bg-slate-50/60 px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none focus:ring-2 md:text-sm dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 ${
                    errors.blocat
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                      : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/15 dark:border-slate-700'
                  }`}
                />
                {errors.blocat && (
                  <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {errors.blocat}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="dr-maine"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  4. Ce urmează mâine <span className="text-rose-500">*</span>
                </label>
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
                  className={`mt-2 w-full resize-none rounded-xl border bg-slate-50/60 px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none focus:ring-2 md:text-sm dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 ${
                    errors.urmeazaMaine
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                      : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/15 dark:border-slate-700'
                  }`}
                />
                {errors.urmeazaMaine && (
                  <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {errors.urmeazaMaine}
                  </p>
                )}
              </div>
            </div>

            {/* Touch-friendly Actions */}
            <div className="flex flex-col gap-3 border-t border-slate-200/80 pt-5 dark:border-slate-800/80 md:flex-row md:items-center md:justify-between">
              <div className="min-h-5">
                {successMessage && (
                  <p
                    role="status"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400"
                  >
                    <CheckCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{successMessage}</span>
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
                  className="inline-flex h-12 min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 sm:w-auto dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Mail className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  <span>Generează Email pentru Management</span>
                </button>

                <button
                  type="submit"
                  className="inline-flex h-12 min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 sm:w-auto cursor-pointer"
                >
                  <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Publică raportul zilnic</span>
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
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800/70">
                {['Toate', ...REPORT_STATUS_OPTIONS].map((option) => {
                  const active = statusFilter === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setStatusFilter(option)}
                      className={`h-10 min-h-[40px] rounded-lg px-3 text-xs font-medium whitespace-nowrap transition-colors md:h-9 md:min-h-[36px] cursor-pointer ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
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
                  className="h-12 min-h-[48px] w-full rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-sm font-medium text-slate-700 focus:border-blue-500 focus:outline-none sm:w-auto md:h-10 md:min-h-[40px] md:text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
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
            <div className="rounded-2xl border border-slate-200/80 bg-white/90 px-6 py-14 text-center shadow-sm dark:border-slate-800/80 dark:bg-slate-900/65">
              <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Niciun raport zilnic înregistrat încă
              </p>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
                Completează formularul de mai sus pentru a adăuga primul raport real în Planul G4.
              </p>
            </div>
          ) : groupedReports.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white/90 px-6 py-14 text-center shadow-sm dark:border-slate-800/80 dark:bg-slate-900/65">
              <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Niciun raport nu corespunde filtrelor selectate
              </p>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('Toate');
                  setDeptFilter('Toate');
                }}
                className="mt-4 h-12 min-h-[48px] rounded-xl border border-slate-200 bg-white px-5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 cursor-pointer"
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
                    <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
                    <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {group.items.length}
                    </span>
                  </div>

                  <AnimatePresence initial={false}>
                    {group.items.map((report) => {
                      const badge = getStatusBadgeStyles(report.status);
                      const StatusIcon = badge.Icon;

                      return (
                        <motion.article
                          key={report.id}
                          layout
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={FADE_SLIDE_TRANSITION}
                          className="rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-sm transition-shadow hover:shadow-md dark:border-slate-800/80 dark:bg-slate-900/80 md:p-6"
                        >
                          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 dark:border-slate-800/80 md:flex-row md:items-center md:justify-between">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${badge.wrapper}`}
                              >
                                <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span>{report.status}</span>
                              </span>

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
                                className="inline-flex h-12 min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:flex-none md:h-9 md:min-h-[36px] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <Mail className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                                <span>Generează Email pentru Management</span>
                              </button>

                              {typeof onReportEditRequest === 'function' && (
                                <button
                                  type="button"
                                  onClick={() => onReportEditRequest(report)}
                                  aria-label={`Editează raportul din ${report.displayDate}`}
                                  className="inline-flex h-12 min-h-[48px] w-12 min-w-[48px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-900 md:h-9 md:min-h-[36px] md:w-9 md:min-w-[36px] dark:border-slate-700 dark:bg-slate-950 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <Pencil className="h-4 w-4" aria-hidden="true" />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handleDelete(report)}
                                aria-label={`Șterge raportul din ${report.displayDate}`}
                                className="inline-flex h-12 min-h-[48px] w-12 min-w-[48px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 md:h-9 md:min-h-[36px] md:w-9 md:min-w-[36px] dark:border-slate-700 dark:bg-slate-950 dark:hover:border-rose-900 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                          </div>

                          <div className="mt-4 flex flex-col gap-3 md:grid md:grid-cols-2 md:gap-4">
                            <div className="rounded-xl bg-slate-50/80 p-4 dark:bg-slate-950/50">
                              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                Ce s-a lucrat azi
                              </p>
                              <p className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                                {report.lucratAzi}
                              </p>
                            </div>

                            <div className="rounded-xl bg-emerald-50/55 p-4 dark:bg-emerald-950/25">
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
                                  ? 'bg-rose-50/65 dark:bg-rose-950/25'
                                  : 'bg-slate-50/80 dark:bg-slate-950/50'
                              }`}
                            >
                              <p
                                className={`text-xs font-semibold ${
                                  report.status === 'Blocked'
                                    ? 'text-rose-700 dark:text-rose-400'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                Blocat / dependență ({report.department})
                              </p>
                              <p className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                                {report.blocat}
                              </p>
                            </div>

                            <div className="rounded-xl bg-blue-50/55 p-4 dark:bg-blue-950/25">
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

        {/* Management Email Preview Modal */}
        {emailModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="management-email-modal-title"
            onClick={() => setEmailModal(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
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
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-3 p-5">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">Subiect:</span>{' '}
                  {emailModal.subject}
                </div>

                <pre className="max-h-[45vh] overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50/60 p-4 font-sans text-sm leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-200">
                  {emailModal.fullText}
                </pre>
              </div>

              <div className="flex flex-col gap-3 border-t border-slate-200 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-h-5">
                  {copiedNotice && (
                    <p
                      role="status"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400"
                    >
                      <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Copiat cu succes!</span>
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={() => setEmailModal(null)}
                    className="h-12 min-h-[48px] rounded-xl border border-slate-200 bg-white px-5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Închide
                  </button>
                  <button
                    type="button"
                    onClick={() => copyTextToClipboard(emailModal.fullText)}
                    className="inline-flex h-12 min-h-[48px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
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
          </div>
        )}

        {copiedNotice && !emailModal && (
          <div
            role="status"
            className="fixed right-4 bottom-20 z-50 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-lg md:right-6 md:bottom-6"
          >
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Copiat cu succes!</span>
          </div>
        )}
      </div>
    </MotionConfig>
  );
}
