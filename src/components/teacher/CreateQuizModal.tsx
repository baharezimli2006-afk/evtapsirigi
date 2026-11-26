import React, { useState } from 'react';
import { CheckSquare, Plus, Trash2 } from 'lucide-react';
import { useEduTrack } from '../../context/EduTrackContext';
import {
  QUESTION_TYPE_LABELS,
  SHOW_RESULTS_MODE_LABELS,
  type Classroom,
  type QuestionType,
  type QuizAnswerKeyItem,
  type QuizQuestion,
  type ShowResultsMode,
} from '../../types/models';
import { Modal } from '../ui/Common';

interface QuestionDraft {
  id: string;
  text: string;
  type: QuestionType;
  topic: string;
  points: number;
  options: string[];
  correctIndices: number[];
  correctText: string;
  matchingRows: Array<{ left: string; right: string }>;
}

function createEmptyDraft(subject: string): QuestionDraft {
  return {
    id: `q_${Math.random().toString(36).slice(2, 9)}`,
    text: '',
    type: 'SINGLE_CHOICE',
    topic: subject,
    points: 5,
    options: ['', '', '', ''],
    correctIndices: [0],
    correctText: '',
    matchingRows: [
      { left: '', right: '' },
      { left: '', right: '' },
    ],
  };
}

