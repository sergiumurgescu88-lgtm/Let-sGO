export interface WorkingDay {
  dayNumber: number; // 1..90
  isoDate: string; // YYYY-MM-DD
  displayDate: string; // DD.MM.YYYY
  weekdayLabel: string;
  stageId: 1 | 2 | 3;
}

export interface G4StageDefinition {
  id: 1 | 2 | 3;
  cod: string;
  titlu: string;
  responsabil: string;
  zileLucratoare: number;
  ziStart: number;
  ziFinal: number;
  dataStart: string;
  dataFinal: string;
  isoStart: string;
  isoFinal: string;
}

export type ReportType = 'Raport zilnic' | 'Blocaj / Risc' | 'Validare';
export type DayStatus = 'Conform planului' | 'Necesită atenție' | 'Blocat';

export interface DailyReport {
  id: string;
  dayNumber: number;
  isoDate: string;
  displayDate: string;
  stageId: 1 | 2 | 3;
  responsabil: string;
  tip: ReportType;
  statusZi: DayStatus;
  rezumat: string;
  createdAt: string;
  updatedAt?: string;
}

export type AuditAction =
  | 'Raport creat'
  | 'Raport actualizat'
  | 'Raport șters'
  | 'Notă audit'
  | 'Export date';

export interface AuditEntry {
  id: string;
  timestamp: string;
  actiune: AuditAction;
  stageId: 1 | 2 | 3 | null;
  autor: string;
  detalii: string;
}

/**
 * Intervalul oficial al Planului G4 pentru AMX Team:
 * 21.12.2026 – 29.04.2027 (exact 90 zile lucrătoare, excluzând weekendurile
 * și cele 4 zile libere legale din interval: 25.12.2026, 01.01.2027, 06.01.2027, 07.01.2027).
 */
export const PLAN_META = {
  proiect: 'G4 Plan 90 Zile',
  echipa: 'AMX Team',
  rol: 'Sistem de management, raportare zilnică și audit',
  isoStart: '2026-12-21',
  isoEnd: '2027-04-29',
  displayStart: '21.12.2026',
  displayEnd: '29.04.2027',
  totalZile: 90,
} as const;

export const EXCLUDED_HOLIDAYS: ReadonlyArray<{ iso: string; label: string }> = [
  { iso: '2026-12-25', label: 'Crăciun' },
  { iso: '2027-01-01', label: 'Anul Nou' },
  { iso: '2027-01-06', label: 'Boboteaza' },
  { iso: '2027-01-07', label: 'Sf. Ioan Botezătorul' },
];

const HOLIDAY_SET = new Set(EXCLUDED_HOLIDAYS.map((h) => h.iso));

const WEEKDAYS_RO = ['Duminică', 'Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă'];

export function formatIsoToRo(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

export function generateWorkingDays(): WorkingDay[] {
  const days: WorkingDay[] = [];
  const start = new Date(`${PLAN_META.isoStart}T00:00:00Z`);
  const end = new Date(`${PLAN_META.isoEnd}T00:00:00Z`);

  for (let cursor = new Date(start); cursor <= end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const iso = cursor.toISOString().slice(0, 10);
    const dow = cursor.getUTCDay();
    if (dow === 0 || dow === 6 || HOLIDAY_SET.has(iso)) continue;

    const dayNumber = days.length + 1;
    const stageId: 1 | 2 | 3 = dayNumber <= 30 ? 1 : dayNumber <= 75 ? 2 : 3;

    days.push({
      dayNumber,
      isoDate: iso,
      displayDate: formatIsoToRo(iso),
      weekdayLabel: WEEKDAYS_RO[dow],
      stageId,
    });
  }

  return days;
}

export const WORKING_DAYS: WorkingDay[] = generateWorkingDays();

export const G4_STAGES: G4StageDefinition[] = [
  {
    id: 1,
    cod: 'Etapa 1',
    titlu: 'Audit, Fundație, Aliniere',
    responsabil: 'Sergiu + Ionuț',
    zileLucratoare: 30,
    ziStart: 1,
    ziFinal: 30,
    isoStart: WORKING_DAYS[0].isoDate,
    isoFinal: WORKING_DAYS[29].isoDate,
    dataStart: WORKING_DAYS[0].displayDate,
    dataFinal: WORKING_DAYS[29].displayDate,
  },
  {
    id: 2,
    cod: 'Etapa 2',
    titlu: 'Implementare, Execuție Operațională',
    responsabil: 'Departamente',
    zileLucratoare: 45,
    ziStart: 31,
    ziFinal: 75,
    isoStart: WORKING_DAYS[30].isoDate,
    isoFinal: WORKING_DAYS[74].isoDate,
    dataStart: WORKING_DAYS[30].displayDate,
    dataFinal: WORKING_DAYS[74].displayDate,
  },
  {
    id: 3,
    cod: 'Etapa 3',
    titlu: 'Validare, Optimizare, Handover',
    responsabil: 'AMX Team',
    zileLucratoare: 15,
    ziStart: 76,
    ziFinal: 90,
    isoStart: WORKING_DAYS[75].isoDate,
    isoFinal: WORKING_DAYS[89].isoDate,
    dataStart: WORKING_DAYS[75].displayDate,
    dataFinal: WORKING_DAYS[89].displayDate,
  },
];

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getElapsedWorkingDays(referenceIso: string): number {
  return WORKING_DAYS.filter((wd) => wd.isoDate <= referenceIso).length;
}

export function getCurrentWorkingDay(referenceIso: string): WorkingDay | null {
  const exact = WORKING_DAYS.find((wd) => wd.isoDate === referenceIso);
  if (exact) return exact;
  if (referenceIso < PLAN_META.isoStart) return WORKING_DAYS[0];
  if (referenceIso > PLAN_META.isoEnd) return WORKING_DAYS[WORKING_DAYS.length - 1];
  const next = WORKING_DAYS.find((wd) => wd.isoDate > referenceIso);
  return next ?? WORKING_DAYS[0];
}

export function getStageElapsedDays(stage: G4StageDefinition, referenceIso: string): number {
  return WORKING_DAYS.filter(
    (wd) => wd.stageId === stage.id && wd.isoDate <= referenceIso
  ).length;
}

export function getStageCalendarStatus(
  stage: G4StageDefinition,
  referenceIso: string
): 'Finalizat' | 'În desfășurare' | 'Planificat' {
  if (referenceIso > stage.isoFinal) return 'Finalizat';
  if (referenceIso >= stage.isoStart) return 'În desfășurare';
  return 'Planificat';
}

export function formatTimestampRo(isoTimestamp: string): string {
  try {
    const date = new Date(isoTimestamp);
    const dd = String(date.getDate()).padStart(2, '0');
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const yyyy = date.getFullYear();
    const hh = String(date.getHours()).padStart(2, '0');
    const min = String(date.getMinutes()).padStart(2, '0');
    return `${dd}.${mm}.${yyyy} · ${hh}:${min}`;
  } catch {
    return isoTimestamp;
  }
}
