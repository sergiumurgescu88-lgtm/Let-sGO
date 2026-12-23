import { EXCLUDED_HOLIDAYS, G4_STAGES, PLAN_META } from './planG4';

export type HermesSubAgentId =
  | 'compliance-watcher'
  | 'risk-rule-watcher'
  | 'doc-auditor'
  | 'daily-reporter'
  | 'gate-tracker'
  | 'market-researcher';

export type HermesResultTone = 'ok' | 'warning' | 'critical' | 'info';

export interface HermesSubAgentConfig {
  id: HermesSubAgentId;
  name: string;
  responsibility: string;
  cronExpression: string;
  scheduleLabel: string;
  nextRunSample: string;
  weekdaysOnly: boolean;
  endpoints: string[];
  databaseCalls: string[];
  watchQueries?: string[];
  targetModule: string;
  outputPolicy: 'PROPOSE_ONLY' | 'DRAFT_ONLY' | 'ALERT_ONLY';
  escalateTo: string;
  defaultEnabled: boolean;
  simulatedLastRun: {
    timestamp: string;
    result: string;
    tone: HermesResultTone;
  };
  promptDirective: string;
}

export interface HermesBlueprint {
  version: string;
  project: string;
  team: string;
  domain: string;
  observerRole: string;
  decisionAuthority: string;
  timezone: string;
  planHorizon: {
    isoStart: string;
    isoEnd: string;
    totalWorkingDays: number;
    excludedHolidays: ReadonlyArray<{ iso: string; label: string }>;
    stages: Array<{
      id: 1 | 2 | 3;
      cod: string;
      responsabil: string;
      zileLucratoare: number;
      interval: string;
    }>;
  };
  managementRecipients: string[];
  securityGuardrails: string[];
  subAgents: HermesSubAgentConfig[];
}

/**
 * Configurație unificată pentru orchestratorul Node.js al Agentului Hermes (VPS).
 * Garda de securitate: niciun sub-agent NU aprobă, NU modifică site-ul și NU alterează T&C.
 * Rol exclusiv: Observator (Watcher) — detectează, clasifică, rezumă și propune.
 */
