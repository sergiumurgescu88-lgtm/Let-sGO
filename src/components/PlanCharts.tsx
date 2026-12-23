import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  G4_STAGES,
  WORKING_DAYS,
  getStageElapsedDays,
  type DailyReport,
} from '../data/planG4';

interface PlanChartsProps {
  reports: DailyReport[];
  todayIso: string;
  elapsedTotal: number;
  isDark: boolean;
}

export function PlanCharts({ reports, todayIso, elapsedTotal, isDark }: PlanChartsProps) {
  const palette = useMemo(
    () =>
      isDark
        ? {
            grid: 'rgba(148, 163, 184, 0.14)',
            axis: '#94a3b8',
            tooltipBg: 'rgba(15, 23, 42, 0.96)',
            tooltipBorder: 'rgba(148, 163, 184, 0.25)',
            tooltipText: '#f1f5f9',
            allocated: '#334155',
            elapsed: '#38bdf8',
            reported: '#10b981',
            planLine: '#60a5fa',
            planFill: 'rgba(96, 165, 250, 0.16)',
            refLine: '#f59e0b',
          }
        : {
            grid: 'rgba(15, 23, 42, 0.08)',
            axis: '#64748b',
            tooltipBg: 'rgba(255, 255, 255, 0.98)',
            tooltipBorder: 'rgba(203, 213, 225, 0.9)',
            tooltipText: '#0f172a',
            allocated: '#cbd5e1',
            elapsed: '#2563eb',
            reported: '#059669',
            planLine: '#2563eb',
            planFill: 'rgba(37, 99, 235, 0.12)',
            refLine: '#d97706',
          },
    [isDark]
  );

  const stageBarData = useMemo(() => {
    return G4_STAGES.map((stage) => {
      const uniqueReportedDays = new Set(
        reports.filter((r) => r.stageId === stage.id).map((r) => r.dayNumber)
      ).size;
      const elapsed = getStageElapsedDays(stage, todayIso);

      return {
        etapa: stage.cod,
        titlu: stage.titlu,
        responsabil: stage.responsabil,
        Alocate: stage.zileLucratoare,
        'Scurse (calendar)': elapsed,
        Raportate: uniqueReportedDays,
      };
    });
  }, [reports, todayIso]);

  const cumulativeSeries = useMemo(() => {
    const reportedDaysSet = new Set(reports.map((r) => r.dayNumber));
    const sampledDayNumbers = [1, 5, 10, 15, 20, 25, 30, 35, 45, 55, 65, 75, 80, 85, 90];
    if (elapsedTotal >= 1 && elapsedTotal <= 90 && !sampledDayNumbers.includes(elapsedTotal)) {
      sampledDayNumbers.push(elapsedTotal);
      sampledDayNumbers.sort((a, b) => a - b);
    }

    return sampledDayNumbers.map((dayNum) => {
      const wd = WORKING_DAYS[dayNum - 1];
      const reportedUpToDay =
        dayNum <= Math.max(elapsedTotal, ...Array.from(reportedDaysSet), 0)
          ? Array.from(reportedDaysSet).filter((d) => d <= dayNum).length
          : null;

      return {
        zi: `Z${dayNum}`,
        dayNumber: dayNum,
        data: wd?.displayDate ?? '',
        'Plan cumulativ': dayNum,
        'Zile raportate': reportedUpToDay,
      };
    });
  }, [reports, elapsedTotal]);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Stage Allocation vs Elapsed vs Reported */}
      <div className="flex flex-col border border-slate-200/80 bg-white/75 p-6 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/65 lg:col-span-6">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Alocare vs. progres pe etape
          </h2>
          <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
            30 · 45 · 15 zile
          </span>
        </div>

        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={stageBarData}
              margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
              barGap={4}
            >
              <CartesianGrid stroke={palette.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="etapa"
                tick={{ fill: palette.axis, fontSize: 12 }}
                axisLine={{ stroke: palette.grid }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: palette.axis, fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
              />
              <Tooltip
                cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.04)' }}
                contentStyle={{
                  backgroundColor: palette.tooltipBg,
                  borderColor: palette.tooltipBorder,
                  borderRadius: 8,
                  color: palette.tooltipText,
                  fontSize: 12,
                  boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
                }}
                formatter={(value, name) => [`${value} zile`, String(name)]}
              />
              <Legend
                wrapperStyle={{ fontSize: 12, paddingTop: 12 }}
                iconType="square"
              />
              <Bar dataKey="Alocate" fill={palette.allocated} radius={[4, 4, 0, 0]} maxBarSize={36} />
              <Bar
                dataKey="Scurse (calendar)"
                fill={palette.elapsed}
                radius={[4, 4, 0, 0]}
                maxBarSize={36}
              />
              <Bar
                dataKey="Raportate"
                fill={palette.reported}
                radius={[4, 4, 0, 0]}
                maxBarSize={36}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Cumulative 90-Day Trajectory */}
      <div className="flex flex-col border border-slate-200/80 bg-white/75 p-6 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/65 lg:col-span-6">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Traiectorie cumulativă (90 zile)
          </h2>
          <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
            21.12.2026 – 29.04.2027
          </span>
        </div>

        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={cumulativeSeries}
              margin={{ top: 8, right: 16, left: -12, bottom: 4 }}
            >
              <CartesianGrid stroke={palette.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="zi"
                tick={{ fill: palette.axis, fontSize: 11 }}
                axisLine={{ stroke: palette.grid }}
                tickLine={false}
              />
              <YAxis
                domain={[0, 90]}
                ticks={[0, 30, 60, 75, 90]}
                tick={{ fill: palette.axis, fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: palette.tooltipBg,
                  borderColor: palette.tooltipBorder,
                  borderRadius: 8,
                  color: palette.tooltipText,
                  fontSize: 12,
                  boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
                }}
                labelFormatter={(label, payload) => {
                  const date = payload?.[0]?.payload?.data;
                  return date ? `${label} (${date})` : String(label);
                }}
                formatter={(value, name) => [
                  value === null || value === undefined ? '—' : `${value} zile`,
                  String(name),
                ]}
              />
              <Legend wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />
              <ReferenceLine
                x="Z30"
                stroke={palette.axis}
                strokeDasharray="4 4"
                label={{ value: 'E1', position: 'insideTopRight', fill: palette.axis, fontSize: 10 }}
              />
              <ReferenceLine
                x="Z75"
                stroke={palette.axis}
                strokeDasharray="4 4"
                label={{ value: 'E2', position: 'insideTopRight', fill: palette.axis, fontSize: 10 }}
              />
              {elapsedTotal >= 1 && elapsedTotal <= 90 && (
                <ReferenceLine
                  x={`Z${elapsedTotal}`}
                  stroke={palette.refLine}
                  strokeWidth={1.5}
                  label={{
                    value: 'Azi',
                    position: 'top',
                    fill: palette.refLine,
                    fontSize: 10,
                  }}
                />
              )}
              <Area
                type="monotone"
                dataKey="Plan cumulativ"
                stroke={palette.planLine}
                strokeWidth={2}
                fill={palette.planFill}
                dot={false}
              />
              <Area
                type="monotone"
                dataKey="Zile raportate"
                stroke={palette.reported}
                strokeWidth={2}
                fill="rgba(16, 185, 129, 0.14)"
                connectNulls={false}
                dot={{ r: 3 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
