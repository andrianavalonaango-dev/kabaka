import React, { useState } from 'react';
import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Home,
  ArrowRight,
  CalendarDays,
  BookOpen,
  Users,
  ShieldCheck,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { AuthActionResult } from '../services/authService';
import { isSupabaseConfigured } from '../services/supabaseClient';

interface AuthPageProps {
  isPasswordRecovery?: boolean;
  onRegister: (input: {
    name: string;
    email: string;
    password: string;
    circleName?: string;
  }) => Promise<AuthActionResult>;
  onLogin: (input: { email: string; password: string }) => Promise<AuthActionResult>;
  onResetPassword: (email: string) => Promise<{ ok?: boolean; message?: string; error?: string }>;
  onUpdateRecoveryPassword?: (newPassword: string) => Promise<{ ok?: boolean; error?: string }>;
}

function KabakaPotLogo() {
  return (
    <div className="w-16 h-16 rounded-[22px] bg-gradient-to-br from-[#FF8C6B] to-coral-500 shadow-coral flex items-center justify-center ring-[5px] ring-white">
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-9 h-9 text-white"
        aria-hidden="true"
      >
        <path
          d="M12.5 11.5c0-1.9 1.6-2.1 1.6-4S12.5 5.4 12.5 4.5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M18 11c0-2.1 1.6-2.3 1.6-4.4S18 4.4 18 3.5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M23.5 11.5c0-1.9 1.6-2.1 1.6-4s-1.6-2.1-1.6-3"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <rect x="8" y="14" width="20" height="2.4" rx="1.2" fill="currentColor" />
        <rect x="4.5" y="18.2" width="4.5" height="2.8" rx="1.4" fill="currentColor" />
        <rect x="27" y="18.2" width="4.5" height="2.8" rx="1.4" fill="currentColor" />
        <path
          d="M8.5 17.8h19v6.7a6.5 6.5 0 0 1-6.5 6.5h-6a6.5 6.5 0 0 1-6.5-6.5v-6.7Z"
          fill="currentColor"
        />
      </svg>
    </div>
  );
}

