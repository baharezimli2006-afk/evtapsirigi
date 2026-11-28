import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckSquare,
  Clock,
  FilePlus2,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react';
import { useEduTrack } from '../../context/EduTrackContext';
import { formatDateTimeAz } from '../../lib/analytics';
import {
  CopyCodeChip,
  EmptyState,
  LessonCycleStepper,
  StatCard,
  SubmissionStatusBadge,
} from '../ui/Common';
import { CreateAssignmentModal } from './CreateAssignmentModal';

export const TeacherDashboard: React.FC = () => {
  const {
    profile,
    classrooms,
    classroomJoinRequests,
    assignments,
    submissions,
    quizzes,
    quizAttempts,
    setActiveTab,
  } = useEduTrack();

  const [assignmentModalOpen, setAssignmentModalOpen] = useState(false);

  const totalStudents = new Set(classrooms.flatMap((c) => c.studentIds)).size;
  const pendingJoinRequests = classroomJoinRequests.filter((r) => r.status === 'PENDING');
  const pendingSubmissions = submissions.filter(
    (s) => s.status === 'SUBMITTED' || s.status === 'RESUBMITTED'
  );
  const pendingOpenQuizzes = quizAttempts.filter((a) => a.status === 'PENDING_OPEN_GRADE');

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-900 p-6 text-white shadow-lg md:p-8">
        <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-blue-100">
              <Sparkles className="h-3.5 w-3.5" />
              Müəllim İdarəetmə Paneli
            </span>
            <h2 className="font-display text-2xl font-extrabold md:text-3xl">
              Salam, {profile?.fullName}!
            </h2>
            <p className="max-w-xl text-sm text-blue-100/90">
              {profile?.subject ? `${profile.subject} fənni üzrə ` : ''}
              {classrooms.length} sinif, {assignments.length} tapşırıq və {quizzes.length} mövzu
              təkrarı testi aktivdir.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setAssignmentModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-blue-700 shadow-md transition hover:bg-blue-50"
            >
              <FilePlus2 className="h-4 w-4" />
              Yeni Tapşırıq
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('classes')}
              className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-bold text-white backdrop-blur-xs transition hover:bg-white/20"
            >
              <Plus className="h-4 w-4" />
              Siniflərə Keç
            </button>
          </div>
        </div>
      </div>

      {/* Pending Classroom Join Requests Banner */}
      {pendingJoinRequests.length > 0 && (
        <div
          onClick={() => setActiveTab('classes')}
          className="flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-5 py-3.5 transition hover:border-amber-300 dark:border-amber-800/80 dark:bg-amber-950/40"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-white">
              <Users className="h-4 w-4" />
            </span>
            <div>
              <p className="font-display text-sm font-bold text-amber-950 dark:text-amber-100">
                {pendingJoinRequests.length} şagird sinfə daxil olmaq üçün icazə gözləyir
              </p>
              <p className="text-xs text-amber-800/90 dark:text-amber-300/90">
                Siniflər bölməsindən təsdiqləyərək şagirdləri sinfə qəbul edin.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white">
            İcazə Ver <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      )}

      {/* KPI Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Aktiv Siniflər"
          value={classrooms.length}
          subtitle="Sinifləri idarə et"
          icon={<BookOpen className="h-5 w-5" />}
          accent="blue"
          onClick={() => setActiveTab('classes')}
        />
        <StatCard
          title="Ümumi Şagirdlər"
          value={totalStudents}
          subtitle={
            pendingJoinRequests.length > 0
              ? `+${pendingJoinRequests.length} gözləyən icazə istəyi`
              : 'Qeydiyyatlı şagird sayı'
          }
          icon={<Users className="h-5 w-5" />}
          accent="violet"
          onClick={() => setActiveTab('classes')}
        />
        <StatCard
          title="Yoxlama Gözləyən"
          value={pendingSubmissions.length}
          subtitle={
            pendingOpenQuizzes.length > 0
              ? `+${pendingOpenQuizzes.length} açıq test sualı`
              : 'Təqdim edilmiş tapşırıqlar'
          }
          icon={<Clock className="h-5 w-5" />}
          accent="amber"
          onClick={() => setActiveTab('grading')}
        />
        <StatCard
          title="Təkrar Testləri"
          value={quizzes.length}
          subtitle="Hər 5 dərsdən bir test"
          icon={<CheckSquare className="h-5 w-5" />}
          accent="green"
          onClick={() => setActiveTab('classes')}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Pending Submissions Feed */}
        <section className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Yoxlanılmalı Təqdimatlar
            </h3>
            <button
              type="button"
              onClick={() => setActiveTab('grading')}
              className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline dark:text-blue-400"
            >
              Hamısına bax <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {pendingSubmissions.length === 0 ? (
            <EmptyState
              icon={<CheckSquare className="h-6 w-6" />}
              title="Gözləyən təqdimat yoxdur"
              description="Şagirdlər yeni tapşırıq təqdim etdikdə burada görünəcək."
            />
          ) : (
            <div className="space-y-3">
              {pendingSubmissions.slice(0, 5).map((sub) => (
                <div
                  key={sub.id}
                  onClick={() => setActiveTab('grading')}
                  className="flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {sub.studentName}
                      </span>
                      <span className="text-xs text-slate-500">• {sub.className}</span>
                    </div>
                    <p className="truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                      {sub.assignmentTitle}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Təqdimat: {formatDateTimeAz(sub.submittedAtMillis)}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <SubmissionStatusBadge status={sub.status} late={sub.late} />
                    <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                      Qiymətləndir →
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Classrooms 5-Lesson Overview */}
        <section className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Siniflər və 5 Dərs Dövrü
            </h3>
            <button
              type="button"
              onClick={() => setActiveTab('classes')}
              className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline dark:text-blue-400"
            >
              İdarə et <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {classrooms.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-6 w-6" />}
              title="Hələ sinif yaradılmayıb"
              description="İlk sinfinizi yaradın və qoşulma kodunu şagirdlərlə paylaşın."
              action={
                <button
                  type="button"
                  onClick={() => setActiveTab('classes')}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white"
                >
                  Sinif Yarat
                </button>
              }
            />
          ) : (
            <div className="space-y-3">
              {classrooms.map((cls) => (
                <div
                  key={cls.id}
                  className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {cls.name} • {cls.subject}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {cls.studentIds.length} şagird • {cls.assignmentIds.length} tapşırıq
                      </p>
                    </div>
                    <CopyCodeChip label="Kod" code={cls.joinCode} />
                  </div>
                  <LessonCycleStepper lessonCount={cls.lessonCount} />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <CreateAssignmentModal open={assignmentModalOpen} onClose={() => setAssignmentModalOpen(false)} />
    </div>
  );
};
