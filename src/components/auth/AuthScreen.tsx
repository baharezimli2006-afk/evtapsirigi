import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clipboard,
  Database,
  GraduationCap,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { useEduTrack } from '../../context/EduTrackContext';
import {
  clearRuntimeSupabaseConfig,
  isSupabaseConfigured,
  isSupabaseFromRuntimeStorage,
  saveRuntimeSupabaseConfig,
} from '../../lib/supabase';
import type { UserRole } from '../../types/models';
import { Modal } from '../ui/Common';

export const AuthScreen: React.FC = () => {
  const {
    preferredOnboardingRole,
    setPreferredOnboardingRole,
    loginWithGoogle,
    enterDemoMode,
    isBusy,
    errorMessage,
    clearMessages,
  } = useEduTrack();

  const [authTab, setAuthTab] = useState<'REGISTER' | 'LOGIN'>('REGISTER');
  const [setupOpen, setSetupOpen] = useState(false);
  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [supabaseAnonKey, setSupabaseAnonKey] = useState('');
  const [setupError, setSetupError] = useState<string | null>(null);
  const [copiedVercelEnv, setCopiedVercelEnv] = useState(false);
  const [copiedRedirect, setCopiedRedirect] = useState(false);

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const callbackPreview = `${currentOrigin || 'https://sizin-sayt.vercel.app'}/auth/callback`;

  const handleGoogleAction = async (mode: 'REGISTER' | 'LOGIN', role?: UserRole) => {
    const targetRole = role ?? preferredOnboardingRole;
    if (mode === 'REGISTER') {
      setPreferredOnboardingRole(targetRole);
    }
    if (!isSupabaseConfigured) {
      setSetupOpen(true);
      return;
    }
    await loginWithGoogle(mode === 'REGISTER' ? targetRole : undefined, mode);
  };

  const handleSaveRuntimeConfig = (e: React.FormEvent) => {
    e.preventDefault();
    setSetupError(null);
    try {
      saveRuntimeSupabaseConfig({
        url: supabaseUrl,
        anonKey: supabaseAnonKey,
      });
    } catch (err) {
      setSetupError((err as Error).message);
    }
  };

  const handleCopyVercelEnv = async () => {
    const text = [
      `VITE_SUPABASE_URL=${supabaseUrl || 'https://YOUR_PROJECT_REF.supabase.co'}`,
      `VITE_SUPABASE_ANON_KEY=${supabaseAnonKey || 'YOUR_SUPABASE_ANON_PUBLIC_KEY'}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedVercelEnv(true);
      window.setTimeout(() => setCopiedVercelEnv(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleCopyCallback = async () => {
    try {
      await navigator.clipboard.writeText(callbackPreview);
      setCopiedRedirect(true);
      window.setTimeout(() => setCopiedRedirect(false), 2000);
    } catch {
      // ignore
    }
  };

  const registrationRoles: Array<{
    role: UserRole;
    label: string;
    shortLabel: string;
    hint: string;
    icon: React.ReactNode;
  }> = [
    {
      role: 'STUDENT',
      label: 'Şagird Qeydiyyatı',
      shortLabel: 'Şagird',
      hint: 'Siniflərə qoşul, tapşırıq və testləri işlə',
      icon: <GraduationCap className="h-4 w-4" />,
    },
    {
      role: 'TEACHER',
      label: 'Müəllim Qeydiyyatı',
      shortLabel: 'Müəllim',
      hint: 'Sinif yarat, tapşırıq paylaş və qiymətləndir',
      icon: <BookOpen className="h-4 w-4" />,
    },
    {
      role: 'PARENT',
      label: 'Valideyn Qeydiyyatı',
      shortLabel: 'Valideyn',
      hint: 'Övladının nəticələrini canlı izlə',
      icon: <Users className="h-4 w-4" />,
    },
  ];

  const selectedRoleShortLabel =
    registrationRoles.find((r) => r.role === preferredOnboardingRole)?.shortLabel || 'Şagird';

  const demoCards: Array<{
    role: UserRole;
    title: string;
    subtitle: string;
    badge: string;
    icon: React.ReactNode;
    accent: string;
  }> = [
    {
      role: 'TEACHER',
      title: 'Müəllim Demo',
      subtitle: 'Siniflər, 5 dərs dövrü, tapşırıq qiymətləndirmə və testlər',
      badge: 'Nigar Məmmədova',
      icon: <BookOpen className="h-5 w-5" />,
      accent: 'from-blue-600 to-indigo-700',
    },
    {
      role: 'STUDENT',
      title: 'Şagird Demo',
      subtitle: 'Tapşırıq yükləmə, vaxtlı testlər və fərdi analitika',
      badge: 'Aysel Məmmədova',
      icon: <GraduationCap className="h-5 w-5" />,
      accent: 'from-violet-600 to-purple-700',
    },
    {
      role: 'PARENT',
      title: 'Valideyn Demo',
      subtitle: 'Övladın nəticələri, müəllim rəyləri və bildirişlər',
      badge: 'Kamal Məmmədov',
      icon: <Users className="h-5 w-5" />,
      accent: 'from-cyan-600 to-teal-700',
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/40 to-indigo-50/60 px-4 py-8 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950/30">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Top Brand Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/assets/edutrack-icon.jpg"
              alt="EduTrack loqosu"
              className="h-11 w-11 rounded-xl object-cover shadow-md ring-2 ring-blue-600/20"
            />
            <div>
              <span className="font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                EduTrack
              </span>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Rəqəmsal Təhsil və Sinif İdarəetmə Platforması
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isSupabaseFromRuntimeStorage && (
              <button
                type="button"
                onClick={clearRuntimeSupabaseConfig}
                className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Yerli Supabase Ayarını Sıfırla
              </button>
            )}
            <button
              type="button"
              onClick={() => setSetupOpen(true)}
              className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-blue-700 shadow-xs transition hover:bg-blue-50 dark:border-blue-800 dark:bg-slate-900/90 dark:text-blue-300"
            >
              <Database className="h-4 w-4" />
              {isSupabaseConfigured ? 'Supabase & Google Auth Aktivdir' : 'Supabase Bulud Ayarları'}
            </button>
          </div>
        </header>

        {/* Hero & Google Registration Section */}
        <div className="grid items-center gap-8 rounded-3xl border border-slate-200/80 bg-white/90 p-6 shadow-xl backdrop-blur-sm md:p-10 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
              <Sparkles className="h-3.5 w-3.5" />
              Supabase + Google OAuth ilə Şəxsi Kabinet
            </div>
            <h1 className="font-display text-3xl leading-tight font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
              Google hesabınızla{' '}
              <span className="bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent">
                şəxsi kabinetinizi yaradın
              </span>{' '}
              və sinifləri idarə edin
            </h1>
            <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300">
              Müəllimlər öz Google hesabı ilə sinif və 5-dərs təkrar testləri yaradır, şagirdlər
              isə parolsuz şəkildə öz hesabları ilə daxil olub tapşırıqları yükləyir və nəticələrini
              izləyir.
            </p>

            {/* Auth Mode Tabs: Yeni Qeydiyyat vs Mövcud Hesabla Giriş */}
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-950/70">
              <button
                type="button"
                onClick={() => {
                  setAuthTab('REGISTER');
                  clearMessages();
                }}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                  authTab === 'REGISTER'
                    ? 'bg-white text-blue-700 shadow-xs dark:bg-slate-800 dark:text-blue-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Yeni Qeydiyyat (Rol Seç)
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('LOGIN');
                  clearMessages();
                }}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                  authTab === 'LOGIN'
                    ? 'bg-white text-blue-700 shadow-xs dark:bg-slate-800 dark:text-blue-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Mövcud Hesabla Giriş
              </button>
            </div>

            {authTab === 'REGISTER' ? (
              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  1. Qeydiyyat rolunu seçin (hər e-poçt yalnız 1 rola bağlanır):
                </p>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {registrationRoles.map((item) => {
                    const active = preferredOnboardingRole === item.role;
                    return (
                      <button
                        key={item.role}
                        type="button"
                        onClick={() => setPreferredOnboardingRole(item.role)}
                        className={`flex flex-col items-start rounded-2xl border p-3 text-left transition ${
                          active
                            ? 'border-blue-600 bg-blue-50/90 ring-2 ring-blue-600/20 dark:border-blue-500 dark:bg-blue-950/50'
                            : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                              active
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {item.icon}
                          </span>
                          <span className="font-display text-xs font-bold text-slate-900 dark:text-white">
                            {item.label}
                          </span>
                        </div>
                        <span className="mt-1.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                          {item.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {preferredOnboardingRole === 'TEACHER' && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2 text-xs font-medium text-amber-900 dark:border-amber-800/80 dark:bg-amber-950/40 dark:text-amber-200">
                    Qeyd: Müəllim kimi yalnız sonu <strong>.edu</strong> və ya{' '}
                    <strong>.edu.az</strong> ilə bitən rəsmi təhsil Google hesabları (məs:
                    ad@code.edu.az) qeydiyyat yarada bilər.
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300">
                Əvvəl Google hesabınızla qeydiyyatdan keçmisinizsə, birbaşa aşağıdakı düymə ilə
                daxil olun — sistem sizi avtomatik olaraq öz təsdiqlənmiş rolunuzun (
                <strong>Müəllim</strong>, <strong>Şagird</strong> və ya{' '}
                <strong>Valideyn</strong>) kabinetinə yönləndirəcək.
              </div>
            )}

            {errorMessage && (
              <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/70 dark:text-red-200">
                <span>{errorMessage}</span>
                <button
                  type="button"
                  onClick={clearMessages}
                  className="ml-3 text-xs font-bold underline"
                >
                  Bağla
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleGoogleAction(authTab)}
                className="inline-flex min-h-12 items-center justify-center gap-3 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700 disabled:opacity-50"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81"
                  />
                </svg>
                {isBusy
                  ? 'Google ilə yönləndirilir...'
                  : authTab === 'REGISTER'
                    ? `${selectedRoleShortLabel} kimi Google ilə daxil ol`
                    : 'Google ilə daxil ol'}
              </button>

              {!isSupabaseConfigured && (
                <button
                  type="button"
                  onClick={() => setSetupOpen(true)}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-bold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
                >
                  <Settings2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  Supabase-i Aktivləşdir
                </button>
              )}
            </div>

            <div className="grid gap-2 pt-1 sm:grid-cols-2">
              {[
                'İlk girişdə avtomatik profil yaradılır',
                'Müəllim rolu server tərəfli kodla təsdiqlənir',
                'Row Level Security (RLS) ilə tam məxfilik',
                'Şagirdlərə unikal ST əlaqə kodu verilir',
              ].map((feat) => (
                <div
                  key={feat}
                  className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 shadow-lg dark:border-slate-700">
              <img
                src="/assets/edutrack-hero.jpg"
                alt="EduTrack rəqəmsal sinif illüstrasiyası"
                className="h-64 w-full object-cover sm:h-80"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent p-5 text-white">
                <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                  <Award className="h-4 w-4" />
                  Real vaxtlı sinif analitikası
                </div>
                <p className="mt-1 text-sm font-bold">
                  Tapşırıqlar, testlər və valideyn əlaqəsi tək platformada
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Demo Mode Selector */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                İnteraktiv Demo Rejimi
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Qeydiyyatsız bütün rolları və real iş məntiqini dərhal sınaqdan keçirin
              </p>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {demoCards.map((card) => (
              <button
                key={card.role}
                type="button"
                onClick={() => enterDemoMode(card.role)}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${card.accent} text-white shadow-sm`}
                    >
                      {card.icon}
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {card.badge}
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold text-slate-900 dark:text-white">
                    {card.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {card.subtitle}
                  </p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 group-hover:gap-2.5 dark:text-blue-400">
                  <span>Demo ilə daxil ol</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-all" />
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* In-App Supabase Setup Modal */}
      <Modal
        open={setupOpen}
        onClose={() => setSetupOpen(false)}
        title="Supabase + Google Qeydiyyatını Aktivləşdir"
        subtitle="Hər istifadəçinin Google hesabı ilə qeydiyyatdan keçməsi üçün Supabase bağlantısı"
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSaveRuntimeConfig} className="space-y-4">
          <div className="space-y-2 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-slate-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-slate-200">
            <p className="flex items-center gap-1.5 font-bold text-blue-800 dark:text-blue-300">
              <ShieldCheck className="h-4 w-4" />
              Supabase Dashboard-da edilməli addımlar:
            </p>
            <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
              Bu pəncərə Vercel-də Supabase mühit dəyişənləri hələ əlavə edilmədikdə (və ya əlavə
              edildikdən sonra <strong>Redeploy</strong> olunmadıqda) görünür. Dərhal yoxlamaq üçün
              Supabase → <strong>Project Settings → API / API Keys</strong> bölməsindən məlumatları
              buraya daxil edə bilərsiniz:
            </p>
            <ol className="list-decimal space-y-1 pl-4">
              <li>
                <strong>SQL Editor</strong> bölməsində layihədəki{' '}
                <code>supabase/schema.sql</code> faylını icra edin (cədvəllər, RLS və avtomatik
                profil triggeri yaranır).
              </li>
              <li>
                <strong>Authentication → Providers → Google</strong> bölməsini aktiv edib Google
                Cloud Client ID / Secret daxil edin.
              </li>
              <li>
                <strong>Authentication → URL Configuration → Redirect URLs</strong> siyahısına bu
                ünvanı əlavə edin:{' '}
                <button
                  type="button"
                  onClick={handleCopyCallback}
                  className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 font-mono font-bold text-blue-700 shadow-xs dark:bg-slate-900 dark:text-blue-300"
                >
                  {callbackPreview}
                  <Clipboard className="h-3 w-3" />
                  {copiedRedirect && <span className="text-emerald-600">✓</span>}
                </button>
              </li>
            </ol>
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Project URL (VITE_SUPABASE_URL) *
              </label>
              <input
                type="url"
                required
                value={supabaseUrl}
                onChange={(e) => setSupabaseUrl(e.target.value)}
                placeholder="https://xxxxxxxxxxxx.supabase.co"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Anon / Publishable Key (VITE_SUPABASE_ANON_KEY) *
              </label>
              <textarea
                rows={3}
                required
                value={supabaseAnonKey}
                onChange={(e) => setSupabaseAnonKey(e.target.value)}
                placeholder="eyJ... (anon public) və ya sb_publishable_..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-mono text-xs outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              />
              <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-400">
                Təhlükəsizlik: Heç vaxt məxfi <code>service_role</code> və ya{' '}
                <code>sb_secret_</code> açarını buraya yazmayın.
              </p>
            </div>
          </div>

          {setupError && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:bg-red-950/60 dark:text-red-300">
              {setupError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={handleCopyVercelEnv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              <Clipboard className="h-3.5 w-3.5" />
              {copiedVercelEnv ? 'Vercel .env kopyalandı!' : 'Vercel üçün .env kopyala'}
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSetupOpen(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold"
              >
                Bağla
              </button>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                Qoş və Aktivləşdir
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
