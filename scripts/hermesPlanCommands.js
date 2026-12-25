import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Modul Node.js pregătit pentru VPS (Hermes Telegram Bot).
 * Implicit citește și scrie atomic în /var/www/g4trade.online/data/g4_plan.json,
 * sau în calea specificată prin variabila de mediu G4_PLAN_PATH.
 */
const DEFAULT_PLAN_PATH = process.env.G4_PLAN_PATH || '/var/www/g4trade.online/data/g4_plan.json';
const ALLOWED_STATUSES = new Set(['pending', 'approved', 'rejected']);

const STATUS_LABELS_RO = {
  approved: 'aprobată',
  rejected: 'respinsă',
  pending: 'pusă în așteptare',
};

const STATUS_ICONS = {
  approved: '✅',
  rejected: '❌',
  pending: '⏳',
};

function readPlan(planPath = DEFAULT_PLAN_PATH) {
  if (!fs.existsSync(planPath)) {
    throw new Error(`Fișierul planului nu există la calea: ${planPath}`);
  }
  const raw = fs.readFileSync(planPath, 'utf-8');
  return JSON.parse(raw);
}

function writePlanAtomically(planPath, planData) {
  const dir = path.dirname(planPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = path.join(
    dir,
    `.tmp_g4_plan_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.json`
  );
  fs.writeFileSync(tmpPath, `${JSON.stringify(planData, null, 2)}\n`, 'utf-8');
  fs.renameSync(tmpPath, planPath);
}

export function getPlanStatusSummary(planPath = DEFAULT_PLAN_PATH) {
  try {
    const planData = readPlan(planPath);
    const decisions = Array.isArray(planData.decisions) ? planData.decisions : [];

    if (decisions.length === 0) {
      return { success: true, message: 'ℹ️ Nu există decizii în Planul G4.' };
    }

    const lines = decisions.map((d) => {
      const icon = STATUS_ICONS[d.status] || '•';
      return `${icon} #${d.id} [${d.status}] ${d.decision} (${d.who} · ${d.deadline})`;
    });

    const approved = decisions.filter((d) => d.status === 'approved').length;
    const pending = decisions.filter((d) => d.status === 'pending').length;
    const rejected = decisions.filter((d) => d.status === 'rejected').length;

    return {
      success: true,
      message: [
        `📋 Status Decizii – ${planData.meta?.title || 'Planul G4'}`,
        `Aprobate: ${approved} · În așteptare: ${pending} · Respinse: ${rejected}`,
        '',
        ...lines,
      ].join('\n'),
      decisions,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Eroare la citirea planului G4.',
    };
  }
}

export function updateDecisionStatus(decisionId, newStatus, planPath = DEFAULT_PLAN_PATH) {
  const numericId = Number(decisionId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return { success: false, error: 'ID decizie invalid. Folosește un număr întreg pozitiv.' };
  }

  if (!ALLOWED_STATUSES.has(newStatus)) {
    return {
      success: false,
      error: 'Status invalid. Valori permise: pending, approved, rejected.',
    };
  }

  try {
    const planData = readPlan(planPath);
    const decisions = Array.isArray(planData.decisions) ? planData.decisions : [];
    const decision = decisions.find((d) => d.id === numericId);

    if (!decision) {
      return { success: false, error: `Decizia #${numericId} nu a fost găsită.` };
    }

    decision.status = newStatus;
    writePlanAtomically(planPath, planData);

    const icon = STATUS_ICONS[newStatus] || '✅';
    const actionRo = STATUS_LABELS_RO[newStatus] || newStatus;

    return {
      success: true,
      decision,
      message: `${icon} Decizia #${numericId} a fost ${actionRo}: ${decision.decision}`,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Eroare la actualizarea planului G4.',
    };
  }
}

export function parsePlanCommand(rawText) {
  const trimmed = String(rawText || '').trim();
  const match = /^\/plan(?:\s+(status|approve|reject|pending)(?:\s+(\d+))?)?$/i.exec(trimmed);
  if (!match) return null;

  const subcommand = (match[1] || 'status').toLowerCase();
  const id = match[2] ? Number(match[2]) : null;
  return { subcommand, id };
}

/**
 * Handler complet pentru integrarea în botul Telegram al lui Hermes pe VPS.
 * Opțional: trece allowedUserIds (din process.env.HERMES_ADMIN_TELEGRAM_IDS)
 * pentru a restricționa comenzile de modificare doar la Ionuț / administratori.
 */
export function handleHermesPlanCommand(
  rawText,
  { senderTelegramId = null, allowedAdminIds = [], planPath = DEFAULT_PLAN_PATH } = {}
) {
  const parsed = parsePlanCommand(rawText);
  if (!parsed) return null;

  if (parsed.subcommand === 'status') {
    return getPlanStatusSummary(planPath);
  }

  if (allowedAdminIds.length > 0) {
    const normalizedSender = String(senderTelegramId ?? '');
    if (!allowedAdminIds.map(String).includes(normalizedSender)) {
      return {
        success: false,
        error: '⛔ Acces refuzat: doar administratorii autorizați (Ionuț / Legal) pot schimba statusul deciziilor.',
      };
    }
  }

  if (!parsed.id) {
    return {
      success: false,
      error: `⚠️ Lipsește ID-ul deciziei. Exemplu: /plan ${parsed.subcommand} 3`,
    };
  }

  const statusMap = {
    approve: 'approved',
    reject: 'rejected',
    pending: 'pending',
  };

  return updateDecisionStatus(parsed.id, statusMap[parsed.subcommand], planPath);
}
