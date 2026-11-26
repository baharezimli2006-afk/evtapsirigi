import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  CheckSquare,
  Clock,
  Lock,
  Play,
  Send,
  XCircle,
} from 'lucide-react';
import { useEduTrack } from '../../context/EduTrackContext';
import { formatDateTimeAz } from '../../lib/analytics';
import {
  QUESTION_TYPE_LABELS,
  type Quiz,
  type QuizAttempt,
  type QuizKey,
  type StudentAnswerItem,
} from '../../types/models';
import { AttemptStatusBadge, EmptyState, Modal, StatusBadge } from '../ui/Common';

export const StudentQuizzes: React.FC = () => {
  const { profile, quizzes, quizAttempts, submitQuiz, loadQuizKeyIfAvailable, isBusy } =
    useEduTrack();

  const studentId = profile?.userId ?? '';

  const [takingQuiz, setTakingQuiz] = useState<Quiz | null>(null);
  const [startedAtMillis, setStartedAtMillis] = useState<number>(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [draftAnswers, setDraftAnswers] = useState<Record<string, StudentAnswerItem>>({});

  const [viewingAttempt, setViewingAttempt] = useState<{
    quiz: Quiz;
    attempt: QuizAttempt;
  } | null>(null);
  const [loadedKey, setLoadedKey] = useState<QuizKey | null>(null);

  // Countdown timer when taking quiz
  useEffect(() => {
    if (!takingQuiz) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [takingQuiz]);

  // Auto-submit when timer hits 0
  useEffect(() => {
    if (takingQuiz && secondsLeft === 0 && startedAtMillis > 0 && !isBusy) {
      handleFinishQuiz();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, takingQuiz]);

  const startQuiz = (quiz: Quiz) => {
    const initial: Record<string, StudentAnswerItem> = {};
    quiz.questions.forEach((q) => {
      initial[q.id] = {
        questionId: q.id,
        selectedIndices: [],
        textAnswer: '',
        matchingAnswers: {},
        earnedPoints: 0,
        maxPoints: q.points,
        correct: false,
      };
    });
    setDraftAnswers(initial);
    setStartedAtMillis(Date.now());
    setSecondsLeft(quiz.timeLimitMinutes * 60);
    setTakingQuiz(quiz);
  };

  const handleFinishQuiz = async () => {
    if (!takingQuiz) return;
    const existing = quizAttempts.find(
      (a) => a.quizId === takingQuiz.id && a.studentId === studentId
    );
    const quizRef = takingQuiz;
    const result = await submitQuiz({
      quiz: quizRef,
      draftAnswers,
      startedAtMillis,
      existingAttempt: existing,
    });
    setTakingQuiz(null);
    if (result) {
      openResultModal(quizRef, result);
    }
  };

  const openResultModal = async (quiz: Quiz, attempt: QuizAttempt) => {
    setViewingAttempt({ quiz, attempt });
    setLoadedKey(null);
    const canShowKey =
      !quiz.allowedRetryStudentIds.includes(studentId) &&
      (quiz.showResultsMode === 'IMMEDIATE' || Date.now() >= quiz.endAtMillis);
    if (canShowKey) {
      const key = await loadQuizKeyIfAvailable(quiz.id);
      setLoadedKey(key);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const attemptByQuiz = useMemo(() => {
    const map = new Map<string, QuizAttempt>();
    quizAttempts.filter((a) => a.studentId === studentId).forEach((a) => map.set(a.quizId, a));
    return map;
  }, [quizAttempts, studentId]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Mövzu Təkrarı Testləri
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Hər 5 dərsdən sonra keçirilən vaxtlı testlər və mövzu üzrə nəticələr
        </p>
      </div>

      {quizzes.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-6 w-6" />}
          title="Hələ test mövcud deyil"
          description="Müəlliminiz yeni mövzu təkrarı testi dərc etdikdə burada görünəcək."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {quizzes.map((qz) => {
            const attempt = attemptByQuiz.get(qz.id);
            const now = Date.now();
            const isOpen = qz.published && now >= qz.startAtMillis && now <= qz.endAtMillis;
            const canRetry = qz.allowedRetryStudentIds.includes(studentId);
            const canTake = isOpen && (!attempt || canRetry);

            return (
              <div
                key={qz.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <StatusBadge label={`${qz.className} • ${qz.subject}`} variant="blue" />
                      <StatusBadge label={qz.lessonRange} variant="violet" />
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300">
                      <Clock className="h-3.5 w-3.5" />
                      {qz.timeLimitMinutes} dəq
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {qz.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {qz.questions.length} sual • Maksimum {qz.maxScore} bal • Bitmə:{' '}
                      {formatDateTimeAz(qz.endAtMillis)}
                    </p>
                  </div>

                  {attempt && (
                    <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 dark:bg-slate-950/60">
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          Nəticən: {attempt.totalScore} / {attempt.maxScore} ({attempt.percentage}%)
                        </p>
                        <AttemptStatusBadge status={attempt.status} />
                      </div>
                      <button
                        type="button"
                        onClick={() => openResultModal(qz, attempt)}
                        className="text-xs font-bold text-blue-600 hover:underline dark:text-blue-400"
                      >
                        Təhlilə Bax
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                  {canTake ? (
                    <button
                      type="button"
                      onClick={() => startQuiz(qz)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
                    >
                      <Play className="h-4 w-4" />
                      {attempt ? 'Yenidən Həll Et' : 'Testə Başla'}
                    </button>
                  ) : attempt ? (
                    <button
                      type="button"
                      onClick={() => openResultModal(qz, attempt)}
                      className="w-full rounded-xl border border-slate-300 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Nəticəni Göstər
                    </button>
                  ) : (
                    <p className="text-center text-xs font-semibold text-slate-400">
                      Testin vaxtı bitib
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Live Quiz Taker Modal */}
      <Modal
        open={Boolean(takingQuiz)}
        onClose={() => {}}
        title={takingQuiz?.title ?? ''}
        subtitle={
          takingQuiz ? `${takingQuiz.className} • ${takingQuiz.questions.length} sual` : ''
        }
        maxWidthClass="max-w-3xl"
      >
        {takingQuiz && (
          <div className="space-y-5">
            <div className="sticky top-0 z-10 flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 dark:border-blue-900 dark:bg-blue-950/70">
              <span className="text-xs font-bold text-blue-800 dark:text-blue-200">
                Qalan vaxt
              </span>
              <span
                className={`font-mono text-base font-extrabold ${
                  secondsLeft < 60 ? 'text-red-600' : 'text-blue-700 dark:text-blue-300'
                }`}
              >
                {formatTimer(secondsLeft)}
              </span>
            </div>

            <div className="space-y-4">
              {takingQuiz.questions.map((q, idx) => {
                const ans = draftAnswers[q.id];
                return (
                  <div
                    key={q.id}
                    className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                        Sual {idx + 1} • {QUESTION_TYPE_LABELS[q.type]}
                      </span>
                      <StatusBadge label={`${q.points} bal`} variant="slate" />
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{q.text}</p>

                    {(q.type === 'SINGLE_CHOICE' || q.type === 'TRUE_FALSE') && (
                      <div className="space-y-2">
                        {q.options.map((opt, optIdx) => {
                          const selected = ans?.selectedIndices?.includes(optIdx) ?? false;
                          return (
                            <label
                              key={optIdx}
                              className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition ${
                                selected
                                  ? 'border-blue-600 bg-blue-50/70 font-semibold dark:border-blue-500 dark:bg-blue-950/50'
                                  : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900'
                              }`}
                            >
                              <input
                                type="radio"
                                name={`take_${q.id}`}
                                checked={selected}
                                onChange={() =>
                                  setDraftAnswers((prev) => ({
                                    ...prev,
                                    [q.id]: { ...prev[q.id], selectedIndices: [optIdx] },
                                  }))
                                }
                                className="h-4 w-4 accent-blue-600"
                              />
                              <span>{opt}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}

                    {q.type === 'MULTI_CHOICE' && (
                      <div className="space-y-2">
                        {q.options.map((opt, optIdx) => {
                          const current = ans?.selectedIndices ?? [];
                          const selected = current.includes(optIdx);
                          return (
                            <label
                              key={optIdx}
                              className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition ${
                                selected
                                  ? 'border-blue-600 bg-blue-50/70 font-semibold dark:border-blue-500 dark:bg-blue-950/50'
                                  : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={selected}
                                onChange={() => {
                                  const next = selected
                                    ? current.filter((i) => i !== optIdx)
                                    : [...current, optIdx];
                                  setDraftAnswers((prev) => ({
                                    ...prev,
                                    [q.id]: { ...prev[q.id], selectedIndices: next },
                                  }));
                                }}
                                className="h-4 w-4 rounded accent-blue-600"
                              />
                              <span>{opt}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}

                    {(q.type === 'FILL_BLANK' || q.type === 'OPEN_ENDED') && (
                      <textarea
                        rows={q.type === 'OPEN_ENDED' ? 3 : 1}
                        value={ans?.textAnswer ?? ''}
                        onChange={(e) =>
                          setDraftAnswers((prev) => ({
                            ...prev,
                            [q.id]: { ...prev[q.id], textAnswer: e.target.value },
                          }))
                        }
                        placeholder={
                          q.type === 'FILL_BLANK'
                            ? 'Boşluğa uyğun sözü yazın...'
                            : 'Ətraflı cavabınızı yazın...'
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900"
                      />
                    )}

                    {q.type === 'MATCHING' && (
                      <div className="space-y-2">
                        {q.options.map((leftItem) => (
                          <div key={leftItem} className="grid items-center gap-2 sm:grid-cols-2">
                            <span className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold dark:bg-slate-800">
                              {leftItem}
                            </span>
                            <select
                              value={ans?.matchingAnswers?.[leftItem] ?? ''}
                              onChange={(e) =>
                                setDraftAnswers((prev) => ({
                                  ...prev,
                                  [q.id]: {
                                    ...prev[q.id],
                                    matchingAnswers: {
                                      ...(prev[q.id]?.matchingAnswers ?? {}),
                                      [leftItem]: e.target.value,
                                    },
                                  },
                                }))
                              }
                              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                            >
                              <option value="">Uyğun variantı seçin...</option>
                              {q.matchRightOptions.map((rightOpt) => (
                                <option key={rightOpt} value={rightOpt}>
                                  {rightOpt}
                                </option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setTakingQuiz(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold"
              >
                Ləğv Et
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={handleFinishQuiz}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Send className="h-4 w-4" />
                {isBusy ? 'Yoxlanılır...' : 'Testi Bitir və Təqdim Et'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Quiz Result Detail Modal */}
      <Modal
        open={Boolean(viewingAttempt)}
        onClose={() => setViewingAttempt(null)}
        title="Test Nəticəsi və Təhlil"
        subtitle={viewingAttempt?.quiz.title ?? ''}
        maxWidthClass="max-w-2xl"
      >
        {viewingAttempt && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-slate-50 p-4 dark:bg-slate-950">
              <div>
                <p className="text-xs font-semibold text-slate-500">Yekun Nəticə</p>
                <p className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                  {viewingAttempt.attempt.totalScore} / {viewingAttempt.attempt.maxScore} (
                  {viewingAttempt.attempt.percentage}%)
                </p>
              </div>
              <AttemptStatusBadge status={viewingAttempt.attempt.status} />
            </div>

            {!loadedKey && (
              <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                <Lock className="h-4 w-4 shrink-0" />
                <span>
                  Cavab açarı test müddəti bitdikdən sonra (və ya müəllim icazəsi ilə) görünəcək.
                </span>
              </div>
            )}

            <div className="space-y-3">
              {viewingAttempt.quiz.questions.map((q, idx) => {
                const stuAns = viewingAttempt.attempt.answers.find((a) => a.questionId === q.id);
                const keyItem = loadedKey?.answers.find((k) => k.questionId === q.id);
                return (
                  <div
                    key={q.id}
                    className="space-y-1.5 rounded-xl border border-slate-200 p-3.5 text-xs dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {idx + 1}. {q.text}
                      </span>
                      {stuAns?.correct ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                      ) : q.type === 'OPEN_ENDED' ? (
                        <StatusBadge label="Açıq sual" variant="amber" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0 text-red-500" />
                      )}
                    </div>
                    <p className="text-slate-500">
                      Toplanan bal: <strong>{stuAns?.earnedPoints ?? 0}</strong> / {q.points}
                    </p>
                    {keyItem && q.type !== 'OPEN_ENDED' && (
                      <p className="text-emerald-700 dark:text-emerald-400">
                        Düzgün cavab:{' '}
                        {q.type === 'FILL_BLANK'
                          ? keyItem.correctText
                          : q.type === 'MATCHING'
                            ? Object.entries(keyItem.matchingPairs)
                                .map(([l, r]) => `${l} → ${r}`)
                                .join(', ')
                            : keyItem.correctIndices.map((i) => q.options[i]).join(', ')}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
