import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';

interface ChatMessage {
  id: string;
  sender: 'me' | 'system';
  text: string;
  time: string;
}

function getTimeShort(): string {
  return new Date().toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
}

export default function TradingChatTab() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init-1',
      sender: 'system',
      text: 'Camera Trading Chat este pregătită. Mesajele introduse aici sunt salvate local în sesiune până la conectarea serverului de chat real.',
      time: getTimeShort(),
    },
  ]);
  const [draft, setDraft] = useState('');
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = () => {
    const clean = draft.trim();
    if (!clean) return;
    setMessages((prev) => [
      ...prev,
      {
        id: `msg-${Date.now()}`,
        sender: 'me',
        text: clean,
        time: getTimeShort(),
      },
    ]);
    setDraft('');
  };

  return (
    <div className="mx-auto flex h-[calc(100dvh-132px)] max-w-4xl flex-col bg-slate-100/70 md:h-[calc(100dvh-68px)] dark:bg-slate-950">
      <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm shadow-xs ${
              msg.sender === 'me'
                ? 'ml-auto rounded-br-sm bg-emerald-600 text-white'
                : 'mr-auto rounded-bl-sm bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100'
            }`}
          >
            <p className="leading-relaxed">{msg.text}</p>
            <p
              className={`mt-1 text-right font-mono text-[11px] ${
                msg.sender === 'me' ? 'text-emerald-100' : 'text-slate-400'
              }`}
            >
              {msg.time}
            </p>
          </div>
        ))}
        <div ref={listEndRef} />
      </div>

      {/* Sticky bottom input — text-base (16px) prevents iOS auto-zoom */}
      <div className="sticky bottom-0 border-t border-slate-200 bg-white px-3 py-2.5 pb-[calc(env(safe-area-inset-bottom)+10px)] md:pb-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Scrie un mesaj..."
            aria-label="Scrie un mesaj în Trading Chat"
            className="h-12 min-h-[48px] flex-1 rounded-2xl border border-slate-300 bg-slate-50 px-4 text-base text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <button
            type="button"
            onClick={handleSend}
            aria-label="Trimite mesaj"
            className="inline-flex h-12 min-h-[48px] w-12 min-w-[48px] shrink-0 cursor-pointer items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm hover:bg-emerald-700"
          >
            <Send className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
