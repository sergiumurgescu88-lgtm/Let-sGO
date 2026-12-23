import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle, X } from 'lucide-react';
import {
  DEPARTMENTS,
  G4_STAGES,
  REPORT_STATUS_OPTIONS,
  WORKING_DAYS,
  type Department,
  type ReportStatus,
  type UnifiedDailyReport,
} from '../data/planG4';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (
    payload: Omit<UnifiedDailyReport, 'id' | 'createdAt' | 'updatedAt' | 'time'>,
    editingId?: string
  ) => void;
  defaultDayNumber: number;
  editingReport?: UnifiedDailyReport | null;
}

export function ReportModal({
  isOpen,
  onClose,
  onSave,
  defaultDayNumber,
  editingReport,
}: ReportModalProps) {
  const [dayNumber, setDayNumber] = useState<number>(defaultDayNumber);
  const [author, setAuthor] = useState<string>('');
  const [status, setStatus] = useState<ReportStatus>('On Track');
  const [department, setDepartment] = useState<Department>('IT');
  const [lucratAzi, setLucratAzi] = useState<string>('');
  const [inchis, setInchis] = useState<string>('');
  const [blocat, setBlocat] = useState<string>('');
  const [urmeazaMaine, setUrmeazaMaine] = useState<string>('');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingReport) {
      setDayNumber(editingReport.dayNumber ?? defaultDayNumber);
      setAuthor(editingReport.author);
      setStatus(editingReport.status);
      setDepartment(editingReport.department);
      setLucratAzi(editingReport.lucratAzi);
      setInchis(editingReport.inchis);
      setBlocat(editingReport.blocat);
      setUrmeazaMaine(editingReport.urmeazaMaine);
    } else {
      const wd = WORKING_DAYS.find((d) => d.dayNumber === defaultDayNumber) ?? WORKING_DAYS[0];
      const stage = G4_STAGES.find((s) => s.id === wd.stageId) ?? G4_STAGES[0];
      setDayNumber(wd.dayNumber);
      setAuthor(stage.responsabil);
      setStatus('On Track');
      setDepartment('IT');
      setLucratAzi('');
      setInchis('');
      setBlocat('');
      setUrmeazaMaine('');
    }
    setError('');
  }, [isOpen, editingReport, defaultDayNumber]);

  if (!isOpen) return null;

  const selectedDay = WORKING_DAYS.find((d) => d.dayNumber === dayNumber) ?? WORKING_DAYS[0];
  const selectedStage = G4_STAGES.find((s) => s.id === selectedDay.stageId) ?? G4_STAGES[0];

  const handleDayChange = (nextDay: number) => {
    setDayNumber(nextDay);
    const wd = WORKING_DAYS.find((d) => d.dayNumber === nextDay);
    if (wd && !editingReport) {
      const st = G4_STAGES.find((s) => s.id === wd.stageId);
      if (st) setAuthor(st.responsabil);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!author.trim()) {
      setError('Completează autorul / responsabilul.');
      return;
    }
    if (!lucratAzi.trim() || !inchis.trim() || !blocat.trim() || !urmeazaMaine.trim()) {
      setError('Completează toate cele 4 câmpuri obligatorii ale raportului zilnic.');
      return;
    }

    onSave(
      {
        dayNumber: selectedDay.dayNumber,
        date: selectedDay.isoDate,
        displayDate: selectedDay.displayDate,
        weekday: selectedDay.weekdayLabel,
        stageId: selectedDay.stageId,
        author: author.trim(),
        status,
        department,
        lucratAzi: lucratAzi.trim(),
        inchis: inchis.trim(),
        blocat: blocat.trim(),
        urmeazaMaine: urmeazaMaine.trim(),
      },
      editingReport?.id
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2
              id="report-modal-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {editingReport ? 'Editează raport zilnic' : 'Înregistrează raport zilnic G4'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {selectedStage.cod} · {selectedStage.titlu}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Închide fereastra"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="modal-report-day"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Zi lucrătoare (21.12.2026 – 29.04.2027)
              </label>
              <select
                id="modal-report-day"
                value={dayNumber}
                onChange={(e) => handleDayChange(Number(e.target.value))}
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {WORKING_DAYS.map((wd) => (
                  <option key={wd.dayNumber} value={wd.dayNumber}>
                    Z{String(wd.dayNumber).padStart(2, '0')} · {wd.displayDate} ({wd.weekdayLabel}) — E{wd.stageId}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="modal-report-author"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Responsabil / Autor
              </label>
              <input
                id="modal-report-author"
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="ex: Sergiu + Ionuț"
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Status raport
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                {REPORT_STATUS_OPTIONS.map((option) => {
                  const active = status === option;
                  const isBlocked = option === 'Blocked';
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setStatus(option)}
                      className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? isBlocked
                            ? 'border-rose-600 bg-rose-600 text-white'
                            : 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {isBlocked ? (
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <CheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{option}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="modal-report-dept"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Departament dependență
              </label>
              <select
                id="modal-report-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value as Department)}
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="modal-lucrat"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                1. Ce s-a lucrat azi *
              </label>
              <textarea
                id="modal-lucrat"
                rows={3}
                value={lucratAzi}
                onChange={(e) => setLucratAzi(e.target.value)}
                className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="modal-inchis"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                2. Ce s-a închis *
              </label>
              <textarea
                id="modal-inchis"
                rows={3}
                value={inchis}
                onChange={(e) => setInchis(e.target.value)}
                className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="modal-blocat"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                3. Ce este blocat și de cine depinde *
              </label>
              <textarea
                id="modal-blocat"
                rows={3}
                value={blocat}
                onChange={(e) => setBlocat(e.target.value)}
                className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="modal-maine"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                4. Ce urmează mâine *
              </label>
              <textarea
                id="modal-maine"
                rows={3}
                value={urmeazaMaine}
                onChange={(e) => setUrmeazaMaine(e.target.value)}
                className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              Anulează
            </button>
            <button
              type="submit"
              className="h-10 rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 cursor-pointer"
            >
              {editingReport ? 'Salvează modificările' : 'Salvează raportul'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
