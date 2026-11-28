import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  ClipboardList,
  Clock,
  GraduationCap,
  Send,
  XCircle,
} from 'lucide-react';
import { useEduTrack } from '../../context/EduTrackContext';
import { computeStudentAnalytics, daysRemainingLabel, formatDateTimeAz } from '../../lib/analytics';
import {
  CopyCodeChip,
  EmptyState,
  StatCard,
  StatusBadge,
  SubmissionStatusBadge,
} from '../ui/Common';

export const StudentDashboard: React.FC = () => {
  const {
    profile,
    classrooms,
    classroomJoinRequests,
    assignments,
    submissions,
    quizzes,
    quizAttempts,
    joinClassroomByCode,
    setActiveTab,
    isBusy,
  } = useEduTrack();

  const [joinCode, setJoinCode] = useState('');

  const studentId = profile?.userId ?? '';
  const summary = useMemo(
    () => computeStudentAnalytics(studentId, assignments, submissions, quizAttempts),
    [studentId, assignments, submissions, quizAttempts]
  );

  const myJoinRequests = useMemo(
    () =>
      classroomJoinRequests.filter(
        (r) => r.studentId === studentId && r.status !== 'APPROVED'
      ),
    [classroomJoinRequests, studentId]
  );

  const subByAsg = useMemo(() => {
    const map = new Map<string, (typeof submissions)[number]>();
    submissions.filter((s) => s.studentId === studentId).forEach((s) => map.set(s.assignmentId, s));
    return map;
  }, [submissions, studentId]);

  const pendingAssignments = assignments.filter((a) => !subByAsg.has(a.id));
  const activeQuizzes = quizzes.filter((q) => {
    const now = Date.now();
    const attempt = quizAttempts.find((a) => a.quizId === q.id && a.studentId === studentId);
    const canRetry = q.allowedRetryStudentIds.includes(studentId);
    return q.published && now >= q.startAtMillis && now <= q.endAtMillis && (!attempt || canRetry);
  });

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    await joinClassroomByCode(joinCode);
    setJoinCode('');
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-blue-700 to-indigo-900 p-6 text-white shadow-lg md:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-blue-100">
              <GraduationCap className="h-3.5 w-3.5" />
              Şagird Şəxsi Kabineti
            </span>
            <h2 className="font-display text-2xl font-extrabold md:text-3xl">
              Xoş gəldin, {profile?.fullName}!
            </h2>
            <p className="text-sm text-blue-100/90">
              {classrooms.length} təsdiqlənmiş sinif • {pendingAssignments.length} gözləyən
              tapşırıq • {activeQuizzes.length} aktiv təkrar testi
            </p>
            {profile?.studentLinkCode && (
              <div className="space-y-1 pt-1">
                <CopyCodeChip label="Fərdi şagird kodun (Valideyn üçün)" code={profile.studentLinkCode} />
                <p className="text-[11px] text-blue-100/80">
                  Valideyniniz bu fərdi kod ilə sizin nəticələrinizi görə bilər.
                </p>
              </div>
            )}
          </div>

          <div className="w-full max-w-sm space-y-1.5">
            <form
              onSubmit={handleJoin}
              className="flex items-center gap-2 rounded-2xl bg-white/15 p-2 backdrop-blur-sm"
            >
              <input
                type="text"
                maxLength={5}
                value={joinCode}
                onChange={(e) =>
                  setJoinCode(
                    e.target.value
                      .toUpperCase()
                      .replace(/[^A-Z0-9]/g, '')
                      .slice(0, 5)
                  )
                }
                placeholder="5 xanalı sinif kodu (B8A4K)"
                className="min-w-0 flex-1 rounded-xl bg-white/95 px-3 py-2 font-mono text-xs font-bold tracking-wider text-slate-900 uppercase placeholder:font-sans placeholder:font-medium placeholder:tracking-normal placeholder:normal-case placeholder:text-slate-400 outline-none"
              />
              <button
                type="submit"
                disabled={isBusy || joinCode.trim().length < 5}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                İstək Göndər
              </button>
            </form>
            <p className="px-1 text-[11px] text-blue-100/85">
              Müəllimin verdiyi 5 simvollu sinif kodunu yazın — müəllim icazə verdikdən sonra sinif açılacaq.
            </p>
          </div>
        </div>
      </div>

      {/* Classroom Join Requests & Enrolled Classrooms */}
      {(myJoinRequests.length > 0 || classrooms.length > 0) && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Siniflərim və Qoşulma İstəkləri
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {classrooms.length} aktiv • {myJoinRequests.filter((r) => r.status === 'PENDING').length} gözləyən
            </span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {classrooms.map((cls) => (
              <div
                key={cls.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 px-3.5 py-2.5 dark:border-emerald-900/60 dark:bg-emerald-950/20"
              >
                <div className="min-w-0">
                  <p className="truncate font-display text-xs font-bold text-slate-900 dark:text-white">
                    {cls.name} — {cls.subject}
                  </p>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    Müəllim: {cls.teacherName} • Kod: {cls.joinCode}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  Təsdiqlənib
                </span>
              </div>
            ))}
            {myJoinRequests.map((req) => {
              const isPending = req.status === 'PENDING';
              return (
                <div
                  key={req.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 ${
                    isPending
                      ? 'border-amber-200 bg-amber-50/60 dark:border-amber-800/70 dark:bg-amber-950/30'
                      : 'border-rose-200 bg-rose-50/60 dark:border-rose-800/70 dark:bg-rose-950/30'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate font-display text-xs font-bold text-slate-900 dark:text-white">
                      {req.className} — {req.subject}
                    </p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {isPending
                        ? 'Müəllimin icazəsi gözlənilir'
                        : 'Müəllim tərəfindən rədd edildi'}
                    </p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      isPending
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200'
                        : 'bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-200'
                    }`}
                  >
                    {isPending ? <Clock className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                    {isPending ? 'Gözləyir' : 'Rədd edildi'}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* KPI Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Siniflərim"
          value={classrooms.length}
          subtitle={classrooms.map((c) => `${c.name} (${c.subject})`).join(', ') || 'Sinif yoxdur'}
          icon={<BookOpen className="h-5 w-5" />}
          accent="blue"
        />
        <StatCard
          title="Tamamlanma Faizi"
          value={`${summary.completionRatePercent}%`}
          subtitle={`${summary.submittedAssignments}/${summary.totalAssignments} tapşırıq`}
          icon={<ClipboardList className="h-5 w-5" />}
          accent="violet"
          onClick={() => setActiveTab('assignments')}
        />
        <StatCard
          title="Tapşırıq Ortalaması"
          value={`${summary.averageAssignmentPercent}%`}
          subtitle={`Vaxtında təhvil: ${summary.onTimeRatePercent}%`}
          icon={<Award className="h-5 w-5" />}
          accent="green"
          onClick={() => setActiveTab('analytics')}
        />
        <StatCard
          title="Test Ortalaması"
          value={`${summary.averageQuizPercent}%`}
          subtitle={`${summary.completedQuizzes} test tamamlanıb`}
          icon={<CheckSquare className="h-5 w-5" />}
          accent="cyan"
          onClick={() => setActiveTab('quizzes')}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Pending Assignments */}
        <section className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Son Tarixi Yaxınlaşan Tapşırıqlar
            </h3>
            <button
              type="button"
              onClick={() => setActiveTab('assignments')}
              className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline dark:text-blue-400"
            >
              Hamısına bax <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {assignments.length === 0 ? (
            <EmptyState
              icon={<ClipboardList className="h-6 w-6" />}
              title="Hələ tapşırıq yoxdur"
              description="Sinif kodunu daxil edərək sinfə qoşulun."
            />
          ) : (
            <div className="space-y-3">
              {assignments.slice(0, 5).map((asg) => {
                const sub = subByAsg.get(asg.id);
                const rem = daysRemainingLabel(asg.dueAtMillis);
                return (
                  <div
                    key={asg.id}
                    onClick={() => setActiveTab('assignments')}
                    className="flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge label={`${asg.className} • ${asg.subject}`} variant="blue" />
                        {!sub && (
                          <StatusBadge
                            label={rem.text}
                            variant={rem.overdue ? 'red' : rem.urgent ? 'amber' : 'slate'}
                          />
                        )}
                      </div>
                      <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {asg.title}
                      </h4>
                      <p className="text-xs text-slate-500">
                        Son tarix: {formatDateTimeAz(asg.dueAtMillis)}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      {sub ? (
                        <>
                          <SubmissionStatusBadge status={sub.status} late={sub.late} />
                          {typeof sub.score === 'number' && (
                            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                              {sub.score} / {sub.maxScore} bal
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                          Təqdim Et →
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Active Quizzes & Classrooms */}
        <section className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Aktiv Mövzu Təkrarı Testləri
            </h3>
            <button
              type="button"
              onClick={() => setActiveTab('quizzes')}
              className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline dark:text-blue-400"
            >
              Testlər <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {activeQuizzes.length === 0 ? (
            <EmptyState
              icon={<Clock className="h-6 w-6" />}
              title="Hazırda aktiv test yoxdur"
              description="Müəllim 5 dərsdən bir mövzu təkrarı testi dərc etdikdə burada görünəcək."
            />
          ) : (
            <div className="space-y-3">
              {activeQuizzes.map((qz) => (
                <div
                  key={qz.id}
                  onClick={() => setActiveTab('quizzes')}
                  className="cursor-pointer rounded-2xl border border-violet-200 bg-violet-50/50 p-4 shadow-xs transition hover:border-violet-400 dark:border-violet-800/70 dark:bg-violet-950/30"
                >
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge label={qz.lessonRange} variant="violet" />
                    <span className="text-xs font-bold text-violet-700 dark:text-violet-300">
                      {qz.timeLimitMinutes} dəq
                    </span>
                  </div>
                  <h4 className="mt-2 font-display text-sm font-bold text-slate-900 dark:text-white">
                    {qz.title}
                  </h4>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {qz.questions.length} sual • Maksimum {qz.maxScore} bal
                  </p>
                  <p className="mt-3 text-xs font-bold text-violet-700 dark:text-violet-300">
                    Testə Başla →
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
