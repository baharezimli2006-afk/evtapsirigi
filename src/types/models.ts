export type UserRole = 'TEACHER' | 'STUDENT' | 'PARENT';

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  TEACHER: 'Müəllim',
  STUDENT: 'Şagird',
  PARENT: 'Valideyn',
};

export type AssignmentType = 'WRITTEN' | 'RESEARCH' | 'PROJECT' | 'PRESENTATION' | 'PRACTICAL';

export const ASSIGNMENT_TYPE_LABELS: Record<AssignmentType, string> = {
  WRITTEN: 'Yazılı iş',
  RESEARCH: 'Tədqiqat',
  PROJECT: 'Layihə',
  PRESENTATION: 'Təqdimat',
  PRACTICAL: 'Praktiki iş',
};

export type SubmissionStatus = 'SUBMITTED' | 'GRADED' | 'RETURNED' | 'RESUBMITTED';

export const SUBMISSION_STATUS_LABELS: Record<SubmissionStatus, string> = {
  SUBMITTED: 'Təqdim edib',
  GRADED: 'Qiymətləndirilib',
  RETURNED: 'Yenidən işlənməyə qaytarılıb',
  RESUBMITTED: 'Yenidən təqdim edib',
};

export type QuestionType =
  | 'SINGLE_CHOICE'
  | 'MULTI_CHOICE'
  | 'TRUE_FALSE'
  | 'MATCHING'
  | 'FILL_BLANK'
  | 'OPEN_ENDED';

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  SINGLE_CHOICE: 'Bir düzgün cavablı',
  MULTI_CHOICE: 'Bir neçə düzgün cavablı',
  TRUE_FALSE: 'Doğru / Yanlış',
  MATCHING: 'Uyğunlaşdırma',
  FILL_BLANK: 'Boşluqları doldurma',
  OPEN_ENDED: 'Açıq tipli sual',
};

export type ShowResultsMode = 'IMMEDIATE' | 'AFTER_CLOSE';

export const SHOW_RESULTS_MODE_LABELS: Record<ShowResultsMode, string> = {
  IMMEDIATE: 'Test bitən kimi göstər',
  AFTER_CLOSE: 'Bitmə tarixindən sonra göstər',
};

export type AttemptStatus = 'SUBMITTED' | 'AUTO_GRADED' | 'PENDING_OPEN_GRADE' | 'FULLY_GRADED';

export const ATTEMPT_STATUS_LABELS: Record<AttemptStatus, string> = {
  SUBMITTED: 'Təqdim edildi',
  AUTO_GRADED: 'Avtomatik yoxlanıldı',
  PENDING_OPEN_GRADE: 'Açıq suallar yoxlanılır',
  FULLY_GRADED: 'Tam qiymətləndirildi',
};

export type NotificationType =
  | 'ASSIGNMENT'
  | 'DEADLINE'
  | 'SUBMISSION'
  | 'GRADE'
  | 'QUIZ'
  | 'QUIZ_RESULT'
  | 'CLASSROOM';

export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
  ASSIGNMENT: 'Yeni tapşırıq',
  DEADLINE: 'Yaxınlaşan son tarix',
  SUBMISSION: 'Tapşırıq təqdimatı',
  GRADE: 'Qiymətləndirmə',
  QUIZ: 'Yeni təkrar testi',
  QUIZ_RESULT: 'Test nəticəsi',
  CLASSROOM: 'Sinif yeniliyi',
};

export interface UserProfile {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  photoUrl?: string;
  role: UserRole;
  roleSelected?: boolean;
  teacherCode?: string;
  subject?: string;
  gradeLevel?: string;
  studentLinkCode?: string;
  linkedStudentId?: string;
  linkedStudentName?: string;
  notificationsEnabled: boolean;
  darkModeEnabled: boolean;
  createdAtMillis?: number;
  updatedAtMillis?: number;
}

export interface StudentLink {
  id: string;
  linkCode: string;
  studentId: string;
  studentName: string;
  gradeLevel: string;
  parentIds: string[];
  classIds: string[];
  submissionIds: string[];
  attemptIds: string[];
}

export interface ClassInvite {
  id: string;
  joinCode: string;
  classId: string;
  className: string;
  subject: string;
  gradeLevel: string;
  teacherId: string;
  teacherName: string;
}

export interface Classroom {
  id: string;
  name: string;
  gradeLevel: string;
  subject: string;
  joinCode: string;
  teacherId: string;
  teacherName: string;
  lessonCount: number;
  studentIds: string[];
  parentIds: string[];
  memberUids: string[];
  studentNames: Record<string, string>;
  assignmentIds: string[];
  quizIds: string[];
  lessonIds: string[];
  createdAtMillis?: number;
}

export type JoinRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export const JOIN_REQUEST_STATUS_LABELS: Record<JoinRequestStatus, string> = {
  PENDING: 'Müəllimin icazəsi gözlənilir',
  APPROVED: 'Təsdiqləndi',
  REJECTED: 'Rədd edildi',
};

