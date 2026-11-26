import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  CheckSquare,
  Download,
  Printer,
  TrendingUp,
} from 'lucide-react';
import { useEduTrack } from '../../context/EduTrackContext';
import { computeStudentAnalytics } from '../../lib/analytics';
import { exportStudentAnalyticsCsv, printHtmlReport } from '../../lib/exportUtils';
import { ActivityBarChart, ScoreLineChart, TopicMasteryList } from '../ui/Charts';
import { StatCard } from '../ui/Common';

export const StudentAnalytics: React.FC = () => {
  const { profile, assignments, submissions, quizAttempts } = useEduTrack();
  const studentId = profile?.userId ?? '';

  const summary = useMemo(
    () => computeStudentAnalytics(studentId, assignments, submissions, quizAttempts),
    [studentId, assignments, submissions, quizAttempts]
  );

  const studentSubs = useMemo(
    () => submissions.filter((s) => s.studentId === studentId),
    [submissions, studentId]
  );
  const studentAttempts = useMemo(
    () => quizAttempts.filter((a) => a.studentId === studentId),
    [quizAttempts, studentId]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Fərdi İnkişaf Analitikası
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Bal dinamikası, fənlər üzrə aktivlik və mövzu mənimsəmə faizləri
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              exportStudentAnalyticsCsv(
                profile?.fullName ?? 'Sagird',
                summary,
                studentSubs,
                studentAttempts
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download className="h-4 w-4" />
            CSV İxracı
          </button>
          <button
            type="button"
            onClick={() =>
              printHtmlReport(
                `${profile?.fullName ?? 'Şagird'} — Fərdi Təhsil Hesabatı`,
                `Tamamlanma: ${summary.completionRatePercent}% • Test orta: ${summary.averageQuizPercent}%`,
                summary.topicBreakdown.map((t) => ({
                  Mövzu: t.topic,
                  'Mənimsəmə (%)': `${t.percentage}%`,
                  'Test sayı': t.attemptsCount,
                }))
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700"
          >
            <Printer className="h-4 w-4" />
            PDF / Çap
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Tapşırıq Tamamlanması"
          value={`${summary.completionRatePercent}%`}
          subtitle={`${summary.submittedAssignments}/${summary.totalAssignments} təhvil`}
          icon={<BarChart3 className="h-5 w-5" />}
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
          subtitle={`${summary.gradedAssignments} qiymətləndirilmiş`}
          icon={<Award className="h-5 w-5" />}
          accent="violet"
        />
        <StatCard
          title="Test Ortalaması"
          value={`${summary.averageQuizPercent}%`}
          subtitle={`${summary.completedQuizzes} test həll edilib`}
          icon={<CheckSquare className="h-5 w-5" />}
          accent="cyan"
        />
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Qiymət və Test Dinamikası
            </h3>
            {summary.progressDeltaPercent !== 0 && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  summary.progressDeltaPercent > 0
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                }`}
              >
                {summary.progressDeltaPercent > 0 ? '+' : ''}
                {summary.progressDeltaPercent}%
              </span>
            )}
          </div>
          <ScoreLineChart data={summary.scoreTimeline} />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 font-display text-sm font-bold text-slate-900 dark:text-white">
            Fənlər Üzrə Tapşırıq Aktivliyi
          </h3>
          <ActivityBarChart data={summary.assignmentActivityTimeline} />
        </div>
      </div>

      {/* Topic Mastery & Weak Topics */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 font-display text-sm font-bold text-slate-900 dark:text-white">
            Mövzular Üzrə Mənimsəmə
          </h3>
          <TopicMasteryList topics={summary.topicBreakdown} />
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5 lg:col-span-5 dark:border-amber-900/60 dark:bg-amber-950/20">
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-5 w-5" />
            <h3 className="font-display text-sm font-bold">Təkrar Edilməli Mövzular (&lt;75%)</h3>
          </div>
          {summary.topicsToReview.length === 0 ? (
            <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
              Bütün mövzularda nəticələriniz yaxşıdır (75% və yuxarı)!
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {summary.topicsToReview.map((t) => (
                <li
                  key={t.topic}
                  className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 text-xs font-semibold shadow-xs dark:bg-slate-900"
                >
                  <span>{t.topic}</span>
                  <span className="font-bold text-red-600 dark:text-red-400">{t.percentage}%</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
