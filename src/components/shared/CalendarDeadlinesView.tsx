import React, { useMemo } from 'react';
import { Calendar, CheckSquare, ClipboardList } from 'lucide-react';
import { useEduTrack } from '../../context/EduTrackContext';
import { daysRemainingLabel, formatDateTimeAz } from '../../lib/analytics';
import { EmptyState, StatusBadge } from '../ui/Common';

interface TimelineEvent {
  id: string;
  kind: 'ASSIGNMENT' | 'QUIZ';
  title: string;
  subtitle: string;
  dueMillis: number;
}

export const CalendarDeadlinesView: React.FC = () => {
  const { assignments, quizzes, setActiveTab, profile } = useEduTrack();

  const events = useMemo(() => {
    const list: TimelineEvent[] = [
      ...assignments.map((a) => ({
        id: `asg_${a.id}`,
        kind: 'ASSIGNMENT' as const,
        title: a.title,
        subtitle: `${a.className} • ${a.subject} • Maks: ${a.maxScore} bal`,
        dueMillis: a.dueAtMillis,
      })),
      ...quizzes.map((q) => ({
        id: `qz_${q.id}`,
        kind: 'QUIZ' as const,
        title: q.title,
        subtitle: `${q.className} • ${q.subject} • ${q.lessonRange}`,
        dueMillis: q.endAtMillis,
      })),
    ];
    return list.sort((a, b) => a.dueMillis - b.dueMillis);
  }, [assignments, quizzes]);

  const handleOpen = (kind: 'ASSIGNMENT' | 'QUIZ') => {
    if (profile?.role === 'STUDENT') {
      setActiveTab(kind === 'ASSIGNMENT' ? 'assignments' : 'quizzes');
    } else if (profile?.role === 'TEACHER') {
      setActiveTab(kind === 'ASSIGNMENT' ? 'grading' : 'classes');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Son Tarixlər və Təqvim
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Tapşırıqların və mövzu təkrarı testlərinin xronoloji cədvəli
        </p>
      </div>

      {events.length === 0 ? (
        <EmptyState
          icon={<Calendar className="h-6 w-6" />}
          title="Planlaşdırılmış tarix yoxdur"
          description="Yeni tapşırıq və ya test əlavə edildikdə son tarixlər burada görünəcək."
        />
      ) : (
        <div className="space-y-3">
          {events.map((ev) => {
            const rem = daysRemainingLabel(ev.dueMillis);
            return (
              <div
                key={ev.id}
                onClick={() => handleOpen(ev.kind)}
                className="flex cursor-pointer flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      ev.kind === 'ASSIGNMENT'
                        ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
                        : 'bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400'
                    }`}
                  >
                    {ev.kind === 'ASSIGNMENT' ? (
                      <ClipboardList className="h-5 w-5" />
                    ) : (
                      <CheckSquare className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        label={ev.kind === 'ASSIGNMENT' ? 'Tapşırıq' : 'Test'}
                        variant={ev.kind === 'ASSIGNMENT' ? 'blue' : 'violet'}
                      />
                      <span className="text-xs font-medium text-slate-500">{ev.subtitle}</span>
                    </div>
                    <h3 className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">
                      {ev.title}
                    </h3>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {formatDateTimeAz(ev.dueMillis)}
                  </span>
                  <StatusBadge
                    label={rem.text}
                    variant={rem.overdue ? 'red' : rem.urgent ? 'amber' : 'green'}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
