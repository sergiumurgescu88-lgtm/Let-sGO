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
  app.use(express.json({ limit: "64kb" }));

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
