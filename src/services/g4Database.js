/**
 * @file g4Database.js
 * Strat de abstracție (Repository Pattern) pentru Planul G4 90 Zile (AMX Team).
 *
 * Scop:
 * Pregătește structura exactă a colecțiilor și interfețele asincrone necesare
 * unei migrări viitoare de la `localStorage` la o bază de date reală
 * (ex: Cloud Firestore sau Supabase / PostgreSQL), păstrând momentan fallback-ul
 * local complet funcțional în dezvoltare.
 *
 * IMPORTANT (Context G4):
 * - Nu inventează și nu populează date fictive: colecțiile încep goale (`[]`).
 * - Rol: Sergiu = Observator (Watcher); deciziile finale = Ionuț / Legal.
 */

export const DATABASE_COLLECTIONS = Object.freeze({
  reports: 'g4_amx_reports_v2',
  auditJournal: 'g4_amx_audit_journal_v1',
  auditJournalLegacy: 'g4_amx_audit_v2',
  meetingResolutions: 'g4_amx_meeting_resolutions_v1',
});

/** @typedef {'IT' | 'Marketing' | 'Support' | 'Risk'} Department */
/** @typedef {'On Track' | 'Blocked'} ReportStatus */
/** @typedef {'Info' | 'Atenție' | 'Critic' | 'Validare'} AuditSeverity */
/**
 * @typedef {(
 *   'Raport creat' |
 *   'Raport actualizat' |
 *   'Raport șters' |
 *   'Notă audit' |
 *   'Email generat' |
 *   'Export date' |
 *   'Import snapshot'
 * )} AuditAction
 */

/**
 * Schema unui raport zilnic (mapare viitoare: collection `reports` / tabel `daily_reports`).
 * @typedef {Object} Report
 * @property {string} id - Identificator unic (ex: `dr-176648...`)
 * @property {number|null} dayNumber - Ziua lucrătoare (1..90) din Planul G4
 * @property {string} date - Data ISO `YYYY-MM-DD`
 * @property {string} displayDate - Data afișată `DD.MM.YYYY`
 * @property {string} weekday - Ziua săptămânii în limba română
 * @property {string} time - Ora depunerii `HH:mm`
 * @property {1|2|3} stageId - Etapa G4 (`1` = 30z, `2` = 45z, `3` = 15z)
 * @property {string} author - Autorul raportului (implicit `Sergiu`)
 * @property {ReportStatus} status - Status operational (`On Track` | `Blocked`)
 * @property {Department} department - Departamentul vizat (`IT` | `Marketing` | `Support` | `Risk`)
 * @property {string} lucratAzi - 1. Ce s-a lucrat azi
 * @property {string} inchis - 2. Ce s-a închis
 * @property {string} blocat - 3. Ce este blocat și de cine depinde
 * @property {string} urmeazaMaine - 4. Ce urmează mâine
 * @property {string} createdAt - Timestamp ISO 8601 la creare
 * @property {string} [updatedAt] - Timestamp ISO 8601 la ultima actualizare
 */

/**
 * Schema unei intrări în Jurnalul de Audit (mapare viitoare: collection `audit_entries`).
 * @typedef {Object} AuditEntry
 * @property {string} id - Identificator unic (ex: `aud_176648...`)
 * @property {string} timestamp - Timestamp ISO 8601
 * @property {AuditAction} actiune - Tipul evenimentului de audit
 * @property {AuditSeverity} [severitate] - Nivel de severitate (`Info` | `Atenție` | `Critic` | `Validare`)
 * @property {1|2|3|null} stageId - Etapa vizată sau `null` pentru acțiuni generale
 * @property {string} autor - Autorul notei (`Sergiu`, `Ionuț`, `Legal`, `IT` etc.)
 * @property {string} detalii - Textul observației / dovezii / recomandării
 */

