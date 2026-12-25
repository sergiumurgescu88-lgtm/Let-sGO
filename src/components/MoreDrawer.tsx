import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { DRAWER_CATEGORY_GROUPS, MORE_DRAWER_TABS } from './navigationConfig';

interface MoreDrawerProps {
  open: boolean;
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  onClose: () => void;
}

export default function MoreDrawer({
  open,
  activeTab,
  onSelectTab,
  onClose,
}: MoreDrawerProps) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Toate tab-urile aplicației"
        >
          <motion.button
            type="button"
            aria-label="Închide meniul"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 cursor-pointer bg-slate-950/55 backdrop-blur-xs"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 flex h-full w-full max-w-[375px] flex-col bg-white shadow-2xl dark:bg-slate-900"
          >
            <div className="sticky top-0 flex min-h-[60px] items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Mai multe tab-uri
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {MORE_DRAWER_TABS.length} module suplimentare
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Închide sertarul"
                className="inline-flex h-11 min-h-[44px] w-11 min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+24px)]">
              {DRAWER_CATEGORY_GROUPS.map((group) => {
                const items = MORE_DRAWER_TABS.filter((tab) => tab.category === group.key);
                if (items.length === 0) return null;

                return (
                  <section key={group.key}>
                    <h3 className="mb-2.5 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                      {group.title}
                    </h3>
                    <div className="grid grid-cols-3 gap-2.5">
                      {items.map(({ id, label, Icon }) => {
                        const isActive = activeTab === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => {
                              onSelectTab(id);
                              onClose();
                            }}
                            aria-current={isActive ? 'page' : undefined}
                            className={`flex min-h-[82px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border p-2.5 text-center transition-colors ${
                              isActive
                                ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-500/15 dark:text-blue-300'
                                : 'border-slate-200/80 bg-slate-50/70 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-800'
                            }`}
                          >
                            <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                            <span className="text-[12px] leading-tight font-medium">{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
