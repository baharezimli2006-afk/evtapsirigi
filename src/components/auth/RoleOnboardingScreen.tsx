import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, GraduationCap, LogOut, ShieldCheck, Users } from 'lucide-react';
import { useEduTrack } from '../../context/EduTrackContext';
import { isMultiRoleExceptionEmail, isTeacherEduEmail } from '../../lib/supabase';
import type { UserRole } from '../../types/models';

export const RoleOnboardingScreen: React.FC = () => {
  const {
    authUser,
    profile,
    preferredOnboardingRole,
    hasPreselectedRegistrationRole,
    completeOnboarding,
    exitAppSession,
    isBusy,
    errorMessage,
    clearMessages,
  } = useEduTrack();

  const googleAvatar =
    profile?.photoUrl ||
    (authUser?.user_metadata?.avatar_url as string | undefined) ||
    (authUser?.user_metadata?.picture as string | undefined);
  const googleName =
    profile?.fullName ||
    (authUser?.user_metadata?.full_name as string | undefined) ||
    (authUser?.user_metadata?.name as string | undefined) ||
    authUser?.email?.split('@')[0] ||
    '';

  const userEmail = authUser?.email || profile?.email || '';
  const isExceptionAccount = isMultiRoleExceptionEmail(userEmail);
  const canRegisterAsTeacher = isTeacherEduEmail(userEmail);

  const [role, setRole] = useState<UserRole>(
    preferredOnboardingRole === 'TEACHER' && !canRegisterAsTeacher
      ? 'STUDENT'
      : preferredOnboardingRole
  );
  const [allowRoleChange, setAllowRoleChange] = useState<boolean>(
    !hasPreselectedRegistrationRole || (preferredOnboardingRole === 'TEACHER' && !canRegisterAsTeacher)
  );
  const [fullName, setFullName] = useState(googleName);
  const [teacherCode, setTeacherCode] = useState('');
  const [subject, setSubject] = useState('');
  const [gradeLevel, setGradeLevel] = useState('');
  const [studentJoinClassCode, setStudentJoinClassCode] = useState('');
  const [parentChildCode, setParentChildCode] = useState('');

  useEffect(() => {
    if (preferredOnboardingRole === 'TEACHER' && !canRegisterAsTeacher) {
      setRole('STUDENT');
      setAllowRoleChange(true);
    } else {
      setRole(preferredOnboardingRole);
    }
  }, [preferredOnboardingRole, canRegisterAsTeacher]);

  useEffect(() => {
    if (
      hasPreselectedRegistrationRole &&
      !(preferredOnboardingRole === 'TEACHER' && !canRegisterAsTeacher)
    ) {
      setAllowRoleChange(false);
    }
  }, [hasPreselectedRegistrationRole, preferredOnboardingRole, canRegisterAsTeacher]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await completeOnboarding({
      fullName,
      role,
      teacherCode: role === 'TEACHER' ? teacherCode : undefined,
      subject: role === 'TEACHER' ? subject : undefined,
      gradeLevel: role === 'STUDENT' ? gradeLevel : undefined,
      studentJoinClassCode: role === 'STUDENT' ? studentJoinClassCode : undefined,
      parentChildLinkCode: role === 'PARENT' ? parentChildCode : undefined,
    });
  };

  const roles: Array<{ id: UserRole; label: string; desc: string; icon: React.ReactNode }> = [
    {
      id: 'STUDENT',
      label: 'Şagird',
      desc: 'Şəxsi kabinet aç, tapşırıq və testləri işlə',
      icon: <GraduationCap className="h-5 w-5" />,
    },
    {
      id: 'TEACHER',
      label: 'Müəllim',
      desc: 'Sinif yarat, tapşırıq və test ver',
      icon: <BookOpen className="h-5 w-5" />,
    },
    {
      id: 'PARENT',
      label: 'Valideyn',
      desc: 'Övladının nəticələrini izlə',
      icon: <Users className="h-5 w-5" />,
    },
  ];

  const selectedRoleInfo = roles.find((r) => r.id === role) || roles[0];

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <div className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-6 shadow-xl md:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Şəxsi Kabinetin Tamamlanması
            </span>
            <h1 className="mt-3 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
              Xoş gəlmisiniz! Rolunuzu təsdiqləyin
            </h1>
          </div>
          <button
            type="button"
            onClick={exitAppSession}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <LogOut className="h-4 w-4" />
            Çıxış
          </button>
        </div>

        {/* Verified Google Account Banner */}
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-900/70 dark:bg-emerald-950/30">
          {googleAvatar ? (
            <img
              src={googleAvatar}
              alt={googleName || 'Google profili'}
              referrerPolicy="no-referrer"
              className="h-10 w-10 rounded-full object-cover ring-2 ring-emerald-500/30"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 font-bold text-white">
              {(googleName?.[0] || authUser?.email?.[0] || 'G').toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Google hesabı Supabase ilə təsdiqləndi
            </p>
            <p className="truncate text-xs text-slate-600 dark:text-slate-300">
              {authUser?.email || profile?.email}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {!allowRoleChange ? (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/80 p-4 dark:border-blue-800 dark:bg-blue-950/40">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
                  {selectedRoleInfo.icon}
                </div>
                <div>
                  <p className="text-xs font-bold text-blue-900 dark:text-blue-200">
                    Seçilmiş qeydiyyat rolu: {selectedRoleInfo.label}
                  </p>
                  <p className="text-[11px] text-blue-700 dark:text-blue-300">
                    {isExceptionAccount
                      ? 'İstisna hesab olaraq daxil olduqdan sonra da digər 2 rola sərbəst keçid edə biləcəksiniz.'
                      : 'Bu Google e-poçtu yalnız bu rola bağlanacaq və sonradan dəyişdirilə bilməz.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAllowRoleChange(true)}
                className="shrink-0 rounded-lg border border-blue-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-50 dark:border-blue-700 dark:bg-slate-900 dark:text-blue-300"
              >
                Dəyiş
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="grid gap-3 sm:grid-cols-3">
                {roles.map((r) => {
                  const selected = role === r.id;
                  const disabledTeacher = r.id === 'TEACHER' && !canRegisterAsTeacher;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      disabled={disabledTeacher}
                      onClick={() => {
                        if (disabledTeacher) return;
                        setRole(r.id);
                        clearMessages();
                      }}
                      className={`flex flex-col items-start rounded-2xl border p-4 text-left transition ${
                        disabledTeacher
                          ? 'cursor-not-allowed border-slate-200 bg-slate-100/70 opacity-60 dark:border-slate-800 dark:bg-slate-900/50'
                          : selected
                            ? 'border-blue-600 bg-blue-50/80 ring-2 ring-blue-600/20 dark:border-blue-500 dark:bg-blue-950/50'
                            : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                          selected
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {r.icon}
                      </div>
                      <span className="mt-3 font-display text-sm font-bold text-slate-900 dark:text-white">
                        {r.label}
                      </span>
                      <span className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {disabledTeacher ? 'Yalnız .edu / .edu.az mail tələb olunur' : r.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
              {!canRegisterAsTeacher && (
                <p className="rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2 text-[11px] font-medium text-amber-900 dark:border-amber-800/80 dark:bg-amber-950/40 dark:text-amber-200">
                  Müəllim qeydiyyatı yalnız <strong>.edu</strong> və ya <strong>.edu.az</strong>{' '}
                  ilə bitən hesablar üçündür. Hazırkı hesabınız ({userEmail}) Şagird və ya Valideyn
                  kimi qeydiyyatdan keçə bilər.
                </p>
              )}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Ad və Soyad *
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Məs: Aysel Məmmədova"
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          {role === 'TEACHER' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Məktəb Təsdiq Kodu {isExceptionAccount ? '(İxtiyari)' : '*'}
                </label>
                <input
                  type="text"
                  required={!isExceptionAccount}
                  value={teacherCode}
                  onChange={(e) => setTeacherCode(e.target.value)}
                  placeholder="EDU-2026"
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm uppercase outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {isExceptionAccount
                    ? 'İstisna hesab üçün təsdiq kodu və .edu mail məcburi deyil.'
                    : <>Müəllim səlahiyyəti serverdə yoxlanılır (məs: <span className="font-mono font-bold">EDU-2026</span>)</>}
                </p>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Tədris etdiyiniz fənn
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Məs: Biologiya"
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>
          )}

          {role === 'STUDENT' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Sinif (məs: 8A)
                </label>
                <input
                  type="text"
                  value={gradeLevel}
                  onChange={(e) => setGradeLevel(e.target.value)}
                  placeholder="8A"
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Müəllimin 5 Xanalı Sinif Kodu (ixtiyari)
                </label>
                <input
                  type="text"
                  maxLength={5}
                  value={studentJoinClassCode}
                  onChange={(e) =>
                    setStudentJoinClassCode(
                      e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, '')
                        .slice(0, 5)
                    )
                  }
                  placeholder="Məs: B8A4K"
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-mono text-sm font-bold tracking-wider uppercase outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Kodu daxil etsəniz, sinfə qoşulma istəyiniz müəllimə göndəriləcək (müəllim icazə verdikdən sonra aktiv olacaq).
                </p>
              </div>
            </div>
          )}

          {role === 'PARENT' && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Övladınızın Şagird Əlaqə Kodu (ixtiyari — sonra da daxil edə bilərsiniz)
              </label>
              <input
                type="text"
                value={parentChildCode}
                onChange={(e) => setParentChildCode(e.target.value)}
                placeholder="Məs: ST8A01"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm uppercase outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          )}

          {errorMessage && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200">
              {errorMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={isBusy}
            className="w-full rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:opacity-50"
          >
            {isBusy ? 'Kabinet yaradılır...' : 'Şəxsi Kabineti Yarat və Başla'}
          </button>
        </form>
      </div>
    </div>
  );
};
