import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Modul modular Node.js pentru comenzile Telegram /plan ale agentului Hermes.
 *
 * Configurare VPS (variabile de mediu):
 * - G4_PLAN_PATH: calea către g4_plan.json (implicit /var/www/g4trade.online/data/g4_plan.json)
 * - HERMES_ADMIN_CHAT_IDS: listă de chat ID-uri Telegram separate prin virgulă (ex: "12345678,87654321")
 */

export const DEFAULT_PLAN_PATH =
  process.env.G4_PLAN_PATH?.trim() || '/var/www/g4trade.online/data/g4_plan.json';

export const ADMIN_CHAT_IDS = (process.env.HERMES_ADMIN_CHAT_IDS || '')
  .split(',')
  .map((id) => id.trim())
  .filter(Boolean);

const ALLOWED_STATUSES = new Set(['pending', 'approved', 'rejected']);

const SUBCOMMAND_TO_STATUS = {
  approve: 'approved',
  reject: 'rejected',
  pending: 'pending',
};

/**
 * Citește și parsează fișierul g4_plan.json.
 * @param {string} [planPath]
 */
export function readPlanFile(planPath = DEFAULT_PLAN_PATH) {
  if (!fs.existsSync(planPath)) {
    throw new Error(`Fișierul g4_plan.json nu există la calea: ${planPath}`);
  }
  const raw = fs.readFileSync(planPath, 'utf-8');
  return JSON.parse(raw);
}

/**
 * Scrie atomic fișierul JSON printr-un fișier temporar în același director,
 * urmat de fs.renameSync (evită coruperea fișierului la acces concurent cu Express).
 * @param {string} planPath
 * @param {Record<string, unknown>} planData
 */
