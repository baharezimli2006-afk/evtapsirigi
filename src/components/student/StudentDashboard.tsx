import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckSquare,
  ClipboardList,
  Clock,
  GraduationCap,
  Plus,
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
              {classrooms.length} sinifdə qeydiyyatdasınız • {pendingAssignments.length} gözləyən
              tapşırıq • {activeQuizzes.length} aktiv təkrar testi
            </p>
            {profile?.studentLinkCode && (
              <div className="pt-1">
                <CopyCodeChip label="Valideyn/Müəllim əlaqə kodun" code={profile.studentLinkCode} />
              </div>
            )}
          </div>

          <form
            onSubmit={handleJoin}
            className="flex w-full max-w-sm items-center gap-2 rounded-2xl bg-white/15 p-2 backdrop-blur-sm"
          >
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="Sinif kodu (məs: BIO8A5)"
              className="min-w-0 flex-1 rounded-xl bg-white/95 px-3 py-2 text-xs font-semibold text-slate-900 uppercase placeholder:normal-case placeholder:text-slate-400 outline-none"
            />
            <button
              type="submit"
              disabled={isBusy}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
            >
              <Plus className="h-4 w-4" />
              Qoşul
            </button>
          </form>
        </div>
      </div>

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