/**
 * Schema unei decizii/rezoluții din ședințele de gate/aliniere (mapare viitoare: collection `meeting_resolutions`).
 * @typedef {Object} MeetingResolution
 * @property {string} id - Identificator unic (ex: `mtg_176648...`)
 * @property {string} meetingDate - Data ISO `YYYY-MM-DD` a ședinței
 * @property {1|2|3} stageId - Etapa G4 asociată ședinței
 * @property {string} title - Subiectul ședinței (ex: `Gate Etapa 1 — Validare FSCA 47701`)
 * @property {string[]} participants - Participanți (ex: `['Sergiu', 'Ionuț', 'Legal']`)
 * @property {string} decision - Decizia luată (exclusiv Ionuț / Legal; Sergiu observă & documentează)
 * @property {'Open' | 'Approved' | 'Blocked' | 'Closed'} status - Starea rezoluției
 * @property {Department} [ownerDepartment] - Departamentul responsabil de execuție
 * @property {string} [dueDate] - Termen limită ISO `YYYY-MM-DD`
 * @property {string} createdAt - Timestamp ISO 8601 la creare
 * @property {string} [updatedAt] - Timestamp ISO 8601 la actualizare
 */

const SIMULATED_LATENCY_MS = 60;

function simulateLatency(ms = SIMULATED_LATENCY_MS) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readCollection(key, legacyKey) {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
    if (legacyKey) {
      const legacyRaw = window.localStorage.getItem(legacyKey);
      if (legacyRaw) {
        const legacyParsed = JSON.parse(legacyRaw);
        return Array.isArray(legacyParsed) ? legacyParsed : [];
      }
    }
  } catch {
    // Ignore storage quota/availability errors during development fallback
  }
  return [];
}

function writeCollection(key, items) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota/availability errors during development fallback
  }
}

/* -------------------------------------------------------------------------- */
/*                                  REPORTS                                   */
/* -------------------------------------------------------------------------- */

/**
 * Citire sincronă pentru hidratarea inițială în React (`useState`).
 * @returns {Report[]}
 */
export function getAllReportsSync() {
  return readCollection(DATABASE_COLLECTIONS.reports);
}

/**
 * Returnează toate rapoartele zilnice (simulare query Firestore/Supabase).
 * @returns {Promise<Report[]>}
 */
