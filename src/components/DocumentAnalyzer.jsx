import { useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  CheckCircle2,
  FileSearch,
  FileText,
  Loader2,
  Scale,
  Send,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

const ACCEPTED_EXTENSIONS = ['.pdf', '.docx', '.xlsx', '.pptx', '.txt', '.md', '.csv'];
const ACCEPTED_MIMES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/markdown',
  'text/csv',
];

const SPRING_TRANSITION = {
  type: 'spring',
  stiffness: 360,
  damping: 30,
  mass: 0.85,
};

function getCategoryStyle(category) {
  switch (category) {
    case 'risc':
      return {
        label: 'Risc',
        badge:
          'border-rose-500/30 bg-rose-500/12 text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300',
        Icon: ShieldAlert,
      };
    case 'licențe':
      return {
        label: 'Licențe',
        badge:
          'border-amber-400/40 bg-amber-400/15 text-amber-800 dark:border-amber-400/35 dark:bg-amber-400/15 dark:text-amber-300',
        Icon: AlertTriangle,
      };
    case 'conformitate':
      return {
        label: 'Conformitate',
        badge:
          'border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300',
        Icon: ShieldCheck,
      };
    default:
      return {
        label: 'T&C',
        badge:
          'border-blue-500/30 bg-blue-500/12 text-blue-700 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-300',
        Icon: Scale,
      };
  }
}

function getSeverityChipStyle(severity) {
  switch (severity) {
    case 'Critic':
      return 'border-rose-500/30 bg-rose-500/12 text-rose-700 dark:text-rose-300';
    case 'Atenție':
      return 'border-amber-400/40 bg-amber-400/15 text-amber-800 dark:text-amber-300';
    case 'Validare':
      return 'border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300';
    default:
      return 'border-blue-500/30 bg-blue-500/12 text-blue-700 dark:text-blue-300';
  }
}

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Nu am putut citi fișierul.'));
        return;
      }
      resolve(reader.result);
    };
    reader.onerror = () => reject(new Error('Eroare la citirea fișierului local.'));
    reader.readAsDataURL(file);
  });
}

function buildAuditNoteDraft(analysis, qaHistory) {
  const lines = [
    `[Document analizat: ${analysis.fileName}${analysis.fileType ? ` · ${analysis.fileType}` : ''}]`,
    analysis.summaryLine ? `Concluzie: ${analysis.summaryLine}` : '',
    '',
    'Puncte cheie:',
    ...analysis.keyTakeaways.map((point) => `• ${point}`),
  ];

  if (analysis.mentions.length > 0) {
    lines.push('', 'Mențiuni (licențe / risc / T&C / conformitate):');
    for (const m of analysis.mentions) {
      lines.push(`• [${m.category.toUpperCase()}] ${m.excerpt}`);
    }
  }

  if (qaHistory.length > 0) {
    lines.push('', 'Întrebări clarificate:');
    for (const item of qaHistory) {
      lines.push(`• Î: ${item.question}`);
      lines.push(`  R: ${item.answer}`);
    }
  }

  return lines.filter((line, idx, arr) => !(line === '' && arr[idx - 1] === '')).join('\n').trim();
}

