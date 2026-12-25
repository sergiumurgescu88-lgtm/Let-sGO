import { FormEvent, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock,
  KeyRound,
  Lock,
  LogOut,
  RefreshCw,
  Save,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';

type DecisionStatus = 'pending' | 'approved' | 'rejected';

interface DecisionItem {
  id: number;
  decision: string;
  who: string;
  deadline: string;
  status: DecisionStatus;
}

interface AuthStatusResponse {
  configured: boolean;
  source: 'env' | 'setup' | 'none';
}

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

const FADE_TRANSITION = {
  duration: 0.25,
  ease: [0.16, 1, 0.3, 1] as const,
};

function getStatusMeta(status: DecisionStatus) {
  switch (status) {
    case 'approved':
      return {
        label: 'Approved',
        badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
        Icon: CheckCircle2,
      };
    case 'rejected':
      return {
        label: 'Rejected',
        badge: 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300',
        Icon: XCircle,
      };
    default:
      return {
        label: 'Pending',
        badge: 'bg-yellow-100 text-yellow-800 dark:bg-amber-500/20 dark:text-amber-300',
        Icon: Clock,
      };
  }
}

export default function G4PlanAdmin() {
  // JWT kept strictly in React memory — never written to localStorage/sessionStorage
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [authPassword, setAuthPassword] = useState<string>('');
  const [authConfirmPassword, setAuthConfirmPassword] = useState<string>('');
  const [authSubmitting, setAuthSubmitting] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>('');

  const [decisions, setDecisions] = useState<DecisionItem[]>([]);
  const [loadingPlan, setLoadingPlan] = useState<boolean>(false);
  const [planError, setPlanError] = useState<string>('');

  // Bottom Sheet state
  const [selectedDecision, setSelectedDecision] = useState<DecisionItem | null>(null);
  const [sheetStatus, setSheetStatus] = useState<DecisionStatus>('pending');
  const [savingId, setSavingId] = useState<number | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!selectedDecision) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedDecision(null);
    };
    document.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [selectedDecision]);

  const checkAuthStatus = async () => {
    setAuthChecking(true);
    setAuthError('');
    try {
      const response = await fetch('/api/admin/auth/status', { cache: 'no-store' });
      if (!response.ok) {
        throw new Error('Nu s-a putut verifica starea de acces admin.');
      }
      const data = (await response.json()) as AuthStatusResponse;
      setAuthStatus(data);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Eroare la verificarea accesului.');
    } finally {
      setAuthChecking(false);
    }
  };

  const fetchDecisions = async () => {
    setLoadingPlan(true);
    setPlanError('');
    try {
      const response = await fetch('/api/g4-plan', { cache: 'no-cache' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} la citirea /api/g4-plan`);
      }
      const data = (await response.json()) as { decisions?: DecisionItem[] };
      setDecisions(Array.isArray(data.decisions) ? data.decisions : []);
    } catch (err) {
      setPlanError(err instanceof Error ? err.message : 'Eroare la încărcarea deciziilor.');
    } finally {
      setLoadingPlan(false);
    }
  };

  useEffect(() => {
    checkAuthStatus();
  }, []);

  useEffect(() => {
    if (adminToken) {
      fetchDecisions();
    }
  }, [adminToken]);

  const handleSetupSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setAuthError('');
    if (authPassword.length < 8) {
      setAuthError('Parola admin trebuie să conțină minim 8 caractere.');
      return;
    }
    if (authPassword !== authConfirmPassword) {
      setAuthError('Cele două parole nu coincid.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const response = await fetch('/api/admin/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: authPassword }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Eroare la configurarea parolei admin.');
      }
      setAdminToken(data.token);
      setAuthStatus({ configured: true, source: 'setup' });
      setAuthPassword('');
      setAuthConfirmPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Eroare la configurare.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLoginSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setAuthError('');
    if (!authPassword) {
      setAuthError('Introdu parola de administrator.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const response = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: authPassword }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Autentificare admin eșuată.');
      }
      setAdminToken(data.token);
      setAuthPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Eroare la autentificare.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLockAdmin = () => {
    setAdminToken(null);
    setSelectedDecision(null);
    setPlanError('');
  };

  const openDecisionSheet = (decision: DecisionItem) => {
    setSelectedDecision(decision);
    setSheetStatus(decision.status);
  };

  const handleOptimisticSave = async () => {
    if (!selectedDecision) return;
    if (!adminToken) {
      setSelectedDecision(null);
      setAuthError('Sesiunea admin a expirat. Autentifică-te din nou.');
      return;
    }

    const targetId = selectedDecision.id;
    const previousStatus = selectedDecision.status;
    const nextStatus = sheetStatus;

    // 1. Optimistic UI update — immediate visual change & close Bottom Sheet
    setDecisions((prev) =>
      prev.map((item) => (item.id === targetId ? { ...item, status: nextStatus } : item))
    );
    setSelectedDecision(null);
    setSavingId(targetId);

    try {
      const response = await fetch(`/api/g4-plan/decisions/${targetId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });

      const data = await response.json().catch(() => ({}));

      if (response.status === 401 || response.status === 403) {
        // Rollback optimistic change and clear expired token
        setDecisions((prev) =>
          prev.map((item) => (item.id === targetId ? { ...item, status: previousStatus } : item))
        );
        setAdminToken(null);
        setAuthError(data?.error || 'Sesiunea admin a expirat. Autentifică-te din nou.');
        setToast({
          type: 'error',
          message: 'Autentificare necesară — statusul a fost revenit.',
        });
        return;
      }

      if (!response.ok) {
        throw new Error(data?.error || `Eroare HTTP ${response.status}`);
      }

      if (Array.isArray(data?.decisions)) {
        setDecisions(data.decisions as DecisionItem[]);
      }

      setToast({
        type: 'success',
        message: `Decizia #${targetId} a fost actualizată la „${nextStatus}”.`,
      });
    } catch (err) {
      // Rollback optimistic UI update on server error
      setDecisions((prev) =>
        prev.map((item) => (item.id === targetId ? { ...item, status: previousStatus } : item))
      );
      setToast({
        type: 'error',
        message:
          err instanceof Error
            ? `Eroare salvare: ${err.message} (status revenit)`
            : 'Eroare la salvare — statusul a fost revenit.',
      });
    } finally {
      setSavingId(null);
    }
  };

  if (authChecking) {
    return (
      <div className="mx-auto max-w-md space-y-3 p-4 pt-8" aria-busy="true">
        <div className="h-10 w-48 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-52 w-full animate-pulse rounded-2xl bg-slate-200/80 dark:bg-slate-800/70" />
      </div>
    );
  }

  if (!adminToken) {
    const needsSetup = authStatus?.configured === false;

    return (
      <MotionConfig reducedMotion="user">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={FADE_TRANSITION}
          className="mx-auto max-w-md p-4 pt-6 pb-28 md:p-8"
        >
          <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80">
            <div className="mb-5 flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                {needsSetup ? (
                  <KeyRound className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Lock className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
              <div>
                <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                  {needsSetup ? 'Configurare Admin' : 'Admin Panel — Plan G4'}
                </h1>
                <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {needsSetup
                    ? 'Setează parola de administrator (minim 8 caractere) pentru a proteja modificările din g4_plan.json.'
                    : 'Acces protejat prin token JWT (rol admin).'}
                </p>
              </div>
            </div>

            <form
              onSubmit={needsSetup ? handleSetupSubmit : handleLoginSubmit}
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="g4-admin-password"
                  className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  {needsSetup ? 'Parolă nouă administrator' : 'Parolă administrator'}
                </label>
                <input
                  id="g4-admin-password"
                  type="password"
                  autoComplete={needsSetup ? 'new-password' : 'current-password'}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder={needsSetup ? 'Minim 8 caractere' : 'Introdu parola admin'}
                  className="h-12 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              {needsSetup && (
                <div>
                  <label
                    htmlFor="g4-admin-password-confirm"
                    className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Confirmă parola administrator
                  </label>
                  <input
                    id="g4-admin-password-confirm"
                    type="password"
                    autoComplete="new-password"
                    value={authConfirmPassword}
                    onChange={(e) => setAuthConfirmPassword(e.target.value)}
                    placeholder="Repetă parola"
                    className="h-12 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              )}

              {authError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="inline-flex h-12 min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
                <span>
                  {authSubmitting
                    ? 'Se verifică...'
                    : needsSetup
                    ? 'Setează parola și intră'
                    : 'Autentifică-te ca Admin'}
                </span>
              </button>
            </form>
          </div>
        </motion.div>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto max-w-3xl space-y-5 p-4 pb-28 md:p-8">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Admin JWT activ</span>
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Admin Panel — Decizii G4
            </h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Apasă pe orice card pentru a schimba statusul (Optimistic UI).
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchDecisions}
              disabled={loadingPlan}
              className="inline-flex h-11 min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <RefreshCw
                className={`h-4 w-4 ${loadingPlan ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Reîncarcă</span>
            </button>

            <button
              type="button"
              onClick={handleLockAdmin}
              className="inline-flex h-11 min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Blochează</span>
            </button>
          </div>
        </div>

        {planError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{planError}</span>
          </div>
        )}

        {/* Vertical Card List (Mobile-First, zero horizontal scroll) */}
        {loadingPlan && decisions.length === 0 ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-24 w-full animate-pulse rounded-2xl bg-slate-200/80 dark:bg-slate-800/70"
              />
            ))}
          </div>
        ) : decisions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/80 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-400">
            Nu există decizii disponibile în `g4_plan.json`.
          </div>
        ) : (
          <div className="space-y-3">
            {decisions.map((decision) => {
              const meta = getStatusMeta(decision.status);
              const StatusIcon = meta.Icon;
              const isSaving = savingId === decision.id;

              return (
                <button
                  key={decision.id}
                  type="button"
                  onClick={() => openDecisionSheet(decision)}
                  className="flex min-h-[84px] w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/90 p-4 text-left shadow-xs transition-colors hover:border-blue-400 hover:bg-blue-50/30 active:scale-[0.99] dark:border-slate-800 dark:bg-slate-900/80 dark:hover:border-blue-500/60"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-slate-400 tabular-nums">
                        0{decision.id}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${meta.badge}`}
                      >
                        <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{meta.label}</span>
                      </span>
                      {isSaving && (
                        <span className="text-xs text-blue-600 dark:text-blue-400">
                          Se sincronizează...
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-semibold leading-snug text-slate-900 dark:text-slate-100">
                      {decision.decision}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {decision.who} · <span className="font-mono">{decision.deadline}</span>
                    </p>
                  </div>

                  <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        )}

        {/* Bottom Sheet (Mobile-First, NOT centered modal) */}
        <AnimatePresence>
          {selectedDecision && (
            <div
              className="fixed inset-0 z-50 flex items-end justify-center"
              role="dialog"
              aria-modal="true"
              aria-label={`Editează decizia ${selectedDecision.id}`}
            >
              <motion.button
                type="button"
                aria-label="Închide panoul"
                onClick={() => setSelectedDecision(null)}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 cursor-pointer bg-slate-950/55 backdrop-blur-xs"
              />

              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', stiffness: 360, damping: 34 }}
                className="relative z-10 w-full max-w-lg rounded-t-3xl border-t border-slate-200 bg-white px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+24px)] shadow-2xl dark:border-slate-800 dark:bg-slate-900"
              >
                {/* Bottom Sheet Drag Handle */}
                <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-slate-300 dark:bg-slate-700" />

                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      Decizia #0{selectedDecision.id} · {selectedDecision.who}
                    </p>
                    <h2 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                      {selectedDecision.decision}
                    </h2>
                    <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                      Termen: {selectedDecision.deadline}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedDecision(null)}
                    aria-label="Închide"
                    className="inline-flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-5 space-y-4">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Status decizie
                    <select
                      value={sheetStatus}
                      onChange={(e) => setSheetStatus(e.target.value as DecisionStatus)}
                      className="mt-1.5 h-12 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base font-medium text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="pending">Pending</option>
                      <option value="approved">Approved</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </label>

                  <button
                    type="button"
                    onClick={handleOptimisticSave}
                    className="inline-flex h-12 min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 text-base font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
                  >
                    <Save className="h-5 w-5" aria-hidden="true" />
                    <span>Salvează modificarea</span>
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Non-blocking Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              role="status"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className={`fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+84px)] z-50 mx-auto flex max-w-md items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium text-white shadow-lg md:bottom-6 ${
                toast.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
              )}
              <span>{toast.message}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
