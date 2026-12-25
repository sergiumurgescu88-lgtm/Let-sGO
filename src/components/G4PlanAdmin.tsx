import { FormEvent, useEffect, useState } from 'react';
import { MotionConfig, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  Save,
  ShieldCheck,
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

interface RowFeedback {
  type: 'success' | 'error';
  message: string;
}

const FADE_TRANSITION = {
  duration: 0.3,
  ease: [0.16, 1, 0.3, 1] as const,
};

function getStatusBadgeClass(status: DecisionStatus): string {
  switch (status) {
    case 'approved':
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300';
    case 'rejected':
      return 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300';
    default:
      return 'bg-yellow-100 text-yellow-800 dark:bg-amber-500/20 dark:text-amber-300';
  }
}

export default function G4PlanAdmin() {
  // JWT stored strictly in React memory — never persisted to localStorage/sessionStorage
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [authPassword, setAuthPassword] = useState<string>('');
  const [authConfirmPassword, setAuthConfirmPassword] = useState<string>('');
  const [authSubmitting, setAuthSubmitting] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>('');

  const [decisions, setDecisions] = useState<DecisionItem[]>([]);
  const [draftStatuses, setDraftStatuses] = useState<Record<number, DecisionStatus>>({});
  const [loadingPlan, setLoadingPlan] = useState<boolean>(false);
  const [planError, setPlanError] = useState<string>('');
  const [savingId, setSavingId] = useState<number | null>(null);
  const [rowFeedback, setRowFeedback] = useState<Record<number, RowFeedback>>({});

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
      const list = Array.isArray(data.decisions) ? data.decisions : [];
      setDecisions(list);
      const nextDrafts: Record<number, DecisionStatus> = {};
      for (const item of list) {
        nextDrafts[item.id] = item.status;
      }
      setDraftStatuses(nextDrafts);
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
    setRowFeedback({});
    setPlanError('');
  };

  const handleSaveStatus = async (decision: DecisionItem) => {
    if (!adminToken) {
      setAuthError('Sesiunea admin a expirat. Autentifică-te din nou.');
      return;
    }

    const nextStatus = draftStatuses[decision.id] ?? decision.status;
    setSavingId(decision.id);
    setRowFeedback((prev) => {
      const next = { ...prev };
      delete next[decision.id];
      return next;
    });

    try {
      const response = await fetch(`/api/g4-plan/decisions/${decision.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });

      const data = await response.json().catch(() => ({}));

      if (response.status === 401 || response.status === 403) {
        setAdminToken(null);
        setAuthError(data?.error || 'Sesiunea admin a expirat. Autentifică-te din nou.');
        return;
      }

      if (!response.ok) {
        throw new Error(data?.error || `Eroare HTTP ${response.status}`);
      }

      setDecisions((prev) =>
        prev.map((item) => (item.id === decision.id ? { ...item, status: nextStatus } : item))
      );
      setRowFeedback((prev) => ({
        ...prev,
        [decision.id]: {
          type: 'success',
          message: 'Salvat în g4_plan.json',
        },
      }));
    } catch (err) {
      setRowFeedback((prev) => ({
        ...prev,
        [decision.id]: {
          type: 'error',
          message: err instanceof Error ? err.message : 'Eroare la salvare',
        },
      }));
    } finally {
      setSavingId(null);
    }
  };

  // Checking auth configuration
  if (authChecking) {
    return (
      <div className="mx-auto flex max-w-md items-center justify-center p-10 text-sm text-slate-500 dark:text-slate-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
        <span>Se verifică accesul de administrator...</span>
      </div>
    );
  }

  // First-run setup or Admin JWT login
  if (!adminToken) {
    const needsSetup = authStatus?.configured === false;

    return (
      <MotionConfig reducedMotion="user">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={FADE_TRANSITION}
          className="mx-auto max-w-md p-4 pt-6 pb-20 md:p-8"
        >
          <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-6 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75">
            <div className="mb-5 flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                {needsSetup ? (
                  <KeyRound className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Lock className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
              <div>
                <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                  {needsSetup ? 'Configurare inițială Admin' : 'Autentificare Admin Panel'}
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {needsSetup
                    ? 'Nicio parolă G4_ADMIN_PASSCODE nu este setată încă. Alege parola de administrator (minim 8 caractere) pentru a proteja modificările în g4_plan.json.'
                    : 'Doar rolul admin (verificat cu token JWT pe server) poate modifica statusul deciziilor din g4_plan.json.'}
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
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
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
                  className="h-11 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              {needsSetup && (
                <div>
                  <label
                    htmlFor="g4-admin-password-confirm"
                    className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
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
                    className="h-11 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              )}

              {authError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="inline-flex h-11 min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {authSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {needsSetup ? 'Setează parola și intră' : 'Autentifică-te ca Admin'}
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
      <div className="mx-auto max-w-7xl space-y-6 p-4 pb-24 md:p-8 md:pb-12">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sesiune Admin activă (JWT în memorie)</span>
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
              Admin Panel – Plan G4
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Modificările salvate actualizează direct fișierul <span className="font-mono">g4_plan.json</span> prin <span className="font-mono">PATCH /api/g4-plan/decisions/:id</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchDecisions}
              disabled={loadingPlan}
              className="inline-flex h-10 min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingPlan ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Reîncarcă</span>
            </button>

            <button
              type="button"
              onClick={handleLockAdmin}
              className="inline-flex h-10 min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Blochează Admin</span>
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

        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white/85 shadow-xs backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left">
              <thead className="border-b border-slate-200/80 bg-slate-50/90 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    Decizie
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Cine
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Deadline
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Salvare
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200/80 text-sm dark:divide-slate-800">
                {loadingPlan && decisions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-slate-500 dark:text-slate-400">
                      <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" aria-hidden="true" />
                      <p className="text-xs">Se încarcă deciziile din server...</p>
                    </td>
                  </tr>
                ) : decisions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                      Nu există decizii disponibile.
                    </td>
                  </tr>
                ) : (
                  decisions.map((decision) => {
                    const draftStatus = draftStatuses[decision.id] ?? decision.status;
                    const isDirty = draftStatus !== decision.status;
                    const isSaving = savingId === decision.id;
                    const feedback = rowFeedback[decision.id];

                    return (
                      <tr
                        key={decision.id}
                        className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/35"
                      >
                        <td className="px-5 py-4 font-medium text-slate-900 dark:text-slate-100">
                          <span className="mr-2 font-mono text-xs text-slate-400 tabular-nums">
                            0{decision.id}
                          </span>
                          {decision.decision}
                          {feedback && (
                            <p
                              className={`mt-1 inline-flex items-center gap-1 text-[11px] font-medium ${
                                feedback.type === 'success'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-red-700 dark:text-red-400'
                              }`}
                            >
                              {feedback.type === 'success' ? (
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span>{feedback.message}</span>
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-4 whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {decision.who}
                        </td>

                        <td className="px-4 py-4 font-mono text-xs whitespace-nowrap text-slate-600 tabular-nums dark:text-slate-400">
                          {decision.deadline}
                        </td>

                        <td className="px-4 py-4 whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <select
                              value={draftStatus}
                              onChange={(e) => {
                                const val = e.target.value as DecisionStatus;
                                setDraftStatuses((prev) => ({ ...prev, [decision.id]: val }));
                                if (rowFeedback[decision.id]) {
                                  setRowFeedback((prev) => {
                                    const next = { ...prev };
                                    delete next[decision.id];
                                    return next;
                                  });
                                }
                              }}
                              disabled={isSaving}
                              aria-label={`Selectează status pentru "${decision.decision}"`}
                              className="h-9 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                            >
                              <option value="pending">pending</option>
                              <option value="approved">approved</option>
                              <option value="rejected">rejected</option>
                            </select>

                            <span
                              className={`hidden rounded-md px-2 py-0.5 text-[11px] font-semibold sm:inline-flex ${getStatusBadgeClass(
                                decision.status
                              )}`}
                            >
                              {decision.status}
                            </span>
                          </div>
                        </td>

                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleSaveStatus(decision)}
                            disabled={isSaving || !isDirty}
                            className={`inline-flex h-9 min-h-[36px] items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                              isDirty
                                ? 'cursor-pointer bg-blue-600 text-white hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500'
                                : 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-500'
                            }`}
                          >
                            {isSaving ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Save className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>{isSaving ? 'Se salvează...' : 'Salvează'}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