export const HERMES_BLUEPRINT: HermesBlueprint = {
  version: '1.0.0',
  project: PLAN_META.proiect,
  team: PLAN_META.echipa,
  domain: PLAN_META.domeniu,
  observerRole: 'Sergiu — Observator (Watcher)',
  decisionAuthority: 'Ionuț / Legal',
  timezone: 'Europe/Bucharest',
  planHorizon: {
    isoStart: PLAN_META.isoStart,
    isoEnd: PLAN_META.isoEnd,
    totalWorkingDays: PLAN_META.totalZile,
    excludedHolidays: EXCLUDED_HOLIDAYS,
    stages: G4_STAGES.map((stage) => ({
      id: stage.id,
      cod: stage.cod,
      responsabil: stage.responsabil,
      zileLucratoare: stage.zileLucratoare,
      interval: `${stage.isoStart}..${stage.isoFinal}`,
    })),
  },
  managementRecipients: ['adi@g4trade.online', 'ionut@g4trade.online'],
  securityGuardrails: [
    'READ_AND_PROPOSE_ONLY: sub-agenții nu au drept de aprobare sau modificare directă pe g4trade.com / T&C.',
    'Severitatea notelor este clasificată calibrat prin Gemini Decision 2 (POST /api/audit-severity).',
    'Execuție strict Luni–Vineri, excluzând sărbătorile legale G4 (25.12.2026, 01.01.2027, 06.01.2027, 07.01.2027).',
    'Orice alertă Critic (FSCA 47701, Hard Breach, spam nerezolvat) se escaladează exclusiv către Ionuț / Legal.',
  ],
  subAgents: [
    {
      id: 'compliance-watcher',
      name: 'Compliance Watcher',
      responsibility:
        'Verifică dacă licența terță FSCA 47701 mai apare pe g4trade.com și semnalează recenzii spam Trustpilot.',
      cronExpression: '0 8 * * 1-5',
      scheduleLabel: 'Luni–Vineri · 08:00',
      nextRunSample: 'Următoarea zi lucrătoare · 08:00',
      weekdaysOnly: true,
      endpoints: ['POST /api/audit-severity'],
      databaseCalls: ['addAuditEntry(entry)'],
      targetModule: 'AuditJournal + HermesRiskWidget',
      outputPolicy: 'PROPOSE_ONLY',
      escalateTo: 'Ionuț / Legal',
      defaultEnabled: true,
      simulatedLastRun: {
        timestamp: '23.12.2026 · 08:00',
        result: '1 Notă Critică adăugată (FSCA 47701 vizibilă)',
        tone: 'critical',
      },
      promptDirective:
        'Verifică conformitatea externă (licența FSCA 47701 pe g4trade.com și coada de spam Trustpilot). Clasifică fiecare constatare prin /api/audit-severity și propune intrare în Jurnalul de Audit.',
    },
    {
      id: 'risk-rule-watcher',
      name: 'Risk Rule Watcher',
      responsibility:
        'Monitorizează abaterile de la regulile G4: Anti-Martingale (max 2%), Anti-Moonshot și Anti-Farming (max 300k).',
      cronExpression: '0 */2 * * 1-5',
      scheduleLabel: 'Luni–Vineri · la fiecare 2 ore',
      nextRunSample: 'Astăzi · următoarea oră pară',
      weekdaysOnly: true,
      endpoints: ['POST /api/audit-severity'],
      databaseCalls: ['addAuditEntry(entry)'],
      targetModule: 'HermesRiskWidget + AuditJournal',
      outputPolicy: 'ALERT_ONLY',
      escalateTo: 'Ionuț / Risk',
      defaultEnabled: true,
      simulatedLastRun: {
        timestamp: '23.12.2026 · 14:00',
        result: 'Alertă risc: cont #4492 (>2% Anti-Martingale)',
        tone: 'critical',
      },
      promptDirective:
        'Evaluează expunerea raportată față de plafoanele Anti-Martingale (2%), Anti-Moonshot și Anti-Farming (300k). Nu bloca conturi automat; emite alertă și notează constatarea.',
    },
    {
      id: 'doc-auditor',
      name: 'Document Auditor',
      responsibility:
        'Analizează automat documentele noi (PDF, DOCX, XLSX, PPTX, TXT — memorandumuri T&C, exporturi Trustpilot) și extrage mențiuni critice.',
      cronExpression: '30 12 * * 1-5',
      scheduleLabel: 'Luni–Vineri · 12:30',
      nextRunSample: 'Următoarea zi lucrătoare · 12:30',
      weekdaysOnly: true,
      endpoints: ['POST /api/analyze-document', 'POST /api/ask-document'],
      databaseCalls: ['addAuditEntry(entry)'],
      targetModule: 'DocumentAnalyzer + AuditJournal',
      outputPolicy: 'PROPOSE_ONLY',
      escalateTo: 'Ionuț / Legal',
      defaultEnabled: true,
      simulatedLastRun: {
        timestamp: '23.12.2026 · 12:30',
        result: 'Nicio alertă · 0 documente noi în coadă',
        tone: 'ok',
      },
      promptDirective:
        'Procesează documentele încărcate în ziua curentă, extrage 3–5 Key Takeaways și orice mențiune despre licențe, risc, T&C sau conformitate; pregătește draft pentru Jurnalul de Audit.',
    },
    {
      id: 'daily-reporter',
      name: 'Daily Reporter',
      responsibility:
        'Agregă activitățile zilei, blocajele pe departamente (IT, Marketing, Support, Risk) și pregătește draftul de email pentru management.',
      cronExpression: '0 17 * * 1-5',
      scheduleLabel: 'Luni–Vineri · 17:00',
      nextRunSample: 'Astăzi · 17:00',
      weekdaysOnly: true,
      endpoints: ['POST /api/g4-assistant'],
      databaseCalls: ['getReportsByDate(date)', 'saveReport(report)', 'getAuditEntries()'],
      targetModule: 'DailyReportModule',
      outputPolicy: 'DRAFT_ONLY',
      escalateTo: 'adi@g4trade.online, ionut@g4trade.online',
      defaultEnabled: true,
      simulatedLastRun: {
        timestamp: '22.12.2026 · 17:00',
        result: 'Draft email pregătit (On Track)',
        tone: 'ok',
      },
      promptDirective:
        'Redactează raportul zilnic cu cele 4 secțiuni obligatorii (lucrat, închis, blocat + departament, urmează mâine) pentru revizuirea lui Sergiu înainte de trimitere către management.',
    },
    {
      id: 'gate-tracker',
      name: 'Gate Tracker',
      responsibility:
        'Urmărește progresul pe cele 90 zile lucrătoare (30 / 45 / 15), sărbătorile legale excluse și rezoluțiile de gate rămase deschise.',
      cronExpression: '30 9 * * 1',
      scheduleLabel: 'În fiecare Luni · 09:30',
      nextRunSample: 'Luni · 28.12.2026 · 09:30',
      weekdaysOnly: true,
      endpoints: ['POST /api/g4-assistant'],
      databaseCalls: ['getMeetingResolutions(stageId)', 'getAllReports()'],
      targetModule: 'Prezentare + Etape + ComplianceMatrix90',
      outputPolicy: 'PROPOSE_ONLY',
      escalateTo: 'Sergiu + Ionuț',
      defaultEnabled: true,
      simulatedLastRun: {
        timestamp: '21.12.2026 · 09:30',
        result: 'Etapa 1 activă · 7/7 ședințe monitorizate',
        tone: 'info',
      },
      promptDirective:
        'Verifică ritmul raportărilor zilnice pe cele 3 etape și semnalează deciziile de gate care necesită confirmare din partea lui Ionuț / Legal.',
    },
    {
      id: 'market-researcher',
      name: 'Market Researcher',
      responsibility:
        'Caută săptămânal pe Google semnale publice relevante (recenzii noi Trustpilot, actualizări FSCA 47701, modificări T&C FundingPips) și propune note de audit cu sursă și rezumat pentru validarea lui Sergiu.',
      cronExpression: '0 10 * * 1',
      scheduleLabel: 'În fiecare Luni · 10:00',
      nextRunSample: 'Luni · 28.12.2026 · 10:00',
      weekdaysOnly: true,
      endpoints: ['POST /api/market-research-search', 'POST /api/audit-severity'],
      databaseCalls: ['addAuditEntry(entry)'],
      watchQueries: [
        'G4 Markets Trustpilot review nou',
        'FSCA 47701 update',
        'FundingPips T&C changes',
      ],
      targetModule: 'HermesRiskWidget + AuditJournal',
      outputPolicy: 'PROPOSE_ONLY',
      escalateTo: 'Sergiu (validare) → Ionuț / Legal',
      defaultEnabled: true,
      simulatedLastRun: {
        timestamp: '21.12.2026 · 10:00',
        result: 'Pregătit pentru căutare Google (3 termeni monitorizați)',
        tone: 'info',
      },
      promptDirective:
        'Rulează căutare Google (Search Grounding cu gemini-helium) pentru termenii monitorizați, sintetizează doar fapte verificabile cu linkuri citate și propune o notă în Jurnalul de Audit care necesită validarea explicită a lui Sergiu.',
    },
  ],
};

