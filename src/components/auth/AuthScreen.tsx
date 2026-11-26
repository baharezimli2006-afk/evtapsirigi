import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clipboard,
  GraduationCap,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { useEduTrack } from '../../context/EduTrackContext';
import {
  clearRuntimeFirebaseConfig,
  DEFAULT_DATABASE_ID,
  isFirebaseConfigured,
  isFirebaseFromRuntimeStorage,
  parseFirebaseConfigSnippet,
  saveRuntimeFirebaseConfig,
} from '../../lib/firebase';
import type { UserRole } from '../../types/models';
import { Modal } from '../ui/Common';

export const AuthScreen: React.FC = () => {
  const { loginWithGoogle, enterDemoMode, isBusy, errorMessage, clearMessages } = useEduTrack();

  const [setupOpen, setSetupOpen] = useState(false);
  const [snippet, setSnippet] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [authDomain, setAuthDomain] = useState('gen-lang-client-0032998276.firebaseapp.com');
  const [projectId, setProjectId] = useState('gen-lang-client-0032998276');
  const [storageBucket, setStorageBucket] = useState('gen-lang-client-0032998276.firebasestorage.app');
  const [messagingSenderId, setMessagingSenderId] = useState('799480613510');
  const [appId, setAppId] = useState('');
  const [setupError, setSetupError] = useState<string | null>(null);
  const [copiedVercelEnv, setCopiedVercelEnv] = useState(false);

  const handleSnippetChange = (val: string) => {
    setSnippet(val);
    const parsed = parseFirebaseConfigSnippet(val);
    if (parsed.apiKey) setApiKey(parsed.apiKey);
    if (parsed.authDomain) setAuthDomain(parsed.authDomain);
    if (parsed.projectId) setProjectId(parsed.projectId);
    if (parsed.storageBucket) setStorageBucket(parsed.storageBucket);
    if (parsed.messagingSenderId) setMessagingSenderId(parsed.messagingSenderId);
    if (parsed.appId) setAppId(parsed.appId);
  };

  const handleSaveRuntimeConfig = (e: React.FormEvent) => {
    e.preventDefault();
    setSetupError(null);
    try {
      saveRuntimeFirebaseConfig({
        apiKey,
        authDomain,
        projectId,
        storageBucket,
        messagingSenderId,
        appId,
        databaseId: DEFAULT_DATABASE_ID,
      });
    } catch (err) {
      setSetupError((err as Error).message);
    }
  };

  const handleCopyVercelEnv = async () => {
    const text = [
      `VITE_FIREBASE_API_KEY=${apiKey || 'BURAYA_API_KEY_YAZIN'}`,
      `VITE_FIREBASE_AUTH_DOMAIN=${authDomain}`,
      `VITE_FIREBASE_PROJECT_ID=${projectId}`,
      `VITE_FIREBASE_STORAGE_BUCKET=${storageBucket}`,
      `VITE_FIREBASE_MESSAGING_SENDER_ID=${messagingSenderId}`,
      `VITE_FIREBASE_APP_ID=${appId || 'BURAYA_WEB_APP_ID_YAZIN'}`,
      `VITE_FIREBASE_DATABASE_ID=${DEFAULT_DATABASE_ID}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedVercelEnv(true);
      window.setTimeout(() => setCopiedVercelEnv(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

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
            {isFirebaseFromRuntimeStorage && (
              <button
                type="button"
                onClick={clearRuntimeFirebaseConfig}
                className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Yerli Firebase Ayarını Sıfırla
              </button>
            )}
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-blue-700 shadow-xs dark:border-blue-800 dark:bg-slate-900/80 dark:text-blue-300">
              <ShieldCheck className="h-4 w-4" />
              {isFirebaseConfigured ? 'Firebase Qoşuludur' : 'Demo & Bulud Dəstəyi'}
            </div>
          </div>
        </header>

        {/* Hero Section */}
        <div className="grid items-center gap-8 rounded-3xl border border-slate-200/80 bg-white/90 p-6 shadow-xl backdrop-blur-sm md:p-10 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
              <Sparkles className="h-3.5 w-3.5" />
              Müəllim • Şagird • Valideyn Ekosistemi
            </div>
            <h1 className="font-display text-3xl leading-tight font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
              Sinifləri, tapşırıqları və{' '}
              <span className="bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent">
                5 dərsdən bir mövzu təkrarını
              </span>{' '}
              vahid məkanda idarə edin
            </h1>
            <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300">
              Müəllimlər üçün elektron qiymətləndirmə və hesabatlar, şagirdlər üçün fayl yükləmə və
              avtomatik yoxlanılan testlər, valideynlər üçün real vaxtda şəffaf izləmə.
            </p>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {[
                '5 dərs tamamlandıqda avtomatik təkrar testi',
                'PDF, DOCX, JPG, PNG tapşırıq qəbulu',
                '6 müxtəlif sual tipi və vaxt limiti',
                'CSV və Çap (PDF) hesabat ixracı',
              ].map((feat) => (
                <div
                  key={feat}
                  className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>

            {errorMessage && (
              <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/70 dark:text-red-200">
                <span>{errorMessage}</span>
                <button type="button" onClick={clearMessages} className="ml-3 text-xs font-bold underline">
                  Bağla
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {isFirebaseConfigured ? (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={loginWithGoogle}
                  className="inline-flex min-h-12 items-center justify-center gap-3 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700 disabled:opacity-50"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81"
                    />
                  </svg>
                  {isBusy ? 'Daxil olunur...' : 'Google Hesabı ilə Daxil Ol'}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => enterDemoMode('TEACHER')}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700"
                  >
                    <Sparkles className="h-4 w-4" />
                    Platformaya Daxil Ol (Demo)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSetupOpen(true)}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
                  >
                    <Settings2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    Canlı Firebase Qoş
                  </button>
                </>
              )}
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

      {/* In-App Firebase Setup Modal */}
      <Modal
        open={setupOpen}
        onClose={() => setSetupOpen(false)}
        title="Canlı Firebase Bağlantısı"
        subtitle="Firebase Console-dan aldığınız Veb konfiqurasiyasını yapışdırın və ya Vercel mühit dəyişənlərini kopyalayın"
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSaveRuntimeConfig} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Firebase `firebaseConfig` kodunu buraya yapışdırın (avtomatik doldurur)
            </label>
            <textarea
              rows={4}
              value={snippet}
              onChange={(e) => handleSnippetChange(e.target.value)}
              placeholder={`const firebaseConfig = {\n  apiKey: "...",\n  authDomain: "...",\n  projectId: "...",\n  appId: "..."\n};`}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                apiKey *
              </label>
              <input
                type="text"
                required
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Firebase Web API Key"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                appId (Web) *
              </label>
              <input
                type="text"
                required
                value={appId}
                onChange={(e) => setAppId(e.target.value)}
                placeholder="1:799480613510:web:..."
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                projectId *
              </label>
              <input
                type="text"
                required
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                authDomain *
              </label>
              <input
                type="text"
                required
                value={authDomain}
                onChange={(e) => setAuthDomain(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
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
