import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useEduTrack } from '../../context/EduTrackContext';
import { firebaseMissingVars, isFirebaseConfigured } from '../../lib/firebase';
import type { UserRole } from '../../types/models';

export const AuthScreen: React.FC = () => {
  const { loginWithGoogle, enterDemoMode, isBusy, errorMessage, clearMessages } = useEduTrack();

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
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-blue-700 shadow-xs dark:border-blue-800 dark:bg-slate-900/80 dark:text-blue-300">
            <ShieldCheck className="h-4 w-4" />
            Firebase Auth & Firestore Təhlükəsizlik Sistemi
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

            {!isFirebaseConfigured && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
                <p className="font-bold">Firebase mühit dəyişənləri hələ əlavə edilməyib:</p>
                <p className="mt-1">
                  Canlı Google girişi və Firestore sinxronizasiyası üçün Vercel və ya{' '}
                  <code className="rounded bg-amber-100 px-1 py-0.5 dark:bg-amber-900">.env.local</code>{' '}
                  faylında bu dəyişənləri təyin edin: {firebaseMissingVars.join(', ')}. Hələlik
                  aşağıdakı <strong>İnteraktiv Demo Rejimi</strong> ilə bütün funksiyaları sınaqdan
                  keçirə bilərsiniz.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                disabled={isBusy || !isFirebaseConfigured}
                onClick={loginWithGoogle}
                className="inline-flex min-h-12 items-center justify-center gap-3 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81"
                  />
                </svg>
                {isBusy ? 'Daxil olunur...' : 'Google Hesabı ilə Daxil Ol'}
              </button>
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
                Qeydiyyatsız bütün rolları və real iş məntiqini sınaqdan keçirin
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
    </div>
  );
};
