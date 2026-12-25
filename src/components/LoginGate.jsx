import { useState } from 'react';
import { MotionConfig, motion } from 'framer-motion';
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Moon, Sun, User } from 'lucide-react';
import { PLAN_META } from '../data/planG4';

// Exemple momeală (exact 20 de hieroglife distincte fiecare)
const USERNAME_DECOY_EXAMPLE = '𓂀𓃰𓆣𓇳𓈖𓊪𓋹𓌳𓍯𓎛𓏤𓀀𓁹𓂋𓃒𓄿𓅓𓆑𓇋𓈙';
const PASSWORD_DECOY_EXAMPLE = '𓉐𓊖𓋴𓌗𓍢𓎟𓏏𓀂𓁐𓂝𓃭𓄹𓅱𓆤𓇯𓈗𓉔𓊃𓋨𓌅';

const EXPECTED_USER = '1';
const EXPECTED_PASS = '0';

const ENTER_TRANSITION = {
  duration: 0.4,
  ease: [0.16, 1, 0.3, 1],
};

export default function LoginGate({ onAuthenticated, isDark, onToggleTheme }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [shakeKey, setShakeKey] = useState(0);

  const handleSubmit = (event) => {
    event.preventDefault();

    if (username.trim() === EXPECTED_USER && password === EXPECTED_PASS) {
      setErrorMessage('');
      onAuthenticated();
      return;
    }

    setErrorMessage(
      'Acces refuzat. Verifică formatul: username must include minim 12 characters și password must include minim 8 characters.'
    );
    setShakeKey((prev) => prev + 1);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="g4-ambient-canvas relative flex min-h-screen flex-col bg-gray-50 text-slate-900 transition-colors duration-300 dark:bg-slate-950 dark:text-slate-100">
        {/* Top bar minimal: branding stânga, comutator temă dreapta */}
        <header className="w-full px-4 py-4 md:px-8">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
            <span className="whitespace-nowrap font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {PLAN_META.echipa}
            </span>

            <button
              type="button"
              role="switch"
              aria-checked={isDark}
              aria-label={isDark ? 'Comută la tema Light' : 'Comută la tema Dark'}
              onClick={onToggleTheme}
              className="inline-flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-slate-200/80 bg-white/80 text-slate-700 shadow-xs backdrop-blur-md transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/80 dark:text-amber-400 dark:hover:bg-slate-800"
            >
              {isDark ? (
                <Sun className="h-4.5 w-4.5 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="h-4.5 w-4.5 text-slate-700" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        {/* Zonă principală de autentificare */}
        <main className="flex flex-1 items-center justify-center px-4 pt-2 pb-12 md:px-8">
          <motion.div
            key={shakeKey}
            initial={shakeKey > 0 ? { x: 0 } : { opacity: 0, y: 16 }}
            animate={
              shakeKey > 0
                ? { x: [0, -8, 8, -5, 5, 0] }
                : { opacity: 1, y: 0 }
            }
            transition={
              shakeKey > 0
                ? { duration: 0.35, ease: 'easeOut' }
                : ENTER_TRANSITION
            }
            className="w-full max-w-md"
          >
            <div className="rounded-3xl border border-slate-200/80 bg-white/85 p-6 shadow-xl shadow-slate-900/5 backdrop-blur-xl sm:p-8 dark:border-slate-800/90 dark:bg-slate-900/75 dark:shadow-black/30">
              <div className="mb-7">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {PLAN_META.domeniu} <span aria-hidden="true">·</span> {PLAN_META.displayStart} –{' '}
                  {PLAN_META.displayEnd}
                </p>
                <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
                  {PLAN_META.proiect}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Introdu credențialele criptografice autorizate pentru a deschide spațiul de
                  monitorizare și raportare.
                </p>
              </div>

              <form onSubmit={handleSubmit} noValidate className="space-y-5">
                {/* Username */}
                <div className="space-y-2">
                  <div className="flex flex-col gap-0.5">
                    <label
                      htmlFor="g4-login-username"
                      className="text-sm font-semibold text-slate-800 dark:text-slate-200"
                    >
                      Username
                    </label>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      must include minim 12 characters (simboluri, glife, cifre și litere mari)
                    </p>
                  </div>

                  <div className="relative">
                    <User
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="g4-login-username"
                      name="username"
                      type="text"
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        if (errorMessage) setErrorMessage('');
                      }}
                      placeholder={USERNAME_DECOY_EXAMPLE}
                      className="font-hieroglyphs h-12 min-h-[48px] w-full rounded-xl border border-slate-200 bg-white pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950/90 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-400"
                    />
                  </div>

                  <p className="break-all text-xs text-slate-500 dark:text-slate-400">
                    <span>Exemplu: </span>
                    <span className="font-hieroglyphs text-[13px] leading-relaxed text-slate-700 dark:text-slate-300">
                      {USERNAME_DECOY_EXAMPLE}
                    </span>
                  </p>
                </div>

                {/* Password */}
                <div className="space-y-2">
                  <div className="flex flex-col gap-0.5">
                    <label
                      htmlFor="g4-login-password"
                      className="text-sm font-semibold text-slate-800 dark:text-slate-200"
                    >
                      Password
                    </label>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      must include minim 8 characters (cheie encriptată în secvență hieroglifică)
                    </p>
                  </div>

                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="g4-login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="off"
                      spellCheck={false}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorMessage) setErrorMessage('');
                      }}
                      placeholder={PASSWORD_DECOY_EXAMPLE}
                      className="font-hieroglyphs h-12 min-h-[48px] w-full rounded-xl border border-slate-200 bg-white pr-12 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950/90 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ascunde parola' : 'Arată parola'}
                      className="absolute top-1/2 right-1.5 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  <p className="break-all text-xs text-slate-500 dark:text-slate-400">
                    <span>Exemplu: </span>
                    <span className="font-hieroglyphs text-[13px] leading-relaxed text-slate-700 dark:text-slate-300">
                      {PASSWORD_DECOY_EXAMPLE}
                    </span>
                  </p>
                </div>

                {/* Eroare */}
                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-3 text-xs leading-relaxed text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/50 dark:text-rose-200"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="inline-flex h-12 min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-900/15 transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-800 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-600 dark:shadow-blue-500/20 dark:hover:bg-blue-500"
                >
                  <span>Autentificare</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>

              <p className="mt-6 border-t border-slate-200/80 pt-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Acces monitorizat pentru echipa {PLAN_META.echipa} · 90 de zile lucrătoare
              </p>
            </div>
          </motion.div>
        </main>
      </div>
    </MotionConfig>
  );
}