export const CreateQuizModal: React.FC<{
  open: boolean;
  onClose: () => void;
  classroom: Classroom | null;
}> = ({ open, onClose, classroom }) => {
  const { createQuiz, isBusy } = useEduTrack();

  const [title, setTitle] = useState('');
  const [lessonRange, setLessonRange] = useState(() => {
    const count = classroom?.lessonCount ?? 5;
    const start = Math.max(1, count - 4);
    return `Dərs ${start}–${Math.max(start, count)}`;
  });
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(15);
  const [durationDays, setDurationDays] = useState(7);
  const [showResultsMode, setShowResultsMode] = useState<ShowResultsMode>('IMMEDIATE');
  const [questions, setQuestions] = useState<QuestionDraft[]>([
    createEmptyDraft(classroom?.subject ?? 'Ümumi'),
  ]);
  const [localError, setLocalError] = useState<string | null>(null);

  if (!classroom) return null;

  const updateQuestion = (index: number, patch: Partial<QuestionDraft>) => {
    setQuestions((prev) => prev.map((q, i) => (i === index ? { ...q, ...patch } : q)));
  };

  const handleTypeChange = (index: number, newType: QuestionType) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== index) return q;
        if (newType === 'TRUE_FALSE') {
          return { ...q, type: newType, options: ['Doğru', 'Yanlış'], correctIndices: [0] };
        }
        if (newType === 'SINGLE_CHOICE' || newType === 'MULTI_CHOICE') {
          const opts = q.options.length >= 2 ? q.options : ['', '', '', ''];
          return { ...q, type: newType, options: opts, correctIndices: [0] };
        }
        return { ...q, type: newType };
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (title.trim().length < 2) {
      setLocalError('Testin adı ən azı 2 simvol olmalıdır.');
      return;
    }

    const questionsWithKeys: Array<{ question: QuizQuestion; key: QuizAnswerKeyItem }> = [];

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.text.trim()) {
        setLocalError(`${i + 1}-ci sualın mətni boşdur.`);
        return;
      }

      if (q.type === 'SINGLE_CHOICE' || q.type === 'MULTI_CHOICE' || q.type === 'TRUE_FALSE') {
        const cleanOpts = q.options.map((o) => o.trim()).filter(Boolean);
        if (cleanOpts.length < 2) {
          setLocalError(`${i + 1}-ci sualda ən azı 2 cavab variantı olmalıdır.`);
          return;
        }
        const validCorrect = q.correctIndices.filter((idx) => idx >= 0 && idx < cleanOpts.length);
        if (validCorrect.length === 0) {
          setLocalError(`${i + 1}-ci sualda düzgün cavabı işarələyin.`);
          return;
        }
        questionsWithKeys.push({
          question: {
            id: q.id,
            text: q.text.trim(),
            type: q.type,
            options: cleanOpts,
            matchRightOptions: [],
            topic: q.topic.trim() || classroom.subject,
            points: Math.max(1, q.points),
          },
          key: {
            questionId: q.id,
            correctIndices: q.type === 'MULTI_CHOICE' ? validCorrect : [validCorrect[0]],
            correctText: '',
            matchingPairs: {},
          },
        });
      } else if (q.type === 'FILL_BLANK') {
        if (!q.correctText.trim()) {
          setLocalError(`${i + 1}-ci sual üçün düzgün açar sözü daxil edin.`);
          return;
        }
        questionsWithKeys.push({
          question: {
            id: q.id,
            text: q.text.trim(),
            type: q.type,
            options: [],
            matchRightOptions: [],
            topic: q.topic.trim() || classroom.subject,
            points: Math.max(1, q.points),
          },
          key: {
            questionId: q.id,
            correctIndices: [],
            correctText: q.correctText.trim(),
            matchingPairs: {},
          },
        });
      } else if (q.type === 'MATCHING') {
        const validRows = q.matchingRows.filter((r) => r.left.trim() && r.right.trim());
        if (validRows.length < 2) {
          setLocalError(`${i + 1}-ci sualda ən azı 2 uyğunlaşdırma cütü doldurun.`);
          return;
        }
        const lefts = validRows.map((r) => r.left.trim());
        const rights = validRows.map((r) => r.right.trim());
        const pairs = Object.fromEntries(validRows.map((r) => [r.left.trim(), r.right.trim()]));
        questionsWithKeys.push({
          question: {
            id: q.id,
            text: q.text.trim(),
            type: q.type,
            options: lefts,
            matchRightOptions: [...rights].sort(),
            topic: q.topic.trim() || classroom.subject,
            points: Math.max(1, q.points),
          },
          key: {
            questionId: q.id,
            correctIndices: [],
            correctText: '',
            matchingPairs: pairs,
          },
        });
      } else {
        // OPEN_ENDED
        questionsWithKeys.push({
          question: {
            id: q.id,
            text: q.text.trim(),
            type: 'OPEN_ENDED',
            options: [],
            matchRightOptions: [],
            topic: q.topic.trim() || classroom.subject,
            points: Math.max(1, q.points),
          },
          key: {
            questionId: q.id,
            correctIndices: [],
            correctText: '',
            matchingPairs: {},
          },
        });
      }
    }

    const now = Date.now();
    const ok = await createQuiz({
      classroom,
      title,
      lessonRange,
      timeLimitMinutes,
      startAtMillis: now,
      endAtMillis: now + durationDays * 86_400_000,
      showResultsMode,
      questionsWithKeys,
    });
    if (ok) {
      setTitle('');
      setQuestions([createEmptyDraft(classroom.subject)]);
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Yeni Mövzu Təkrarı Testi"
      subtitle={`${classroom.name} (${classroom.subject}) • 6 sual tipi və avtomatik qiymətləndirmə`}
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Testin adı *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Məs: 1–5-ci dərslər üzrə mövzu təkrarı"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Dərs aralığı
            </label>
            <input
              type="text"
              value={lessonRange}
              onChange={(e) => setLessonRange(e.target.value)}
              placeholder="Dərs 1–5"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Vaxt limiti (dəqiqə)
            </label>
            <input
              type="number"
              min={1}
              max={180}
              value={timeLimitMinutes}
              onChange={(e) => setTimeLimitMinutes(Number(e.target.value) || 15)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Açıq qalma müddəti (gün)
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={durationDays}
              onChange={(e) => setDurationDays(Number(e.target.value) || 7)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Cavab açarı rejimi
            </label>
            <select
              value={showResultsMode}
              onChange={(e) => setShowResultsMode(e.target.value as ShowResultsMode)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            >
              {(Object.keys(SHOW_RESULTS_MODE_LABELS) as ShowResultsMode[]).map((mode) => (
                <option key={mode} value={mode}>
                  {SHOW_RESULTS_MODE_LABELS[mode]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Questions Builder */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Suallar ({questions.length})
            </h3>
            <button
              type="button"
              onClick={() => setQuestions((prev) => [...prev, createEmptyDraft(classroom.subject)])}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300"
            >
              <Plus className="h-4 w-4" />
              Sual əlavə et
            </button>
          </div>

          {questions.map((q, idx) => (
            <div
              key={q.id}
              className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/50"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                  Sual #{idx + 1}
                </span>
                <div className="flex items-center gap-2">
                  <select
                    value={q.type}
                    onChange={(e) => handleTypeChange(idx, e.target.value as QuestionType)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
                  >
                    {(Object.keys(QUESTION_TYPE_LABELS) as QuestionType[]).map((t) => (
                      <option key={t} value={t}>
                        {QUESTION_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded-lg p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50"
                      title="Sualı sil"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              <textarea
                rows={2}
                value={q.text}
                onChange={(e) => updateQuestion(idx, { text: e.target.value })}
                placeholder="Sualın mətnini daxil edin..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900"
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                    Mövzu (analitika üçün)
                  </label>
                  <input
                    type="text"
                    value={q.topic}
                    onChange={(e) => updateQuestion(idx, { topic: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">Bal</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={q.points}
                    onChange={(e) => updateQuestion(idx, { points: Number(e.target.value) || 5 })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
              </div>

              {/* Type-specific editor */}
              {(q.type === 'SINGLE_CHOICE' || q.type === 'MULTI_CHOICE' || q.type === 'TRUE_FALSE') && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-slate-500">
                    Variantlar (düzgün cavabı işarələyin):
                  </p>
                  {q.options.map((opt, optIdx) => {
                    const checked = q.correctIndices.includes(optIdx);
                    return (
                      <div key={optIdx} className="flex items-center gap-2">
                        <input
                          type={q.type === 'MULTI_CHOICE' ? 'checkbox' : 'radio'}
                          name={`correct_${q.id}`}
                          checked={checked}
                          onChange={() => {
                            if (q.type === 'MULTI_CHOICE') {
                              const next = checked
                                ? q.correctIndices.filter((c) => c !== optIdx)
                                : [...q.correctIndices, optIdx];
                              updateQuestion(idx, { correctIndices: next });
                            } else {
                              updateQuestion(idx, { correctIndices: [optIdx] });
                            }
                          }}
                          className="h-4 w-4 accent-blue-600"
                        />
                        <input
                          type="text"
                          disabled={q.type === 'TRUE_FALSE'}
                          value={opt}
                          onChange={(e) => {
                            const next = [...q.options];
                            next[optIdx] = e.target.value;
                            updateQuestion(idx, { options: next });
                          }}
                          placeholder={`Variant ${optIdx + 1}`}
                          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs disabled:opacity-75 dark:border-slate-700 dark:bg-slate-900"
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {q.type === 'FILL_BLANK' && (
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                    Düzgün açar söz / cavab *
                  </label>
                  <input
                    type="text"
                    value={q.correctText}
                    onChange={(e) => updateQuestion(idx, { correctText: e.target.value })}
                    placeholder="Məs: alveol"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
              )}

              {q.type === 'MATCHING' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-500">
                      Uyğunlaşdırma cütləri (Sol → Sağ)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateQuestion(idx, {
                          matchingRows: [...q.matchingRows, { left: '', right: '' }],
                        })
                      }
                      className="text-xs font-bold text-blue-600"
                    >
                      + Cüt əlavə et
                    </button>
                  </div>
                  {q.matchingRows.map((row, rIdx) => (
                    <div key={rIdx} className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={row.left}
                        onChange={(e) => {
                          const next = q.matchingRows.map((r, ri) =>
                            ri === rIdx ? { ...r, left: e.target.value } : r
                          );
                          updateQuestion(idx, { matchingRows: next });
                        }}
                        placeholder={`Sol tərəf ${rIdx + 1}`}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                      <input
                        type="text"
                        value={row.right}
                        onChange={(e) => {
                          const next = q.matchingRows.map((r, ri) =>
                            ri === rIdx ? { ...r, right: e.target.value } : r
                          );
                          updateQuestion(idx, { matchingRows: next });
                        }}
                        placeholder={`Uyğun sağ cavab ${rIdx + 1}`}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                  ))}
                </div>
              )}

              {q.type === 'OPEN_ENDED' && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                  Açıq tipli suallar şagird təqdim etdikdən sonra müəllim tərəfindən bal ilə
                  qiymətləndirilir.
                </p>
              )}
            </div>
          ))}
        </div>

        {localError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
            {localError}
          </div>
        )}

        <div className="flex justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Ləğv et
          </button>
          <button
            type="submit"
            disabled={isBusy}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
          >
            <CheckSquare className="h-4 w-4" />
            {isBusy ? 'Dərc edilir...' : 'Testi Dərc Et'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
