import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import type { Request, Response } from "express";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = "gemini-helium";
const MAX_MESSAGE_LENGTH = 4000;
const MAX_HISTORY_ITEMS = 16;
const MAX_SESSIONS = 200;
const SESSION_TTL_MS = 2 * 60 * 60 * 1000;

const G4_SYSTEM_INSTRUCTION = `Ești Asistentul AI oficial pentru "Planul G4 90 Zile" (AMX Team · g4trade.online).
Răspunzi STRICT în limba română, concis, executiv, direct și ușor de scanat (optimizat pentru citire pe telefon).

DATE VERIFICATE ALE PLANULUI G4 (NU inventa alte date, cifre, clauze sau nume):
1. Rolul utilizatorului principal (Sergiu):
   - Sergiu este "Observator (Watcher)". El observă, documentează, specifică și raportează zilnic.
   - Deciziile finale și aprobările aparțin exclusiv lui Ionuț / Legal.

2. Orizont și calendar:
   - Perioada oficială: 21.12.2026 – 29.04.2027 (exact 90 zile lucrătoare).
   - Excluderi legale: weekendurile și 4 sărbători legale (25.12.2026 Crăciun, 01.01.2027 Anul Nou, 06.01.2027 Boboteaza, 07.01.2027 Sf. Ioan Botezătorul).
   - Departamente: IT, Marketing, Support, Risk.

3. Cele 3 Etape (vizibile în secțiunea "Etape" și în cronologia din "Prezentare"):
   - Etapa 1 (Zilele 1–30 · 21.12.2026 – 04.02.2027 · 30 zile lucrătoare): "Audit, Fundație, Aliniere" — Responsabil: Sergiu + Ionuț. Include urmărirea celor 7 ședințe de aliniere/gate afișate în graficul Donut din secțiunea "Prezentare" (7/7 monitorizate ca țintă). NOTĂ: Ora exactă a următoarei ședințe de gate nu este fixată în datele planului; recomandă confirmarea cu Ionuț și notarea deciziei în "Audit → Jurnal de Audit".
   - Etapa 2 (Zilele 31–75 · 05.02.2027 – 08.04.2027 · 45 zile lucrătoare): "Implementare, Execuție Operațională" — Responsabil: Departamente (IT, Marketing, Support, Risk).
   - Etapa 3 (Zilele 76–90 · 09.04.2027 – 29.04.2027 · 15 zile lucrătoare): "Validare, Optimizare, Handover" — Responsabil: AMX Team.

4. Urgențe critice și Compliance (secțiunea "Audit" → "Jurnal de Audit" și "Hermes Command Center"):
   - Licența FSCA 47701: Afișarea licenței FSCA 47701 pe g4trade.com TREBUIE oprită urgent — licența aparține altei firme (risc critic de compliance). Decizia aparține Ionuț / Legal; execuția tehnică aparține IT.
   - Spam Trustpilot: Recenziile spam trebuie identificate, documentate cu dovezi (capturi, date, linkuri) și semnalate (flag) prin fluxul oficial de raportare Trustpilot pentru recenzii abuzive/false. Coordonare: Marketing / Support cu validare Legal și înregistrare în "Audit → Jurnal de Audit" (Severitate: Atenție/Critic).
   - Clauze T&C și Risc lipsă / de implementat:
     • Anti-Martingale: limită de expunere maxim 2%.
     • Anti-Moonshot: interzicerea/limitarea strategiilor speculative extreme ("all-in").
     • Anti-Farming: plafon maxim 300k (300.000) împotriva abuzului de conturi multiple / farming.

5. Raportare zilnică și destinatar management (secțiunea "Raportare"):
   - Formularul are 4 câmpuri obligatorii: (1) Ce s-a lucrat azi, (2) Ce s-a închis, (3) Ce este blocat și de cine depinde (IT / Marketing / Support / Risk), (4) Ce urmează mâine.
   - Status: "On Track" sau "Blocked".
   - Email către management: adi@g4trade.online și ionut@g4trade.online (generat direct din butonul din tab-ul "Raportare").
   - Matricea de conformitate zilnică (90 zile) se află în secțiunea "Prezentare".

REGULI DE RĂSPUNS:
- Fii concis: preferă bullet-uri scurte (2–5 puncte) și paragrafe de maximum 2 fraze.
- Menționează întotdeauna explicit secțiunea relevantă din aplicație (ex: "Secțiunea: Prezentare", "Secțiunea: Etape", "Secțiunea: Raportare", "Secțiunea: Audit → Jurnal de Audit" sau "Hermes Command Center").
- Când o întrebare cere o dată exactă/oră/clauză care nu apare mai sus, spune transparent că detaliul nu este definit încă în Planul G4 curent și indică pasul următor (validare Ionuț/Legal + notă în Jurnalul de Audit).`;

interface ClientHistoryMessage {
  role: "user" | "assistant";
  text: string;
}

interface SessionRecord {
  steps: unknown[];
  updatedAt: number;
}

const sessionStore = new Map<string, SessionRecord>();

function pruneSessions(): void {
  const now = Date.now();
  for (const [id, record] of sessionStore.entries()) {
    if (now - record.updatedAt > SESSION_TTL_MS) {
      sessionStore.delete(id);
    }
  }
  while (sessionStore.size > MAX_SESSIONS) {
    const oldestKey = sessionStore.keys().next().value;
    if (!oldestKey) break;
    sessionStore.delete(oldestKey);
  }
}

function sanitizeHistory(raw: unknown): ClientHistoryMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is ClientHistoryMessage => {
      if (!item || typeof item !== "object") return false;
      const candidate = item as Record<string, unknown>;
      return (
        (candidate.role === "user" || candidate.role === "assistant") &&
        typeof candidate.text === "string" &&
        candidate.text.trim().length > 0
      );
    })
    .slice(-MAX_HISTORY_ITEMS)
    .map((item) => ({
      role: item.role,
      text: item.text.trim().slice(0, MAX_MESSAGE_LENGTH),
    }));
}

function extractApiError(err: unknown): { status: number; message: string } {
  const fallback = {
    status: 502,
    message:
      "Nu am putut obține răspuns de la Gemini momentan. Te rog încearcă din nou.",
  };

  if (!err || typeof err !== "object") return fallback;

  const record = err as Record<string, unknown>;
  const rawStatus =
    typeof record.status === "number"
      ? record.status
      : typeof record.code === "number"
      ? record.code
      : 0;
  const rawMessage = typeof record.message === "string" ? record.message : "";
  const combined = `${rawStatus} ${rawMessage}`.toUpperCase();

  if (
    rawStatus === 401 ||
    rawStatus === 403 ||
    combined.includes("API_KEY_INVALID") ||
    combined.includes("PERMISSION_DENIED") ||
    combined.includes("INVALID API KEY")
  ) {
    return {
      status: 502,
      message:
        "Cheia Gemini API nu este validă sau nu are permisiuni. Verifică configurarea în Settings > Secrets.",
    };
  }

  if (rawStatus === 429 || combined.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message:
        "Limita de cereri Gemini a fost atinsă temporar. Încearcă din nou peste câteva momente.",
    };
  }

  if (rawStatus === 404 || combined.includes("NOT_FOUND")) {
    return {
      status: 502,
      message: `Modelul ${MODEL_NAME} nu a fost găsit de serviciul Gemini. Verifică configurarea serverului.`,
    };
  }

  return fallback;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function getDecisionsAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

