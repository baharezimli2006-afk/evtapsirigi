import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  FileText,
  Paperclip,
  Send,
  Upload,
} from 'lucide-react';
import { useEduTrack } from '../../context/EduTrackContext';
import { daysRemainingLabel, formatDateTimeAz, formatFileSize } from '../../lib/analytics';
import { processUploadedFile, type ProcessedAttachment } from '../../lib/exportUtils';
import {
  ASSIGNMENT_TYPE_LABELS,
  type Assignment,
  type Submission,
} from '../../types/models';
import { EmptyState, Modal, StatusBadge, SubmissionStatusBadge } from '../ui/Common';

type FilterTab = 'ALL' | 'PENDING' | 'SUBMITTED' | 'GRADED' | 'RETURNED';

export const StudentAssignments: React.FC = () => {
  const { profile, assignments, submissions, submitAssignment, isBusy } = useEduTrack();
  const [filter, setFilter] = useState<FilterTab>('ALL');
  const [activeAssignment, setActiveAssignment] = useState<Assignment | null>(null);

  const [textAnswer, setTextAnswer] = useState('');
  const [uploadedFile, setUploadedFile] = useState<ProcessedAttachment | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const studentId = profile?.userId ?? '';

  const subByAsg = useMemo(() => {
    const map = new Map<string, Submission>();
    submissions.filter((s) => s.studentId === studentId).forEach((s) => map.set(s.assignmentId, s));
    return map;
  }, [submissions, studentId]);

  const filtered = useMemo(() => {
    return assignments.filter((asg) => {
      const sub = subByAsg.get(asg.id);
      if (filter === 'PENDING') return !sub;
      if (filter === 'SUBMITTED')
        return sub?.status === 'SUBMITTED' || sub?.status === 'RESUBMITTED';
      if (filter === 'GRADED') return sub?.status === 'GRADED';
      if (filter === 'RETURNED') return sub?.status === 'RETURNED';
      return true;
    });
  }, [assignments, subByAsg, filter]);

  const openAssignmentModal = (asg: Assignment) => {
    const existing = subByAsg.get(asg.id);
    setActiveAssignment(asg);
    setTextAnswer(existing?.textAnswer ?? '');
    setUploadedFile(null);
    setUploadError(null);
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const processed = await processUploadedFile(file);
      setUploadedFile(processed);
    } catch (err) {
      setUploadError((err as Error).message);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAssignment) return;
    const existing = subByAsg.get(activeAssignment.id);
    const ok = await submitAssignment({
      assignment: activeAssignment,
      textAnswer,
      attachmentName: uploadedFile?.fileName ?? existing?.attachmentName,
      attachmentMimeType: uploadedFile?.mimeType ?? existing?.attachmentMimeType,
      attachmentSizeBytes: uploadedFile?.sizeBytes ?? existing?.attachmentSizeBytes,
      attachmentPreview: uploadedFile?.previewDataUrl ?? existing?.attachmentPreview,
      existingSubmission: existing,
    });
    if (ok) {
      setActiveAssignment(null);
    }
  };

  const activeSub = activeAssignment ? subByAsg.get(activeAssignment.id) : undefined;
  const canEdit = !activeSub || activeSub.status !== 'GRADED';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Tapşırıqlarım
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Tapşırıqların izahını oxuyun, cavabınızı mətn və ya fayl (PDF, DOCX, DOC, JPG, PNG)
          formatında təqdim edin
        </p>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['ALL', `Hamısı (${assignments.length})`],
            ['PENDING', 'Gözləyən'],
            ['SUBMITTED', 'Təqdim edilib'],
            ['GRADED', 'Qiymətləndirilib'],
            ['RETURNED', 'Qaytarılıb'],
          ] as Array<[FilterTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              filter === id
                ? 'bg-blue-600 text-white shadow-xs'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title="Tapşırıq tapılmadı"
          description="Seçilmiş filtr üzrə tapşırıq yoxdur."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((asg) => {
            const sub = subByAsg.get(asg.id);
            const rem = daysRemainingLabel(asg.dueAtMillis);
            return (
              <div
                key={asg.id}
                onClick={() => openAssignmentModal(asg)}
                className="flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge label={`${asg.className} • ${asg.subject}`} variant="blue" />
                      <StatusBadge label={ASSIGNMENT_TYPE_LABELS[asg.assignmentType]} variant="violet" />
                    </div>
                    {sub ? (
                      <SubmissionStatusBadge status={sub.status} late={sub.late} />
                    ) : (
                      <StatusBadge
                        label={rem.text}
                        variant={rem.overdue ? 'red' : rem.urgent ? 'amber' : 'slate'}
                      />
                    )}
                  </div>

                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {asg.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                      {asg.description}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                  <span className="text-slate-500">Son tarix: {formatDateTimeAz(asg.dueAtMillis)}</span>
                  {typeof sub?.score === 'number' ? (
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      Qiymət: {sub.score}/{sub.maxScore}
                    </span>
                  ) : (
                    <span className="font-bold text-blue-600 dark:text-blue-400">
                      {sub ? 'Bax / Yenilə →' : 'Cavab Göndər →'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Assignment Detail & Submission Modal */}
      <Modal
        open={Boolean(activeAssignment)}
        onClose={() => setActiveAssignment(null)}
        title={activeAssignment?.title ?? ''}
        subtitle={
          activeAssignment
            ? `${activeAssignment.className} • ${activeAssignment.subject} • Müəllim: ${activeAssignment.teacherName}`
            : ''
        }
        maxWidthClass="max-w-2xl"
      >
        {activeAssignment && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <StatusBadge
                  label={ASSIGNMENT_TYPE_LABELS[activeAssignment.assignmentType]}
                  variant="violet"
                />
                <StatusBadge label={`Maksimum: ${activeAssignment.maxScore} bal`} variant="blue" />
              </div>
              <span className="text-xs font-semibold text-slate-500">
                Son tarix: {formatDateTimeAz(activeAssignment.dueAtMillis)}
              </span>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
              <p className="mb-1 text-xs font-bold text-slate-500">Tapşırığın izahı</p>
              <p className="whitespace-pre-wrap">{activeAssignment.description}</p>
            </div>

            {activeAssignment.rubric && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-blue-900 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
                <p className="font-bold">Qiymətləndirmə meyarları:</p>
                <p className="mt-1">{activeAssignment.rubric}</p>
              </div>
            )}

            {activeAssignment.attachmentName && (
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs dark:border-slate-800">
                <Paperclip className="h-4 w-4 text-blue-600" />
                <div>
                  <p className="font-bold text-slate-800 dark:text-slate-200">
                    Müəllim materialı: {activeAssignment.attachmentName}
                  </p>
                  {activeAssignment.attachmentSummary && (
                    <p className="text-slate-500">{activeAssignment.attachmentSummary}</p>
                  )}
                </div>
              </div>
            )}

            {/* Existing Grade & Teacher Feedback */}
            {activeSub && (
              <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center justify-between">
                  <SubmissionStatusBadge status={activeSub.status} late={activeSub.late} />
                  {typeof activeSub.score === 'number' && (
                    <span className="font-display text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                      {activeSub.score} / {activeSub.maxScore}
                    </span>
                  )}
                </div>
                {activeSub.feedback && (
                  <p className="rounded-xl bg-emerald-50/70 p-3 text-xs text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
                    <strong>Müəllim rəyi:</strong> {activeSub.feedback}
                  </p>
                )}
              </div>
            )}

            {/* Submission Form */}
            {canEdit ? (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <FileText className="h-3.5 w-3.5" />
                    Cavab mətni
                  </label>
                  <textarea
                    rows={4}
                    value={textAnswer}
                    onChange={(e) => setTextAnswer(e.target.value)}
                    placeholder="Cavabınızı və ya qeydlərinizi buraya yazın..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>

                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-950/60">
                  <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 text-center">
                    <Upload className="h-6 w-6 text-blue-600" />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Fayl seçin (PDF, DOCX, DOC, JPG, PNG • Maks 5 MB)
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                      onChange={handleFilePick}
                      className="hidden"
                    />
                  </label>

                  {(uploadedFile || activeSub?.attachmentName) && (
                    <div className="mt-3 flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs shadow-xs dark:bg-slate-900">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-4 w-4" />
                        {uploadedFile?.fileName ?? activeSub?.attachmentName}
                      </span>
                      <span className="text-slate-500">
                        {formatFileSize(uploadedFile?.sizeBytes ?? activeSub?.attachmentSizeBytes)}
                      </span>
                    </div>
                  )}

                  {(uploadedFile?.previewDataUrl || activeSub?.attachmentPreview) && (
                    <img
                      src={uploadedFile?.previewDataUrl ?? activeSub?.attachmentPreview}
                      alt="Yüklənmiş şəkil"
                      className="mt-3 max-h-56 w-full rounded-lg object-contain"
                    />
                  )}

                  {uploadError && (
                    <p className="mt-2 text-xs font-semibold text-red-600">{uploadError}</p>
                  )}
                </div>

                <div className="flex justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setActiveAssignment(null)}
                    className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold"
                  >
                    Bağla
                  </button>
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {isBusy
                      ? 'Göndərilir...'
                      : activeSub
                        ? 'Yenidən Təqdim Et'
                        : 'Tapşırığı Təqdim Et'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="rounded-xl bg-emerald-50 p-3 text-center text-xs font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                Bu tapşırıq artıq yekun qiymətləndirilib.
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