export function serializeBlueprintJson(): string {
  return JSON.stringify(HERMES_BLUEPRINT, null, 2);
}

export function serializeBlueprintYaml(): string {
  const lines: string[] = [
    `version: "${HERMES_BLUEPRINT.version}"`,
    `project: "${HERMES_BLUEPRINT.project}"`,
    `team: "${HERMES_BLUEPRINT.team}"`,
    `domain: "${HERMES_BLUEPRINT.domain}"`,
    `observerRole: "${HERMES_BLUEPRINT.observerRole}"`,
    `decisionAuthority: "${HERMES_BLUEPRINT.decisionAuthority}"`,
    `timezone: "${HERMES_BLUEPRINT.timezone}"`,
    'managementRecipients:',
    ...HERMES_BLUEPRINT.managementRecipients.map((r) => `  - "${r}"`),
    'excludedHolidays:',
    ...HERMES_BLUEPRINT.planHorizon.excludedHolidays.map(
      (h) => `  - "${h.iso}" # ${h.label}`
    ),
    'securityGuardrails:',
    ...HERMES_BLUEPRINT.securityGuardrails.map((g) => `  - "${g}"`),
    'subAgents:',
  ];

  for (const agent of HERMES_BLUEPRINT.subAgents) {
    lines.push(
      `  - id: "${agent.id}"`,
      `    name: "${agent.name}"`,
      `    cron: "${agent.cronExpression}"`,
      `    schedule: "${agent.scheduleLabel}"`,
      `    weekdaysOnly: ${agent.weekdaysOnly}`,
      `    outputPolicy: "${agent.outputPolicy}"`,
      `    escalateTo: "${agent.escalateTo}"`,
      `    targetModule: "${agent.targetModule}"`,
      '    endpoints:',
      ...agent.endpoints.map((ep) => `      - "${ep}"`),
      '    databaseCalls:',
      ...agent.databaseCalls.map((fn) => `      - "${fn}"`)
    );
    if (agent.watchQueries && agent.watchQueries.length > 0) {
      lines.push(
        '    watchQueries:',
        ...agent.watchQueries.map((q) => `      - "${q}"`)
      );
    }
  }

  return lines.join('\n');
}
