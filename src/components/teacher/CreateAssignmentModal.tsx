import React, { useEffect, useState } from 'react';
import { FilePlus2, Paperclip } from 'lucide-react';
import { useEduTrack } from '../../context/EduTrackContext';
import {
  ASSIGNMENT_TYPE_LABELS,
  type AssignmentType,
  type Classroom,
} from '../../types/models';
import { Modal } from '../ui/Common';

export const CreateAssignmentModal: React.FC<{
  open: boolean;
  onClose: () => void;
  preselectedClassId?: string;
}> = ({ open, onClose, preselectedClassId }) => {
  const { classrooms, createAssignment, isBusy } = useEduTrack();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [assignmentType, setAssignmentType] = useState<AssignmentType>('WRITTEN');
  const [dueDateStr, setDueDateStr] = useState(() => {
    const d = new Date(Date.now() + 3 * 86_400_000);
    return d.toISOString().slice(0, 16);
  });
  const [maxScore, setMaxScore] = useState(10);
  const [rubric, setRubric] = useState('');
  const [allowLate, setAllowLate] = useState(true);
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentSummary, setAttachmentSummary] = useState('');

  useEffect(() => {
    if (!open) return;
    if (preselectedClassId) {
      setSelectedIds([preselectedClassId]);
      const cls = classrooms.find((c) => c.id === preselectedClassId);
      if (cls) setSubject(cls.subject);
    } else if (classrooms.length > 0 && selectedIds.length === 0) {
      setSelectedIds([classrooms[0].id]);
      setSubject(classrooms[0].subject);
    }
  }, [open, preselectedClassId, classrooms]);

  const toggleClass = (cls: Classroom) => {
    setSelectedIds((prev) =>
      prev.includes(cls.id) ? prev.filter((id) => id !== cls.id) : [...prev, cls.id]
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAttachmentName(file.name);
      if (!attachmentSummary) {
        setAttachmentSummary(`Müəllim tərəfindən əlavə edilmiş metodik material (${Math.ceil(file.size / 1024)} KB)`);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = classrooms.filter((c) => selectedIds.includes(c.id));
    const dueMillis = new Date(dueDateStr).getTime() || Date.now() + 3 * 86_400_000;
    const ok = await createAssignment({
      classrooms: chosen,
      title,
      subject,
      topic,
      description,
      assignmentType,
      dueAtMillis: dueMillis,
      maxScore,
      rubric,
      allowLateSubmission: allowLate,
      attachmentName: attachmentName || undefined,
      attachmentSummary: attachmentSummary || undefined,
    });
    if (ok) {
      setTitle('');
      setTopic('');
      setDescription('');
      setRubric('');
      setAttachmentName('');
      setAttachmentSummary('');
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Yeni Tapşırıq Yarat"
      subtitle="Bir və ya bir neçə sinfə elektron tapşırıq paylaşın"
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Siniflər *
          </label>
          {classrooms.length === 0 ? (
            <p className="text-xs text-red-600">Əvvəlcə "Siniflər" bölməsindən sinif yaradın.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {classrooms.map((cls) => {
                const active = selectedIds.includes(cls.id);
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => toggleClass(cls)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      active
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {cls.name} ({cls.subject})
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Tapşırığın adı *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Məs: Qanın tərkibi və funksiyaları"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Tapşırıq növü
            </label>
            <select
              value={assignmentType}
              onChange={(e) => setAssignmentType(e.target.value as AssignmentType)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            >
              {(Object.keys(ASSIGNMENT_TYPE_LABELS) as AssignmentType[]).map((t) => (
                <option key={t} value={t}>
                  {ASSIGNMENT_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Fənn
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Biologiya"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Mövzu
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Məs: Qan dövranı"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Ətraflı izah *
          </label>
          <textarea
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Şagirdlərdən nə tələb olunduğunu ətraflı yazın..."
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Son təhvil tarixi *
            </label>
            <input
              type="datetime-local"
              required
              value={dueDateStr}
              onChange={(e) => setDueDateStr(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Maksimum bal (1–1000)
            </label>
            <input
              type="number"
              min={1}
              max={1000}
              value={maxScore}
              onChange={(e) => setMaxScore(Number(e.target.value) || 10)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Qiymətləndirmə meyarları (Rubrika)
          </label>
          <textarea
            rows={2}
            value={rubric}
            onChange={(e) => setRubric(e.target.value)}
            placeholder="Məs: Elmi dəqiqlik (5 bal), tərtibat (5 bal)"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <Paperclip className="h-4 w-4 text-blue-600" />
            <span>Metodik material faylı əlavə et (ixtiyari)</span>
            <input type="file" onChange={handleFileChange} className="hidden" />
          </label>
          {attachmentName && (
            <p className="mt-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Seçilmiş fayl: {attachmentName}
            </p>
          )}
        </div>

        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={allowLate}
            onChange={(e) => setAllowLate(e.target.checked)}
            className="h-4 w-4 rounded accent-blue-600"
          />
          Gecikmiş təqdimatlara icazə ver
        </label>

        <div className="flex justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
          >
            Ləğv et
          </button>
          <button
            type="submit"
            disabled={isBusy || classrooms.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <FilePlus2 className="h-4 w-4" />
            {isBusy ? 'Paylaşılır...' : 'Tapşırığı Paylaş'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
