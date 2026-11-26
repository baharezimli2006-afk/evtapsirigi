import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  FilePlus2,
  FileText,
  Paperclip,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useEduTrack } from '../../context/EduTrackContext';
import { formatDateTimeAz, formatFileSize } from '../../lib/analytics';
import { ASSIGNMENT_TYPE_LABELS, type Submission } from '../../types/models';
import { EmptyState, Modal, StatusBadge, SubmissionStatusBadge } from '../ui/Common';
import { CreateAssignmentModal } from './CreateAssignmentModal';

type GradingTab = 'pending' | 'all' | 'assignments';

export const TeacherGrading: React.FC = () => {
  const { classrooms, assignments, submissions, gradeSubmission, isBusy } = useEduTrack();

  const [tab, setTab] = useState<GradingTab>('pending');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [createAsgOpen, setCreateAsgOpen] = useState(false);

  const [selectedSub, setSelectedSub] = useState<Submission | null>(null);
  const [scoreInput, setScoreInput] = useState('');
  const [feedbackInput, setFeedbackInput] = useState('');

  const openGradingModal = (sub: Submission) => {
    setSelectedSub(sub);
    setScoreInput(typeof sub.score === 'number' ? String(sub.score) : String(sub.maxScore));
    setFeedbackInput(sub.feedback ?? '');
  };

  const filteredSubmissions = useMemo(() => {
    return submissions.filter((s) => {
      if (tab === 'pending' && s.status !== 'SUBMITTED' && s.status !== 'RESUBMITTED') return false;
      if (classFilter !== 'ALL' && s.classId !== classFilter) return false;
      const q = search.trim().toLowerCase();
      if (q) {
        return (
          s.studentName.toLowerCase().includes(q) ||
          s.assignmentTitle.toLowerCase().includes(q) ||
          s.className.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [submissions, tab, classFilter, search]);

  const filteredAssignments = useMemo(() => {
    return assignments.filter((a) => {
      if (classFilter !== 'ALL' && a.classId !== classFilter) return false;
      const q = search.trim().toLowerCase();
      if (q) return a.title.toLowerCase().includes(q) || a.topic.toLowerCase().includes(q);
      return true;
    });
  }, [assignments, classFilter, search]);

  const handleGrade = async (returnForRevision: boolean) => {
    if (!selectedSub) return;
    const numericScore = returnForRevision ? undefined : Number(scoreInput);
    const ok = await gradeSubmission({
      submission: selectedSub,
      score: numericScore,
      feedback: feedbackInput,
      returnForRevision,
    });
    if (ok) setSelectedSub(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Tapşırıqların Yoxlanması və Qiymətləndirmə
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Şagird təqdimatlarına bal verin, rəy yazın və ya düzəlişə qaytarın
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateAsgOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-700"
        >
          <FilePlus2 className="h-4 w-4" />
          Yeni Tapşırıq
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-2">
          {(
            [
              [
                'pending',
                `Gözləyənlər (${
                  submissions.filter((s) => s.status === 'SUBMITTED' || s.status === 'RESUBMITTED')
                    .length
                })`,
              ],
              ['all', `Bütün Təqdimatlar (${submissions.length})`],
              ['assignments', `Tapşırıqlar (${assignments.length})`],
            ] as Array<[GradingTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                tab === id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="ALL">Bütün siniflər</option>
            {classrooms.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.subject})
              </option>
            ))}
          </select>
          <div className="relative">
            <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Axtar..."
              className="rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>
      </div>

      {/* Content */}
      {tab === 'assignments' ? (
        filteredAssignments.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="h-6 w-6" />}
            title="Tapşırıq tapılmadı"
            description="Yeni tapşırıq yaradaraq şagirdlərlə paylaşa bilərsiniz."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredAssignments.map((asg) => (
              <div
                key={asg.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between">
                  <StatusBadge label={`${asg.className} • ${asg.subject}`} variant="blue" />
                  <StatusBadge label={ASSIGNMENT_TYPE_LABELS[asg.assignmentType]} variant="violet" />
                </div>
                <h3 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
                  {asg.title}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{asg.description}</p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800">
                  <span>Son tarix: {formatDateTimeAz(asg.dueAtMillis)}</span>
                  <span className="font-bold">Maks: {asg.maxScore} bal</span>
                </div>
              </div>
            ))}
          </div>
        )
      ) : filteredSubmissions.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-6 w-6" />}
          title="Təqdimat tapılmadı"
          description="Seçilmiş filtr üzrə şagird təqdimatı yoxdur."
        />
      ) : (
        <div className="space-y-3">
          {filteredSubmissions.map((sub) => (
            <div
              key={sub.id}
              onClick={() => openGradingModal(sub)}
              className="flex cursor-pointer flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {sub.studentName}
                  </span>
                  <StatusBadge label={`${sub.className} • ${sub.subject}`} variant="slate" />
                  <SubmissionStatusBadge status={sub.status} late={sub.late} />
                </div>
                <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                  {sub.assignmentTitle}
                </p>
                {sub.textAnswer && (
                  <p className="line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                    {sub.textAnswer}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-500">
                  <span>Təqdimat: {formatDateTimeAz(sub.submittedAtMillis)}</span>
                  {sub.attachmentName && (
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                      <Paperclip className="h-3 w-3" />
                      {sub.attachmentName} ({formatFileSize(sub.attachmentSizeBytes)})
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-col items-end gap-2">
                {typeof sub.score === 'number' ? (
                  <span className="font-display text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                    {sub.score} / {sub.maxScore}
                  </span>
                ) : (
                  <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                    Qiymət gözləyir
                  </span>
                )}
                <span className="rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                  Bax və Qiymətləndir
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Grading Modal */}
      <Modal
        open={Boolean(selectedSub)}
        onClose={() => setSelectedSub(null)}
        title={selectedSub?.assignmentTitle ?? 'Təqdimat'}
        subtitle={
          selectedSub
            ? `${selectedSub.studentName} (${selectedSub.className}) • ${formatDateTimeAz(selectedSub.submittedAtMillis)}`
            : ''
        }
        maxWidthClass="max-w-2xl"
      >
        {selectedSub && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SubmissionStatusBadge status={selectedSub.status} late={selectedSub.late} />
              <span className="text-xs font-bold text-slate-500">
                Maksimum bal: {selectedSub.maxScore}
              </span>
            </div>

            {selectedSub.textAnswer && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                <p className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-400">
                  <FileText className="h-3.5 w-3.5" />
                  Şagirdin cavab mətni
                </p>
                <p className="whitespace-pre-wrap text-sm text-slate-800 dark:text-slate-200">
                  {selectedSub.textAnswer}
                </p>
              </div>
            )}

            {selectedSub.attachmentName && (
              <div className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200">
                    <Paperclip className="h-4 w-4 text-blue-600" />
                    {selectedSub.attachmentName}
                  </span>
                  <span className="text-slate-500">
                    {formatFileSize(selectedSub.attachmentSizeBytes)}
                  </span>
                </div>
                {selectedSub.attachmentPreview && (
                  <img
                    src={selectedSub.attachmentPreview}
                    alt={selectedSub.attachmentName}
                    className="max-h-72 w-full rounded-xl border border-slate-200 object-contain dark:border-slate-700"
                  />
                )}
              </div>
            )}

            {selectedSub.revisionHistory.length > 0 && (
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
                <p className="mb-1.5 text-xs font-bold text-slate-600 dark:text-slate-400">
                  Tarixçə
                </p>
                <ul className="space-y-1 text-xs text-slate-500 dark:text-slate-400">
                  {selectedSub.revisionHistory.map((item, i) => (
                    <li key={i}>• {item}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Bal (0–{selectedSub.maxScore})
                </label>
                <input
                  type="number"
                  min={0}
                  max={selectedSub.maxScore}
                  value={scoreInput}
                  onChange={(e) => setScoreInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-bold outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Müəllim rəyi
                </label>
                <textarea
                  rows={2}
                  value={feedbackInput}
                  onChange={(e) => setFeedbackInput(e.target.value)}
                  placeholder="Şagirdə ətraflı rəy yazın..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleGrade(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
              >
                <RotateCcw className="h-4 w-4" />
                Düzəlişə Qaytar
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleGrade(false)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" />
                Qiymətləndir
              </button>
            </div>
          </div>
        )}
      </Modal>

      <CreateAssignmentModal open={createAsgOpen} onClose={() => setCreateAsgOpen(false)} />
    </div>
  );
};