export function writePlanFileAtomic(planPath, planData) {
  const dir = path.dirname(planPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = path.join(
    dir,
    `.tmp_g4_plan_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.json`
  );
  fs.writeFileSync(tmpPath, `${JSON.stringify(planData, null, 2)}\n`, 'utf-8');
  fs.renameSync(tmpPath, planPath);
}

/**
 * Verifică dacă chatId-ul Telegram aparține listei ADMIN_CHAT_IDS.
 * Fail-closed: dacă lista nu este configurată, nicio comandă de modificare nu este permisă.
 * @param {string|number|null|undefined} chatId
 * @param {Array<string|number>} [adminIds]
 */
export function isAdminChat(chatId, adminIds = ADMIN_CHAT_IDS) {
  if (chatId === null || chatId === undefined) return false;
  const normalizedList = adminIds.map((id) => String(id).trim()).filter(Boolean);
  if (normalizedList.length === 0) return false;
  return normalizedList.includes(String(chatId).trim());
}

/**
 * Parsează textul comenzii Telegram /plan.
 * Suportă:
 * - /plan status
 * - /plan approve <id>
 * - /plan reject <id>
 * - /plan pending <id>
 * @param {string} rawText
 */
export function parsePlanCommand(rawText) {
  const trimmed = String(rawText || '').trim();
  const match = /^\/plan(?:\s+(status|approve|reject|pending)(?:\s+(\d+))?)?$/i.exec(trimmed);
  if (!match) return null;

  const subcommand = (match[1] || 'status').toLowerCase();
  const id = match[2] ? Number(match[2]) : null;
  return { subcommand, id };
}

/**
 * Returnează rezumatul deciziilor și lista scurtă a celor aflate în așteptare.
 * Disponibil pentru toți utilizatorii (Observator + Admin).
 * @param {string} [planPath]
 */
export function handlePlanStatus(planPath = DEFAULT_PLAN_PATH) {
  try {
    const planData = readPlanFile(planPath);
    const decisions = Array.isArray(planData.decisions) ? planData.decisions : [];

    const approved = decisions.filter((d) => d.status === 'approved').length;
    const pendingList = decisions.filter((d) => d.status === 'pending');
    const rejected = decisions.filter((d) => d.status === 'rejected').length;

    const summaryLine = `Aprobate: ${approved}, În așteptare: ${pendingList.length}, Respinse: ${rejected}`;
    const pendingLines =
      pendingList.length > 0
        ? pendingList.map((d) => `• #${d.id} ${d.decision} (${d.who} · ${d.deadline})`)
        : ['• Nu există decizii în așteptare.'];

    return {
      success: true,
      message: [summaryLine, '', 'Decizii pending:', ...pendingLines].join('\n'),
      counts: { approved, pending: pendingList.length, rejected },
      pending: pendingList,
    };
  } catch (error) {
    return {
      success: false,
      message: `❌ Eroare la citirea planului: ${
        error instanceof Error ? error.message : 'eroare necunoscută'
      }`,
    };
  }
}

/**
 * Actualizează atomic statusul unei decizii în g4_plan.json.
 * @param {number} decisionId
 * @param {'pending'|'approved'|'rejected'} newStatus
 * @param {string} [planPath]
 */
export function updateDecisionStatus(decisionId, newStatus, planPath = DEFAULT_PLAN_PATH) {
  if (!Number.isInteger(decisionId) || decisionId <= 0) {
    return {
      success: false,
      message: '❌ ID decizie invalid. Folosește un număr întreg pozitiv (ex: /plan approve 3).',
    };
  }

  if (!ALLOWED_STATUSES.has(newStatus)) {
    return {
      success: false,
      message: '❌ Status invalid. Valori permise: pending, approved, rejected.',
    };
  }

  try {
    const planData = readPlanFile(planPath);
    const decisions = Array.isArray(planData.decisions) ? planData.decisions : [];
    const targetIndex = decisions.findIndex((d) => d.id === decisionId);

    if (targetIndex === -1) {
      return {
        success: false,
        message: `❌ Decizia #${decisionId} nu a fost găsită.`,
      };
    }

    const updated = {
      ...decisions[targetIndex],
      status: newStatus,
    };
    decisions[targetIndex] = updated;
    planData.decisions = decisions;

    writePlanFileAtomic(planPath, planData);

    return {
      success: true,
      decision: updated,
      message: `✅ Decizia #${decisionId} a fost actualizată la ${newStatus}: ${updated.decision}.`,
    };
  } catch (error) {
    return {
      success: false,
      message: `❌ Eroare la actualizarea planului: ${
        error instanceof Error ? error.message : 'eroare necunoscută'
      }`,
    };
  }
}

/**
 * Punct de intrare unic pentru handler-ul Telegram al lui Hermes.
 *
 * @param {string} rawText Textul mesajului primit pe Telegram
 * @param {object} [options]
 * @param {string|number|null} [options.chatId] Chat ID-ul expeditorului Telegram
 * @param {Array<string|number>} [options.adminChatIds] Override opțional pentru ADMIN_CHAT_IDS
 * @param {string} [options.planPath] Override opțional pentru calea către g4_plan.json
 */
export function handleHermesPlanCommand(
  rawText,
  { chatId = null, adminChatIds = ADMIN_CHAT_IDS, planPath = DEFAULT_PLAN_PATH } = {}
) {
  const parsed = parsePlanCommand(rawText);
  if (!parsed) return null;

  if (parsed.subcommand === 'status') {
    return handlePlanStatus(planPath);
  }

  // Comenzile de modificare necesită drepturi de admin
  if (!isAdminChat(chatId, adminChatIds)) {
    return {
      success: false,
      message: '❌ Nu ai permisiuni pentru această acțiune.',
    };
  }

  if (!parsed.id) {
    return {
      success: false,
      message: `❌ Lipsește ID-ul deciziei. Exemplu: /plan ${parsed.subcommand} 3`,
    };
  }

  const nextStatus = SUBCOMMAND_TO_STATUS[parsed.subcommand];
  return updateDecisionStatus(parsed.id, nextStatus, planPath);
}