export const AuthPage: React.FC<AuthPageProps> = ({
  isPasswordRecovery = false,
  onRegister,
  onLogin,
  onResetPassword,
  onUpdateRecoveryPassword,
}) => {
  const [mode, setMode] = useState<'register' | 'login' | 'reset'>(
    isPasswordRecovery ? 'reset' : 'register'
  );
  const [name, setName] = useState('');
  const [circleName, setCircleName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      if (isPasswordRecovery && onUpdateRecoveryPassword) {
        const res = await onUpdateRecoveryPassword(password);
        if (res.error) {
          setError(res.error);
        } else {
          setPassword('');
          setSuccessMsg('Nouveau mot de passe enregistré !');
        }
        return;
      }

      if (mode === 'register') {
        const res = await onRegister({ name, email, password, circleName });
        if (res.error) {
          setError(res.error);
        } else if (res.needsEmailConfirmation) {
          setSuccessMsg(
            res.message ??
              'Compte créé ! Vérifiez votre boîte mail pour confirmer votre inscription.'
          );
          setPassword('');
          setMode('login');
        }
      } else if (mode === 'login') {
        const res = await onLogin({ email, password });
        if (res.error) setError(res.error);
      } else {
        const res = await onResetPassword(email);
        if (res.error) {
          setError(res.error);
        } else {
          setSuccessMsg(
            res.message ??
              'Un email de réinitialisation vient de vous être envoyé.'
          );
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full flex justify-center">
      <main className="relative w-full max-w-[460px] min-h-[100dvh] bg-gradient-to-b from-[#F5FBF9] via-[#F8FCFB] to-[#EEF7F4] sm:my-4 sm:min-h-[calc(100dvh-2rem)] sm:rounded-[38px] sm:shadow-[0_24px_60px_-15px_rgba(31,41,55,0.14)] sm:border sm:border-white/90 px-6 py-8 flex flex-col justify-between overflow-x-clip">
        <div className="space-y-6 animate-screen">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center pt-4 space-y-3">
            <KabakaPotLogo />
            <div>
              <h1 className="text-[30px] font-extrabold tracking-tight text-coral-500 leading-none">
                Kabaka
              </h1>
              <p className="text-[13.5px] text-ink-500 mt-1.5 max-w-[290px] leading-snug">
                Votre espace personnel pour organiser vos plats, planifier la semaine et partager vos recettes.
              </p>
            </div>
          </div>

          {/* Warning if Supabase env vars are missing */}
          {!isSupabaseConfigured && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-3 flex items-start gap-2.5 text-[12px] text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Configuration Supabase requise</p>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  Ajoutez <code className="font-mono">VITE_SUPABASE_URL</code> et{' '}
                  <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> dans{' '}
                  <code className="font-mono">.env.local</code> pour activer l’authentification.
                </p>
              </div>
            </div>
          )}

          {/* Segmented Switch */}
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-white border border-mint-100 shadow-card">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
                setSuccessMsg(null);
              }}
              className={`py-2.5 rounded-xl text-[13px] font-bold transition-all ${
                mode === 'register'
                  ? 'bg-coral-500 text-white shadow-sm'
                  : 'text-ink-500 hover:text-ink-900'
              }`}
            >
              Créer un compte
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setSuccessMsg(null);
              }}
              className={`py-2.5 rounded-xl text-[13px] font-bold transition-all ${
                mode === 'login' || mode === 'reset'
                  ? 'bg-coral-500 text-white shadow-sm'
                  : 'text-ink-500 hover:text-ink-900'
              }`}
            >
              Se connecter
            </button>
          </div>

          {/* Auth Form Card */}
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-[28px] p-5 shadow-soft border border-white space-y-3.5"
          >
            <div>
              <h2 className="text-[17px] font-extrabold text-ink-900">
                {isPasswordRecovery
                  ? 'Nouveau mot de passe'
                  : mode === 'register'
                  ? 'Bienvenue dans votre cuisine'
                  : mode === 'login'
                  ? 'Bon retour parmi nous'
                  : 'Mot de passe oublié'}
              </h2>
              <p className="text-[12px] text-ink-500 mt-0.5">
                {isPasswordRecovery
                  ? 'Choisissez un nouveau mot de passe pour votre compte Kabaka.'
                  : mode === 'register'
                  ? 'Créez votre profil pour démarrer un carnet synchronisé.'
                  : mode === 'login'
                  ? 'Connectez-vous pour retrouver vos recettes et votre planning.'
                  : 'Saisissez votre adresse email pour recevoir un lien de réinitialisation.'}
              </p>
            </div>

            {mode === 'register' && (
              <>
                <div className="space-y-1">
                  <label htmlFor="auth-name" className="text-[11.5px] font-semibold text-ink-600 px-1">
                    Prénom ou nom
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-ink-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex. Nadia"
                      className="w-full h-12 pl-10 pr-4 rounded-2xl border border-gray-200 bg-[#FAFDFC] text-[14px] text-ink-900 placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-coral-400/40 focus:border-coral-400 transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="auth-circle" className="text-[11.5px] font-semibold text-ink-600 px-1">
                    Nom de votre foyer / cercle <span className="text-ink-400 font-normal">(optionnel)</span>
                  </label>
                  <div className="relative">
                    <Home className="w-4 h-4 text-ink-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-circle"
                      type="text"
                      value={circleName}
                      onChange={(e) => setCircleName(e.target.value)}
                      placeholder="Ex. Cuisine familiale"
                      className="w-full h-12 pl-10 pr-4 rounded-2xl border border-gray-200 bg-[#FAFDFC] text-[14px] text-ink-900 placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-coral-400/40 focus:border-coral-400 transition-all"
                    />
                  </div>
                </div>
              </>
            )}

            {!isPasswordRecovery && (
              <div className="space-y-1">
                <label htmlFor="auth-email" className="text-[11.5px] font-semibold text-ink-600 px-1">
                  Adresse email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-ink-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="vous@exemple.com"
                    className="w-full h-12 pl-10 pr-4 rounded-2xl border border-gray-200 bg-[#FAFDFC] text-[14px] text-ink-900 placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-coral-400/40 focus:border-coral-400 transition-all"
                  />
                </div>
              </div>
            )}

            {(mode !== 'reset' || isPasswordRecovery) && (
              <div className="space-y-1">
                <div className="flex items-center justify-between px-1">
                  <label htmlFor="auth-password" className="text-[11.5px] font-semibold text-ink-600">
                    {isPasswordRecovery ? 'Nouveau mot de passe' : 'Mot de passe'}
                  </label>
                  {mode === 'login' && !isPasswordRecovery && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setError(null);
                        setSuccessMsg(null);
                      }}
                      className="text-[11.5px] font-bold text-coral-500 hover:underline"
                    >
                      Mot de passe oublié ?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-ink-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 caractères"
                    className="w-full h-12 pl-10 pr-11 rounded-2xl border border-gray-200 bg-[#FAFDFC] text-[14px] text-ink-900 placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-coral-400/40 focus:border-coral-400 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-600 p-1"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {successMsg && (
              <div className="rounded-2xl bg-pastel-mint border border-mint-200 px-3.5 py-2.5 text-[12px] font-semibold text-pastel-mint-text">
                {successMsg}
              </div>
            )}

            {error && (
              <div className="rounded-2xl bg-red-50 border border-red-200/70 px-3.5 py-2.5 text-[12px] font-semibold text-red-600">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 rounded-2xl bg-coral-500 hover:bg-coral-600 disabled:opacity-65 text-white font-extrabold text-[14.5px] shadow-coral flex items-center justify-center gap-2 transition-all active:scale-[0.99] mt-1"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Patientez...</span>
                </>
              ) : (
                <>
                  <span>
                    {isPasswordRecovery
                      ? 'Enregistrer le mot de passe'
                      : mode === 'register'
                      ? 'Créer mon espace Kabaka'
                      : mode === 'login'
                      ? 'Accéder à mon espace'
                      : 'Envoyer le lien par email'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            {mode === 'reset' && !isPasswordRecovery && (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className="w-full text-center text-[12px] font-bold text-ink-500 hover:text-ink-900 pt-1"
              >
                Retour à la connexion
              </button>
            )}
          </form>

          {/* Compact overview of what's inside */}
          <div className="grid grid-cols-3 gap-2.5">
            {[
              { icon: BookOpen, label: 'Carnet de recettes', bg: 'bg-pastel-mint text-pastel-mint-text' },
              { icon: CalendarDays, label: 'Planning semaine', bg: 'bg-pastel-sky text-pastel-sky-text' },
              { icon: Users, label: 'Cercle partagé', bg: 'bg-pastel-lavender text-pastel-lavender-text' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="bg-white/85 rounded-2xl p-3 border border-white shadow-card flex flex-col items-center text-center gap-1.5"
                >
                  <span className={`w-8 h-8 rounded-xl flex items-center justify-center ${item.bg}`}>
                    <Icon className="w-4 h-4" strokeWidth={2} />
                  </span>
                  <span className="text-[10.5px] font-bold text-ink-600 leading-tight">
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer note */}
        <div className="pt-6 flex items-center justify-center gap-1.5 text-[11px] font-medium text-ink-400">
          <ShieldCheck className="w-3.5 h-3.5 text-mint-500" />
          <span>Authentification sécurisée via Supabase Auth</span>
        </div>
      </main>
    </div>
  );
};
