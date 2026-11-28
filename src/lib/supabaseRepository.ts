import type { RealtimeChannel, User } from '@supabase/supabase-js';
import { mapSupabaseError, supabase } from './supabase';
import {
  CLASS_CODE_REGEX,
  generate5CharClassCode,
  type Assignment,
  type AssignmentType,
  type AttemptStatus,
  type Classroom,
  type ClassroomJoinRequest,
  type JoinRequestStatus,
  type Lesson,
  type NotificationItem,
  type NotificationType,
  type Quiz,
  type QuizAnswerKeyItem,
  type QuizAttempt,
  type QuizKey,
  type QuizQuestion,
  type ShowResultsMode,
  type StudentAnswerItem,
  type Submission,
  type SubmissionStatus,
  type UserProfile,
  type UserRole,
} from '../types/models';

function requireClient() {
  if (!supabase) throw new Error('Supabase konfiqurasiyası əlavə edilməyib.');
  return supabase;
}

async function requireUid(): Promise<string> {
  const client = requireClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) {
    throw new Error('Davam etmək üçün Google hesabı ilə daxil olun.');
  }
  return data.user.id;
}

function safeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 16);
  return `${prefix}_${rand}`;
}

function randomCode(prefix: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}${suffix}`;
}

function isoToMillis(val: unknown): number | undefined {
  if (!val) return undefined;
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const ms = Date.parse(val);
    return Number.isNaN(ms) ? undefined : ms;
  }
  return undefined;
}

function mapProfile(row: Record<string, unknown>): UserProfile {
  return {
    id: String(row.id ?? ''),
    userId: String(row.id ?? ''),
    fullName: String(row.full_name ?? ''),
    email: String(row.email ?? ''),
    photoUrl: row.avatar_url ? String(row.avatar_url) : undefined,
    role: (row.role as UserRole) ?? 'STUDENT',
    roleSelected: Boolean(row.role_selected),
    subject: row.subject ? String(row.subject) : undefined,
    gradeLevel: row.grade_level ? String(row.grade_level) : undefined,
    studentLinkCode: row.student_link_code ? String(row.student_link_code) : undefined,
    linkedStudentId: row.linked_student_id ? String(row.linked_student_id) : undefined,
    linkedStudentName: row.linked_student_name ? String(row.linked_student_name) : undefined,
    notificationsEnabled: row.notifications_enabled !== false,
    darkModeEnabled: Boolean(row.dark_mode_enabled),
    createdAtMillis: isoToMillis(row.created_at),
    updatedAtMillis: isoToMillis(row.updated_at),
  };
}

function mapClassroom(row: Record<string, unknown>): Classroom {
  const rawNames = row.student_names;
  return {
    id: String(row.id ?? ''),
    name: String(row.name ?? ''),
    gradeLevel: String(row.grade_level ?? ''),
    subject: String(row.subject ?? ''),
    joinCode: String(row.join_code ?? ''),
    teacherId: String(row.teacher_id ?? ''),
    teacherName: String(row.teacher_name ?? ''),
    lessonCount: Number(row.lesson_count ?? 0),
    studentIds: Array.isArray(row.student_ids) ? row.student_ids.map(String) : [],
    parentIds: Array.isArray(row.parent_ids) ? row.parent_ids.map(String) : [],
    memberUids: Array.isArray(row.member_uids) ? row.member_uids.map(String) : [],
    studentNames:
      rawNames && typeof rawNames === 'object'
        ? Object.fromEntries(
            Object.entries(rawNames as Record<string, unknown>).map(([k, v]) => [k, String(v)])
          )
        : {},
    assignmentIds: Array.isArray(row.assignment_ids) ? row.assignment_ids.map(String) : [],
    quizIds: Array.isArray(row.quiz_ids) ? row.quiz_ids.map(String) : [],
    lessonIds: Array.isArray(row.lesson_ids) ? row.lesson_ids.map(String) : [],
    createdAtMillis: isoToMillis(row.created_at),
  };
}

function mapJoinRequest(row: Record<string, unknown>): ClassroomJoinRequest {
  return {
    id: String(row.id ?? ''),
    classId: String(row.class_id ?? ''),
    className: String(row.class_name ?? ''),
    subject: String(row.subject ?? ''),
    gradeLevel: String(row.grade_level ?? ''),
    teacherId: String(row.teacher_id ?? ''),
    studentId: String(row.student_id ?? ''),
    studentName: String(row.student_name ?? ''),
    studentEmail: String(row.student_email ?? ''),
    studentGradeLevel: String(row.student_grade_level ?? ''),
    studentLinkCode: row.student_link_code ? String(row.student_link_code) : undefined,
    status: (row.status as JoinRequestStatus) ?? 'PENDING',
    createdAtMillis: Number(row.created_at_millis ?? isoToMillis(row.created_at) ?? Date.now()),
    respondedAtMillis:
      typeof row.responded_at_millis === 'number' ? row.responded_at_millis : undefined,
  };
}

function mapLesson(row: Record<string, unknown>): Lesson {
  return {
    id: String(row.id ?? ''),
    classId: String(row.class_id ?? ''),
    className: String(row.class_name ?? ''),
    subject: String(row.subject ?? ''),
    teacherId: String(row.teacher_id ?? ''),
    lessonNumber: Number(row.lesson_number ?? 1),
    title: String(row.title ?? ''),
    topic: String(row.topic ?? ''),
    notes: String(row.notes ?? ''),
    memberUids: Array.isArray(row.member_uids) ? row.member_uids.map(String) : [],
    createdAtMillis: isoToMillis(row.created_at),
  };
}

function mapAssignment(row: Record<string, unknown>): Assignment {
  return {
    id: String(row.id ?? ''),
    title: String(row.title ?? ''),
    subject: String(row.subject ?? ''),
    classId: String(row.class_id ?? ''),
    className: String(row.class_name ?? ''),
    topic: String(row.topic ?? ''),
    description: String(row.description ?? ''),
    assignmentType: (row.assignment_type as AssignmentType) ?? 'WRITTEN',
    dueAtMillis: Number(row.due_at_millis ?? 0),
    maxScore: Number(row.max_score ?? 10),
    rubric: String(row.rubric ?? ''),
    allowLateSubmission: row.allow_late_submission !== false,
    attachmentName: row.attachment_name ? String(row.attachment_name) : undefined,
    attachmentSummary: row.attachment_summary ? String(row.attachment_summary) : undefined,
    teacherId: String(row.teacher_id ?? ''),
    teacherName: String(row.teacher_name ?? ''),
    memberUids: Array.isArray(row.member_uids) ? row.member_uids.map(String) : [],
    createdAtMillis: isoToMillis(row.created_at),
  };
}

function mapSubmission(row: Record<string, unknown>): Submission {
  return {
    id: String(row.id ?? ''),
    assignmentId: String(row.assignment_id ?? ''),
    assignmentTitle: String(row.assignment_title ?? ''),
    subject: String(row.subject ?? ''),
    classId: String(row.class_id ?? ''),
    className: String(row.class_name ?? ''),
    teacherId: String(row.teacher_id ?? ''),
    studentId: String(row.student_id ?? ''),
    studentName: String(row.student_name ?? ''),
    parentIds: Array.isArray(row.parent_ids) ? row.parent_ids.map(String) : [],
    textAnswer: String(row.text_answer ?? ''),
    attachmentName: row.attachment_name ? String(row.attachment_name) : undefined,
    attachmentMimeType: row.attachment_mime_type ? String(row.attachment_mime_type) : undefined,
    attachmentSizeBytes:
      typeof row.attachment_size_bytes === 'number' ? row.attachment_size_bytes : undefined,
    attachmentPreview: row.attachment_preview ? String(row.attachment_preview) : undefined,
    status: (row.status as SubmissionStatus) ?? 'SUBMITTED',
    late: Boolean(row.late),
    score: typeof row.score === 'number' ? row.score : undefined,
    maxScore: Number(row.max_score ?? 10),
    feedback: row.feedback ? String(row.feedback) : undefined,
    revisionHistory: Array.isArray(row.revision_history) ? row.revision_history.map(String) : [],
    submittedAtMillis: Number(row.submitted_at_millis ?? 0),
    gradedAtMillis:
      typeof row.graded_at_millis === 'number' ? row.graded_at_millis : undefined,
  };
}

function mapQuiz(row: Record<string, unknown>): Quiz {
  const rawQuestions = Array.isArray(row.questions) ? row.questions : [];
  const questions: QuizQuestion[] = rawQuestions.map((q) => {
    const item = q as Record<string, unknown>;
    return {
      id: String(item.id ?? ''),
      text: String(item.text ?? ''),
      type: (item.type as QuizQuestion['type']) ?? 'SINGLE_CHOICE',
      options: Array.isArray(item.options) ? item.options.map(String) : [],
      matchRightOptions: Array.isArray(item.matchRightOptions)
        ? item.matchRightOptions.map(String)
        : [],
      topic: String(item.topic ?? ''),
      points: Number(item.points ?? 5),
    };
  });

  return {
    id: String(row.id ?? ''),
    title: String(row.title ?? ''),
    subject: String(row.subject ?? ''),
    classId: String(row.class_id ?? ''),
    className: String(row.class_name ?? ''),
    teacherId: String(row.teacher_id ?? ''),
    teacherName: String(row.teacher_name ?? ''),
    lessonRange: String(row.lesson_range ?? ''),
    timeLimitMinutes: Number(row.time_limit_minutes ?? 15),
    maxScore: Number(row.max_score ?? 20),
    startAtMillis: Number(row.start_at_millis ?? 0),
    endAtMillis: Number(row.end_at_millis ?? 0),
    showResultsMode: (row.show_results_mode as ShowResultsMode) ?? 'IMMEDIATE',
    published: row.published !== false,
    questions,
    memberUids: Array.isArray(row.member_uids) ? row.member_uids.map(String) : [],
    allowedRetryStudentIds: Array.isArray(row.allowed_retry_student_ids)
      ? row.allowed_retry_student_ids.map(String)
      : [],
  };
}

function mapQuizAttempt(row: Record<string, unknown>): QuizAttempt {
  const rawAnswers = Array.isArray(row.answers) ? row.answers : [];
  const answers: StudentAnswerItem[] = rawAnswers.map((a) => {
    const item = a as Record<string, unknown>;
    return {
      questionId: String(item.questionId ?? ''),
      selectedIndices: Array.isArray(item.selectedIndices) ? item.selectedIndices.map(Number) : [],
      textAnswer: String(item.textAnswer ?? ''),
      matchingAnswers:
        item.matchingAnswers && typeof item.matchingAnswers === 'object'
          ? Object.fromEntries(
              Object.entries(item.matchingAnswers as Record<string, unknown>).map(([k, v]) => [
                k,
                String(v),
              ])
            )
          : {},
      earnedPoints: Number(item.earnedPoints ?? 0),
      maxPoints: Number(item.maxPoints ?? 0),
      correct: Boolean(item.correct),
    };
  });

  const topicScores: Record<string, number> =
    row.topic_scores && typeof row.topic_scores === 'object'
      ? Object.fromEntries(
          Object.entries(row.topic_scores as Record<string, unknown>).map(([k, v]) => [k, Number(v)])
        )
      : {};

  return {
    id: String(row.id ?? ''),
    quizId: String(row.quiz_id ?? ''),
    quizTitle: String(row.quiz_title ?? ''),
    subject: String(row.subject ?? ''),
    classId: String(row.class_id ?? ''),
    className: String(row.class_name ?? ''),
    teacherId: String(row.teacher_id ?? ''),
    studentId: String(row.student_id ?? ''),
    studentName: String(row.student_name ?? ''),
    parentIds: Array.isArray(row.parent_ids) ? row.parent_ids.map(String) : [],
    answers,
    topicScores,
    autoScore: Number(row.auto_score ?? 0),
    openScore: Number(row.open_score ?? 0),
    totalScore: Number(row.total_score ?? 0),
    maxScore: Number(row.max_score ?? 0),
    percentage: Number(row.percentage ?? 0),
    status: (row.status as AttemptStatus) ?? 'SUBMITTED',
    attemptNumber: Number(row.attempt_number ?? 1),
    startedAtMillis: Number(row.started_at_millis ?? 0),
    submittedAtMillis: Number(row.submitted_at_millis ?? 0),
  };
}

function mapNotification(row: Record<string, unknown>): NotificationItem {
  return {
    id: String(row.id ?? ''),
    recipientId: String(row.recipient_id ?? ''),
    senderId: String(row.sender_id ?? ''),
    title: String(row.title ?? ''),
    message: String(row.message ?? ''),
    type: (row.type as NotificationType) ?? 'ASSIGNMENT',
    relatedId: String(row.related_id ?? ''),
    read: Boolean(row.read),
    createdAtMillis: isoToMillis(row.created_at),
  };
}

async function sendNotification(params: {
  recipientId: string;
  senderId: string;
  title: string;
  message: string;
  type: NotificationType;
  relatedId: string;
}): Promise<void> {
  if (!params.recipientId || params.recipientId === params.senderId) return;
  const client = requireClient();
  try {
    await client.from('notifications').insert({
      id: safeId('ntf'),
      recipient_id: params.recipientId,
      sender_id: params.senderId,
      title: params.title.slice(0, 120),
      message: params.message.slice(0, 500),
      type: params.type,
      related_id: params.relatedId.slice(0, 128),
      read: false,
    });
  } catch {
    // non-blocking
  }
}

async function fetchStudentParentIds(studentId: string): Promise<string[]> {
  const client = requireClient();
  const { data } = await client
    .from('student_links')
    .select('parent_ids')
    .eq('student_id', studentId)
    .maybeSingle();
  return Array.isArray(data?.parent_ids) ? data.parent_ids.map(String) : [];
}

export interface LiveEduTrackDataset {
  classrooms: Classroom[];
  classroomJoinRequests: ClassroomJoinRequest[];
  lessons: Lesson[];
  assignments: Assignment[];
  submissions: Submission[];
  quizzes: Quiz[];
  quizAttempts: QuizAttempt[];
  notifications: NotificationItem[];
}

export const supabaseRepository = {
  async ensureAndFetchUserProfile(user: User): Promise<UserProfile> {
    const client = requireClient();
    const { data: existing, error } = await client
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      throw new Error(mapSupabaseError(error));
    }

    const googleAvatar =
      (user.user_metadata?.avatar_url as string | undefined) ||
      (user.user_metadata?.picture as string | undefined) ||
      undefined;
    const googleName =
      (user.user_metadata?.full_name as string | undefined) ||
      (user.user_metadata?.name as string | undefined) ||
      user.email?.split('@')[0] ||
      'İstifadəçi';
    const googleEmail = user.email || `${user.id}@edutrack.az`;

    if (existing) {
      // Sync avatar_url / email on login if changed (never touches role!)
      if (googleAvatar && existing.avatar_url !== googleAvatar) {
        await client
          .from('profiles')
          .update({ avatar_url: googleAvatar })
          .eq('id', user.id);
      }
      return mapProfile({
        ...existing,
        avatar_url: existing.avatar_url || googleAvatar,
      });
    }

    // Fallback insert if auth trigger hasn't populated row yet (always defaults to STUDENT)
    const linkCode = randomCode('ST');
    const { data: inserted, error: insertErr } = await client
      .from('profiles')
      .insert({
        id: user.id,
        full_name: googleName.trim().slice(0, 80),
        email: googleEmail.trim().slice(0, 120),
        avatar_url: googleAvatar ?? null,
        role: 'STUDENT',
        role_selected: false,
        student_link_code: linkCode,
      })
      .select('*')
      .single();

    if (insertErr) {
      // Handle race with SQL trigger
      const { data: retry } = await client
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      if (retry) return mapProfile(retry as Record<string, unknown>);
      throw new Error(mapSupabaseError(insertErr));
    }

    return mapProfile(inserted as Record<string, unknown>);
  },

  async completeRoleSetup(params: {
    fullName: string;
    role: UserRole;
    teacherCode?: string;
    subject?: string;
    gradeLevel?: string;
    parentChildLinkCode?: string;
  }): Promise<UserProfile> {
    const client = requireClient();
    await requireUid();

    const { data, error } = await client.rpc('complete_role_setup', {
      p_full_name: params.fullName,
      p_role: params.role,
      p_teacher_code: params.teacherCode ?? null,
      p_subject: params.subject ?? null,
      p_grade_level: params.gradeLevel ?? null,
      p_parent_child_code: params.parentChildLinkCode ?? null,
    });

    if (error) {
      throw new Error(mapSupabaseError(error));
    }
    return mapProfile(data as Record<string, unknown>);
  },

  async switchExceptionRole(role: UserRole): Promise<UserProfile> {
    const client = requireClient();
    await requireUid();

    const { data, error } = await client.rpc('switch_exception_role', {
      p_role: role,
    });

    if (error) {
      throw new Error(mapSupabaseError(error));
    }
    return mapProfile(data as Record<string, unknown>);
  },

  async linkParentToStudent(linkCodeInput: string): Promise<string> {
    const client = requireClient();
    await requireUid();
    const { data, error } = await client.rpc('link_parent_to_student', {
      p_link_code: linkCodeInput.trim().toUpperCase(),
    });
    if (error) throw new Error(mapSupabaseError(error));
    return String(data ?? 'Şagird');
  },

  async updateUserProfile(params: {
    fullName: string;
    subject?: string;
    gradeLevel?: string;
    notificationsEnabled: boolean;
    darkModeEnabled: boolean;
  }): Promise<UserProfile> {
    const client = requireClient();
    const uid = await requireUid();
    const cleanName = params.fullName.trim().slice(0, 80);
    if (cleanName.length < 2) throw new Error('Ad ən azı 2 simvol olmalıdır.');

    const updates: Record<string, unknown> = {
      full_name: cleanName,
      notifications_enabled: params.notificationsEnabled,
      dark_mode_enabled: params.darkModeEnabled,
    };
    if (params.subject !== undefined) updates.subject = params.subject.trim().slice(0, 60) || null;
    if (params.gradeLevel !== undefined) {
      updates.grade_level = params.gradeLevel.trim().slice(0, 20) || null;
    }

    const { data, error } = await client
      .from('profiles')
      .update(updates)
      .eq('id', uid)
      .select('*')
      .single();

    if (error) throw new Error(mapSupabaseError(error));
    return mapProfile(data as Record<string, unknown>);
  },

  async fetchAllLiveData(userId: string): Promise<LiveEduTrackDataset> {
    const client = requireClient();
    const [clsRes, reqRes, lsnRes, asgRes, subRes, qzRes, attRes, ntfRes] = await Promise.all([
      client.from('classrooms').select('*').order('created_at', { ascending: false }),
      client
        .from('classroom_join_requests')
        .select('*')
        .order('created_at_millis', { ascending: false }),
      client.from('lessons').select('*').order('lesson_number', { ascending: false }),
      client.from('assignments').select('*').order('due_at_millis', { ascending: true }),
      client.from('submissions').select('*').order('submitted_at_millis', { ascending: false }),
      client.from('quizzes').select('*').order('start_at_millis', { ascending: false }),
      client.from('quiz_attempts').select('*').order('submitted_at_millis', { ascending: false }),
      client
        .from('notifications')
        .select('*')
        .eq('recipient_id', userId)
        .order('created_at', { ascending: false }),
    ]);

    const firstError =
      clsRes.error ||
      reqRes.error ||
      lsnRes.error ||
      asgRes.error ||
      subRes.error ||
      qzRes.error ||
      attRes.error ||
      ntfRes.error;

    if (firstError) {
      throw new Error(mapSupabaseError(firstError));
    }

    return {
      classrooms: (clsRes.data ?? []).map((r) => mapClassroom(r as Record<string, unknown>)),
      classroomJoinRequests: (reqRes.data ?? []).map((r) =>
        mapJoinRequest(r as Record<string, unknown>)
      ),
      lessons: (lsnRes.data ?? []).map((r) => mapLesson(r as Record<string, unknown>)),
      assignments: (asgRes.data ?? []).map((r) => mapAssignment(r as Record<string, unknown>)),
      submissions: (subRes.data ?? []).map((r) => mapSubmission(r as Record<string, unknown>)),
      quizzes: (qzRes.data ?? []).map((r) => mapQuiz(r as Record<string, unknown>)),
      quizAttempts: (attRes.data ?? []).map((r) => mapQuizAttempt(r as Record<string, unknown>)),
      notifications: (ntfRes.data ?? []).map((r) => mapNotification(r as Record<string, unknown>)),
    };
  },

  subscribeToRealtime(userId: string, onChange: () => void): () => void {
    if (!supabase) return () => undefined;
    const channel: RealtimeChannel = supabase
      .channel(`edutrack_live_${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'classrooms' }, onChange)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'classroom_join_requests' },
        onChange
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lessons' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'assignments' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'submissions' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quizzes' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_attempts' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, onChange)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles', filter: `id=eq.${userId}` },
        onChange
      )
      .subscribe();

    return () => {
      supabase?.removeChannel(channel);
    };
  },

  async createClassroom(params: {
    name: string;
    gradeLevel: string;
    subject: string;
    teacherName: string;
    joinCode?: string;
  }): Promise<Classroom> {
    const client = requireClient();
    const uid = await requireUid();
    const cleanName = params.name.trim().slice(0, 40);
    const cleanGrade = params.gradeLevel.trim().slice(0, 20);
    const cleanSubject = params.subject.trim().slice(0, 60);
    const cleanTeacher = params.teacherName.trim().slice(0, 80);

    if (!cleanName || !cleanGrade || !cleanSubject) {
      throw new Error('Sinif adı, səviyyə və fənn daxil edilməlidir.');
    }

    const customCode = params.joinCode?.trim().toUpperCase();
    if (customCode && !CLASS_CODE_REGEX.test(customCode)) {
      throw new Error(
        'Sinif kodu 5 simvoldan ibarət olmalıdır (yalnız A–Z hərfləri və 0–9 rəqəmləri, məs: B8A4K).'
      );
    }

    const maxAttempts = customCode ? 1 : 5;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const classId = safeId('cls');
      const joinCode = customCode || generate5CharClassCode();
      const { data, error } = await client
        .from('classrooms')
        .insert({
          id: classId,
          name: cleanName,
          grade_level: cleanGrade,
          subject: cleanSubject,
          join_code: joinCode,
          teacher_id: uid,
          teacher_name: cleanTeacher,
          lesson_count: 0,
          student_ids: [],
          parent_ids: [],
          member_uids: [uid],
          student_names: {},
          assignment_ids: [],
          quiz_ids: [],
          lesson_ids: [],
        })
        .select('*')
        .single();

      if (!error) {
        return mapClassroom(data as Record<string, unknown>);
      }

      const isDuplicateCode =
        error.code === '23505' ||
        error.message?.toLowerCase().includes('duplicate key') ||
        error.message?.toLowerCase().includes('join_code');

      if (isDuplicateCode) {
        if (customCode) {
          throw new Error(
            `Bu 5 simvollu sinif kodu (${customCode}) artıq başqa sinif tərəfindən istifadə olunur. Fərqli individual kod seçin.`
          );
        }
        continue;
      }

      throw new Error(mapSupabaseError(error));
    }

    throw new Error('Unikal sinif kodu yaradıla bilmədi. Zəhmət olmasa yenidən cəhd edin.');
  },

  async requestJoinClassroom(joinCodeInput: string): Promise<string> {
    const client = requireClient();
    await requireUid();
    const code = joinCodeInput.trim().toUpperCase();
    if (!/^[A-Z0-9]{5,10}$/.test(code)) {
      throw new Error('Sinif kodu 5 simvoldan ibarət olmalıdır (məs: B8A4K).');
    }
    const { data, error } = await client.rpc('request_join_classroom', {
      p_join_code: code,
    });
    if (error) throw new Error(mapSupabaseError(error));
    return String(data ?? code);
  },

  async joinClassroomByCode(joinCodeInput: string): Promise<string> {
    return this.requestJoinClassroom(joinCodeInput);
  },

  async respondToJoinRequest(requestId: string, approve: boolean): Promise<string> {
    const client = requireClient();
    await requireUid();
    const { data, error } = await client.rpc('respond_to_join_request', {
      p_request_id: requestId,
      p_approve: approve,
    });
    if (error) throw new Error(mapSupabaseError(error));
    return String(data ?? (approve ? 'Qəbul edildi' : 'Rədd edildi'));
  },

  async addStudentToClassroomByLinkCode(
    classroom: Classroom,
    studentLinkCodeInput: string
  ): Promise<string> {
    const client = requireClient();
    await requireUid();
    const code = studentLinkCodeInput.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{4,16}$/.test(code)) {
      throw new Error('Şagird kodu formatı yanlışdır.');
    }
    const { data, error } = await client.rpc('add_student_by_link_code', {
      p_class_id: classroom.id,
      p_student_link_code: code,
    });
    if (error) throw new Error(mapSupabaseError(error));
    return String(data ?? 'Şagird');
  },

  async logLesson(params: {
    classroom: Classroom;
    title: string;
    topic: string;
    notes: string;
  }): Promise<Lesson> {
    const client = requireClient();
    const uid = await requireUid();
    const lessonId = safeId('lsn');
    const cleanTitle = params.title.trim().slice(0, 120);
    const cleanTopic = params.topic.trim().slice(0, 80);
    if (cleanTitle.length < 2 || cleanTopic.length < 2) {
      throw new Error('Dərs başlığı və mövzu ən azı 2 simvol olmalıdır.');
    }
    const nextNumber = params.classroom.lessonCount + 1;

    const { data, error } = await client
      .from('lessons')
      .insert({
        id: lessonId,
        class_id: params.classroom.id,
        class_name: params.classroom.name,
        subject: params.classroom.subject,
        teacher_id: uid,
        lesson_number: nextNumber,
        title: cleanTitle,
        topic: cleanTopic,
        notes: params.notes.trim().slice(0, 2000),
        member_uids: params.classroom.memberUids,
      })
      .select('*')
      .single();

    if (error) throw new Error(mapSupabaseError(error));

    await client
      .from('classrooms')
      .update({
        lesson_count: nextNumber,
        lesson_ids: [...params.classroom.lessonIds, lessonId],
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.classroom.id);

    return mapLesson(data as Record<string, unknown>);
  },

  async createAssignmentForClassrooms(params: {
    classrooms: Classroom[];
    title: string;
    subject: string;
    topic: string;
    description: string;
    assignmentType: AssignmentType;
    dueAtMillis: number;
    maxScore: number;
    rubric: string;
    allowLateSubmission: boolean;
    attachmentName?: string;
    attachmentSummary?: string;
    teacherName: string;
  }): Promise<number> {
    const client = requireClient();
    const uid = await requireUid();
    if (params.classrooms.length === 0) throw new Error('Ən azı bir sinif seçilməlidir.');
    const cleanTitle = params.title.trim().slice(0, 120);
    const cleanDesc = params.description.trim().slice(0, 4000);
    if (cleanTitle.length < 2 || cleanDesc.length < 2) {
      throw new Error('Tapşırıq adı və izahı doldurulmalıdır.');
    }

    for (const cls of params.classrooms) {
      const assignmentId = safeId('asg');
      const { error } = await client.from('assignments').insert({
        id: assignmentId,
        title: cleanTitle,
        subject: (params.subject.trim() || cls.subject).slice(0, 60),
        class_id: cls.id,
        class_name: cls.name,
        topic: (params.topic.trim() || 'Ümumi mövzu').slice(0, 80),
        description: cleanDesc,
        assignment_type: params.assignmentType,
        due_at_millis: params.dueAtMillis,
        max_score: params.maxScore,
        rubric: params.rubric.trim().slice(0, 2000),
        allow_late_submission: params.allowLateSubmission,
        attachment_name: params.attachmentName?.trim().slice(0, 150) || null,
        attachment_summary: params.attachmentSummary?.trim().slice(0, 2000) || null,
        teacher_id: uid,
        teacher_name: params.teacherName.trim().slice(0, 80),
        member_uids: cls.memberUids,
      });
      if (error) throw new Error(mapSupabaseError(error));

      await client
        .from('classrooms')
        .update({
          assignment_ids: Array.from(new Set([...cls.assignmentIds, assignmentId])),
          updated_at: new Date().toISOString(),
        })
        .eq('id', cls.id);

      const recipients = Array.from(new Set([...cls.studentIds, ...cls.parentIds]));
      await Promise.all(
        recipients.map((recipient) =>
          sendNotification({
            recipientId: recipient,
            senderId: uid,
            title: `Yeni tapşırıq: ${cleanTitle}`,
            message: `${cls.name} (${cls.subject}) sinfi üçün yeni tapşırıq əlavə edildi.`,
            type: 'ASSIGNMENT',
            relatedId: assignmentId,
          })
        )
      );
    }

    return params.classrooms.length;
  },

  async submitAssignment(params: {
    assignment: Assignment;
    studentName: string;
    textAnswer: string;
    attachmentName?: string;
    attachmentMimeType?: string;
    attachmentSizeBytes?: number;
    attachmentPreview?: string;
    existingSubmission?: Submission;
  }): Promise<void> {
    const client = requireClient();
    const uid = await requireUid();
    const subId = `${params.assignment.id}_${uid}`;
    const nowMillis = Date.now();
    const isLate = nowMillis > params.assignment.dueAtMillis;

    if (isLate && !params.assignment.allowLateSubmission) {
      throw new Error('Bu tapşırığın təhvil müddəti bitib və gecikmiş təqdimata icazə verilmir.');
    }
    if (!params.textAnswer.trim() && !params.attachmentName?.trim()) {
      throw new Error('Cavab mətni yazın və ya fayl əlavə edin.');
    }

    const ownParents = await fetchStudentParentIds(uid);

    if (!params.existingSubmission) {
      const { error } = await client.from('submissions').insert({
        id: subId,
        assignment_id: params.assignment.id,
        assignment_title: params.assignment.title,
        subject: params.assignment.subject,
        class_id: params.assignment.classId,
        class_name: params.assignment.className,
        teacher_id: params.assignment.teacherId,
        student_id: uid,
        student_name: params.studentName.trim().slice(0, 80),
        parent_ids: ownParents,
        text_answer: params.textAnswer.trim().slice(0, 5000),
        attachment_name: params.attachmentName?.slice(0, 150) || null,
        attachment_mime_type: params.attachmentMimeType?.slice(0, 100) || null,
        attachment_size_bytes: params.attachmentSizeBytes ?? null,
        attachment_preview: params.attachmentPreview?.slice(0, 440000) || null,
        status: 'SUBMITTED',
        late: isLate,
        max_score: params.assignment.maxScore,
        revision_history: [`Təqdim edildi (${isLate ? 'gecikmiş' : 'vaxtında'})`],
        submitted_at_millis: nowMillis,
      });
      if (error) throw new Error(mapSupabaseError(error));
    } else {
      const mergedParents = Array.from(
        new Set([...params.existingSubmission.parentIds, ...ownParents])
      ).slice(0, 5);
      const updatedHistory = [
        ...params.existingSubmission.revisionHistory,
        `Yenidən təqdim edildi (${isLate ? 'gecikmiş' : 'vaxtında'})`,
      ].slice(-30);

      const { error } = await client
        .from('submissions')
        .update({
          text_answer: params.textAnswer.trim().slice(0, 5000),
          attachment_name:
            params.attachmentName?.slice(0, 150) ??
            params.existingSubmission.attachmentName ??
            null,
          attachment_mime_type:
            params.attachmentMimeType?.slice(0, 100) ??
            params.existingSubmission.attachmentMimeType ??
            null,
          attachment_size_bytes:
            params.attachmentSizeBytes ?? params.existingSubmission.attachmentSizeBytes ?? null,
          attachment_preview:
            params.attachmentPreview?.slice(0, 440000) ??
            params.existingSubmission.attachmentPreview ??
            null,
          status: 'RESUBMITTED',
          late: isLate,
          submitted_at_millis: nowMillis,
          parent_ids: mergedParents,
          revision_history: updatedHistory,
          updated_at: new Date().toISOString(),
        })
        .eq('id', subId);
      if (error) throw new Error(mapSupabaseError(error));
    }

    await sendNotification({
      recipientId: params.assignment.teacherId,
      senderId: uid,
      title: 'Tapşırıq təqdim edildi',
      message: `${params.studentName} '${params.assignment.title}' tapşırığını təqdim etdi.`,
      type: 'SUBMISSION',
      relatedId: subId,
    });

    await Promise.all(
      ownParents.map((pId) =>
        sendNotification({
          recipientId: pId,
          senderId: uid,
          title: 'Övladınız tapşırığı təqdim etdi',
          message: `${params.studentName} '${params.assignment.title}' tapşırığını sistemə yüklədi.`,
          type: 'SUBMISSION',
          relatedId: subId,
        })
      )
    );
  },

  async gradeSubmission(params: {
    submission: Submission;
    score?: number;
    feedback: string;
    returnForRevision: boolean;
  }): Promise<void> {
    const client = requireClient();
    const uid = await requireUid();
    const newStatus: SubmissionStatus = params.returnForRevision ? 'RETURNED' : 'GRADED';

    if (!params.returnForRevision) {
      if (
        typeof params.score !== 'number' ||
        Number.isNaN(params.score) ||
        params.score < 0 ||
        params.score > params.submission.maxScore
      ) {
        throw new Error(`Bal 0 ilə ${params.submission.maxScore} arasında olmalıdır.`);
      }
    }

    const historyEntry = params.returnForRevision
      ? `Yenidən işlənməyə qaytarıldı: ${params.feedback.trim().slice(0, 100)}`
      : `Qiymət: ${params.score}/${params.submission.maxScore} | Rəy: ${params.feedback.trim().slice(0, 80)}`;
    const newHistory = [...params.submission.revisionHistory, historyEntry].slice(-30);

    const { error } = await client
      .from('submissions')
      .update({
        status: newStatus,
        feedback: params.feedback.trim().slice(0, 2000),
        revision_history: newHistory,
        graded_at_millis: Date.now(),
        score:
          typeof params.score === 'number' && !Number.isNaN(params.score)
            ? Math.round(params.score)
            : params.submission.score ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.submission.id);

    if (error) throw new Error(mapSupabaseError(error));

    const notifTitle = params.returnForRevision
      ? 'Tapşırıq qaytarıldı'
      : 'Tapşırıq qiymətləndirildi';
    const notifBody = params.returnForRevision
      ? `'${params.submission.assignmentTitle}' tapşırığı düzəliş üçün qaytarıldı.`
      : `'${params.submission.assignmentTitle}' üzrə qiymət: ${params.score}/${params.submission.maxScore}`;

    await sendNotification({
      recipientId: params.submission.studentId,
      senderId: uid,
      title: notifTitle,
      message: notifBody,
      type: 'GRADE',
      relatedId: params.submission.id,
    });

    await Promise.all(
      params.submission.parentIds.map((pId) =>
        sendNotification({
          recipientId: pId,
          senderId: uid,
          title: notifTitle,
          message: `${params.submission.studentName}: ${notifBody}`,
          type: 'GRADE',
          relatedId: params.submission.id,
        })
      )
    );
  },

  async createQuizWithKeys(params: {
    classroom: Classroom;
    title: string;
    lessonRange: string;
    timeLimitMinutes: number;
    startAtMillis: number;
    endAtMillis: number;
    showResultsMode: ShowResultsMode;
    questionsWithKeys: Array<{ question: QuizQuestion; key: QuizAnswerKeyItem }>;
    teacherName: string;
  }): Promise<Quiz> {
    const client = requireClient();
    const uid = await requireUid();
    const quizId = safeId('qz');
    const cleanTitle = params.title.trim().slice(0, 120);
    if (cleanTitle.length < 2) throw new Error('Testin adı daxil edilməlidir.');
    if (params.questionsWithKeys.length === 0) throw new Error('Ən azı 1 sual əlavə edilməlidir.');

    const questionsList = params.questionsWithKeys.map(({ question }) => ({
      id: question.id,
      text: question.text.trim(),
      type: question.type,
      options: question.options,
      matchRightOptions: question.matchRightOptions,
      topic: question.topic.trim() || params.classroom.subject,
      points: question.points,
    }));

    const totalMaxScore = Math.max(
      1,
      params.questionsWithKeys.reduce((acc, item) => acc + item.question.points, 0)
    );
    const clampedLimit = Math.min(180, Math.max(1, params.timeLimitMinutes));
    const endAt = Math.max(params.startAtMillis, params.endAtMillis);
    const lessonRange = (params.lessonRange.trim() || '1-5').slice(0, 40);

    const { data, error } = await client
      .from('quizzes')
      .insert({
        id: quizId,
        title: cleanTitle,
        subject: params.classroom.subject,
        class_id: params.classroom.id,
        class_name: params.classroom.name,
        teacher_id: uid,
        teacher_name: params.teacherName.trim().slice(0, 80),
        lesson_range: lessonRange,
        time_limit_minutes: clampedLimit,
        max_score: totalMaxScore,
        start_at_millis: params.startAtMillis,
        end_at_millis: endAt,
        show_results_mode: params.showResultsMode,
        published: true,
        questions: questionsList,
        member_uids: params.classroom.memberUids,
        allowed_retry_student_ids: [],
      })
      .select('*')
      .single();

    if (error) throw new Error(mapSupabaseError(error));

    const answerKeysList = params.questionsWithKeys.map(({ key }) => ({
      questionId: key.questionId,
      correctIndices: key.correctIndices,
      correctText: key.correctText.trim(),
      matchingPairs: key.matchingPairs,
    }));

    const { error: keyErr } = await client.from('quiz_keys').insert({
      quiz_id: quizId,
      teacher_id: uid,
      answers: answerKeysList,
    });
    if (keyErr) throw new Error(mapSupabaseError(keyErr));

    await client
      .from('classrooms')
      .update({
        quiz_ids: Array.from(new Set([...params.classroom.quizIds, quizId])),
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.classroom.id);

    const recipients = Array.from(
      new Set([...params.classroom.studentIds, ...params.classroom.parentIds])
    );
    await Promise.all(
      recipients.map((recipient) =>
        sendNotification({
          recipientId: recipient,
          senderId: uid,
          title: `Yeni təkrar testi: ${cleanTitle}`,
          message: `${params.classroom.name} (${params.classroom.subject}) sinfi üçün ${lessonRange} dərsləri üzrə test aktivləşdirildi.`,
          type: 'QUIZ',
          relatedId: quizId,
        })
      )
    );

    return mapQuiz(data as Record<string, unknown>);
  },

  async submitAndAutoGradeQuiz(params: {
    quiz: Quiz;
    draftAnswers: Record<string, StudentAnswerItem>;
    startedAtMillis: number;
  }): Promise<QuizAttempt> {
    const client = requireClient();
    await requireUid();

    const { data, error } = await client.rpc('submit_and_grade_quiz', {
      p_quiz_id: params.quiz.id,
      p_draft_answers: params.draftAnswers,
      p_started_at_millis: params.startedAtMillis,
    });

    if (error) throw new Error(mapSupabaseError(error));
    return mapQuizAttempt(data as Record<string, unknown>);
  },

  async getQuizKeyForDisplay(quizId: string): Promise<QuizKey | null> {
    const client = requireClient();
    try {
      await requireUid();
      const { data, error } = await client.rpc('get_quiz_key_for_display', {
        p_quiz_id: quizId,
      });
      if (error || !data) return null;
      const obj = data as Record<string, unknown>;
      return {
        id: String(obj.id ?? quizId),
        quizId: String(obj.quizId ?? quizId),
        teacherId: String(obj.teacherId ?? ''),
        answers: Array.isArray(obj.answers) ? (obj.answers as QuizAnswerKeyItem[]) : [],
      };
    } catch {
      return null;
    }
  },

  async grantQuizRetry(quizId: string, studentId: string): Promise<void> {
    const client = requireClient();
    await requireUid();
    const { data: qData } = await client
      .from('quizzes')
      .select('allowed_retry_student_ids')
      .eq('id', quizId)
      .single();
    const existing = Array.isArray(qData?.allowed_retry_student_ids)
      ? qData.allowed_retry_student_ids.map(String)
      : [];
    const next = Array.from(new Set([...existing, studentId]));
    const { error } = await client
      .from('quizzes')
      .update({
        allowed_retry_student_ids: next,
        updated_at: new Date().toISOString(),
      })
      .eq('id', quizId);
    if (error) throw new Error(mapSupabaseError(error));
  },

  async gradeOpenQuizAttempt(attempt: QuizAttempt, openScore: number): Promise<void> {
    const client = requireClient();
    const uid = await requireUid();
    const maxOpen = Math.max(0, attempt.maxScore - attempt.autoScore);
    if (openScore < 0 || openScore > maxOpen) {
      throw new Error(`Açıq sual balı 0 ilə ${maxOpen} arasında olmalıdır.`);
    }
    const cleanOpen = Math.round(openScore);
    const total = Math.min(attempt.maxScore, attempt.autoScore + cleanOpen);
    const pct = attempt.maxScore <= 0 ? 0 : Math.round((total * 100) / attempt.maxScore);

    const { error } = await client
      .from('quiz_attempts')
      .update({
        open_score: cleanOpen,
        total_score: total,
        percentage: pct,
        status: 'FULLY_GRADED',
        updated_at: new Date().toISOString(),
      })
      .eq('id', attempt.id);
    if (error) throw new Error(mapSupabaseError(error));

    await sendNotification({
      recipientId: attempt.studentId,
      senderId: uid,
      title: 'Test tam qiymətləndirildi',
      message: `'${attempt.quizTitle}' üzrə yekun balınız: ${total}/${attempt.maxScore} (${pct}%).`,
      type: 'QUIZ_RESULT',
      relatedId: attempt.id,
    });

    await Promise.all(
      attempt.parentIds.map((pId) =>
        sendNotification({
          recipientId: pId,
          senderId: uid,
          title: 'Test tam qiymətləndirildi',
          message: `${attempt.studentName}: '${attempt.quizTitle}' üzrə yekun bal ${total}/${attempt.maxScore} (${pct}%).`,
          type: 'QUIZ_RESULT',
          relatedId: attempt.id,
        })
      )
    );
  },

  async markNotificationRead(notificationId: string): Promise<void> {
    const client = requireClient();
    await requireUid();
    const { error } = await client
      .from('notifications')
      .update({ read: true, updated_at: new Date().toISOString() })
      .eq('id', notificationId);
    if (error) throw new Error(mapSupabaseError(error));
  },
};