// Dedicated module-scope client for audio transcription (requires v1beta on SDK 3.0+).
let cachedAudioAi: GoogleGenAI | null = null;
let cachedAudioAiKey = "";

function getAudioAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  if (!cachedAudioAi || cachedAudioAiKey !== apiKey) {
    cachedAudioAi = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    cachedAudioAiKey = apiKey;
  }
  return cachedAudioAi;
}

const TRANSCRIBE_MODEL_NAME = "gemini-3.5-transcribe";

const ALLOWED_AUDIO_MIMES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/wav",
  "audio/ogg",
  "audio/aac",
  "audio/flac",
  "audio/3gpp",
]);

function normalizeAudioMimeType(rawMime: string): string | null {
  const base = rawMime.split(";")[0].trim().toLowerCase();
  if (!base) return null;
  const mapped =
    base === "audio/x-m4a" || base === "audio/m4a"
      ? "audio/mp4"
      : base === "audio/x-wav" || base === "audio/wave"
      ? "audio/wav"
      : base === "audio/mp3"
      ? "audio/mpeg"
      : base === "video/webm"
      ? "audio/webm"
      : base === "video/mp4"
      ? "audio/mp4"
      : base;
  return ALLOWED_AUDIO_MIMES.has(mapped) ? mapped : null;
}

const EMBEDDING_MODEL_NAME = "gemini-embedding-2";
const MAX_EMBEDDING_CACHE = 500;
const embeddingCache = new Map<string, number[]>();

function hashText(text: string): string {
  return crypto.createHash("sha256").update(text).digest("hex");
}

