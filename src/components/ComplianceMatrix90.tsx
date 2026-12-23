import { useMemo } from 'react';
import {
  G4_STAGES,
  WORKING_DAYS,
  type UnifiedDailyReport,
  type WorkingDay,
} from '../data/planG4';

interface ComplianceMatrix90Props {
  reports: UnifiedDailyReport[];
  todayIso: string;
  onSelectDay: (dayNumber: number) => void;
}

export function ComplianceMatrix90({
  reports,
  todayIso,
  onSelectDay,
}: ComplianceMatrix90Props) {
  const reportsByDay = useMemo(() => {
    const map = new Map<number, UnifiedDailyReport[]>();
    for (const report of reports) {
      if (report.dayNumber === null || report.dayNumber === undefined) continue;
      const list = map.get(report.dayNumber) ?? [];
      list.push(report);
      map.set(report.dayNumber, list);
    }
    return map;
  }, [reports]);

  const elapsedCount = useMemo(
    () => WORKING_DAYS.filter((wd) => wd.isoDate <= todayIso).length,
    [todayIso]
  );

  const reportedElapsedCount = useMemo(() => {
    return WORKING_DAYS.filter(
      (wd) => wd.isoDate <= todayIso && (reportsByDay.get(wd.dayNumber)?.length ?? 0) > 0
    ).length;
  }, [todayIso, reportsByDay]);

  const compliancePct =
    elapsedCount > 0 ? Math.round((reportedElapsedCount / elapsedCount) * 100) : 0;

  const getCellStyle = (wd: WorkingDay) => {
    const list = reportsByDay.get(wd.dayNumber) ?? [];
    const hasBlocked = list.some((r) => r.status === 'Blocked');
    const hasOnTrack = list.some((r) => r.status === 'On Track');
    const isToday = wd.isoDate === todayIso;
    const isPast = wd.isoDate < todayIso;

    let bgClass =
      'bg-slate-100 text-slate-500 hover:bg-slate-200/80 dark:bg-slate-800/80 dark:text-slate-400 dark:hover:bg-slate-700/80';

    if (hasBlocked) {
      bgClass =
        'bg-rose-500 text-white hover:bg-rose-600 dark:bg-rose-600 dark:hover:bg-rose-500';
    } else if (hasOnTrack) {
      bgClass =
        'bg-emerald-500 text-white hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500';
    } else if (isPast) {
      bgClass =
        'bg-amber-100 text-amber-800 hover:bg-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-900/60';
    }

    const ringClass = isToday
      ? 'ring-2 ring-blue-600 ring-offset-2 ring-offset-white dark:ring-blue-400 dark:ring-offset-slate-900'
      : '';

    return {
      className: `${bgClass} ${ringClass}`,
      count: list.length,
      stateLabel: hasBlocked
        ? 'Blocked'
        : hasOnTrack
        ? 'On Track'
        : isToday
        ? 'Azi (fără raport)'
        : isPast
        ? 'Restant (fără raport)'
        : 'Programat',
    };
  };

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white/85 p-6 shadow-sm backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/70">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Matrice de conformitate zilnică (90 zile lucrătoare)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Stare reală a raportărilor pe fiecare zi din Planul G4 (click pe o zi pentru a depune raport).
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="text-right">
            <p className="text-slate-500 dark:text-slate-400">Conformitate până azi</p>
            <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
              {reportedElapsedCount} / {elapsedCount} zile ({compliancePct}%)
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-5">
        {G4_STAGES.map((stage) => {
          const daysInStage = WORKING_DAYS.filter((wd) => wd.stageId === stage.id);
          const reportedInStage = daysInStage.filter(
            (wd) => (reportsByDay.get(wd.dayNumber)?.length ?? 0) > 0
          ).length;

          return (
            <div key={stage.id}>
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {stage.cod}: {stage.titlu}{' '}
                  <span className="font-normal text-slate-500 dark:text-slate-400">
                    · {stage.responsabil} ({stage.dataStart} – {stage.dataFinal})
                  </span>
                </span>
                <span className="font-mono text-slate-500 tabular-nums dark:text-slate-400">
                  {reportedInStage} / {stage.zileLucratoare} zile raportate
                </span>
              </div>

              <div className="grid grid-cols-10 gap-1.5 sm:grid-cols-[repeat(15,minmax(0,1fr))]">
                {daysInStage.map((wd) => {
                  const meta = getCellStyle(wd);
                  return (
                    <button
                      key={wd.dayNumber}
                      type="button"
                      onClick={() => onSelectDay(wd.dayNumber)}
                      title={`Ziua ${wd.dayNumber} · ${wd.displayDate} (${wd.weekdayLabel}) — ${meta.stateLabel}${meta.count > 0 ? ` (${meta.count})` : ''}`}
                      aria-label={`Ziua ${wd.dayNumber}, ${wd.displayDate}, ${meta.stateLabel}`}
                      className={`flex h-7 items-center justify-center rounded-md font-mono text-[10px] font-medium tabular-nums transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 cursor-pointer ${meta.className}`}
                    >
                      {wd.dayNumber}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-4 text-xs text-slate-600 dark:border-slate-800/80 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-xs bg-emerald-500" aria-hidden="true" />
          On Track
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-xs bg-rose-500" aria-hidden="true" />
          Blocked
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-3 w-3 rounded-xs bg-amber-100 ring-1 ring-amber-300 dark:bg-amber-950/60 dark:ring-amber-700"
            aria-hidden="true"
          />
          Zi trecută fără raport
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-3 w-3 rounded-xs bg-slate-100 ring-1 ring-slate-300 dark:bg-slate-800 dark:ring-slate-600"
            aria-hidden="true"
          />
          Programat
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-3 w-3 rounded-xs bg-slate-100 ring-2 ring-blue-600 dark:bg-slate-800 dark:ring-blue-400"
            aria-hidden="true"
          />
          Azi
        </span>
      </div>
    </section>
  );
}
