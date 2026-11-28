import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckSquare,
  ClipboardList,
  Download,
  Link2,
  Printer,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useEduTrack } from '../../context/EduTrackContext';
import { computeStudentAnalytics, formatDateTimeAz } from '../../lib/analytics';
import { exportStudentAnalyticsCsv, printHtmlReport } from '../../lib/exportUtils';
import { ScoreLineChart, TopicMasteryList } from '../ui/Charts';
import {
  AttemptStatusBadge,
  EmptyState,
  StatCard,
  StatusBadge,
  SubmissionStatusBadge,
} from '../ui/Common';

export const ParentDashboard: React.FC = () => {
  const {
    profile,
    classrooms,
    assignments,
    submissions,
    quizAttempts,
    linkParentToStudent,
    isBusy,
  } = useEduTrack();

  const [linkCodeInput, setLinkCodeInput] = useState('');
  const [showChangeChildForm, setShowChangeChildForm] = useState(false);

  const childId = profile?.linkedStudentId ?? '';
  const childName = profile?.linkedStudentName ?? 'Övladınız';

  const childSubs = useMemo(
    () => (childId ? submissions.filter((s) => s.studentId === childId) : []),
    [submissions, childId]
  );
  const childAttempts = useMemo(
    () => (childId ? quizAttempts.filter((a) => a.studentId === childId) : []),
    [quizAttempts, childId]
  );

  const summary = useMemo(
    () => computeStudentAnalytics(childId, assignments, submissions, quizAttempts),
    [childId, assignments, submissions, quizAttempts]
  );

  const handleLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkCodeInput.trim()) return;
    await linkParentToStudent(linkCodeInput);
    setLinkCodeInput('');
    setShowChangeChildForm(false);
  };

  if (!childId) {
    return (
      <div className="mx-auto max-w-xl space-y-6 py-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-md md:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-100 text-cyan-700 dark:bg-cyan-950/70 dark:text-cyan-300">
            <Link2 className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-xl font-extrabold text-slate-900 dark:text-white">
            Övladınızın Hesabı ilə Əlaqə Qurun
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Hər şagirdin özünəməxsus fərdi şagird kodu var. Övladınızın şagird profilində göstərilən
            fərdi kodu (məsələn: <span className="font-mono font-bold">ST8A01</span>) aşağıdakı
            xanaya daxil edin.
          </p>
          <form onSubmit={handleLink} className="mt-5 flex flex-wrap gap-3">
            <input
              type="text"
              required
              value={linkCodeInput}
              onChange={(e) => setLinkCodeInput(e.target.value)}
              placeholder="Fərdi şagird kodu (ST...)"
              className="min-w-48 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-mono text-sm uppercase outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={isBusy}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {isBusy ? 'Yoxlanılır...' : 'Əlaqələndir'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-cyan-600 via-blue-700 to-indigo-900 p-6 text-white shadow-lg md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-cyan-100">
              <Users className="h-3.5 w-3.5" />
              Valideyn İzləmə Paneli
            </span>
            <h2 className="font-display text-2xl font-extrabold md:text-3xl">
              {childName} — Təhsil Göstəriciləri
            </h2>
            <p className="text-sm text-blue-100/90">
              Tapşırıqların icra vəziyyəti, müəllim rəyləri və test nəticələri real vaxtda
            </p>
            {classrooms.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {classrooms.map((cls) => (
                  <span
                    key={cls.id}
                    className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white"
                  >
                    {cls.name} • {cls.subject}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowChangeChildForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-xs hover:bg-white/25"
            >
              <Link2 className="h-4 w-4" />
              Şagird Kodunu Dəyiş
            </button>
            <button
              type="button"
              onClick={() =>
                exportStudentAnalyticsCsv(childName, summary, childSubs, childAttempts)
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-xs hover:bg-white/25"
            >
              <Download className="h-4 w-4" />
              CSV İxracı
            </button>
            <button
              type="button"
              onClick={() =>
                printHtmlReport(
                  `${childName} — Valideyn Hesabatı`,
                  `Tamamlanma: ${summary.completionRatePercent}% • Test orta: ${summary.averageQuizPercent}%`,
                  childSubs.map((s) => ({
                    Tapşırıq: s.assignmentTitle,
                    Fənn: s.subject,
                    Status: s.status,
                    Bal: typeof s.score === 'number' ? `${s.score}/${s.maxScore}` : 'Gözləyir',
                    Rəy: s.feedback ?? '—',
                  }))
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-blue-700 hover:bg-blue-50"
            >
              <Printer className="h-4 w-4" />
              PDF / Çap
            </button>
          </div>
        </div>
        {showChangeChildForm && (
          <form
            onSubmit={handleLink}
            className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-white/15 p-3 backdrop-blur-sm"
          >
            <input
              type="text"
              required
              value={linkCodeInput}
              onChange={(e) => setLinkCodeInput(e.target.value)}
              placeholder="Yeni fərdi şagird kodu (məs: ST8A01)"
              className="min-w-52 flex-1 rounded-xl bg-white px-3.5 py-2 font-mono text-xs font-bold text-slate-900 uppercase placeholder:font-sans placeholder:font-medium placeholder:normal-case placeholder:text-slate-400 outline-none"
            />
            <button
              type="submit"
              disabled={isBusy}
              className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-60"
            >
              {isBusy ? 'Yoxlanılır...' : 'Əlaqələndir'}
            </button>
          </form>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Tapşırıq Tamamlanması"
          value={`${summary.completionRatePercent}%`}
          subtitle={`${summary.submittedAssignments}/${summary.totalAssignments} tapşırıq`}
          icon={<ClipboardList className="h-5 w-5" />}
          accent="blue"
        />
        <StatCard
          title="Vaxtında Təhvil"
          value={`${summary.onTimeRatePercent}%`}
          subtitle={`${summary.lateAssignments} gecikmiş iş`}
          icon={<TrendingUp className="h-5 w-5" />}
          accent="green"
        />
        <StatCard
          title="Tapşırıq Ortalaması"
          value={`${summary.averageAssignmentPercent}%`}
          subtitle={`${summary.gradedAssignments} qiymət`}
          icon={<Award className="h-5 w-5" />}
          accent="violet"
        />
        <StatCard
          title="Test Ortalaması"
          value={`${summary.averageQuizPercent}%`}
          subtitle={`${summary.completedQuizzes} test`}
          icon={<CheckSquare className="h-5 w-5" />}
          accent="cyan"
        />
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 font-display text-sm font-bold text-slate-900 dark:text-white">
            Qiymət və Test Dinamikası
          </h3>
          <ScoreLineChart data={summary.scoreTimeline} />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 font-display text-sm font-bold text-slate-900 dark:text-white">
            Mövzular Üzrə Mənimsəmə
          </h3>
          <TopicMasteryList topics={summary.topicBreakdown} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Child Submissions & Feedback */}
        <section className="space-y-3">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Tapşırıqlar və Müəllim Rəyləri
          </h3>
          {childSubs.length === 0 ? (
            <EmptyState
              icon={<ClipboardList className="h-6 w-6" />}
              title="Hələ tapşırıq təqdimatı yoxdur"
              description="Övladınız tapşırıq təqdim etdikdə nəticə və müəllim rəyi burada görünəcək."
            />
          ) : (
            childSubs.map((sub) => (
              <div
                key={sub.id}
                className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <StatusBadge label={`${sub.className} • ${sub.subject}`} variant="blue" />
                    <h4 className="mt-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
                      {sub.assignmentTitle}
                    </h4>
                  </div>
                  <div className="text-right">
                    <SubmissionStatusBadge status={sub.status} late={sub.late} />
                    {typeof sub.score === 'number' && (
                      <p className="mt-1 font-display text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                        {sub.score} / {sub.maxScore}
                      </p>
                    )}
                  </div>
                </div>
                {sub.feedback && (
                  <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-950 dark:text-slate-300">
                    <strong>Müəllim rəyi:</strong> {sub.feedback}
                  </p>
                )}
                <p className="text-[11px] text-slate-400">
                  Təqdimat tarixi: {formatDateTimeAz(sub.submittedAtMillis)}
                </p>
              </div>
            ))
          )}
        </section>

        {/* Child Quiz Results */}
        <section className="space-y-3">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Mövzu Təkrarı Test Nəticələri
          </h3>
          {childAttempts.length === 0 ? (
            <EmptyState
              icon={<CheckSquare className="h-6 w-6" />}
              title="Hələ test nəticəsi yoxdur"
              description="Övladınız mövzu təkrarı testlərini tamamladıqda burada görünəcək."
            />
          ) : (
            childAttempts.map((att) => (
              <div
                key={att.id}
                className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <StatusBadge label={`${att.className} • ${att.subject}`} variant="violet" />
                    <h4 className="mt-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
                      {att.quizTitle}
                    </h4>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-lg font-extrabold text-blue-600 dark:text-blue-400">
                      {att.totalScore}/{att.maxScore} ({att.percentage}%)
                    </p>
                    <AttemptStatusBadge status={att.status} />
                  </div>
                </div>
                <p className="text-[11px] text-slate-400">
                  Tarix: {formatDateTimeAz(att.submittedAtMillis)}
                </p>
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  );
};
