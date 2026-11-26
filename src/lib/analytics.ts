import type {
  Assignment,
  QuizAttempt,
  StudentAnalyticsSummary,
  Submission,
  TopicPerformance,
} from '../types/models';

export function computeStudentAnalytics(
  studentId: string,
  allAssignments: Assignment[],
  allSubmissions: Submission[],
  allAttempts: QuizAttempt[]
): StudentAnalyticsSummary {
  const studentSubs = allSubmissions.filter((s) => s.studentId === studentId);
  const studentAttempts = allAttempts.filter((a) => a.studentId === studentId);

  const totalAsg = allAssignments.length;
  const submittedAsg = studentSubs.length;
  const onTimeAsg = studentSubs.filter((s) => !s.late).length;
  const lateAsg = studentSubs.filter((s) => s.late).length;
  const gradedSubs = studentSubs.filter((s) => typeof s.score === 'number' && s.maxScore > 0);

  const completionRate = totalAsg === 0 ? 0 : Math.min(100, Math.round((submittedAsg * 100) / totalAsg));
  const onTimeRate = submittedAsg === 0 ? 0 : Math.round((onTimeAsg * 100) / submittedAsg);

  const avgAsgPct =
    gradedSubs.length === 0
      ? 0
      : Math.round(
          gradedSubs.reduce((acc, s) => acc + ((s.score ?? 0) * 100) / s.maxScore, 0) / gradedSubs.length
        );

  const avgQuizPct =
    studentAttempts.length === 0
      ? 0
      : Math.round(studentAttempts.reduce((acc, a) => acc + a.percentage, 0) / studentAttempts.length);

  // Chronological score timeline from real graded assignments + quiz attempts
  const timelineItems: Array<{ ts: number; label: string; score: number }> = [];
  gradedSubs.forEach((s) => {
    const pct = Math.round(((s.score ?? 0) * 100) / s.maxScore);
    timelineItems.push({
      ts: s.gradedAtMillis ?? s.submittedAtMillis,
      label: s.assignmentTitle.slice(0, 12),
      score: pct,
    });
  });
  studentAttempts.forEach((a) => {
    timelineItems.push({
      ts: a.submittedAtMillis,
      label: a.quizTitle.slice(0, 12),
      score: a.percentage,
    });
  });

  const sortedTimeline = timelineItems
    .sort((a, b) => a.ts - b.ts)
    .slice(-8)
    .map(({ label, score }) => ({ label, score }));

  const progressDelta =
    sortedTimeline.length >= 2
      ? sortedTimeline[sortedTimeline.length - 1].score - sortedTimeline[sortedTimeline.length - 2].score
      : 0;

  // Subject activity bars
  const bySubject = new Map<string, Assignment[]>();
  allAssignments.forEach((asg) => {
    const list = bySubject.get(asg.subject) ?? [];
    list.push(asg);
    bySubject.set(asg.subject, list);
  });

  const activityBars = Array.from(bySubject.entries()).map(([subj, list]) => {
    const doneCount = list.filter((asg) => studentSubs.some((s) => s.assignmentId === asg.id)).length;
    const completion = list.length === 0 ? 0 : Math.round((doneCount * 100) / list.length);
    return { label: subj.slice(0, 12), completion };
  });

  // Topic breakdown from quiz attempts
  const topicBuckets = new Map<string, number[]>();
  studentAttempts.forEach((attempt) => {
    Object.entries(attempt.topicScores || {}).forEach(([topic, scorePct]) => {
      const arr = topicBuckets.get(topic) ?? [];
      arr.push(scorePct);
      topicBuckets.set(topic, arr);
    });
  });

  const topicList: TopicPerformance[] = Array.from(topicBuckets.entries())
    .map(([topic, scores]) => ({
      topic,
      percentage: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
      attemptsCount: scores.length,
    }))
    .sort((a, b) => b.percentage - a.percentage);

  const toReview = topicList.filter((t) => t.percentage < 75).sort((a, b) => a.percentage - b.percentage);

  return {
    completionRatePercent: completionRate,
    onTimeRatePercent: onTimeRate,
    averageQuizPercent: avgQuizPct,
    averageAssignmentPercent: avgAsgPct,
    totalAssignments: totalAsg,
    submittedAssignments: submittedAsg,
    gradedAssignments: gradedSubs.length,
    lateAssignments: lateAsg,
    completedQuizzes: studentAttempts.length,
    scoreTimeline: sortedTimeline,
    assignmentActivityTimeline: activityBars,
    topicBreakdown: topicList,
    topicsToReview: toReview,
    progressDeltaPercent: progressDelta,
  };
}

const AZ_MONTHS = [
  'yan',
  'fev',
  'mar',
  'apr',
  'may',
  'iyn',
  'iyl',
  'avq',
  'sen',
  'okt',
  'noy',
  'dek',
];

export function formatDateAz(millis?: number | null): string {
  if (!millis) return '—';
  const d = new Date(millis);
  const day = String(d.getDate()).padStart(2, '0');
  const month = AZ_MONTHS[d.getMonth()] ?? '';
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

export function formatDateTimeAz(millis?: number | null): string {
  if (!millis) return '—';
  const d = new Date(millis);
  const day = String(d.getDate()).padStart(2, '0');
  const month = AZ_MONTHS[d.getMonth()] ?? '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${day} ${month}, ${hh}:${mm}`;
}

export function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function daysRemainingLabel(dueAtMillis: number): { text: string; urgent: boolean; overdue: boolean } {
  const diff = dueAtMillis - Date.now();
  if (diff < 0) {
    const daysLate = Math.max(1, Math.floor(Math.abs(diff) / 86_400_000));
    return { text: `${daysLate} gün gecikib`, urgent: true, overdue: true };
  }
  const hours = Math.floor(diff / 3_600_000);
  if (hours < 24) {
    return { text: hours <= 1 ? '1 saatdan az qalıb' : `${hours} saat qalıb`, urgent: true, overdue: false };
  }
  const days = Math.ceil(diff / 86_400_000);
  return { text: `${days} gün qalıb`, urgent: days <= 2, overdue: false };
}
