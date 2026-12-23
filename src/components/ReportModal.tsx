import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  G4_STAGES,
  WORKING_DAYS,
  type DailyReport,
  type DayStatus,
  type ReportType,
} from '../data/planG4';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (report: Omit<DailyReport, 'id' | 'createdAt' | 'updatedAt'>, editingId?: string) => void;
  defaultDayNumber: number;
  editingReport?: DailyReport | null;
}

const REPORT_TYPES: ReportType[] = ['Raport zilnic', 'Blocaj / Risc', 'Validare'];
const DAY_STATUSES: DayStatus[] = ['Conform planului', 'Necesită atenție', 'Blocat'];

export function ReportModal({
  isOpen,
  onClose,
  onSave,
  defaultDayNumber,
  editingReport,
}: ReportModalProps) {
  const [dayNumber, setDayNumber] = useState<number>(defaultDayNumber);
  const [responsabil, setResponsabil] = useState<string>('');
  const [tip, setTip] = useState<ReportType>('Raport zilnic');
  const [statusZi, setStatusZi] = useState<DayStatus>('Conform planului');
  const [rezumat, setRezumat] = useState<string>('');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingReport) {
      setDayNumber(editingReport.dayNumber);
      setResponsabil(editingReport.responsabil);
      setTip(editingReport.tip);
      setStatusZi(editingReport.statusZi);
      setRezumat(editingReport.rezumat);
    } else {
      const wd = WORKING_DAYS.find((d) => d.dayNumber === defaultDayNumber) ?? WORKING_DAYS[0];
      const stage = G4_STAGES.find((s) => s.id === wd.stageId) ?? G4_STAGES[0];
      setDayNumber(wd.dayNumber);
      setResponsabil(stage.responsabil);
      setTip('Raport zilnic');
      setStatusZi('Conform planului');
      setRezumat('');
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
      if (st) setResponsabil(st.responsabil);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!responsabil.trim()) {
      setError('Completează responsabilul pentru această intrare.');
      return;
    }
    if (!rezumat.trim()) {
      setError('Adaugă rezumatul activității sau al constatării zilnice.');
      return;
    }

    onSave(
      {
        dayNumber: selectedDay.dayNumber,
        isoDate: selectedDay.isoDate,
        displayDate: selectedDay.displayDate,
        stageId: selectedDay.stageId,
        responsabil: responsabil.trim(),
        tip,
        statusZi,
        rezumat: rezumat.trim(),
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
        className="w-full max-w-lg border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2
              id="report-modal-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {editingReport ? 'Editează raport zilnic' : 'Înregistrează raport zilnic'}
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
          <div>
            <label
              htmlFor="report-day"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Zi lucrătoare (din calendarul G4: 21.12.2026 – 29.04.2027)
            </label>
            <select
              id="report-day"
              value={dayNumber}
              onChange={(e) => handleDayChange(Number(e.target.value))}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {WORKING_DAYS.map((wd) => (
                <option key={wd.dayNumber} value={wd.dayNumber}>
                  Ziua {String(wd.dayNumber).padStart(2, '0')} · {wd.displayDate} ({wd.weekdayLabel}) — Etapa {wd.stageId}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="report-owner"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Responsabil
              </label>
              <input
                id="report-owner"
                type="text"
                value={responsabil}
                onChange={(e) => setResponsabil(e.target.value)}
                placeholder="ex: Sergiu + Ionuț"
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <div>
              <label
                htmlFor="report-type"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Tip înregistrare
              </label>
              <select
                id="report-type"
                value={tip}
                onChange={(e) => setTip(e.target.value as ReportType)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {REPORT_TYPES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="report-status"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Status zi
            </label>
            <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {DAY_STATUSES.map((status) => {
                const active = statusZi === status;
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusZi(status)}
                    className={`h-10 rounded-lg border px-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'border-blue-600 bg-blue-600 text-white dark:border-blue-500 dark:bg-blue-500'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {status}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="report-summary"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Rezumat activitate / observații
            </label>
            <textarea
              id="report-summary"
              rows={4}
              value={rezumat}
              onChange={(e) => setRezumat(e.target.value)}
              placeholder="Descrie concret ce s-a realizat, deciziile luate sau eventualele blocaje."
              className="mt-1.5 w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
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
              className="h-10 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              Anulează
            </button>
            <button
              type="submit"
              className="h-10 rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer"
            >
              {editingReport ? 'Salvează modificările' : 'Salvează raportul'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
