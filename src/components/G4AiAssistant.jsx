import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  AlertCircle,
  MessageCircle,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';

const INITIAL_ASSISTANT_MESSAGE = {
  id: 'g4-ai-welcome',
  role: 'assistant',
  text: 'Salut! Sunt asistentul pentru **Planul G4 90 Zile** (AMX Team). Mă poți întreba despre etape, urgența **FSCA 47701**, clauzele T&C, Trustpilot sau raportarea zilnică.',
  timestamp: 'Plan 90',
};

const SUGGESTED_PROMPTS = [
  'Ce clauze T&C lipsesc?',
  'Când este ședința de gate?',
  'Cum fac flag la spam Trustpilot?',
  'Care e urgența cu FSCA 47701?',
];

function getTimeLabel() {
  const now = new Date();
  return [now.getHours(), now.getMinutes()]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}

/**
 * Redare sigură pentru **bold** fără HTML brut (prevenție XSS).
 */
function renderInlineBold(text, keyPrefix) {
  const segments = text.split(/(\*\*[^*]+\*\*)/g);
  return segments.map((seg, idx) => {
    if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
      return (
        <strong
          key={`${keyPrefix}-b-${idx}`}
          className="font-semibold text-slate-950 dark:text-white"
        >
          {seg.slice(2, -2)}
        </strong>
      );
    }
    return <span key={`${keyPrefix}-t-${idx}`}>{seg}</span>;
  });
}

function FormattedMessage({ text, isUser }) {
  if (isUser) {
    return <p className="whitespace-pre-wrap break-words">{text}</p>;
  }

  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 break-words">
      {lines.map((rawLine, lineIdx) => {
        const line = rawLine.trim();
        if (!line) return <div key={`sp-${lineIdx}`} className="h-1" />;

        if (/^[-•*]\s+/.test(line)) {
          return (
            <div key={`li-${lineIdx}`} className="flex items-start gap-2 pl-0.5">
              <span
                aria-hidden="true"
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500 dark:bg-blue-400"
              />
              <span className="min-w-0 flex-1">
                {renderInlineBold(line.replace(/^[-•*]\s+/, ''), `li-${lineIdx}`)}
              </span>
            </div>
          );
        }

        return (
          <p key={`p-${lineIdx}`} className="leading-relaxed">
            {renderInlineBold(line, `p-${lineIdx}`)}
          </p>
        );
      })}
    </div>
  );
}