export default function DocumentAnalyzer({ onConvertToAuditNote }) {
  const fileInputRef = useRef(null);
  const [selectedFileMeta, setSelectedFileMeta] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [converted, setConverted] = useState(false);

  // Grounded Q&A state for the currently analyzed document
  const [question, setQuestion] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [qaError, setQaError] = useState('');
  const [qaHistory, setQaHistory] = useState([]);

  const handleFileSelected = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const isAllowed =
      ACCEPTED_MIMES.includes(file.type) ||
      ACCEPTED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));

    if (!isAllowed) {
      setError('Selectează un fișier PDF, DOCX, XLSX, PPTX sau TXT.');
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setError('Fișierul depășește limita maximă de 10 MB.');
      return;
    }

    setError('');
    setQaError('');
    setQaHistory([]);
    setQuestion('');
    setConverted(false);
    setAnalysis(null);
    setSelectedFileMeta({
      name: file.name,
      sizeLabel: formatFileSize(file.size),
    });
    setIsAnalyzing(true);

    try {
      const dataBase64 = await readFileAsBase64(file);
      const response = await fetch('/api/analyze-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type,
          dataBase64,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          data.error || 'Nu am putut analiza documentul momentan. Încearcă din nou.'
        );
      }

      setAnalysis({
        documentId: data.documentId || '',
        fileName: data.fileName || file.name,
        fileType: data.fileType || '',
        summaryLine: data.summaryLine || '',
        keyTakeaways: Array.isArray(data.keyTakeaways) ? data.keyTakeaways : [],
        mentions: Array.isArray(data.mentions) ? data.mentions : [],
        suggestedSeverity: data.suggestedSeverity || 'Info',
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Eroare la analizarea documentului.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAskDocument = async (e) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || !analysis?.documentId || isAsking) return;

    setQaError('');
    setIsAsking(true);

    try {
      const response = await fetch('/api/ask-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId: analysis.documentId,
          question: trimmed,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.answer) {
        throw new Error(
          data.error || 'Nu am putut răspunde pe baza acestui document.'
        );
      }

      setQaHistory((prev) => [
        ...prev,
        {
          id: `qa_${Date.now()}`,
          question: trimmed,
          answer: data.answer,
        },
      ]);
      setQuestion('');
      setConverted(false);
    } catch (err) {
      setQaError(
        err instanceof Error ? err.message : 'Eroare la interogarea documentului.'
      );
    } finally {
      setIsAsking(false);
    }
  };

  const handleConvert = () => {
    if (!analysis || typeof onConvertToAuditNote !== 'function') return;
    onConvertToAuditNote({
      id: `doc_${Date.now()}`,
      observatie: buildAuditNoteDraft(analysis, qaHistory),
      severitate: analysis.suggestedSeverity || 'Info',
      stageId: '1',
      sourceFile: analysis.fileName,
    });
    setConverted(true);
  };

  const handleReset = () => {
    setAnalysis(null);
    setSelectedFileMeta(null);
    setError('');
    setQaError('');
    setQaHistory([]);
    setQuestion('');
    setConverted(false);
  };

  return (
    <MotionConfig reducedMotion="user">
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={SPRING_TRANSITION}
        aria-label="Analizor AI de documente pentru audit"
        className="rounded-2xl border border-white/20 bg-white/70 p-4 shadow-xl shadow-blue-500/5 ring-1 ring-slate-900/5 backdrop-blur-xl transition-all duration-300 dark:border-slate-700/50 dark:bg-slate-900/70 dark:ring-white/5 md:p-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-500/20 bg-blue-500/10 text-blue-600 dark:border-blue-400/25 dark:bg-blue-500/15 dark:text-blue-400">
              <FileSearch className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold tracking-tight text-slate-900 md:text-lg dark:text-slate-100">
                Analizor Documente Audit
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                PDF, DOCX, XLSX, PPTX sau TXT · Extrage puncte cheie și mențiuni de conformitate.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept={[...ACCEPTED_EXTENSIONS, ...ACCEPTED_MIMES].join(',')}
              onChange={handleFileSelected}
              className="sr-only"
              aria-label="Încarcă document pentru analiză AI"
            />
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-12 min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white shadow-lg shadow-slate-900/15 transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-800 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto dark:bg-blue-600 dark:shadow-blue-500/20 dark:hover:bg-blue-500"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Analizez...</span>
                </>
              ) : (
                <span>📎 Încarcă Document (PDF/TXT)</span>
              )}
            </button>
          </div>
        </div>

        {/* Loading or Error */}
        <AnimatePresence initial={false}>
          {isAnalyzing && selectedFileMeta && (
            <motion.div
              key="doc-loading"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="mt-4 flex items-center gap-3 rounded-xl border border-blue-500/20 bg-blue-500/8 px-4 py-3 text-xs text-blue-800 dark:border-blue-400/25 dark:bg-blue-500/12 dark:text-blue-200"
            >
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
              <div className="min-w-0">
                <p className="truncate font-semibold">{selectedFileMeta.name}</p>
                <p className="text-[11px] opacity-80">
                  {selectedFileMeta.sizeLabel} · Extrag puncte cheie și referințe de risc/conformitate...
                </p>
              </div>
            </motion.div>
          )}

          {error && (
            <motion.div
              key="doc-error"
              role="alert"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1">{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Glassmorphic Analysis Card */}
        <AnimatePresence>
          {analysis && !isAnalyzing && (
            <motion.div
              key="doc-analysis-result"
              initial={{ opacity: 0, y: 12, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.99 }}
              transition={SPRING_TRANSITION}
              className="mt-5 overflow-hidden rounded-2xl border border-white/30 bg-white/65 p-4 shadow-inner ring-1 ring-slate-900/5 backdrop-blur-xl dark:border-slate-700/60 dark:bg-slate-950/55 dark:ring-white/10 md:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/70 pb-3.5 dark:border-slate-800">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                      <FileText className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                      <span className="max-w-[230px] truncate">{analysis.fileName}</span>
                    </span>
                    {analysis.fileType && (
                      <span className="inline-flex items-center rounded-md border border-slate-300/70 bg-slate-100/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300">
                        {analysis.fileType}
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${getSeverityChipStyle(
                        analysis.suggestedSeverity
                      )}`}
                    >
                      Severitate: {analysis.suggestedSeverity}
                    </span>
                  </div>
                  {analysis.summaryLine && (
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {analysis.summaryLine}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleReset}
                  aria-label="Șterge rezultatul analizei"
                  className="inline-flex h-9 min-h-[36px] w-9 min-w-[36px] cursor-pointer items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Key Takeaways */}
              {analysis.keyTakeaways.length > 0 && (
                <div className="mt-4">
                  <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                    Puncte cheie (Key Takeaways)
                  </h3>
                  <ul className="mt-2 space-y-2">
                    {analysis.keyTakeaways.map((point, idx) => (
                      <li
                        key={`kt-${idx}`}
                        className="flex items-start gap-2 text-sm leading-relaxed text-slate-800 dark:text-slate-200"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600 dark:bg-blue-400"
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Mentions */}
              <div className="mt-4">
                <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                  Mențiuni despre licențe, risc, T&amp;C și conformitate
                </h3>

                {analysis.mentions.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Nu au fost detectate mențiuni explicite despre licențe, risc, T&amp;C sau conformitate în acest document.
                  </p>
                ) : (
                  <div className="mt-2.5 space-y-2">
                    {analysis.mentions.map((mention, idx) => {
                      const style = getCategoryStyle(mention.category);
                      const CategoryIcon = style.Icon;
                      return (
                        <div
                          key={`m-${idx}`}
                          className="flex flex-col gap-1.5 rounded-xl border border-slate-200/70 bg-white/75 p-3 sm:flex-row sm:items-start sm:gap-2.5 dark:border-slate-800 dark:bg-slate-900/65"
                        >
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 self-start rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${style.badge}`}
                          >
                            <CategoryIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>{style.label}</span>
                          </span>
                          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                            {mention.excerpt}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Grounded Follow-up Q&A over uploaded document */}
              {analysis.documentId && (
                <div className="mt-5 border-t border-slate-200/70 pt-4 dark:border-slate-800">
                  <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                    Întreabă despre acest document
                  </h3>

                  {qaHistory.length > 0 && (
                    <div className="mt-2.5 space-y-2">
                      {qaHistory.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-slate-200/70 bg-white/75 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/65"
                        >
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {item.question}
                          </p>
                          <p className="mt-1 whitespace-pre-wrap leading-relaxed text-slate-700 dark:text-slate-300">
                            {item.answer}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleAskDocument} className="mt-2.5 flex items-center gap-2">
                    <input
                      type="text"
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      disabled={isAsking}
                      placeholder="Ex: Există referiri la FSCA 47701 sau penalizări?"
                      aria-label="Pune o întrebare despre documentul încărcat"
                      className="h-12 min-h-[48px] flex-1 rounded-xl border border-slate-200/90 bg-white/85 px-3.5 text-base text-slate-900 placeholder:text-slate-400 transition-all focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 md:h-10 md:min-h-[40px] md:text-xs dark:border-slate-700/80 dark:bg-slate-900/80 dark:text-slate-100 dark:placeholder:text-slate-500"
                    />
                    <button
                      type="submit"
                      disabled={!question.trim() || isAsking}
                      aria-label="Trimite întrebarea despre document"
                      className="inline-flex h-12 min-h-[48px] w-12 min-w-[48px] shrink-0 cursor-pointer items-center justify-center rounded-xl bg-slate-900 text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 md:h-10 md:min-h-[40px] md:w-10 md:min-w-[40px] dark:bg-blue-600 dark:hover:bg-blue-500"
                    >
                      {isAsking ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Send className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </form>

                  {qaError && (
                    <p role="alert" className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                      {qaError}
                    </p>
                  )}
                </div>
              )}

              {/* Convert to Audit Note Action */}
              <div className="mt-5 flex flex-col gap-2.5 border-t border-slate-200/70 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
                <div className="min-h-5">
                  {converted && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Formularul de audit a fost precompletat.</span>
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleConvert}
                  className="inline-flex h-12 min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-lg shadow-blue-500/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-500 hover:shadow-xl sm:w-auto"
                >
                  <ArrowDownRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Transformă în Notă de Audit</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>
    </MotionConfig>
  );
}
