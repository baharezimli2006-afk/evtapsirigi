import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FilePlus2,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useEduTrack } from '../../context/EduTrackContext';
import { formatDateTimeAz } from '../../lib/analytics';
import { exportClassroomCsvReport, printHtmlReport } from '../../lib/exportUtils';
import {
  ASSIGNMENT_TYPE_LABELS,
  CLASS_CODE_REGEX,
  generate5CharClassCode,
  isReviewQuizUnlocked,
  type Classroom,
  type QuizAttempt,
} from '../../types/models';
import {
  AttemptStatusBadge,
  CopyCodeChip,
  EmptyState,
  LessonCycleStepper,
  Modal,
  StatusBadge,
} from '../ui/Common';
import { CreateAssignmentModal } from './CreateAssignmentModal';
import { CreateQuizModal } from './CreateQuizModal';

type DetailTab = 'students' | 'lessons' | 'assignments' | 'quizzes';

export const TeacherClasses: React.FC = () => {
  const {
    profile,
    classrooms,
    classroomJoinRequests,
    lessons,
    assignments,
    submissions,
    quizzes,
    quizAttempts,
    createClassroom,
    respondToJoinRequest,
    addStudentByLinkCode,
    logLesson,
    grantQuizRetry,
    gradeOpenQuizAttempt,
    isBusy,
  } = useEduTrack();

  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('students');

  // Modals
  const [createClassOpen, setCreateClassOpen] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [newGradeLevel, setNewGradeLevel] = useState('');
  const [newSubject, setNewSubject] = useState(profile?.subject ?? '');
  const [newJoinCode, setNewJoinCode] = useState(() =>
    generate5CharClassCode(classrooms.map((c) => c.joinCode))
  );

  const [createAsgOpen, setCreateAsgOpen] = useState(false);
  const [createQuizOpen, setCreateQuizOpen] = useState(false);

  // Add student by ST code
  const [studentCodeInput, setStudentCodeInput] = useState('');

  // Lesson form
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonTopic, setLessonTopic] = useState('');
  const [lessonNotes, setLessonNotes] = useState('');

  // Student report search/sort
  const [studentQuery, setStudentQuery] = useState('');
  const [sortMode, setSortMode] = useState<'name' | 'score_desc' | 'score_asc'>('name');

  // Open-ended quiz grading modal
  const [gradingAttempt, setGradingAttempt] = useState<QuizAttempt | null>(null);
  const [openScoreInput, setOpenScoreInput] = useState('0');

  const selectedClass: Classroom | null = useMemo(
    () => classrooms.find((c) => c.id === selectedClassId) ?? null,
    [classrooms, selectedClassId]
  );

  const pendingJoinRequests = useMemo(
    () => classroomJoinRequests.filter((r) => r.status === 'PENDING'),
    [classroomJoinRequests]
  );

  const openCreateClassModal = () => {
    setNewJoinCode(generate5CharClassCode(classrooms.map((c) => c.joinCode)));
    setCreateClassOpen(true);
  };

  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await createClassroom({
      name: newClassName,
      gradeLevel: newGradeLevel,
      subject: newSubject,
      joinCode: newJoinCode,
    });
    if (ok) {
      setNewClassName('');
      setNewGradeLevel('');
      setCreateClassOpen(false);
    }
  };

  if (!selectedClass) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Mənim Siniflərim
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Sinif yaradın, şagirdləri əlavə edin və 5 dərs dövrünü izləyin
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateClassModal}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Yeni Sinif Yarat
          </button>
        </div>

        {/* Pending Join Requests Across All Classes */}
        {pendingJoinRequests.length > 0 && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 shadow-xs dark:border-amber-800/70 dark:bg-amber-950/30">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500 text-white">
                  <Clock className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="font-display text-sm font-bold text-amber-950 dark:text-amber-100">
                    Sinfə Qoşulma İstəkləri ({pendingJoinRequests.length})
                  </h3>
                  <p className="text-xs text-amber-800/80 dark:text-amber-300/80">
                    Şagirdlər 5 simvollu sinif kodu ilə müraciət ediblər — daxil olmaları üçün icazə verin
                  </p>
                </div>
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {pendingJoinRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white p-3.5 shadow-2xs dark:border-amber-800/60 dark:bg-slate-900"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {req.studentName}
                      </span>
                      <StatusBadge label={`${req.className} • ${req.subject}`} variant="blue" />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {req.studentGradeLevel ? `Sinif: ${req.studentGradeLevel} • ` : ''}
                      {req.studentLinkCode ? `Şagird kodu: ${req.studentLinkCode} • ` : ''}
                      {formatDateTimeAz(req.createdAtMillis)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => respondToJoinRequest(req.id, true)}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      İcazə ver
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => respondToJoinRequest(req.id, false)}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
                    >
                      <X className="h-3.5 w-3.5" />
                      Rədd et
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {classrooms.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-6 w-6" />}
            title="Hələ sinifiniz yoxdur"
            description="Yeni sinif yaradaraq 5 simvollu fərdi qoşulma kodunu şagirdlərə göndərə bilərsiniz."
            action={
              <button
                type="button"
                onClick={openCreateClassModal}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white"
              >
                İlk Sinfi Yarat
              </button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {classrooms.map((cls) => {
              const clsPendingCount = pendingJoinRequests.filter((r) => r.classId === cls.id).length;
              return (
                <div
                  key={cls.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-block rounded-lg bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                            {cls.gradeLevel}-ci sinif
                          </span>
                          {clsPendingCount > 0 && (
                            <span className="inline-block rounded-lg bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                              +{clsPendingCount} istək
                            </span>
                          )}
                        </div>
                        <h3 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white">
                          {cls.name} — {cls.subject}
                        </h3>
                      </div>
                      <CopyCodeChip label="Kod" code={cls.joinCode} />
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-950/60">
                      <div>
                        <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                          {cls.studentIds.length}
                        </p>
                        <p className="text-[11px] text-slate-500">Şagird</p>
                      </div>
                      <div>
                        <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                          {cls.assignmentIds.length}
                        </p>
                        <p className="text-[11px] text-slate-500">Tapşırıq</p>
                      </div>
                      <div>
                        <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                          {cls.quizIds.length}
                        </p>
                        <p className="text-[11px] text-slate-500">Test</p>
                      </div>
                    </div>

                    <LessonCycleStepper lessonCount={cls.lessonCount} />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedClassId(cls.id);
                      setDetailTab('students');
                    }}
                    className="mt-5 w-full rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white transition hover:bg-blue-600 dark:bg-slate-800 dark:hover:bg-blue-600"
                  >
                    Sinfi İdarə Et →
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <Modal
          open={createClassOpen}
          onClose={() => setCreateClassOpen(false)}
          title="Yeni Sinif Yarat"
          subtitle="Hər sinif üçün fərdi 5 xanalı sinif kodu təyin edin"
          maxWidthClass="max-w-md"
        >
          <form onSubmit={handleCreateClassroom} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Sinfin adı *
              </label>
              <input
                type="text"
                required
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                placeholder="Məs: 8A"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Sinif səviyyəsi *
              </label>
              <input
                type="text"
                required
                value={newGradeLevel}
                onChange={(e) => setNewGradeLevel(e.target.value)}
                placeholder="Məs: 8"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Fənn *
              </label>
              <input
                type="text"
                required
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                placeholder="Məs: Biologiya"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Individual Sinif Kodu (5 xanalı) *
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  required
                  minLength={5}
                  maxLength={5}
                  value={newJoinCode}
                  onChange={(e) =>
                    setNewJoinCode(
                      e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, '')
                        .slice(0, 5)
                    )
                  }
                  placeholder="Məs: B8A4K"
                  className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm font-bold tracking-widest uppercase dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="button"
                  onClick={() =>
                    setNewJoinCode(
                      generate5CharClassCode([...classrooms.map((c) => c.joinCode), newJoinCode])
                    )
                  }
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Yenilə
                </button>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                5 simvol (A–Z, 0–9). Şagirdlər bu kodu yazdıqdan sonra sinfə giriş üçün sizdən icazə istəyəcəklər.
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateClassOpen(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold"
              >
                Ləğv et
              </button>
              <button
                type="submit"
                disabled={isBusy || !CLASS_CODE_REGEX.test(newJoinCode)}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                Yarat
              </button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // Detail View data
  const classLessons = lessons
    .filter((l) => l.classId === selectedClass.id)
    .sort((a, b) => b.lessonNumber - a.lessonNumber);
  const classAssignments = assignments.filter((a) => a.classId === selectedClass.id);
  const classSubmissions = submissions.filter((s) => s.classId === selectedClass.id);
  const classQuizzes = quizzes.filter((q) => q.classId === selectedClass.id);
  const classAttempts = quizAttempts.filter((a) => a.classId === selectedClass.id);
  const classPendingRequests = pendingJoinRequests.filter((r) => r.classId === selectedClass.id);

  const studentRows = selectedClass.studentIds
    .map((sid) => {
      const name = selectedClass.studentNames[sid] || sid;
      const stuSubs = classSubmissions.filter((s) => s.studentId === sid);
      const stuAtts = classAttempts.filter((a) => a.studentId === sid);
      const gradedSubs = stuSubs.filter((s) => typeof s.score === 'number' && s.maxScore > 0);
      const asgAvg =
        gradedSubs.length === 0
          ? 0
          : Math.round(
              gradedSubs.reduce((acc, s) => acc + ((s.score ?? 0) * 100) / s.maxScore, 0) /
                gradedSubs.length
            );
      const quizAvg =
        stuAtts.length === 0
          ? 0
          : Math.round(stuAtts.reduce((acc, a) => acc + a.percentage, 0) / stuAtts.length);
      const onTimePct =
        stuSubs.length === 0
          ? 0
          : Math.round((stuSubs.filter((s) => !s.late).length * 100) / stuSubs.length);
      const combined = Math.round((asgAvg + quizAvg) / (gradedSubs.length && stuAtts.length ? 2 : 1));
      return {
        sid,
        name,
        submittedCount: stuSubs.length,
        asgAvg,
        quizAvg,
        onTimePct,
        combined,
      };
    })
    .filter((r) => r.name.toLowerCase().includes(studentQuery.trim().toLowerCase()))
    .sort((a, b) => {
      if (sortMode === 'score_desc') return b.combined - a.combined;
      if (sortMode === 'score_asc') return a.combined - b.combined;
      return a.name.localeCompare(b.name, 'az');
    });

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentCodeInput.trim()) return;
    await addStudentByLinkCode(selectedClass, studentCodeInput);
    setStudentCodeInput('');
  };

  const handleLogLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    await logLesson({
      classroom: selectedClass,
      title: lessonTitle,
      topic: lessonTopic,
      notes: lessonNotes,
    });
    setLessonTitle('');
    setLessonTopic('');
    setLessonNotes('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSelectedClassId(null)}
            className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label="Geri"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              {selectedClass.name} — {selectedClass.subject}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {selectedClass.gradeLevel}-ci sinif • {selectedClass.studentIds.length} şagird •{' '}
              {selectedClass.lessonCount} dərs
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CopyCodeChip label="Sinif kodu" code={selectedClass.joinCode} />
          <button
            type="button"
            onClick={() => setCreateAsgOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700"
          >
            <FilePlus2 className="h-4 w-4" />
            Tapşırıq Ver
          </button>
          <button
            type="button"
            onClick={() => setCreateQuizOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-violet-700"
          >
            <Sparkles className="h-4 w-4" />
            Test Yarat
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {(
          [
            ['students', `Şagirdlər & Hesabat (${selectedClass.studentIds.length})`],
            ['lessons', `5 Dərs Dövrü (${selectedClass.lessonCount})`],
            ['assignments', `Tapşırıqlar (${classAssignments.length})`],
            ['quizzes', `Testlər & Nəticələr (${classQuizzes.length})`],
          ] as Array<[DetailTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setDetailTab(id)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              detailTab === id
                ? 'bg-blue-600 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab 1: Students & Report */}
      {detailTab === 'students' && (
        <div className="space-y-5">
          {classPendingRequests.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-800/70 dark:bg-amber-950/30">
              <h3 className="mb-3 flex items-center gap-2 font-display text-sm font-bold text-amber-950 dark:text-amber-100">
                <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                Bu sinfə qoşulmaq üçün icazə gözləyən şagirdlər ({classPendingRequests.length})
              </h3>
              <div className="space-y-2.5">
                {classPendingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white p-3 dark:border-amber-800/60 dark:bg-slate-900"
                  >
                    <div>
                      <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {req.studentName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {req.studentGradeLevel ? `Sinif: ${req.studentGradeLevel} • ` : ''}
                        {req.studentLinkCode ? `Şagird kodu: ${req.studentLinkCode} • ` : ''}
                        {formatDateTimeAz(req.createdAtMillis)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => respondToJoinRequest(req.id, true)}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        İcazə ver
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => respondToJoinRequest(req.id, false)}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
                      >
                        <X className="h-3.5 w-3.5" />
                        Rədd et
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-12">
            <form
              onSubmit={handleAddStudent}
              className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <UserPlus className="h-5 w-5 text-blue-600" />
              <input
                type="text"
                value={studentCodeInput}
                onChange={(e) => setStudentCodeInput(e.target.value)}
                placeholder="Şagird əlaqə kodu (məs: ST8A01)"
                className="min-w-44 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs uppercase outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                disabled={isBusy}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                Sinfə Əlavə Et
              </button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="relative flex-1 min-w-40">
                <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  placeholder="Şagird axtar..."
                  className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as 'name' | 'score_desc' | 'score_asc')}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="name">Ad (A–Z)</option>
                <option value="score_desc">Bal (yüksəkdən)</option>
                <option value="score_asc">Bal (aşağıdan)</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  exportClassroomCsvReport(selectedClass, assignments, submissions, quizAttempts)
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={() =>
                  printHtmlReport(
                    `${selectedClass.name} (${selectedClass.subject}) — Sinif Hesabatı`,
                    `Müəllim: ${selectedClass.teacherName}`,
                    studentRows.map((r) => ({
                      Şagird: r.name,
                      Tapşırıqlar: `${r.submittedCount}/${classAssignments.length}`,
                      'Tapşırıq Orta (%)': `${r.asgAvg}%`,
                      'Test Orta (%)': `${r.quizAvg}%`,
                      'Vaxtında (%)': `${r.onTimePct}%`,
                    }))
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Printer className="h-3.5 w-3.5" />
                PDF / Çap
              </button>
            </div>
          </div>

          {studentRows.length === 0 ? (
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="Şagird tapılmadı"
              description="Şagirdlərə sinif qoşulma kodunu verin və ya ST əlaqə kodu ilə əlavə edin."
            />
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-3">Şagird</th>
                    <th className="px-4 py-3">Tapşırıqlar</th>
                    <th className="px-4 py-3">Tapşırıq Orta</th>
                    <th className="px-4 py-3">Test Orta</th>
                    <th className="px-4 py-3">Vaxtında</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {studentRows.map((row) => (
                    <tr key={row.sid} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                        {row.name}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {row.submittedCount} / {classAssignments.length}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          label={`${row.asgAvg}%`}
                          variant={row.asgAvg >= 75 ? 'green' : row.asgAvg >= 50 ? 'amber' : 'slate'}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          label={`${row.quizAvg}%`}
                          variant={row.quizAvg >= 75 ? 'blue' : row.quizAvg >= 50 ? 'amber' : 'slate'}
                        />
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {row.onTimePct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: 5-Lesson Cycle */}
      {detailTab === 'lessons' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <LessonCycleStepper lessonCount={selectedClass.lessonCount} />
              {isReviewQuizUnlocked(selectedClass.lessonCount) && (
                <button
                  type="button"
                  onClick={() => setCreateQuizOpen(true)}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <Sparkles className="h-4 w-4" />
                  5 Dərs üzrə Mövzu Təkrarı Testi Yarat
                </button>
              )}
            </div>

            <form
              onSubmit={handleLogLesson}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Yeni Dərs Qeyd Et (#{selectedClass.lessonCount + 1})
              </h3>
              <input
                type="text"
                required
                value={lessonTitle}
                onChange={(e) => setLessonTitle(e.target.value)}
                placeholder="Dərsin adı (məs: Qan dövranı dairələri)"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="text"
                required
                value={lessonTopic}
                onChange={(e) => setLessonTopic(e.target.value)}
                placeholder="Əsas mövzu"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <textarea
                rows={2}
                value={lessonNotes}
                onChange={(e) => setLessonNotes(e.target.value)}
                placeholder="Qısa qeydlər..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                disabled={isBusy}
                className="w-full rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
              >
                Dərsi Qeyd Et
              </button>
            </form>
          </div>

          <div className="space-y-3 lg:col-span-7">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Keçilmiş Dərslər ({classLessons.length})
            </h3>
            {classLessons.length === 0 ? (
              <EmptyState
                icon={<BookOpen className="h-6 w-6" />}
                title="Hələ dərs qeyd edilməyib"
                description="Sol tərəfdəki formadan ilk dərsi əlavə edin."
              />
            ) : (
              classLessons.map((lesson) => (
                <div
                  key={lesson.id}
                  className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 font-display text-sm font-extrabold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                    {lesson.lessonNumber}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {lesson.title}
                      </h4>
                      <StatusBadge label={lesson.topic} variant="violet" />
                    </div>
                    {lesson.notes && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {lesson.notes}
                      </p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Class Assignments */}
      {detailTab === 'assignments' && (
        <div className="space-y-4">
          {classAssignments.length === 0 ? (
            <EmptyState
              icon={<FilePlus2 className="h-6 w-6" />}
              title="Bu sinifdə tapşırıq yoxdur"
              description="Şagirdlər üçün ilk tapşırığı yaradın."
              action={
                <button
                  type="button"
                  onClick={() => setCreateAsgOpen(true)}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white"
                >
                  Tapşırıq Yarat
                </button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {classAssignments.map((asg) => (
                <div
                  key={asg.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <StatusBadge label={ASSIGNMENT_TYPE_LABELS[asg.assignmentType]} variant="cyan" />
                    <span className="text-xs font-bold text-slate-500">Maks: {asg.maxScore} bal</span>
                  </div>
                  <h4 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
                    {asg.title}
                  </h4>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                    {asg.description}
                  </p>
                  <p className="mt-3 text-xs font-medium text-slate-500">
                    Son tarix: {formatDateTimeAz(asg.dueAtMillis)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Quizzes & Attempts */}
      {detailTab === 'quizzes' && (
        <div className="space-y-5">
          {classQuizzes.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-6 w-6" />}
              title="Hələ mövzu təkrarı testi yoxdur"
              description="5 dərs tamamlandıqdan sonra və ya istənilən vaxt yeni test yarada bilərsiniz."
              action={
                <button
                  type="button"
                  onClick={() => setCreateQuizOpen(true)}
                  className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white"
                >
                  Test Yarat
                </button>
              }
            />
          ) : (
            classQuizzes.map((qz) => {
              const attemptsForQuiz = classAttempts.filter((a) => a.quizId === qz.id);
              return (
                <div
                  key={qz.id}
                  className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge label={qz.lessonRange} variant="violet" />
                        <StatusBadge label={`${qz.timeLimitMinutes} dəq`} variant="blue" />
                      </div>
                      <h4 className="mt-2 font-display text-base font-bold text-slate-900 dark:text-white">
                        {qz.title}
                      </h4>
                      <p className="text-xs text-slate-500">
                        {qz.questions.length} sual • Maksimum bal: {qz.maxScore} • Bitmə:{' '}
                        {formatDateTimeAz(qz.endAtMillis)}
                      </p>
                    </div>
                  </div>

                  {attemptsForQuiz.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Hələ bu testi həll edən şagird yoxdur.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {attemptsForQuiz.map((att) => (
                        <div
                          key={att.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60"
                        >
                          <div>
                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                              {att.studentName}
                            </p>
                            <p className="text-xs text-slate-500">
                              Bal: {att.totalScore}/{att.maxScore} ({att.percentage}%) • Cəhd #
                              {att.attemptNumber}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <AttemptStatusBadge status={att.status} />
                            {att.status === 'PENDING_OPEN_GRADE' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setGradingAttempt(att);
                                  setOpenScoreInput('0');
                                }}
                                className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
                              >
                                Açıq Sualı Qiymətləndir
                              </button>
                            )}
                            {!qz.allowedRetryStudentIds.includes(att.studentId) && (
                              <button
                                type="button"
                                onClick={() => grantQuizRetry(qz.id, att.studentId)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Yenidən İcazə Ver
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Modals */}
      <CreateAssignmentModal
        open={createAsgOpen}
        onClose={() => setCreateAsgOpen(false)}
        preselectedClassId={selectedClass.id}
      />
      <CreateQuizModal
        open={createQuizOpen}
        onClose={() => setCreateQuizOpen(false)}
        classroom={selectedClass}
      />

      <Modal
        open={Boolean(gradingAttempt)}
        onClose={() => setGradingAttempt(null)}
        title="Açıq Tipli Sualı Qiymətləndir"
        subtitle={gradingAttempt ? `${gradingAttempt.studentName} • ${gradingAttempt.quizTitle}` : ''}
        maxWidthClass="max-w-lg"
      >
        {gradingAttempt && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await gradeOpenQuizAttempt(gradingAttempt, Number(openScoreInput));
              if (ok) setGradingAttempt(null);
            }}
            className="space-y-4"
          >
            <div className="space-y-2">
              {gradingAttempt.answers.map((ans, idx) => (
                <div
                  key={ans.questionId}
                  className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                >
                  <p className="font-bold text-slate-700 dark:text-slate-300">
                    Sual #{idx + 1} (Maks: {ans.maxPoints} bal)
                  </p>
                  {ans.textAnswer && (
                    <p className="mt-1 rounded-lg bg-slate-50 p-2 text-slate-800 dark:bg-slate-950 dark:text-slate-200">
                      Cavab: {ans.textAnswer}
                    </p>
                  )}
                </div>
              ))}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                Açıq sual balı (0 – {Math.max(0, gradingAttempt.maxScore - gradingAttempt.autoScore)})
              </label>
              <input
                type="number"
                min={0}
                max={Math.max(0, gradingAttempt.maxScore - gradingAttempt.autoScore)}
                value={openScoreInput}
                onChange={(e) => setOpenScoreInput(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setGradingAttempt(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold"
              >
                Bağla
              </button>
              <button
                type="submit"
                disabled={isBusy}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white"
              >
                Balı Təsdiqlə
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