export default function G4AiAssistant({ activeTab = 'prezentare' }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([INITIAL_ASSISTANT_MESSAGE]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [sessionId, setSessionId] = useState('');

  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages, isLoading, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 140);
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const sendMessage = async (rawText) => {
    const trimmed = rawText.trim();
    if (!trimmed || isLoading) return;

    setErrorMessage('');
    const userMsg = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text: trimmed,
      timestamp: getTimeLabel(),
    };

    const historyForRequest = messages
      .filter((m) => m.id !== INITIAL_ASSISTANT_MESSAGE.id)
      .slice(-14)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/g4-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: historyForRequest,
          sessionId,
          activeTab,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          data.error ||
            'Nu am putut procesa întrebarea acum. Te rog încearcă din nou.'
        );
      }

      if (data.sessionId) {
        setSessionId(data.sessionId);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          text: data.reply,
          timestamp: getTimeLabel(),
        },
      ]);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Eroare de conexiune cu serviciul AI. Încearcă din nou.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleReset = () => {
    setMessages([INITIAL_ASSISTANT_MESSAGE]);
    setSessionId('');
    setErrorMessage('');
    setInput('');
  };

  return (
    <MotionConfig reducedMotion="user">
      {/* Modal Chat Panel — positioned cleanly above the mobile bottom nav bar */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Subtle mobile backdrop */}
            <motion.div
              key="g4-ai-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setIsOpen(false)}
              aria-hidden="true"
              className="fixed inset-0 z-40 bg-slate-950/25 backdrop-blur-[2px] md:hidden"
            />

            <motion.section
              key="g4-ai-panel"
              role="dialog"
              aria-modal="false"
              aria-label="Asistent AI Planul G4 90 Zile"
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.96 }}
              transition={{
                type: 'spring',
                stiffness: 420,
                damping: 32,
                mass: 0.8,
              }}
              className="fixed right-4 bottom-40 left-4 z-50 flex max-h-[min(560px,calc(100dvh-11.5rem))] flex-col overflow-hidden rounded-3xl border border-white/30 bg-white/85 text-slate-900 shadow-2xl shadow-slate-900/20 ring-1 ring-slate-900/5 backdrop-blur-2xl sm:left-auto sm:w-[400px] md:right-6 md:bottom-24 md:max-h-[min(600px,calc(100dvh-8rem))] dark:border-slate-700/70 dark:bg-slate-900/85 dark:text-slate-100 dark:shadow-black/50 dark:ring-white/10"
            >
              {/* Header */}
              <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200/70 bg-white/60 px-4 py-3.5 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/40">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/25">
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Asistent AI G4
                    </h2>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      Plan 90 Zile · AMX Team
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={handleReset}
                    title="Conversație nouă"
                    aria-label="Resetează conversația"
                    className="inline-flex h-10 min-h-[40px] w-10 min-w-[40px] cursor-pointer items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    aria-label="Închide asistentul AI"
                    className="inline-flex h-10 min-h-[40px] w-10 min-w-[40px] cursor-pointer items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
              </header>

              {/* Scrollable Messages Thread */}
              <div
                ref={scrollRef}
                role="log"
                aria-live="polite"
                className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
              >
                {messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                          isUser
                            ? 'rounded-br-md bg-blue-600 text-white shadow-md shadow-blue-500/20'
                            : 'rounded-bl-md border border-slate-200/70 bg-slate-100/85 text-slate-800 dark:border-slate-700/70 dark:bg-slate-800/85 dark:text-slate-100'
                        }`}
                      >
                        <FormattedMessage text={msg.text} isUser={isUser} />
                      </div>
                      <span className="mt-1 px-1 text-[10px] tabular-nums text-slate-400 dark:text-slate-500">
                        {msg.timestamp}
                      </span>
                    </motion.div>
                  );
                })}

                {isLoading && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-start"
                  >
                    <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-slate-200/70 bg-slate-100/85 px-4 py-3 dark:border-slate-700/70 dark:bg-slate-800/85">
                      <span className="h-2 w-2 animate-bounce rounded-full bg-blue-500 [animation-delay:-0.25s]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-blue-500 [animation-delay:-0.12s]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-blue-500" />
                    </div>
                  </motion.div>
                )}

                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-2xl border border-rose-200/80 bg-rose-50/90 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
                  >
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">{errorMessage}</span>
                  </div>
                )}

                {/* Quick Starter Prompts on fresh chat */}
                {messages.length === 1 && !isLoading && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {SUGGESTED_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => sendMessage(prompt)}
                        className="min-h-[38px] cursor-pointer rounded-xl border border-slate-200/90 bg-white/80 px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition-all duration-200 hover:border-blue-400/70 hover:bg-blue-50/80 hover:text-blue-700 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-blue-500/60 dark:hover:bg-blue-950/50 dark:hover:text-blue-300"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Input Composer */}
              <form
                onSubmit={handleSubmit}
                className="flex shrink-0 items-center gap-2 border-t border-slate-200/70 bg-white/65 p-3 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/50"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={isLoading}
                  placeholder="Întreabă despre Planul G4..."
                  aria-label="Întrebare pentru Asistentul AI G4"
                  className="h-12 min-h-[48px] flex-1 rounded-2xl border border-slate-200/90 bg-white/90 px-4 text-base text-slate-900 placeholder:text-slate-400 transition-all focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 md:h-11 md:min-h-[44px] md:text-sm dark:border-slate-700/80 dark:bg-slate-800/85 dark:text-slate-100 dark:placeholder:text-slate-500"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || isLoading}
                  aria-label="Trimite mesajul"
                  className="inline-flex h-12 min-h-[48px] w-12 min-w-[48px] shrink-0 cursor-pointer items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-500/25 transition-all duration-200 hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-45 md:h-11 md:min-h-[44px] md:w-11 md:min-w-[44px]"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            </motion.section>
          </>
        )}
      </AnimatePresence>

      {/* Floating Action Button (bottom-right above mobile bottom nav) */}
      <motion.button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.94 }}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Închide Asistentul AI G4' : 'Deschide Asistentul AI G4'}
        className={`fixed right-4 bottom-24 z-50 inline-flex h-14 min-h-[56px] w-14 min-w-[56px] cursor-pointer items-center justify-center rounded-2xl border backdrop-blur-xl transition-colors duration-200 md:right-6 md:bottom-6 ${
          isOpen
            ? 'border-slate-300/80 bg-white/90 text-slate-800 shadow-2xl shadow-slate-900/15 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100'
            : 'border-white/30 bg-blue-600/95 text-white shadow-2xl shadow-blue-600/35 hover:bg-blue-500 dark:border-blue-400/30'
        }`}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isOpen ? (
            <motion.span
              key="close-icon"
              initial={{ rotate: -90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: 90, opacity: 0 }}
              transition={{ duration: 0.16 }}
            >
              <X className="h-6 w-6" aria-hidden="true" />
            </motion.span>
          ) : (
            <motion.span
              key="chat-icon"
              initial={{ rotate: 90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: -90, opacity: 0 }}
              transition={{ duration: 0.16 }}
            >
              <MessageCircle className="h-6 w-6" aria-hidden="true" />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    </MotionConfig>
  );
}