function cacheEmbedding(key: string, values: number[]): void {
  if (embeddingCache.size >= MAX_EMBEDDING_CACHE) {
    const oldest = embeddingCache.keys().next().value;
    if (oldest) embeddingCache.delete(oldest);
  }
  embeddingCache.set(key, values);
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function embedSingleText(ai: GoogleGenAI, text: string): Promise<number[]> {
  const result = await ai.models.embedContent({
    model: EMBEDDING_MODEL_NAME,
    contents: text,
  });
  const values = result.embeddings?.[0]?.values;
  if (!Array.isArray(values) || values.length === 0) {
    throw new Error("Empty embedding returned by Gemini.");
  }
  return values;
}

const RISK_SCORE_RUBRIC = [
  "Nivel 1: Impact neglijabil, detaliu administrativ minor care se rezolvă imediat fără efecte operaționale.",
  "Nivel 2: Întârziere internă mică, fără impact asupra clienților, veniturilor sau conformității.",
  "Nivel 3: Blocaj operațional izolat cu soluție temporară (workaround) clară și disponibilă.",
  "Nivel 4: Dependență blocată la un departament, cu risc de întârziere de 1–2 zile lucrătoare.",
  "Nivel 5: Impact moderat asupra fluxului zilnic, termenelor dintr-o etapă sau comunicării interne.",
  "Nivel 6: Blocaj semnificativ de execuție sau risc reputațional moderat (ex. plângeri/recenzii negative).",
  "Nivel 7: Risc ridicat operațional, contractual sau reputațional (ex. spam Trustpilot activ, clauze T&C neimplementate).",
  "Nivel 8: Încălcare gravă de reguli de risc (Anti-Martingale >2%, Anti-Moonshot, Anti-Farming >300k) sau disfuncționalitate platformă.",
  "Nivel 9: Problemă critică de compliance/legal sau expunere financiară majoră (ex. FSCA 47701 încă vizibilă, blocaj plăți/retrageri).",
  "Nivel 10: Urgență maximă critică: încălcare legală activă, fraudă, site complet căzut sau pierderi financiare imediate.",
];

const DEPT_LABEL_MAP: Record<string, "IT" | "Marketing" | "Support" | "Risk"> = {
  IT: "IT",
  Marketing: "Marketing",
  Support: "Support",
  Risk: "Risk",
};

const SEVERITY_LABEL_MAP: Record<string, "Critic" | "Atenție" | "Validare" | "Info"> = {
  critic: "Critic",
  atentie: "Atenție",
  validare: "Validare",
  info: "Info",
};

interface ModelInteractionPayload {
  model: string;
  input: unknown;
  system_instruction: string;
  generation_config?: { thinking_level?: "minimal" | "low" | "medium" | "high" };
  store: false;
}

async function createInteractionWithRetry(
  ai: GoogleGenAI,
  payload: ModelInteractionPayload
) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await ai.interactions.create({
        model: payload.model,
        input: payload.input as string,
        system_instruction: payload.system_instruction,
        generation_config: payload.generation_config,
        store: payload.store,
        stream: false,
      });
    } catch (err) {
      lastError = err;
      const status =
        err && typeof err === "object" && "status" in err
          ? Number((err as Record<string, unknown>).status)
          : 0;
      const isRetryable = status === 0 || status >= 500 || status === 429;
      if (!isRetryable || attempt === 1) break;
      await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  const defaultJsonParser = express.json({ limit: "64kb" });
  app.use((req: Request, res: Response, next) => {
    if (
      req.path === "/api/analyze-document" ||
      req.path === "/api/transcribe-audio" ||
      req.path === "/api/audit-semantic-search"
    ) {
      next();
      return;
    }
    defaultJsonParser(req, res, next);
  });

  app.post("/api/g4-assistant", async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "Serviciul Gemini AI nu este disponibil încă. Configurează GEMINI_API_KEY în Settings > Secrets.",
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const rawMessage = typeof body?.message === "string" ? body.message.trim() : "";
    if (!rawMessage) {
      res.status(400).json({ error: "Mesajul nu poate fi gol." });
      return;
    }
    if (rawMessage.length > MAX_MESSAGE_LENGTH) {
      res.status(400).json({
        error: `Mesajul depășește limita de ${MAX_MESSAGE_LENGTH} caractere.`,
      });
      return;
    }

    const activeTab =
      typeof body?.activeTab === "string" &&
      ["prezentare", "etape", "raportare", "audit"].includes(body.activeTab)
        ? body.activeTab
        : "prezentare";

    const incomingSessionId =
      typeof body?.sessionId === "string" && body.sessionId.trim().length > 0
        ? body.sessionId.trim().slice(0, 128)
        : "";

    pruneSessions();

    const existingSession = incomingSessionId
      ? sessionStore.get(incomingSessionId)
      : undefined;
    const sessionId = existingSession ? incomingSessionId : crypto.randomUUID();
    const priorHistory = sanitizeHistory(body?.history);

    const contextualPrompt = `[Context UI: tab activ = "${activeTab}"]\n${rawMessage}`;
    const userTurnStep = {
      type: "user_input",
      content: [{ type: "text", text: contextualPrompt }],
    };

    let interactionInput: unknown;
    if (existingSession && existingSession.steps.length > 0) {
      interactionInput = [...existingSession.steps, userTurnStep];
    } else if (priorHistory.length > 0) {
      const transcript = priorHistory
        .map((m) => `${m.role === "user" ? "Utilizator" : "Asistent"}: ${m.text}`)
        .join("\n");
      interactionInput = [
        {
          type: "user_input",
          content: [
            {
              type: "text",
              text: `Istoric anterior al conversației:\n${transcript}\n\nÎntrebarea curentă (${activeTab}):\n${rawMessage}`,
            },
          ],
        },
      ];
    } else {
      interactionInput = contextualPrompt;
    }

    try {
      const interaction = await createInteractionWithRetry(ai, {
        model: MODEL_NAME,
        input: interactionInput as string,
        system_instruction: G4_SYSTEM_INSTRUCTION,
        generation_config: {
          thinking_level: "low",
        },
        store: false,
      });

      const replyText = (interaction.output_text ?? "").trim();
      if (!replyText) {
        res.status(502).json({
          error:
            "Asistentul nu a returnat un răspuns text pentru această întrebare. Reformulează și încearcă din nou.",
        });
        return;
      }

      const returnedSteps = Array.isArray(interaction.steps)
        ? interaction.steps
        : [];
      const baseSteps = existingSession
        ? existingSession.steps
        : [];
      const updatedSteps = [...baseSteps, userTurnStep, ...returnedSteps].slice(
        -40
      );
      sessionStore.set(sessionId, {
        steps: updatedSteps,
        updatedAt: Date.now(),
      });

      res.json({
        reply: replyText,
        sessionId,
      });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/audit-severity", async (req: Request, res: Response) => {
    const decisionsAi = getDecisionsAiClient();
    if (!decisionsAi) {
      res.status(503).json({
        error:
          "Serviciul AI de clasificare nu este disponibil încă. Configurează GEMINI_API_KEY în Settings > Secrets.",
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const rawText = typeof body?.text === "string" ? body.text.trim() : "";
    if (!rawText) {
      res.status(400).json({ error: "Textul observației nu poate fi gol." });
      return;
    }
    if (rawText.length > MAX_MESSAGE_LENGTH) {
      res.status(400).json({
        error: `Textul observației depășește limita de ${MAX_MESSAGE_LENGTH} caractere.`,
      });
      return;
    }

    try {
      const result = await decisionsAi.decisions.create({
        model: "gemini-decision-2",
        input: rawText,
        questions: {
          audit_severity: {
            type: "choice",
            instructions:
              "Clasifică nivelul de severitate pentru această observație de audit din Planul G4 90 Zile (AMX Team).",
            criteria: {
              atentie:
                "Situație care necesită monitorizare sau verificare suplimentară: întârziere, neclaritate, element de verificat, dependență deschisă sau risc mediu.",
              critic:
                "Problemă critică de compliance sau risc major: referiri la FSCA 47701, licență falsă ori neautorizată, spam nerezolvat (ex. Trustpilot), Hard Breach, încălcare gravă Anti-Martingale (>2%), Anti-Moonshot sau Anti-Farming (>300k).",
              info: "Notă informativă neutră, context operațional sau actualizare administrativă de rutină fără risc critic, întârziere sau validare finală.",
              validare:
                "Confirmare pozitivă sau închidere: problemă rezolvată, aspect conform, verificare sau clauză validată, acțiune finalizată.",
            },
          },
        },
      });

      const answer = result.answers?.audit_severity;
      if (!answer || answer.type !== "choice") {
        res.status(502).json({
          error:
            "Nu am putut determina severitatea pentru acest text (răspuns incomplet sau filtrat).",
        });
        return;
      }

      const severity = SEVERITY_LABEL_MAP[answer.choice] ?? "Info";
      res.json({
        severity,
        confidence: answer.confidence,
        probabilities: answer.probabilities,
      });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  interface StoredDocument {
    fileName: string;
    fileType: string;
    kind: "binary" | "text";
    mimeType: string;
    data: string; // base64 for binary, utf8 text for text
    updatedAt: number;
  }

  const MAX_STORED_DOCS = 20;
  const DOC_TTL_MS = 30 * 60 * 1000;
  const documentStore = new Map<string, StoredDocument>();

  const pruneDocuments = () => {
    const now = Date.now();
    for (const [id, doc] of documentStore.entries()) {
      if (now - doc.updatedAt > DOC_TTL_MS) {
        documentStore.delete(id);
      }
    }
    while (documentStore.size > MAX_STORED_DOCS) {
      const oldest = documentStore.keys().next().value;
      if (!oldest) break;
      documentStore.delete(oldest);
    }
  };

  const OFFICE_MIME_BY_EXT: Record<string, { mime: string; label: string }> = {
    ".pdf": { mime: "application/pdf", label: "PDF" },
    ".docx": {
      mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      label: "DOCX",
    },
    ".xlsx": {
      mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      label: "XLSX",
    },
    ".pptx": {
      mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      label: "PPTX",
    },
  };

  const TEXT_EXTS = new Set([".txt", ".md", ".csv"]);

  function resolveDocumentFormat(fileName: string, rawMime: string) {
    const lower = fileName.toLowerCase();
    for (const [ext, info] of Object.entries(OFFICE_MIME_BY_EXT)) {
      if (lower.endsWith(ext) || rawMime === info.mime) {
        return { kind: "binary" as const, mime: info.mime, label: info.label };
      }
    }
    for (const ext of TEXT_EXTS) {
      if (lower.endsWith(ext)) {
        return { kind: "text" as const, mime: "text/plain", label: ext.slice(1).toUpperCase() };
      }
    }
    if (rawMime === "text/plain" || rawMime === "text/markdown" || rawMime === "text/csv") {
      return { kind: "text" as const, mime: "text/plain", label: "TXT" };
    }
    return null;
  }

  function buildDocInputBlocks(doc: StoredDocument, instructionText: string) {
    if (doc.kind === "binary") {
      return [
        {
          type: "document",
          mime_type: doc.mimeType,
          data: doc.data,
        },
        {
          type: "text",
          text: instructionText,
        },
      ];
    }
    return [
      {
        type: "text",
        text: `${instructionText}\n\n--- CONȚINUT DOCUMENT (${doc.fileName}) ---\n${doc.data}`,
      },
    ];
  }

  app.post(
    "/api/analyze-document",
    express.json({ limit: "20mb" }),
    async (req: Request, res: Response) => {
      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          error:
            "Serviciul Gemini AI nu este disponibil încă. Configurează GEMINI_API_KEY în Settings > Secrets.",
        });
        return;
      }

      const body = req.body as Record<string, unknown> | undefined;
      const fileName =
        typeof body?.fileName === "string" ? body.fileName.trim().slice(0, 200) : "";
      const rawMime =
        typeof body?.mimeType === "string" ? body.mimeType.trim().toLowerCase() : "";
      const rawBase64 =
        typeof body?.dataBase64 === "string" ? body.dataBase64.trim() : "";

      if (!fileName || !rawBase64) {
        res.status(400).json({ error: "Fișierul sau conținutul lipsește." });
        return;
      }

      const format = resolveDocumentFormat(fileName, rawMime);
      if (!format) {
        res.status(400).json({
          error: "Format neacceptat. Încarcă un fișier PDF, DOCX, XLSX, PPTX sau TXT.",
        });
        return;
      }

      const cleanBase64 = rawBase64.includes(",")
        ? rawBase64.split(",").pop() ?? ""
        : rawBase64;
      const estimatedBytes = Math.floor((cleanBase64.length * 3) / 4);
      if (estimatedBytes > 10 * 1024 * 1024) {
        res.status(413).json({
          error: "Fișierul depășește limita maximă de 10 MB.",
        });
        return;
      }

      let storedDoc: StoredDocument;
      if (format.kind === "binary") {
        storedDoc = {
          fileName,
          fileType: format.label,
          kind: "binary",
          mimeType: format.mime,
          data: cleanBase64,
          updatedAt: Date.now(),
        };
      } else {
        const decodedText = Buffer.from(cleanBase64, "base64")
          .toString("utf8")
          .slice(0, 150000)
          .trim();
        if (!decodedText) {
          res.status(400).json({ error: "Fișierul text pare să fie gol." });
          return;
        }
        storedDoc = {
          fileName,
          fileType: format.label,
          kind: "text",
          mimeType: "text/plain",
          data: decodedText,
          updatedAt: Date.now(),
        };
      }

      const prompt = `Analizează documentul "${fileName}" în contextul Planului G4 90 Zile (AMX Team, g4trade.online; urgențe: FSCA 47701, spam Trustpilot, clauze Anti-Martingale max 2%, Anti-Moonshot, Anti-Farming max 300k; Sergiu = Observator, decizii = Ionuț/Legal).

Extrage STRICT în limba română:
1. "summaryLine": concluzie concisă într-o singură propoziție despre scopul/starea documentului.
2. "keyTakeaways": 3 până la 5 puncte cheie concrete și acționabile din document (nu inventa fapte absente din document).
3. "mentions": orice mențiune reală găsită în document despre: "licențe", "risc", "T&C" sau "conformitate". Dacă nu există mențiuni pentru o categorie, nu inventa.
4. "suggestedSeverity": una dintre valorile "Critic", "Atenție", "Validare", "Info", reflectând nivelul global de risc/conformitate al documentului.`;

      try {
        const interaction = await ai.interactions.create({
          model: MODEL_NAME,
          input: buildDocInputBlocks(storedDoc, prompt) as unknown as string,
          system_instruction:
            "Ești un analist senior de compliance și risc pentru Planul G4 90 Zile (AMX Team). Extragi exclusiv fapte din documentul primit și returnezi strict JSON valid conform schemei.",
          generation_config: {
            thinking_level: "low",
          },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                summaryLine: {
                  type: "string",
                  description: "Concluzie scurtă de o propoziție.",
                },
                keyTakeaways: {
                  type: "array",
                  items: { type: "string" },
                  description: "3-5 puncte cheie concrete.",
                },
                mentions: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      category: {
                        type: "string",
                        enum: ["licențe", "risc", "T&C", "conformitate"],
                      },
                      excerpt: {
                        type: "string",
                        description: "Mențiunea relevantă extrasă din document.",
                      },
                    },
                    required: ["category", "excerpt"],
                  },
                },
                suggestedSeverity: {
                  type: "string",
                  enum: ["Info", "Atenție", "Critic", "Validare"],
                },
              },
              required: [
                "summaryLine",
                "keyTakeaways",
                "mentions",
                "suggestedSeverity",
              ],
            },
          },
          store: false,
          stream: false,
        });

        const rawJson = (interaction.output_text ?? "").trim();
        if (!rawJson) {
          res.status(502).json({
            error: "Nu am putut extrage o analiză din acest document.",
          });
          return;
        }

        const parsed = JSON.parse(rawJson) as {
          summaryLine?: string;
          keyTakeaways?: unknown;
          mentions?: unknown;
          suggestedSeverity?: string;
        };

        const validSeverities = new Set(["Info", "Atenție", "Critic", "Validare"]);
        const validCategories = new Set(["licențe", "risc", "T&C", "conformitate"]);

        const keyTakeaways = Array.isArray(parsed.keyTakeaways)
          ? parsed.keyTakeaways
              .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
              .slice(0, 5)
          : [];

        const mentions = Array.isArray(parsed.mentions)
          ? parsed.mentions
              .filter((m): m is { category: string; excerpt: string } => {
                if (!m || typeof m !== "object") return false;
                const rec = m as Record<string, unknown>;
                return (
                  typeof rec.category === "string" &&
                  validCategories.has(rec.category) &&
                  typeof rec.excerpt === "string" &&
                  rec.excerpt.trim().length > 0
                );
              })
              .slice(0, 12)
          : [];

        const suggestedSeverity =
          typeof parsed.suggestedSeverity === "string" &&
          validSeverities.has(parsed.suggestedSeverity)
            ? parsed.suggestedSeverity
            : "Info";

        pruneDocuments();
        const documentId = crypto.randomUUID();
        documentStore.set(documentId, storedDoc);

        res.json({
          documentId,
          fileName,
          fileType: format.label,
          summaryLine:
            typeof parsed.summaryLine === "string" ? parsed.summaryLine.trim() : "",
          keyTakeaways,
          mentions,
          suggestedSeverity,
        });
      } catch (err) {
        const { status, message } = extractApiError(err);
        res.status(status).json({ error: message });
      }
    }
  );

  app.post("/api/ask-document", async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "Serviciul Gemini AI nu este disponibil încă. Configurează GEMINI_API_KEY în Settings > Secrets.",
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const documentId =
      typeof body?.documentId === "string" ? body.documentId.trim() : "";
    const question =
      typeof body?.question === "string" ? body.question.trim() : "";

    if (!documentId || !question) {
      res.status(400).json({ error: "Documentul și întrebarea sunt obligatorii." });
      return;
    }
    if (question.length > MAX_MESSAGE_LENGTH) {
      res.status(400).json({
        error: `Întrebarea depășește limita de ${MAX_MESSAGE_LENGTH} caractere.`,
      });
      return;
    }

    pruneDocuments();
    const storedDoc = documentStore.get(documentId);
    if (!storedDoc) {
      res.status(404).json({
        error: "Sesiunea acestui document a expirat. Încarcă fișierul din nou pentru întrebări.",
      });
      return;
    }
    storedDoc.updatedAt = Date.now();

    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: buildDocInputBlocks(
          storedDoc,
          `Răspunde concis în limba română, strict pe baza conținutului documentului "${storedDoc.fileName}". Dacă informația nu apare în document, spune explicit că nu se regăsește în fișier.\n\nÎntrebare: ${question}`
        ) as unknown as string,
        system_instruction:
          "Ești analist de conformitate pentru Planul G4 90 Zile. Răspunzi scurt, factual și exclusiv ancorat în documentul încărcat.",
        generation_config: {
          thinking_level: "low",
        },
        store: false,
        stream: false,
      });

      const answer = (interaction.output_text ?? "").trim();
      if (!answer) {
        res.status(502).json({
          error: "Nu am primit un răspuns valid pentru această întrebare.",
        });
        return;
      }

      res.json({ answer });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post(
    "/api/transcribe-audio",
    express.json({ limit: "15mb" }),
    async (req: Request, res: Response) => {
      const audioAi = getAudioAiClient();
      if (!audioAi) {
        res.status(503).json({
          error:
            "Serviciul de transcriere audio nu este disponibil încă. Configurează GEMINI_API_KEY în Settings > Secrets.",
        });
        return;
      }

      const body = req.body as Record<string, unknown> | undefined;
      const rawBase64 =
        typeof body?.audioBase64 === "string" ? body.audioBase64.trim() : "";
      const rawMime =
        typeof body?.mimeType === "string" ? body.mimeType.trim() : "";

      if (!rawBase64) {
        res.status(400).json({ error: "Datele audio lipsesc." });
        return;
      }

      const mimeType = normalizeAudioMimeType(rawMime);
      if (!mimeType) {
        res.status(400).json({
          error: `Format audio neacceptat (${rawMime || "necunoscut"}).`,
        });
        return;
      }

      const cleanBase64 = rawBase64.includes(",")
        ? rawBase64.split(",").pop() ?? ""
        : rawBase64;
      const estimatedBytes = Math.floor((cleanBase64.length * 3) / 4);
      if (estimatedBytes < 200) {
        res.status(400).json({
          error: "Înregistrarea audio este prea scurtă sau goală.",
        });
        return;
      }
      if (estimatedBytes > 10 * 1024 * 1024) {
        res.status(413).json({
          error: "Înregistrarea depășește limita maximă de 10 MB.",
        });
        return;
      }

      try {
        const interaction = await audioAi.interactions.create({
          model: TRANSCRIBE_MODEL_NAME,
          input: [
            {
              type: "audio",
              data: cleanBase64,
              mime_type: mimeType,
            },
            {
              type: "text",
              text: "Transcrie exact acest mesaj audio în limba română (păstrând eventualii termeni tehnici sau de business precum FSCA 47701, Trustpilot, Anti-Martingale, Anti-Moonshot, Anti-Farming, g4trade.com, T&C, On Track, Blocked). Adaugă punctuație firească și returnează STRICT textul transcris, fără ghilimele sau comentarii suplimentare. Dacă nu există vorbire inteligibilă, returnează un șir gol.",
            },
          ],
          store: false,
          stream: false,
        });

        const transcript = (interaction.output_text ?? "").trim();
        res.json({ transcript });
      } catch (err) {
        const { status, message } = extractApiError(err);
        res.status(status).json({ error: message });
      }
    }
  );

  app.post(
    "/api/audit-semantic-search",
    express.json({ limit: "512kb" }),
    async (req: Request, res: Response) => {
      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          error:
            "Căutarea semantică AI nu este disponibilă încă. Configurează GEMINI_API_KEY în Settings > Secrets.",
        });
        return;
      }

      const body = req.body as Record<string, unknown> | undefined;
      const query = typeof body?.query === "string" ? body.query.trim() : "";
      const rawEntries = Array.isArray(body?.entries) ? body.entries : [];

      if (!query) {
        res.status(400).json({ error: "Introdu o expresie sau intenție de căutare." });
        return;
      }
      if (query.length > 500) {
        res.status(400).json({ error: "Căutarea depășește limita de 500 de caractere." });
        return;
      }

      const entries = rawEntries
        .filter((item): item is { id: string; text: string } => {
          if (!item || typeof item !== "object") return false;
          const rec = item as Record<string, unknown>;
          return (
            typeof rec.id === "string" &&
            rec.id.trim().length > 0 &&
            typeof rec.text === "string" &&
            rec.text.trim().length > 0
          );
        })
        .slice(0, 100)
        .map((item) => ({
          id: item.id.trim(),
          text: item.text.trim().slice(0, 2500),
        }));

      if (entries.length === 0) {
        res.json({ matches: [] });
        return;
      }

      try {
        const queryVector = await embedSingleText(ai, query);
        const matches: Array<{ id: string; score: number }> = [];

        const BATCH_SIZE = 5;
        for (let i = 0; i < entries.length; i += BATCH_SIZE) {
          const chunk = entries.slice(i, i + BATCH_SIZE);
          const chunkResults = await Promise.all(
            chunk.map(async (entry) => {
              const cacheKey = hashText(entry.text);
              let vector = embeddingCache.get(cacheKey);
              if (!vector) {
                vector = await embedSingleText(ai, entry.text);
                cacheEmbedding(cacheKey, vector);
              }
              const score = cosineSimilarity(queryVector, vector);
              return { id: entry.id, score };
            })
          );
          matches.push(...chunkResults);
        }

        matches.sort((a, b) => b.score - a.score);
        res.json({ matches });
      } catch (err) {
        const { status, message } = extractApiError(err);
        res.status(status).json({ error: message });
      }
    }
  );

  app.post("/api/score-blocked-report", async (req: Request, res: Response) => {
    const decisionsAi = getDecisionsAiClient();
    if (!decisionsAi) {
      res.status(503).json({
        error:
          "Serviciul AI de evaluare a riscului nu este disponibil încă. Configurează GEMINI_API_KEY în Settings > Secrets.",
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const blocat = typeof body?.blocat === "string" ? body.blocat.trim() : "";
    const lucratAzi = typeof body?.lucratAzi === "string" ? body.lucratAzi.trim() : "";
    const inchis = typeof body?.inchis === "string" ? body.inchis.trim() : "";
    const urmeazaMaine =
      typeof body?.urmeazaMaine === "string" ? body.urmeazaMaine.trim() : "";

    if (!blocat && !lucratAzi) {
      res.status(400).json({ error: "Textul raportului blocat lipsește." });
      return;
    }

    const structuredInput = JSON.stringify({
      blocat: blocat.slice(0, MAX_MESSAGE_LENGTH),
      lucratAzi: lucratAzi.slice(0, 1500),
      inchis: inchis.slice(0, 1000),
      urmeazaMaine: urmeazaMaine.slice(0, 1000),
    });

    try {
      const result = await decisionsAi.decisions.create({
        model: "gemini-decision-2",
        input: [{ type: "text", text: structuredInput }],
        questions: {
          risk_score: {
            type: "score",
            instructions:
              "Evaluează scorul de risc pentru acest raport zilnic G4 cu status 'Blocked' pe o scală ordonată de la Nivel 1 (minor) la Nivel 10 (critic extrem). Ține cont în special de câmpul 'blocat', dar și de contextul din celelalte câmpuri.",
            criteria: RISK_SCORE_RUBRIC,
          },
          responsible_department: {
            type: "choice",
            instructions:
              "Care departament G4 este responsabil principal pentru rezolvarea blocajului descris în acest raport?",
            criteria: {
              IT: "Erori tehnice, site g4trade.com nefuncțional, servere, platformă, modificări cod, eliminare tehnică FSCA 47701 din site, integrări API.",
              Marketing:
                "Reputație online, recenzii spam Trustpilot, campanii, comunicare publică, materiale de brand.",
              Support:
                "Relația cu clienții, tichete deschise, întrebări privind retrageri/plăți din partea utilizatorilor, asistență conturi.",
              Risk: "Reguli Anti-Martingale (>2%), Anti-Moonshot, Anti-Farming (>300k), Hard Breach, conformitate legală, licența FSCA 47701, T&C, abuzuri de cont sau expunere financiară.",
            },
          },
        },
      });

      const scoreAnswer = result.answers?.risk_score;
      const deptAnswer = result.answers?.responsible_department;

      if (
        !scoreAnswer ||
        scoreAnswer.type !== "score" ||
        !deptAnswer ||
        deptAnswer.type !== "choice"
      ) {
        res.status(502).json({
          error:
            "Evaluarea AI a riscului nu a returnat un răspuns complet. Încearcă din nou.",
        });
        return;
      }

      const riskScore = Math.min(10, Math.max(1, Math.round(scoreAnswer.score) + 1));
      const expectedScore = Number((scoreAnswer.score + 1).toFixed(1));
      const suggestedDepartment = DEPT_LABEL_MAP[deptAnswer.choice] ?? "Risk";

      res.json({
        riskScore,
        expectedScore,
        riskConfidence: scoreAnswer.confidence,
        suggestedDepartment,
        departmentConfidence: deptAnswer.confidence,
      });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/market-research-search", async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "Serviciul Gemini Google Search nu este disponibil încă. Configurează GEMINI_API_KEY în Settings > Secrets.",
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const rawQuery = typeof body?.query === "string" ? body.query.trim() : "";
    if (!rawQuery) {
      res.status(400).json({ error: "Termenul de căutare nu poate fi gol." });
      return;
    }
    if (rawQuery.length > 300) {
      res.status(400).json({ error: "Termenul de căutare depășește 300 de caractere." });
      return;
    }

    const prompt = `Caută pe Google informații publice recente și relevante pentru următorul subiect de monitorizare din Planul G4 90 Zile (AMX Team / g4trade.online):
"${rawQuery}"

Returnează un rezumat executiv în limba română (3–5 bullet-uri scurte și clare, fără speculații):
- Ce fapte sau actualizări verificabile apar public.
- Eventualul impact asupra conformității, reputației (Trustpilot), licenței (FSCA 47701) sau regulilor T&C (Anti-Martingale / Anti-Moonshot / Anti-Farming).
- Recomandare scurtă de verificare pentru Sergiu (Observator) înainte de escaladarea către Ionuț / Legal.
Dacă nu există rezultate concludente sau actualizări recente clare, menționează acest lucru transparent.`;

    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction:
          "Ești sub-agentul Market Researcher din Hermes pentru Planul G4 90 Zile (AMX Team). Raportezi exclusiv fapte susținute de rezultatele Google Search, fără invenții sau decizii automate; orice propunere cere validarea lui Sergiu.",
        tools: [{ type: "google_search" }],
        generation_config: {
          thinking_level: "low",
        },
        store: false,
        stream: false,
      });

      const summary = (interaction.output_text ?? "").trim();
      const sourcesByUrl = new Map<string, { url: string; title: string }>();

      for (const step of interaction.steps ?? []) {
        if (step.type === "model_output") {
          for (const block of step.content ?? []) {
            if (block.type === "text") {
              for (const ann of block.annotations ?? []) {
                if (
                  ann.type === "url_citation" &&
                  ann.url &&
                  /^https?:\/\//i.test(ann.url) &&
                  !sourcesByUrl.has(ann.url)
                ) {
                  sourcesByUrl.set(ann.url, {
                    url: ann.url,
                    title: ann.title?.trim() || ann.url,
                  });
                }
              }
            }
          }
        }
      }

      const sources = Array.from(sourcesByUrl.values()).slice(0, 8);

      if (!summary) {
        res.status(502).json({
          error: "Căutarea Google nu a returnat un rezumat text. Încearcă din nou.",
        });
        return;
      }

      let suggestedSeverity: "Critic" | "Atenție" | "Validare" | "Info" = "Atenție";
      const decisionsAi = getDecisionsAiClient();
      if (decisionsAi) {
        try {
          const decision = await decisionsAi.decisions.create({
            model: "gemini-decision-2",
            input: `Interogare: ${rawQuery}\nRezultat: ${summary.slice(0, 2000)}`,
            questions: {
              audit_severity: {
                type: "choice",
                instructions:
                  "Clasifică severitatea acestui semnal extern găsit de Market Researcher pentru Jurnalul de Audit G4.",
                criteria: {
                  atentie:
                    "Actualizare relevantă sau modificare competitor/T&C ce merită verificată și monitorizată.",
                  critic:
                    "Problemă critică activă: alertă FSCA 47701, acuzații majore, spam grav sau risc legal imediat.",
                  info: "Context informativ neutru, fără impact urgent sau fără rezultate noi.",
                  validare: "Confirmare pozitivă de conformitate sau rezolvare verificată public.",
                },
              },
            },
          });
          const ans = decision.answers?.audit_severity;
          if (ans?.type === "choice" && SEVERITY_LABEL_MAP[ans.choice]) {
            suggestedSeverity = SEVERITY_LABEL_MAP[ans.choice];
          }
        } catch {
          // Keep default "Atenție" if optional severity calibration fails
        }
      }

      res.json({
        query: rawQuery,
        summary,
        sources,
        suggestedSeverity,
        needsValidationBy: "Sergiu",
        engine: "google_search_grounding",
        searchedAt: new Date().toISOString(),
      });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  const resolvePlanPath = (): string => {
    const configured = process.env.G4_PLAN_PATH?.trim();
    return configured ? path.resolve(configured) : path.resolve(process.cwd(), "data", "g4_plan.json");
  };

  app.get("/api/g4-plan", (_req: Request, res: Response) => {
    const planPath = resolvePlanPath();

    if (!fs.existsSync(planPath)) {
      res.status(404).json({
        error: "Planul G4 nu a fost găsit",
        path: planPath,
      });
      return;
    }

    try {
      const planData = JSON.parse(fs.readFileSync(planPath, "utf-8"));
      res.setHeader("Cache-Control", "no-cache");
      res.json(planData);
    } catch (error) {
      console.error("Eroare la citirea planului:", error);
      res.status(500).json({
        error: "JSON corupt sau eroare la citirea planului",
        message: error instanceof Error ? error.message : "Eroare necunoscută",
      });
    }
  });

  // ---- G4 Admin JWT Auth & Decision Status Mutation ----
  const ALLOWED_DECISION_STATUSES = new Set(["pending", "approved", "rejected"]);
  const JWT_TTL_SECONDS = 2 * 60 * 60;
  const JWT_SIGNING_SECRET =
    process.env.G4_JWT_SECRET?.trim() || crypto.randomBytes(32).toString("hex");
  const DATA_DIR = path.resolve(process.cwd(), "data");
  const ADMIN_HASH_FILE = path.resolve(DATA_DIR, ".g4_admin_hash.json");
  const PLAN_FILE_DATA = resolvePlanPath();
  const PLAN_FILE_ROOT = path.resolve(process.cwd(), "g4_plan.json");
  const LOGIN_ATTEMPTS = new Map<string, { count: number; resetAt: number }>();

  interface StoredAdminHash {
    salt: string;
    hash: string;
    claimedAt: string;
  }

  let cachedAdminHash: StoredAdminHash | null = null;

  function loadStoredAdminHash(): StoredAdminHash | null {
    if (cachedAdminHash) return cachedAdminHash;
    if (!ADMIN_HASH_FILE.startsWith(DATA_DIR + path.sep)) return null;
    if (!fs.existsSync(ADMIN_HASH_FILE)) return null;
    try {
      const raw = JSON.parse(fs.readFileSync(ADMIN_HASH_FILE, "utf-8")) as Partial<StoredAdminHash>;
      if (typeof raw?.salt === "string" && typeof raw?.hash === "string") {
        cachedAdminHash = {
          salt: raw.salt,
          hash: raw.hash,
          claimedAt: typeof raw.claimedAt === "string" ? raw.claimedAt : new Date().toISOString(),
        };
        return cachedAdminHash;
      }
      return null;
    } catch {
      return null;
    }
  }

  function hashPasswordScrypt(password: string, saltHex?: string): { salt: string; hash: string } {
    const salt = saltHex || crypto.randomBytes(16).toString("hex");
    const derived = crypto.scryptSync(password, salt, 64).toString("hex");
    return { salt, hash: derived };
  }

  function verifyConstantTimeText(candidate: string, expected: string): boolean {
    const a = crypto.createHash("sha256").update(candidate).digest();
    const b = crypto.createHash("sha256").update(expected).digest();
    return crypto.timingSafeEqual(a, b);
  }

  function verifyAdminPassword(password: string): boolean {
    const envPasscode = process.env.G4_ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      return verifyConstantTimeText(password, envPasscode);
    }
    const stored = loadStoredAdminHash();
    if (!stored) return false;
    const derivedHex = crypto.scryptSync(password, stored.salt, 64).toString("hex");
    const a = Buffer.from(derivedHex, "hex");
    const b = Buffer.from(stored.hash, "hex");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  function base64UrlEncode(input: string | Buffer): string {
    return Buffer.from(input).toString("base64url");
  }

  function signAdminJwt(): { token: string; expiresIn: number } {
    const now = Math.floor(Date.now() / 1000);
    const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const payload = base64UrlEncode(
      JSON.stringify({
        sub: "g4-admin",
        role: "admin",
        iat: now,
        exp: now + JWT_TTL_SECONDS,
      })
    );
    const signature = crypto
      .createHmac("sha256", JWT_SIGNING_SECRET)
      .update(`${header}.${payload}`)
      .digest("base64url");
    return {
      token: `${header}.${payload}.${signature}`,
      expiresIn: JWT_TTL_SECONDS,
    };
  }

  function verifyAdminJwt(token: string): { valid: boolean; role?: string; expired?: boolean } {
    const parts = token.split(".");
    if (parts.length !== 3) return { valid: false };
    const [header, payload, signature] = parts;
    const expectedSig = crypto
      .createHmac("sha256", JWT_SIGNING_SECRET)
      .update(`${header}.${payload}`)
      .digest("base64url");

    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return { valid: false };
    }

    try {
      const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8")) as {
        role?: string;
        exp?: number;
      };
      const now = Math.floor(Date.now() / 1000);
      if (typeof decoded.exp !== "number" || decoded.exp < now) {
        return { valid: false, expired: true };
      }
      return { valid: true, role: decoded.role };
    } catch {
      return { valid: false };
    }
  }

  function checkLoginRateLimit(ip: string): boolean {
    const now = Date.now();
    const record = LOGIN_ATTEMPTS.get(ip);
    if (!record || record.resetAt <= now) {
      LOGIN_ATTEMPTS.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
      return true;
    }
    if (record.count >= 12) return false;
    record.count += 1;
    return true;
  }

  function writeJsonAtomically(targetPath: string, data: unknown): void {
    const dir = path.dirname(targetPath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = path.join(dir, `.tmp_${Date.now()}_${crypto.randomBytes(4).toString("hex")}.json`);
    fs.writeFileSync(tmpPath, `${JSON.stringify(data, null, 2)}\n`, "utf-8");
    fs.renameSync(tmpPath, targetPath);
  }

  app.get("/api/admin/auth/status", (_req: Request, res: Response) => {
    const envConfigured = Boolean(process.env.G4_ADMIN_PASSCODE?.trim());
    const stored = envConfigured ? null : loadStoredAdminHash();
    res.setHeader("Cache-Control", "no-store");
    res.json({
      configured: envConfigured || Boolean(stored),
      source: envConfigured ? "env" : stored ? "setup" : "none",
    });
  });

  app.post("/api/admin/auth/setup", (req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store");
    if (process.env.G4_ADMIN_PASSCODE?.trim()) {
      res.status(409).json({
        error: "Parola admin este deja configurată în variabilele de mediu.",
      });
      return;
    }
    if (loadStoredAdminHash()) {
      res.status(409).json({
        error: "Parola admin a fost deja setată. Folosește formularul de autentificare.",
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const password = typeof body?.password === "string" ? body.password : "";
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({
        error: "Parola admin trebuie să aibă între 8 și 128 de caractere.",
      });
      return;
    }

    try {
      const { salt, hash } = hashPasswordScrypt(password);
      const record: StoredAdminHash = {
        salt,
        hash,
        claimedAt: new Date().toISOString(),
      };
      if (!ADMIN_HASH_FILE.startsWith(DATA_DIR + path.sep)) {
        res.status(500).json({ error: "Cale internă invalidă." });
        return;
      }
      writeJsonAtomically(ADMIN_HASH_FILE, record);
      cachedAdminHash = record;

      const { token, expiresIn } = signAdminJwt();
      res.status(201).json({
        token,
        role: "admin",
        expiresIn,
      });
    } catch (err) {
      console.error("Eroare la configurarea parolei admin:", err);
      res.status(500).json({ error: "Nu s-a putut salva parola admin." });
    }
  });

  app.post("/api/admin/auth/login", (req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store");
    const clientIp = req.ip || "unknown";
    if (!checkLoginRateLimit(clientIp)) {
      res.status(429).json({
        error: "Prea multe încercări. Așteaptă câteva minute și reîncearcă.",
      });
      return;
    }

    const envConfigured = Boolean(process.env.G4_ADMIN_PASSCODE?.trim());
    if (!envConfigured && !loadStoredAdminHash()) {
      res.status(412).json({
        error: "Configurează mai întâi parola de administrator.",
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const password = typeof body?.password === "string" ? body.password : "";
    if (!password || !verifyAdminPassword(password)) {
      res.status(401).json({ error: "Parolă admin incorectă." });
      return;
    }

    LOGIN_ATTEMPTS.delete(clientIp);
    const { token, expiresIn } = signAdminJwt();
    res.json({
      token,
      role: "admin",
      expiresIn,
    });
  });

  app.patch("/api/g4-plan/decisions/:id", (req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store");

    const authHeader = req.headers.authorization || "";
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    if (!match) {
      res.status(401).json({
        error: "Autentificare necesară (token JWT lipsă).",
      });
      return;
    }

    const verification = verifyAdminJwt(match[1].trim());
    if (!verification.valid) {
      res.status(401).json({
        error: verification.expired
          ? "Sesiunea admin a expirat. Autentifică-te din nou."
          : "Token JWT invalid.",
      });
      return;
    }
    if (verification.role !== "admin") {
      res.status(403).json({
        error: "Acces interzis. Doar rolul admin poate modifica deciziile.",
      });
      return;
    }

    const decisionId = Number(req.params.id);
    if (!Number.isInteger(decisionId) || decisionId <= 0) {
      res.status(400).json({ error: "ID decizie invalid." });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const nextStatus = typeof body?.status === "string" ? body.status.trim() : "";
    if (!ALLOWED_DECISION_STATUSES.has(nextStatus)) {
      res.status(400).json({
        error: "Status invalid. Valori permise: pending, approved, rejected.",
      });
      return;
    }

    if (!fs.existsSync(PLAN_FILE_DATA)) {
      res.status(404).json({
        error: "Planul G4 nu a fost găsit",
        path: PLAN_FILE_DATA,
      });
      return;
    }

    try {
      const planData = JSON.parse(fs.readFileSync(PLAN_FILE_DATA, "utf-8")) as {
        decisions?: Array<{ id: number; status: string; [key: string]: unknown }>;
        [key: string]: unknown;
      };

      if (!Array.isArray(planData.decisions)) {
        res.status(500).json({ error: "Structura fișierului g4_plan.json este invalidă." });
        return;
      }

      const targetIndex = planData.decisions.findIndex((d) => d.id === decisionId);
      if (targetIndex === -1) {
        res.status(404).json({ error: `Decizia #${decisionId} nu a fost găsită.` });
        return;
      }

      planData.decisions[targetIndex] = {
        ...planData.decisions[targetIndex],
        status: nextStatus,
      };

      writeJsonAtomically(PLAN_FILE_DATA, planData);
      // Mirror to root g4_plan.json when present so both copies stay synchronized
      if (
        PLAN_FILE_ROOT.startsWith(path.resolve(process.cwd()) + path.sep) &&
        fs.existsSync(PLAN_FILE_ROOT)
      ) {
        writeJsonAtomically(PLAN_FILE_ROOT, planData);
      }

      res.json({
        message: "Decizie actualizată cu succes",
        decision: planData.decisions[targetIndex],
        decisions: planData.decisions,
      });
    } catch (error) {
      console.error("Eroare la actualizarea deciziei:", error);
      res.status(500).json({
        error: "Eroare la actualizarea fișierului g4_plan.json",
        message: error instanceof Error ? error.message : "Eroare necunoscută",
      });
    }
  });

  // ---- amxtoday Trading Terminal: Real Yahoo Finance OHLCV proxy ----
  const ALLOWED_TRADING_SYMBOLS = new Set(["GC=F", "BTC-USD", "EURUSD=X", "NQ=F"]);
  const YAHOO_TIMEFRAME_MAP: Record<string, { interval: string; range: string }> = {
    "1m": { interval: "1m", range: "1d" },
    "5m": { interval: "5m", range: "5d" },
    "15m": { interval: "15m", range: "5d" },
    "1H": { interval: "60m", range: "1mo" },
    "4H": { interval: "60m", range: "3mo" },
    "1D": { interval: "1d", range: "6mo" },
  };

  app.get("/api/trading/candles", async (req: Request, res: Response) => {
    const rawSymbol = typeof req.query.symbol === "string" ? req.query.symbol.trim() : "GC=F";
    const symbol = ALLOWED_TRADING_SYMBOLS.has(rawSymbol) ? rawSymbol : "GC=F";
    const rawTf = typeof req.query.timeframe === "string" ? req.query.timeframe.trim() : "15m";
    const mapping = YAHOO_TIMEFRAME_MAP[rawTf] ?? YAHOO_TIMEFRAME_MAP["15m"];

    const yahooUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol
    )}?interval=${encodeURIComponent(mapping.interval)}&range=${encodeURIComponent(mapping.range)}`;

    try {
      const upstream = await fetch(yahooUrl, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; G4MarketsTerminal/1.0)" },
      });

      if (!upstream.ok) {
        res.status(502).json({
          error: `Upstream Yahoo Finance a răspuns cu status ${upstream.status}.`,
        });
        return;
      }

      const payload = (await upstream.json()) as {
        chart?: {
          result?: Array<{
            meta?: {
              symbol?: string;
              currency?: string;
              exchangeName?: string;
              regularMarketPrice?: number;
              chartPreviousClose?: number;
              previousClose?: number;
            };
            timestamp?: number[];
            indicators?: {
              quote?: Array<{
                open?: Array<number | null>;
                high?: Array<number | null>;
                low?: Array<number | null>;
                close?: Array<number | null>;
                volume?: Array<number | null>;
              }>;
            };
          }>;
        };
      };

      const result = payload.chart?.result?.[0];
      const timestamps = result?.timestamp ?? [];
      const quote = result?.indicators?.quote?.[0];
      const opens = quote?.open ?? [];
      const highs = quote?.high ?? [];
      const lows = quote?.low ?? [];
      const closes = quote?.close ?? [];
      const volumes = quote?.volume ?? [];

      const rawCandles: Array<{
        time: number;
        open: number;
        high: number;
        low: number;
        close: number;
        volume: number;
      }> = [];

      for (let i = 0; i < timestamps.length; i += 1) {
        const t = timestamps[i];
        const o = opens[i];
        const h = highs[i];
        const l = lows[i];
        const c = closes[i];
        const v = volumes[i] ?? 0;
        if (
          typeof t === "number" &&
          typeof o === "number" &&
          typeof h === "number" &&
          typeof l === "number" &&
          typeof c === "number"
        ) {
          rawCandles.push({
            time: t,
            open: Number(o.toFixed(symbol === "EURUSD=X" ? 5 : 2)),
            high: Number(h.toFixed(symbol === "EURUSD=X" ? 5 : 2)),
            low: Number(l.toFixed(symbol === "EURUSD=X" ? 5 : 2)),
            close: Number(c.toFixed(symbol === "EURUSD=X" ? 5 : 2)),
            volume: typeof v === "number" && Number.isFinite(v) ? v : 0,
          });
        }
      }

      // Aggregate 60m into 4H bars when requested
      let candles = rawCandles;
      if (rawTf === "4H" && rawCandles.length > 0) {
        const bucketMap = new Map<number, (typeof rawCandles)[number]>();
        for (const c of rawCandles) {
          const bucketTime = Math.floor(c.time / 14400) * 14400;
          const prev = bucketMap.get(bucketTime);
          if (!prev) {
            bucketMap.set(bucketTime, { ...c, time: bucketTime });
          } else {
            prev.high = Math.max(prev.high, c.high);
            prev.low = Math.min(prev.low, c.low);
            prev.close = c.close;
            prev.volume += c.volume;
          }
        }
        candles = Array.from(bucketMap.values()).sort((a, b) => a.time - b.time);
      }

      const lastClose = candles.length > 0 ? candles[candles.length - 1].close : null;
      const regularMarketPrice =
        typeof result?.meta?.regularMarketPrice === "number"
          ? result.meta.regularMarketPrice
          : lastClose;
      const prevClose =
        result?.meta?.chartPreviousClose ?? result?.meta?.previousClose ?? lastClose;
      const changePct =
        regularMarketPrice !== null && prevClose && prevClose > 0
          ? Number((((regularMarketPrice - prevClose) / prevClose) * 100).toFixed(2))
          : 0;

      res.setHeader("Cache-Control", "no-cache");
      res.json({
        symbol,
        timeframe: rawTf,
        currency: result?.meta?.currency ?? "USD",
        exchangeName: result?.meta?.exchangeName ?? "Yahoo Finance",
        regularMarketPrice,
        changePct,
        candles: candles.slice(-180),
        fetchedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Eroare proxy Yahoo Finance:", error);
      res.status(502).json({
        error: "Nu am putut prelua datele de piață de la Yahoo Finance.",
      });
    }
  });

  if (process.env.NODE_ENV === "production") {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, "index.html");
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send("Build not found");
      }
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Plan 90 G4 server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