export async function getAllReports() {
  await simulateLatency();
  const list = readCollection(DATABASE_COLLECTIONS.reports);
  return [...list].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

/**
 * Returnează rapoartele zilnice filtrate exact după data ISO (`YYYY-MM-DD`).
 * Echivalent viitor: `where("date", "==", date)` / `SELECT * FROM daily_reports WHERE date = $1`.
 *
 * @param {string} date - Data în format `YYYY-MM-DD`
 * @returns {Promise<Report[]>}
 */
export async function getReportsByDate(date) {
  await simulateLatency();
  if (!date || typeof date !== 'string') return [];
  const normalized = date.trim();
  const list = readCollection(DATABASE_COLLECTIONS.reports);
  return list.filter((item) => item && item.date === normalized);
}

/**
 * Salvează (insert/upsert) un raport zilnic în colecția `reports`.
 * Echivalent viitor: `setDoc(doc(db, 'reports', report.id), report)`.
 *
 * @param {Report} report
 * @returns {Promise<Report>}
 */
export async function saveReport(report) {
  await simulateLatency();
  if (!report || !report.date) {
    throw new Error('Raportul trebuie să conțină cel puțin câmpul `date` (YYYY-MM-DD).');
  }

  const nowIso = new Date().toISOString();
  /** @type {Report} */
  const record = {
    ...report,
    id: report.id || `dr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: report.createdAt || nowIso,
    updatedAt: nowIso,
  };

  const current = readCollection(DATABASE_COLLECTIONS.reports);
  const existingIdx = current.findIndex((item) => item.id === record.id);
  const next =
    existingIdx >= 0
      ? current.map((item, idx) => (idx === existingIdx ? record : item))
      : [record, ...current];

  writeCollection(DATABASE_COLLECTIONS.reports, next);
  return record;
}

/**
 * Șterge un raport zilnic după `id`.
 * @param {string} reportId
 * @returns {Promise<boolean>}
 */
export async function deleteReport(reportId) {
  await simulateLatency();
  const current = readCollection(DATABASE_COLLECTIONS.reports);
  const next = current.filter((item) => item.id !== reportId);
  if (next.length === current.length) return false;
  writeCollection(DATABASE_COLLECTIONS.reports, next);
  return true;
}

/* -------------------------------------------------------------------------- */
/*                               AUDIT JOURNAL                                */
/* -------------------------------------------------------------------------- */

/**
 * Citire sincronă pentru hidratarea inițială în React (`useState`).
 * @returns {AuditEntry[]}
 */
export function getAuditEntriesSync() {
  return readCollection(
    DATABASE_COLLECTIONS.auditJournal,
    DATABASE_COLLECTIONS.auditJournalLegacy
  );
}

/**
 * Returnează intrările din Jurnalul de Audit în ordine cronologică inversă.
 * @returns {Promise<AuditEntry[]>}
 */
export async function getAuditEntries() {
  await simulateLatency();
  const list = readCollection(
    DATABASE_COLLECTIONS.auditJournal,
    DATABASE_COLLECTIONS.auditJournalLegacy
  );
  return [...list].sort((a, b) =>
    String(b.timestamp || '').localeCompare(String(a.timestamp || ''))
  );
}

/**
 * Adaugă o intrare nouă în Jurnalul de Audit.
 * Echivalent viitor: `addDoc(collection(db, 'audit_entries'), entry)`.
 *
 * @param {AuditEntry} entry
 * @returns {Promise<AuditEntry>}
 */
export async function addAuditEntry(entry) {
  await simulateLatency();
  if (!entry || !entry.detalii || !String(entry.detalii).trim()) {
    throw new Error('Intrarea de audit trebuie să conțină observația (`detalii`).');
  }

  /** @type {AuditEntry} */
  const record = {
    ...entry,
    id: entry.id || `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: entry.timestamp || new Date().toISOString(),
    actiune: entry.actiune || 'Notă audit',
    severitate: entry.severitate || 'Info',
    autor: entry.autor || 'Sergiu',
    detalii: String(entry.detalii).trim(),
  };

  const current = readCollection(
    DATABASE_COLLECTIONS.auditJournal,
    DATABASE_COLLECTIONS.auditJournalLegacy
  );
  const next = [record, ...current];
  writeCollection(DATABASE_COLLECTIONS.auditJournal, next);
  return record;
}

/**
 * Șterge o intrare din Jurnalul de Audit după `id`.
 * @param {string} entryId
 * @returns {Promise<boolean>}
 */
export async function deleteAuditEntry(entryId) {
  await simulateLatency();
  const current = readCollection(
    DATABASE_COLLECTIONS.auditJournal,
    DATABASE_COLLECTIONS.auditJournalLegacy
  );
  const next = current.filter((item) => item.id !== entryId);
  if (next.length === current.length) return false;
  writeCollection(DATABASE_COLLECTIONS.auditJournal, next);
  return true;
}

/* -------------------------------------------------------------------------- */
/*                            MEETING RESOLUTIONS                             */
/* -------------------------------------------------------------------------- */

/**
 * Returnează rezoluțiile ședințelor (opțional filtrate după `stageId`).
 * @param {1|2|3} [stageId]
 * @returns {Promise<MeetingResolution[]>}
 */
export async function getMeetingResolutions(stageId) {
  await simulateLatency();
  const list = readCollection(DATABASE_COLLECTIONS.meetingResolutions);
  const filtered =
    stageId === 1 || stageId === 2 || stageId === 3
      ? list.filter((item) => item.stageId === stageId)
      : list;
  return [...filtered].sort((a, b) =>
    String(b.meetingDate || '').localeCompare(String(a.meetingDate || ''))
  );
}

/**
 * Salvează (insert/upsert) o rezoluție de ședință gate/aliniere.
 * @param {MeetingResolution} resolution
 * @returns {Promise<MeetingResolution>}
 */
export async function saveMeetingResolution(resolution) {
  await simulateLatency();
  if (!resolution || !resolution.title || !resolution.decision) {
    throw new Error('Rezoluția trebuie să includă `title` și `decision`.');
  }

  const nowIso = new Date().toISOString();
  /** @type {MeetingResolution} */
  const record = {
    ...resolution,
    id: resolution.id || `mtg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    status: resolution.status || 'Open',
    participants: Array.isArray(resolution.participants) ? resolution.participants : [],
    createdAt: resolution.createdAt || nowIso,
    updatedAt: nowIso,
  };

  const current = readCollection(DATABASE_COLLECTIONS.meetingResolutions);
  const existingIdx = current.findIndex((item) => item.id === record.id);
  const next =
    existingIdx >= 0
      ? current.map((item, idx) => (idx === existingIdx ? record : item))
      : [record, ...current];

  writeCollection(DATABASE_COLLECTIONS.meetingResolutions, next);
  return record;
}