export interface ClassroomJoinRequest {
  id: string;
  classId: string;
  className: string;
  subject: string;
  gradeLevel: string;
  teacherId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentGradeLevel: string;
  studentLinkCode?: string;
  status: JoinRequestStatus;
  createdAtMillis: number;
  respondedAtMillis?: number;
}

export const CLASS_CODE_REGEX = /^[A-Z0-9]{5}$/;

export function generate5CharClassCode(existingCodes: string[] = []): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const taken = new Set(existingCodes.map((c) => c.trim().toUpperCase()));
  for (let attempt = 0; attempt < 30; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!taken.has(code)) return code;
  }
  let fallback = '';
  for (let i = 0; i < 5; i++) {
    fallback += chars[Math.floor(Math.random() * chars.length)];
  }
  return fallback;
}

export function lessonsUntilNextReview(lessonCount: number): number {
  const mod = lessonCount % 5;
  if (lessonCount > 0 && mod === 0) return 0;
  return 5 - mod;
}

export function isReviewQuizUnlocked(lessonCount: number): boolean {
  return lessonCount >= 5;
}

export interface Lesson {
  id: string;
  classId: string;
  className: string;
  subject: string;
  teacherId: string;
  lessonNumber: number;
  title: string;
  topic: string;
  notes: string;
  memberUids: string[];
  createdAtMillis?: number;
}

export interface Assignment {
  id: string;
  title: string;
  subject: string;
  classId: string;
  className: string;
  topic: string;
  description: string;
  assignmentType: AssignmentType;
  dueAtMillis: number;
  maxScore: number;
  rubric: string;
  allowLateSubmission: boolean;
  attachmentName?: string;
  attachmentSummary?: string;
  teacherId: string;
  teacherName: string;
  memberUids: string[];
  createdAtMillis?: number;
}

export interface Submission {
  id: string;
  assignmentId: string;
  assignmentTitle: string;
  subject: string;
  classId: string;
  className: string;
  teacherId: string;
  studentId: string;
  studentName: string;
  parentIds: string[];
  textAnswer: string;
  attachmentName?: string;
  attachmentMimeType?: string;
  attachmentSizeBytes?: number;
  attachmentPreview?: string;
  status: SubmissionStatus;
  late: boolean;
  score?: number;
  maxScore: number;
  feedback?: string;
  revisionHistory: string[];
  submittedAtMillis: number;
  gradedAtMillis?: number;
}

export interface QuizQuestion {
  id: string;
  text: string;
  type: QuestionType;
  options: string[];
  matchRightOptions: string[];
  topic: string;
  points: number;
}

export interface Quiz {
  id: string;
  title: string;
  subject: string;
  classId: string;
  className: string;
  teacherId: string;
  teacherName: string;
  lessonRange: string;
  timeLimitMinutes: number;
  maxScore: number;
  startAtMillis: number;
  endAtMillis: number;
  showResultsMode: ShowResultsMode;
  published: boolean;
  questions: QuizQuestion[];
  memberUids: string[];
  allowedRetryStudentIds: string[];
}

export interface QuizAnswerKeyItem {
  questionId: string;
  correctIndices: number[];
  correctText: string;
  matchingPairs: Record<string, string>;
}

export interface QuizKey {
  id: string;
  quizId: string;
  teacherId: string;
  answers: QuizAnswerKeyItem[];
}

export interface StudentAnswerItem {
  questionId: string;
  selectedIndices: number[];
  textAnswer: string;
  matchingAnswers: Record<string, string>;
  earnedPoints: number;
  maxPoints: number;
  correct: boolean;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  quizTitle: string;
  subject: string;
  classId: string;
  className: string;
  teacherId: string;
  studentId: string;
  studentName: string;
  parentIds: string[];
  answers: StudentAnswerItem[];
  topicScores: Record<string, number>;
  autoScore: number;
  openScore: number;
  totalScore: number;
  maxScore: number;
  percentage: number;
  status: AttemptStatus;
  attemptNumber: number;
  startedAtMillis: number;
  submittedAtMillis: number;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  senderId: string;
  title: string;
  message: string;
  type: NotificationType;
  relatedId: string;
  read: boolean;
  createdAtMillis?: number;
}

export interface TopicPerformance {
  topic: string;
  percentage: number;
  attemptsCount: number;
}

export interface StudentAnalyticsSummary {
  completionRatePercent: number;
  onTimeRatePercent: number;
  averageQuizPercent: number;
  averageAssignmentPercent: number;
  totalAssignments: number;
  submittedAssignments: number;
  gradedAssignments: number;
  lateAssignments: number;
  completedQuizzes: number;
  scoreTimeline: Array<{ label: string; score: number }>;
  assignmentActivityTimeline: Array<{ label: string; completion: number }>;
  topicBreakdown: TopicPerformance[];
  topicsToReview: TopicPerformance[];
  progressDeltaPercent: number;
}

export type AppNavTab =
  | 'dashboard'
  | 'classes'
  | 'grading'
  | 'assignments'
  | 'quizzes'
  | 'analytics'
  | 'calendar'
  | 'notifications'
  | 'profile';
