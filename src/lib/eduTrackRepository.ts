import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import type {
  Assignment,
  AssignmentType,
  AttemptStatus,
  ClassInvite,
  Classroom,
  Lesson,
  NotificationItem,
  NotificationType,
  QuestionType,
  Quiz,
  QuizAnswerKeyItem,
  QuizAttempt,
  QuizKey,
  QuizQuestion,
  ShowResultsMode,
  StudentAnswerItem,
  StudentLink,
  Submission,
  SubmissionStatus,
  UserProfile,
  UserRole,
} from '../types/models';

function requireDb() {
  if (!db) throw new Error('Firebase Firestore konfiqurasiya edilməyib.');
  return db;
}

function requireUid(): string {
  const uid = auth?.currentUser?.uid;
  if (!uid) throw new Error('Davam etmək üçün Google hesabı ilə daxil olun.');
  return uid;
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

function tsToMillis(val: unknown): number | undefined {
  if (!val) return undefined;
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof (val as { toMillis?: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof (val as { seconds?: number }).seconds === 'number') {
    return (val as { seconds: number }).seconds * 1000;
  }
  if (typeof val === 'number') return val;
  return undefined;
}

function omitUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== null) {
      out[k] = v;
    }
  }
  return out;
}

function mapUserProfile(id: string, data: Record<string, unknown>): UserProfile {
  return {
    id,
    userId: String(data.userId ?? id),
    fullName: String(data.fullName ?? ''),
    email: String(data.email ?? ''),
    role: (data.role as UserRole) ?? 'STUDENT',
    teacherCode: data.teacherCode ? String(data.teacherCode) : undefined,
    subject: data.subject ? String(data.subject) : undefined,
    gradeLevel: data.gradeLevel ? String(data.gradeLevel) : undefined,
    studentLinkCode: data.studentLinkCode ? String(data.studentLinkCode) : undefined,
    linkedStudentId: data.linkedStudentId ? String(data.linkedStudentId) : undefined,
    linkedStudentName: data.linkedStudentName ? String(data.linkedStudentName) : undefined,
    notificationsEnabled: data.notificationsEnabled !== false,
    darkModeEnabled: Boolean(data.darkModeEnabled),
    createdAtMillis: tsToMillis(data.createdAt),
    updatedAtMillis: tsToMillis(data.updatedAt),
  };
}

function mapClassroom(id: string, data: Record<string, unknown>): Classroom {
  return {
    id,
    name: String(data.name ?? ''),
    gradeLevel: String(data.gradeLevel ?? ''),
    subject: String(data.subject ?? ''),
    joinCode: String(data.joinCode ?? ''),
    teacherId: String(data.teacherId ?? ''),
    teacherName: String(data.teacherName ?? ''),
    lessonCount: Number(data.lessonCount ?? 0),
    studentIds: Array.isArray(data.studentIds) ? data.studentIds.map(String) : [],
    parentIds: Array.isArray(data.parentIds) ? data.parentIds.map(String) : [],
    memberUids: Array.isArray(data.memberUids) ? data.memberUids.map(String) : [],
    studentNames:
      data.studentNames && typeof data.studentNames === 'object'
        ? Object.fromEntries(
            Object.entries(data.studentNames as Record<string, unknown>).map(([k, v]) => [k, String(v)])
          )
        : {},
    assignmentIds: Array.isArray(data.assignmentIds) ? data.assignmentIds.map(String) : [],
    quizIds: Array.isArray(data.quizIds) ? data.quizIds.map(String) : [],
    lessonIds: Array.isArray(data.lessonIds) ? data.lessonIds.map(String) : [],
    createdAtMillis: tsToMillis(data.createdAt),
  };
}

function mapLesson(id: string, data: Record<string, unknown>): Lesson {
  return {
    id,
    classId: String(data.classId ?? ''),
    className: String(data.className ?? ''),
    subject: String(data.subject ?? ''),
    teacherId: String(data.teacherId ?? ''),
    lessonNumber: Number(data.lessonNumber ?? 1),
    title: String(data.title ?? ''),
    topic: String(data.topic ?? ''),
    notes: String(data.notes ?? ''),
    memberUids: Array.isArray(data.memberUids) ? data.memberUids.map(String) : [],
    createdAtMillis: tsToMillis(data.createdAt),
  };
}

function mapAssignment(id: string, data: Record<string, unknown>): Assignment {
  return {
    id,
    title: String(data.title ?? ''),
    subject: String(data.subject ?? ''),
    classId: String(data.classId ?? ''),
    className: String(data.className ?? ''),
    topic: String(data.topic ?? ''),
    description: String(data.description ?? ''),
    assignmentType: (data.assignmentType as AssignmentType) ?? 'WRITTEN',
    dueAtMillis: Number(data.dueAtMillis ?? 0),
    maxScore: Number(data.maxScore ?? 10),
    rubric: String(data.rubric ?? ''),
    allowLateSubmission: data.allowLateSubmission !== false,
    attachmentName: data.attachmentName ? String(data.attachmentName) : undefined,
    attachmentSummary: data.attachmentSummary ? String(data.attachmentSummary) : undefined,
    teacherId: String(data.teacherId ?? ''),
    teacherName: String(data.teacherName ?? ''),
    memberUids: Array.isArray(data.memberUids) ? data.memberUids.map(String) : [],
    createdAtMillis: tsToMillis(data.createdAt),
  };
}

function mapSubmission(id: string, data: Record<string, unknown>): Submission {
  return {
    id,
    assignmentId: String(data.assignmentId ?? ''),
    assignmentTitle: String(data.assignmentTitle ?? ''),
    subject: String(data.subject ?? ''),
    classId: String(data.classId ?? ''),
    className: String(data.className ?? ''),
    teacherId: String(data.teacherId ?? ''),
    studentId: String(data.studentId ?? ''),
    studentName: String(data.studentName ?? ''),
    parentIds: Array.isArray(data.parentIds) ? data.parentIds.map(String) : [],
    textAnswer: String(data.textAnswer ?? ''),
    attachmentName: data.attachmentName ? String(data.attachmentName) : undefined,
    attachmentMimeType: data.attachmentMimeType ? String(data.attachmentMimeType) : undefined,
    attachmentSizeBytes:
      typeof data.attachmentSizeBytes === 'number' ? data.attachmentSizeBytes : undefined,
    attachmentPreview: data.attachmentPreview ? String(data.attachmentPreview) : undefined,
    status: (data.status as SubmissionStatus) ?? 'SUBMITTED',
    late: Boolean(data.late),
    score: typeof data.score === 'number' ? data.score : undefined,
    maxScore: Number(data.maxScore ?? 10),
    feedback: data.feedback ? String(data.feedback) : undefined,
    revisionHistory: Array.isArray(data.revisionHistory) ? data.revisionHistory.map(String) : [],
    submittedAtMillis: Number(data.submittedAtMillis ?? 0),
    gradedAtMillis: typeof data.gradedAtMillis === 'number' ? data.gradedAtMillis : undefined,
  };
}

function mapQuiz(id: string, data: Record<string, unknown>): Quiz {
  const rawQuestions = Array.isArray(data.questions) ? data.questions : [];
  const questions: QuizQuestion[] = rawQuestions.map((q) => {
    const item = q as Record<string, unknown>;
    return {
      id: String(item.id ?? ''),
      text: String(item.text ?? ''),
      type: (item.type as QuestionType) ?? 'SINGLE_CHOICE',
      options: Array.isArray(item.options) ? item.options.map(String) : [],
      matchRightOptions: Array.isArray(item.matchRightOptions) ? item.matchRightOptions.map(String) : [],
      topic: String(item.topic ?? ''),
      points: Number(item.points ?? 5),
    };
  });

  return {
    id,
    title: String(data.title ?? ''),
    subject: String(data.subject ?? ''),
    classId: String(data.classId ?? ''),
    className: String(data.className ?? ''),
    teacherId: String(data.teacherId ?? ''),
    teacherName: String(data.teacherName ?? ''),
    lessonRange: String(data.lessonRange ?? ''),
    timeLimitMinutes: Number(data.timeLimitMinutes ?? 15),
    maxScore: Number(data.maxScore ?? 20),
    startAtMillis: Number(data.startAtMillis ?? 0),
    endAtMillis: Number(data.endAtMillis ?? 0),
    showResultsMode: (data.showResultsMode as ShowResultsMode) ?? 'IMMEDIATE',
    published: data.published !== false,
    questions,
    memberUids: Array.isArray(data.memberUids) ? data.memberUids.map(String) : [],
    allowedRetryStudentIds: Array.isArray(data.allowedRetryStudentIds)
      ? data.allowedRetryStudentIds.map(String)
      : [],
  };
}

function mapQuizAttempt(id: string, data: Record<string, unknown>): QuizAttempt {
  const rawAnswers = Array.isArray(data.answers) ? data.answers : [];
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
    data.topicScores && typeof data.topicScores === 'object'
      ? Object.fromEntries(
          Object.entries(data.topicScores as Record<string, unknown>).map(([k, v]) => [k, Number(v)])
        )
      : {};

  return {
    id,
    quizId: String(data.quizId ?? ''),
    quizTitle: String(data.quizTitle ?? ''),
    subject: String(data.subject ?? ''),
    classId: String(data.classId ?? ''),
    className: String(data.className ?? ''),
    teacherId: String(data.teacherId ?? ''),
    studentId: String(data.studentId ?? ''),
    studentName: String(data.studentName ?? ''),
    parentIds: Array.isArray(data.parentIds) ? data.parentIds.map(String) : [],
    answers,
    topicScores,
    autoScore: Number(data.autoScore ?? 0),
    openScore: Number(data.openScore ?? 0),
    totalScore: Number(data.totalScore ?? 0),
    maxScore: Number(data.maxScore ?? 0),
    percentage: Number(data.percentage ?? 0),
    status: (data.status as AttemptStatus) ?? 'SUBMITTED',
    attemptNumber: Number(data.attemptNumber ?? 1),
    startedAtMillis: Number(data.startedAtMillis ?? 0),
    submittedAtMillis: Number(data.submittedAtMillis ?? 0),
  };
}

function mapNotification(id: string, data: Record<string, unknown>): NotificationItem {
  return {
    id,
    recipientId: String(data.recipientId ?? ''),
    senderId: String(data.senderId ?? ''),
    title: String(data.title ?? ''),
    message: String(data.message ?? ''),
    type: (data.type as NotificationType) ?? 'ASSIGNMENT',
    relatedId: String(data.relatedId ?? ''),
    read: Boolean(data.read),
    createdAtMillis: tsToMillis(data.createdAt),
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
  const firestore = requireDb();
  const ntfId = safeId('ntf');
  try {
    await setDoc(doc(firestore, 'notifications', ntfId), {
      recipientId: params.recipientId,
      senderId: params.senderId,
      title: params.title.slice(0, 120),
      message: params.message.slice(0, 500),
      type: params.type,
      relatedId: params.relatedId.slice(0, 128),
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking notification failure
  }
}

async function fetchStudentOwnParentIds(studentLinkCode?: string): Promise<string[]> {
  if (!studentLinkCode?.trim()) return [];
  const firestore = requireDb();
  try {
    const snap = await getDoc(doc(firestore, 'student_links', studentLinkCode.trim().toUpperCase()));
    if (!snap.exists()) return [];
    const data = snap.data() as StudentLink;
    return Array.isArray(data.parentIds) ? data.parentIds.slice(0, 5) : [];
  } catch {
    return [];
  }
}

async function attachParentToStudentResources(parentUid: string, link: StudentLink): Promise<void> {
  const firestore = requireDb();
  await updateDoc(doc(firestore, 'student_links', link.linkCode), {
    parentIds: arrayUnion(parentUid),
    updatedAt: serverTimestamp(),
  });

  for (const classId of link.classIds || []) {
    try {
      await updateDoc(doc(firestore, 'classrooms', classId), {
        parentIds: arrayUnion(parentUid),
        memberUids: arrayUnion(parentUid),
        updatedAt: serverTimestamp(),
      });
      const clsSnap = await getDoc(doc(firestore, 'classrooms', classId));
      if (clsSnap.exists()) {
        const cls = mapClassroom(clsSnap.id, clsSnap.data());
        await Promise.all([
          ...cls.assignmentIds.map((aid) =>
            updateDoc(doc(firestore, 'assignments', aid), {
              memberUids: arrayUnion(parentUid),
              updatedAt: serverTimestamp(),
            }).catch(() => undefined)
          ),
          ...cls.quizIds.map((qid) =>
            updateDoc(doc(firestore, 'quizzes', qid), {
              memberUids: arrayUnion(parentUid),
              updatedAt: serverTimestamp(),
            }).catch(() => undefined)
          ),
          ...cls.lessonIds.map((lid) =>
            updateDoc(doc(firestore, 'lessons', lid), {
              memberUids: arrayUnion(parentUid),
              updatedAt: serverTimestamp(),
            }).catch(() => undefined)
          ),
        ]);
      }
    } catch {
      // Ignore individual backfill permission/missing errors
    }
  }

  await Promise.all([
    ...(link.submissionIds || []).map((sid) =>
      updateDoc(doc(firestore, 'submissions', sid), {
        parentIds: arrayUnion(parentUid),
        updatedAt: serverTimestamp(),
      }).catch(() => undefined)
    ),
    ...(link.attemptIds || []).map((attId) =>
      updateDoc(doc(firestore, 'quiz_attempts', attId), {
        parentIds: arrayUnion(parentUid),
        updatedAt: serverTimestamp(),
      }).catch(() => undefined)
    ),
  ]);
}

export const eduTrackRepository = {
  observeUserProfile(
    userId: string,
    onData: (profile: UserProfile | null) => void,
    onError: (err: Error) => void
  ): Unsubscribe {
    const firestore = requireDb();
    return onSnapshot(
      doc(firestore, 'users', userId),
      (snap) => {
        onData(snap.exists() ? mapUserProfile(snap.id, snap.data()) : null);
      },
      (err) => onError(err)
    );
  },

  async registerUserProfile(params: {
    fullName: string;
    role: UserRole;
    teacherCode?: string;
    subject?: string;
    gradeLevel?: string;
    parentChildLinkCode?: string;
  }): Promise<UserProfile> {
    const firestore = requireDb();
    const uid = requireUid();
    const cleanName = params.fullName.trim().slice(0, 80);
    if (cleanName.length < 2) throw new Error('Ad və soyad ən azı 2 simvol olmalıdır.');
    const email = auth?.currentUser?.email?.trim() || `${uid}@edutrack.az`;

    if (params.role === 'TEACHER' && params.teacherCode?.trim() !== 'EDU-2026') {
      throw new Error('Müəllim qeydiyyatı üçün etibarlı məktəb təsdiq kodu (EDU-2026) tələb olunur.');
    }

    let linkedStudentId: string | undefined;
    let linkedStudentName: string | undefined;
    let linkToUpdate: StudentLink | null = null;

    if (params.role === 'PARENT' && params.parentChildLinkCode?.trim()) {
      const normalized = params.parentChildLinkCode.trim().toUpperCase();
      const linkSnap = await getDoc(doc(firestore, 'student_links', normalized));
      if (!linkSnap.exists()) {
        throw new Error(`Daxil edilən şagird əlaqə kodu (${normalized}) tapılmadı.`);
      }
      const data = linkSnap.data() as Omit<StudentLink, 'id'>;
      linkedStudentId = data.studentId;
      linkedStudentName = data.studentName;
      linkToUpdate = { ...data, id: linkSnap.id };
    }

    const studentLinkCode = params.role === 'STUDENT' ? randomCode('ST') : undefined;

    const payload = omitUndefined({
      userId: uid,
      fullName: cleanName,
      email,
      role: params.role,
      teacherCode: params.role === 'TEACHER' ? 'EDU-2026' : undefined,
      subject: params.subject?.trim().slice(0, 60) || undefined,
      gradeLevel: params.gradeLevel?.trim().slice(0, 20) || undefined,
      studentLinkCode,
      linkedStudentId: params.role === 'PARENT' ? linkedStudentId : undefined,
      linkedStudentName: params.role === 'PARENT' ? linkedStudentName : undefined,
      notificationsEnabled: true,
      darkModeEnabled: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(firestore, 'users', uid), payload);

    if (params.role === 'STUDENT' && studentLinkCode) {
      await setDoc(doc(firestore, 'student_links', studentLinkCode), {
        linkCode: studentLinkCode,
        studentId: uid,
        studentName: cleanName,
        gradeLevel: params.gradeLevel?.trim().slice(0, 20) || '',
        parentIds: [],
        classIds: [],
        submissionIds: [],
        attemptIds: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (linkToUpdate) {
      await attachParentToStudentResources(uid, linkToUpdate);
    }

    const createdSnap = await getDoc(doc(firestore, 'users', uid));
    if (createdSnap.exists()) {
      return mapUserProfile(createdSnap.id, createdSnap.data());
    }
    return {
      id: uid,
      userId: uid,
      fullName: cleanName,
      email,
      role: params.role,
      studentLinkCode,
      linkedStudentId,
      linkedStudentName,
      notificationsEnabled: true,
      darkModeEnabled: false,
    };
  },

  async linkParentToStudent(linkCodeInput: string): Promise<string> {
    const firestore = requireDb();
    const uid = requireUid();
    const code = linkCodeInput.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{4,16}$/.test(code)) {
      throw new Error('Əlaqə kodu formatı yanlışdır.');
    }

    const snap = await getDoc(doc(firestore, 'student_links', code));
    if (!snap.exists()) {
      throw new Error(`Bu kodla (${code}) şagird tapılmadı.`);
    }
    const link = { ...(snap.data() as Omit<StudentLink, 'id'>), id: snap.id };

    await updateDoc(doc(firestore, 'users', uid), {
      linkedStudentId: link.studentId,
      linkedStudentName: link.studentName,
      updatedAt: serverTimestamp(),
    });

    await attachParentToStudentResources(uid, link);
    return link.studentName;
  },

  async updateUserProfile(params: {
    fullName: string;
    subject?: string;
    gradeLevel?: string;
    notificationsEnabled: boolean;
    darkModeEnabled: boolean;
  }): Promise<void> {
    const firestore = requireDb();
    const uid = requireUid();
    const cleanName = params.fullName.trim().slice(0, 80);
    if (cleanName.length < 2) throw new Error('Ad ən azı 2 simvol olmalıdır.');
    const updateMap: Record<string, unknown> = {
      fullName: cleanName,
      notificationsEnabled: params.notificationsEnabled,
      darkModeEnabled: params.darkModeEnabled,
      updatedAt: serverTimestamp(),
    };
    if (params.subject?.trim()) updateMap.subject = params.subject.trim().slice(0, 60);
    if (params.gradeLevel?.trim()) updateMap.gradeLevel = params.gradeLevel.trim().slice(0, 20);
    await updateDoc(doc(firestore, 'users', uid), updateMap);
  },

  observeClassrooms(
    userId: string,
    onData: (items: Classroom[]) => void,
    onError: (err: Error) => void
  ): Unsubscribe {
    const firestore = requireDb();
    const q = query(collection(firestore, 'classrooms'), where('memberUids', 'array-contains', userId));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapClassroom(d.id, d.data()))
          .sort((a, b) => (b.createdAtMillis ?? 0) - (a.createdAtMillis ?? 0));
        onData(list);
      },
      onError
    );
  },

  async createClassroom(params: {
    name: string;
    gradeLevel: string;
    subject: string;
    teacherName: string;
  }): Promise<Classroom> {
    const firestore = requireDb();
    const uid = requireUid();
    const classId = safeId('cls');
    const cleanName = params.name.trim().slice(0, 40);
    const cleanGrade = params.gradeLevel.trim().slice(0, 20);
    const cleanSubject = params.subject.trim().slice(0, 60);
    const cleanTeacher = params.teacherName.trim().slice(0, 80);
    if (!cleanName || !cleanGrade || !cleanSubject) {
      throw new Error('Sinif adı, səviyyə və fənn daxil edilməlidir.');
    }
    const joinCode = randomCode('ET');

    await setDoc(doc(firestore, 'classrooms', classId), {
      name: cleanName,
      gradeLevel: cleanGrade,
      subject: cleanSubject,
      joinCode,
      teacherId: uid,
      teacherName: cleanTeacher,
      lessonCount: 0,
      studentIds: [],
      parentIds: [],
      memberUids: [uid],
      studentNames: {},
      assignmentIds: [],
      quizIds: [],
      lessonIds: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(firestore, 'class_invites', joinCode), {
      joinCode,
      classId,
      className: cleanName,
      subject: cleanSubject,
      gradeLevel: cleanGrade,
      teacherId: uid,
      teacherName: cleanTeacher,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      id: classId,
      name: cleanName,
      gradeLevel: cleanGrade,
      subject: cleanSubject,
      joinCode,
      teacherId: uid,
      teacherName: cleanTeacher,
      lessonCount: 0,
      studentIds: [],
      parentIds: [],
      memberUids: [uid],
      studentNames: {},
      assignmentIds: [],
      quizIds: [],
      lessonIds: [],
    };
  },

  async joinClassroomByCode(params: {
    joinCodeInput: string;
    studentName: string;
    studentLinkCode?: string;
  }): Promise<string> {
    const firestore = requireDb();
    const uid = requireUid();
    const code = params.joinCodeInput.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{4,16}$/.test(code)) {
      throw new Error('Sinif qoşulma kodu düzgün deyil.');
    }
    const inviteSnap = await getDoc(doc(firestore, 'class_invites', code));
    if (!inviteSnap.exists()) {
      throw new Error(`Bu qoşulma kodu (${code}) ilə sinif tapılmadı.`);
    }
    const invite = inviteSnap.data() as ClassInvite;
    const ownParents = await fetchStudentOwnParentIds(params.studentLinkCode);
    const newMembers = Array.from(new Set([uid, ...ownParents]));

    const classUpdate: Record<string, unknown> = {
      studentIds: arrayUnion(uid),
      memberUids: arrayUnion(...newMembers),
      [`studentNames.${uid}`]: params.studentName.trim().slice(0, 80),
      updatedAt: serverTimestamp(),
    };
    if (ownParents.length > 0) {
      classUpdate.parentIds = arrayUnion(...ownParents);
    }
    await updateDoc(doc(firestore, 'classrooms', invite.classId), classUpdate);

    const clsSnap = await getDoc(doc(firestore, 'classrooms', invite.classId));
    if (clsSnap.exists()) {
      const cls = mapClassroom(clsSnap.id, clsSnap.data());
      await Promise.all([
        ...cls.assignmentIds.map((aid) =>
          updateDoc(doc(firestore, 'assignments', aid), {
            memberUids: arrayUnion(...newMembers),
            updatedAt: serverTimestamp(),
          }).catch(() => undefined)
        ),
        ...cls.quizIds.map((qid) =>
          updateDoc(doc(firestore, 'quizzes', qid), {
            memberUids: arrayUnion(...newMembers),
            updatedAt: serverTimestamp(),
          }).catch(() => undefined)
        ),
        ...cls.lessonIds.map((lid) =>
          updateDoc(doc(firestore, 'lessons', lid), {
            memberUids: arrayUnion(...newMembers),
            updatedAt: serverTimestamp(),
          }).catch(() => undefined)
        ),
      ]);
    }

    if (params.studentLinkCode) {
      await updateDoc(doc(firestore, 'student_links', params.studentLinkCode), {
        classIds: arrayUnion(invite.classId),
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    }

    return `${invite.className} (${invite.subject})`;
  },

  async addStudentToClassroomByLinkCode(classroom: Classroom, studentLinkCodeInput: string): Promise<string> {
    const firestore = requireDb();
    const uid = requireUid();
    if (classroom.teacherId !== uid) {
      throw new Error('Yalnız sinfin müəllimi şagird əlavə edə bilər.');
    }
    const code = studentLinkCodeInput.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{4,16}$/.test(code)) {
      throw new Error('Şagird kodu formatı yanlışdır.');
    }
    const linkSnap = await getDoc(doc(firestore, 'student_links', code));
    if (!linkSnap.exists()) {
      throw new Error(`Bu şagird kodu (${code}) tapılmadı.`);
    }
    const link = linkSnap.data() as StudentLink;
    const newMembers = Array.from(new Set([link.studentId, ...(link.parentIds || [])]));
    const updatedStudentIds = Array.from(new Set([...classroom.studentIds, link.studentId]));
    const updatedParentIds = Array.from(new Set([...classroom.parentIds, ...(link.parentIds || [])]));
    const updatedMemberUids = Array.from(new Set([...classroom.memberUids, ...newMembers]));
    const updatedNames = { ...classroom.studentNames, [link.studentId]: link.studentName };

    await updateDoc(doc(firestore, 'classrooms', classroom.id), {
      studentIds: updatedStudentIds,
      parentIds: updatedParentIds,
      memberUids: updatedMemberUids,
      studentNames: updatedNames,
      updatedAt: serverTimestamp(),
    });

    await Promise.all([
      ...classroom.assignmentIds.map((aid) =>
        updateDoc(doc(firestore, 'assignments', aid), {
          memberUids: arrayUnion(...newMembers),
          updatedAt: serverTimestamp(),
        }).catch(() => undefined)
      ),
      ...classroom.quizIds.map((qid) =>
        updateDoc(doc(firestore, 'quizzes', qid), {
          memberUids: arrayUnion(...newMembers),
          updatedAt: serverTimestamp(),
        }).catch(() => undefined)
      ),
      ...classroom.lessonIds.map((lid) =>
        updateDoc(doc(firestore, 'lessons', lid), {
          memberUids: arrayUnion(...newMembers),
          updatedAt: serverTimestamp(),
        }).catch(() => undefined)
      ),
    ]);

    await sendNotification({
      recipientId: link.studentId,
      senderId: uid,
      title: 'Yeni sinfə əlavə olundunuz',
      message: `${classroom.teacherName} sizi ${classroom.name} (${classroom.subject}) sinfinə əlavə etdi.`,
      type: 'CLASSROOM',
      relatedId: classroom.id,
    });

    return link.studentName;
  },

  observeLessons(
    userId: string,
    onData: (items: Lesson[]) => void,
    onError: (err: Error) => void
  ): Unsubscribe {
    const firestore = requireDb();
    const q = query(collection(firestore, 'lessons'), where('memberUids', 'array-contains', userId));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapLesson(d.id, d.data()))
          .sort((a, b) => b.lessonNumber - a.lessonNumber);
        onData(list);
      },
      onError
    );
  },

  async logLesson(params: {
    classroom: Classroom;
    title: string;
    topic: string;
    notes: string;
  }): Promise<Lesson> {
    const firestore = requireDb();
    const uid = requireUid();
    const lessonId = safeId('lsn');
    const cleanTitle = params.title.trim().slice(0, 120);
    const cleanTopic = params.topic.trim().slice(0, 80);
    if (cleanTitle.length < 2 || cleanTopic.length < 2) {
      throw new Error('Dərs başlığı və mövzu ən azı 2 simvol olmalıdır.');
    }
    const nextNumber = params.classroom.lessonCount + 1;

    await setDoc(doc(firestore, 'lessons', lessonId), {
      classId: params.classroom.id,
      className: params.classroom.name,
      subject: params.classroom.subject,
      teacherId: uid,
      lessonNumber: nextNumber,
      title: cleanTitle,
      topic: cleanTopic,
      notes: params.notes.trim().slice(0, 2000),
      memberUids: params.classroom.memberUids,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await updateDoc(doc(firestore, 'classrooms', params.classroom.id), {
      lessonCount: nextNumber,
      lessonIds: arrayUnion(lessonId),
      updatedAt: serverTimestamp(),
    });

    return {
      id: lessonId,
      classId: params.classroom.id,
      className: params.classroom.name,
      subject: params.classroom.subject,
      teacherId: uid,
      lessonNumber: nextNumber,
      title: cleanTitle,
      topic: cleanTopic,
      notes: params.notes.trim(),
      memberUids: params.classroom.memberUids,
    };
  },

  observeAssignments(
    userId: string,
    onData: (items: Assignment[]) => void,
    onError: (err: Error) => void
  ): Unsubscribe {
    const firestore = requireDb();
    const q = query(collection(firestore, 'assignments'), where('memberUids', 'array-contains', userId));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapAssignment(d.id, d.data()))
          .sort((a, b) => a.dueAtMillis - b.dueAtMillis);
        onData(list);
      },
      onError
    );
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
    const firestore = requireDb();
    const uid = requireUid();
    if (params.classrooms.length === 0) throw new Error('Ən azı bir sinif seçilməlidir.');
    const cleanTitle = params.title.trim().slice(0, 120);
    const cleanDesc = params.description.trim().slice(0, 4000);
    if (cleanTitle.length < 2 || cleanDesc.length < 2) {
      throw new Error('Tapşırıq adı və izahı doldurulmalıdır.');
    }
    if (params.maxScore < 1 || params.maxScore > 1000) {
      throw new Error('Maksimum bal 1 ilə 1000 arasında olmalıdır.');
    }

    for (const cls of params.classrooms) {
      const assignmentId = safeId('asg');
      const payload = omitUndefined({
        title: cleanTitle,
        subject: (params.subject.trim() || cls.subject).slice(0, 60),
        classId: cls.id,
        className: cls.name,
        topic: (params.topic.trim() || 'Ümumi mövzu').slice(0, 80),
        description: cleanDesc,
        assignmentType: params.assignmentType,
        dueAtMillis: params.dueAtMillis,
        maxScore: params.maxScore,
        rubric: params.rubric.trim().slice(0, 2000),
        allowLateSubmission: params.allowLateSubmission,
        attachmentName: params.attachmentName?.trim().slice(0, 150) || undefined,
        attachmentSummary: params.attachmentSummary?.trim().slice(0, 2000) || undefined,
        teacherId: uid,
        teacherName: params.teacherName.trim().slice(0, 80),
        memberUids: cls.memberUids,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(firestore, 'assignments', assignmentId), payload);
      await updateDoc(doc(firestore, 'classrooms', cls.id), {
        assignmentIds: arrayUnion(assignmentId),
        updatedAt: serverTimestamp(),
      });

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

  observeSubmissionsByRole(
    userId: string,
    role: UserRole,
    onData: (items: Submission[]) => void,
    onError: (err: Error) => void
  ): Unsubscribe {
    const firestore = requireDb();
    const col = collection(firestore, 'submissions');
    const q =
      role === 'TEACHER'
        ? query(col, where('teacherId', '==', userId))
        : role === 'PARENT'
          ? query(col, where('parentIds', 'array-contains', userId))
          : query(col, where('studentId', '==', userId));

    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapSubmission(d.id, d.data()))
          .sort((a, b) => b.submittedAtMillis - a.submittedAtMillis);
        onData(list);
      },
      onError
    );
  },

  async submitAssignment(params: {
    assignment: Assignment;
    studentName: string;
    studentLinkCode?: string;
    textAnswer: string;
    attachmentName?: string;
    attachmentMimeType?: string;
    attachmentSizeBytes?: number;
    attachmentPreview?: string;
    existingSubmission?: Submission;
  }): Promise<void> {
    const firestore = requireDb();
    const uid = requireUid();
    const subId = `${params.assignment.id}_${uid}`;
    const nowMillis = Date.now();
    const isLate = nowMillis > params.assignment.dueAtMillis;

    if (isLate && !params.assignment.allowLateSubmission) {
      throw new Error('Bu tapşırığın təhvil müddəti bitib və gecikmiş təqdimata icazə verilmir.');
    }
    if (!params.textAnswer.trim() && !params.attachmentName?.trim()) {
      throw new Error('Cavab mətni yazın və ya fayl əlavə edin.');
    }

    const ownParents = await fetchStudentOwnParentIds(params.studentLinkCode);

    if (!params.existingSubmission) {
      const payload = omitUndefined({
        assignmentId: params.assignment.id,
        assignmentTitle: params.assignment.title,
        subject: params.assignment.subject,
        classId: params.assignment.classId,
        className: params.assignment.className,
        teacherId: params.assignment.teacherId,
        studentId: uid,
        studentName: params.studentName.trim().slice(0, 80),
        parentIds: ownParents,
        textAnswer: params.textAnswer.trim().slice(0, 5000),
        attachmentName: params.attachmentName?.slice(0, 150) || undefined,
        attachmentMimeType: params.attachmentMimeType?.slice(0, 100) || undefined,
        attachmentSizeBytes: params.attachmentSizeBytes,
        attachmentPreview: params.attachmentPreview?.slice(0, 440000) || undefined,
        status: 'SUBMITTED',
        late: isLate,
        maxScore: params.assignment.maxScore,
        revisionHistory: [`Təqdim edildi (${isLate ? 'gecikmiş' : 'vaxtında'})`],
        submittedAtMillis: nowMillis,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(firestore, 'submissions', subId), payload);
    } else {
      const mergedParents = Array.from(
        new Set([...params.existingSubmission.parentIds, ...ownParents])
      ).slice(0, 5);
      const updatedHistory = [
        ...params.existingSubmission.revisionHistory,
        `Yenidən təqdim edildi (${isLate ? 'gecikmiş' : 'vaxtında'})`,
      ].slice(-30);

      const updates: Record<string, unknown> = {
        textAnswer: params.textAnswer.trim().slice(0, 5000),
        status: 'RESUBMITTED',
        late: isLate,
        submittedAtMillis: nowMillis,
        parentIds: mergedParents,
        revisionHistory: updatedHistory,
        updatedAt: serverTimestamp(),
      };
      if (params.attachmentName) updates.attachmentName = params.attachmentName.slice(0, 150);
      if (params.attachmentMimeType) updates.attachmentMimeType = params.attachmentMimeType.slice(0, 100);
      if (typeof params.attachmentSizeBytes === 'number') {
        updates.attachmentSizeBytes = params.attachmentSizeBytes;
      }
      if (params.attachmentPreview) updates.attachmentPreview = params.attachmentPreview.slice(0, 440000);
      await updateDoc(doc(firestore, 'submissions', subId), updates);
    }

    if (params.studentLinkCode) {
      await updateDoc(doc(firestore, 'student_links', params.studentLinkCode), {
        submissionIds: arrayUnion(subId),
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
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
    const firestore = requireDb();
    const uid = requireUid();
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

    const updates: Record<string, unknown> = {
      status: newStatus,
      feedback: params.feedback.trim().slice(0, 2000),
      revisionHistory: newHistory,
      gradedAtMillis: Date.now(),
      updatedAt: serverTimestamp(),
    };
    if (typeof params.score === 'number' && !Number.isNaN(params.score)) {
      updates.score = Math.round(params.score);
    }

    await updateDoc(doc(firestore, 'submissions', params.submission.id), updates);

    const notifTitle = params.returnForRevision ? 'Tapşırıq qaytarıldı' : 'Tapşırıq qiymətləndirildi';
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

  observeQuizzes(
    userId: string,
    onData: (items: Quiz[]) => void,
    onError: (err: Error) => void
  ): Unsubscribe {
    const firestore = requireDb();
    const q = query(collection(firestore, 'quizzes'), where('memberUids', 'array-contains', userId));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapQuiz(d.id, d.data()))
          .sort((a, b) => b.startAtMillis - a.startAtMillis);
        onData(list);
      },
      onError
    );
  },

  observeQuizAttemptsByRole(
    userId: string,
    role: UserRole,
    onData: (items: QuizAttempt[]) => void,
    onError: (err: Error) => void
  ): Unsubscribe {
    const firestore = requireDb();
    const col = collection(firestore, 'quiz_attempts');
    const q =
      role === 'TEACHER'
        ? query(col, where('teacherId', '==', userId))
        : role === 'PARENT'
          ? query(col, where('parentIds', 'array-contains', userId))
          : query(col, where('studentId', '==', userId));

    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapQuizAttempt(d.id, d.data()))
          .sort((a, b) => b.submittedAtMillis - a.submittedAtMillis);
        onData(list);
      },
      onError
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
    const firestore = requireDb();
    const uid = requireUid();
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

    await setDoc(doc(firestore, 'quizzes', quizId), {
      title: cleanTitle,
      subject: params.classroom.subject,
      classId: params.classroom.id,
      className: params.classroom.name,
      teacherId: uid,
      teacherName: params.teacherName.trim().slice(0, 80),
      lessonRange,
      timeLimitMinutes: clampedLimit,
      maxScore: totalMaxScore,
      startAtMillis: params.startAtMillis,
      endAtMillis: endAt,
      showResultsMode: params.showResultsMode,
      published: true,
      questions: questionsList,
      memberUids: params.classroom.memberUids,
      allowedRetryStudentIds: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const answerKeysList = params.questionsWithKeys.map(({ key }) => ({
      questionId: key.questionId,
      correctIndices: key.correctIndices,
      correctText: key.correctText.trim(),
      matchingPairs: key.matchingPairs,
    }));

    await setDoc(doc(firestore, 'quiz_keys', quizId), {
      quizId,
      teacherId: uid,
      answers: answerKeysList,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await updateDoc(doc(firestore, 'classrooms', params.classroom.id), {
      quizIds: arrayUnion(quizId),
      updatedAt: serverTimestamp(),
    });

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

    return {
      id: quizId,
      title: cleanTitle,
      subject: params.classroom.subject,
      classId: params.classroom.id,
      className: params.classroom.name,
      teacherId: uid,
      teacherName: params.teacherName,
      lessonRange,
      timeLimitMinutes: clampedLimit,
      maxScore: totalMaxScore,
      startAtMillis: params.startAtMillis,
      endAtMillis: endAt,
      showResultsMode: params.showResultsMode,
      published: true,
      questions: questionsList,
      memberUids: params.classroom.memberUids,
      allowedRetryStudentIds: [],
    };
  },

  async submitAndAutoGradeQuiz(params: {
    quiz: Quiz;
    studentName: string;
    studentLinkCode?: string;
    draftAnswers: Record<string, StudentAnswerItem>;
    startedAtMillis: number;
    existingAttempt?: QuizAttempt;
  }): Promise<QuizAttempt> {
    const firestore = requireDb();
    const uid = requireUid();
    const attemptId = `${params.quiz.id}_${uid}`;
    const nowMillis = Math.max(params.startedAtMillis, Date.now());

    const rawAnswerMaps = params.quiz.questions.map((q) => {
      const ans = params.draftAnswers[q.id];
      return {
        questionId: q.id,
        selectedIndices: ans?.selectedIndices ?? [],
        textAnswer: (ans?.textAnswer ?? '').trim(),
        matchingAnswers: ans?.matchingAnswers ?? {},
        earnedPoints: 0,
        maxPoints: q.points,
        correct: false,
      };
    });

    const ownParents = await fetchStudentOwnParentIds(params.studentLinkCode);

    if (!params.existingAttempt) {
      await setDoc(doc(firestore, 'quiz_attempts', attemptId), {
        quizId: params.quiz.id,
        quizTitle: params.quiz.title,
        subject: params.quiz.subject,
        classId: params.quiz.classId,
        className: params.quiz.className,
        teacherId: params.quiz.teacherId,
        studentId: uid,
        studentName: params.studentName.trim().slice(0, 80),
        parentIds: ownParents,
        answers: rawAnswerMaps,
        topicScores: {},
        autoScore: 0,
        openScore: 0,
        totalScore: 0,
        maxScore: params.quiz.maxScore,
        percentage: 0,
        status: 'SUBMITTED',
        attemptNumber: 1,
        startedAtMillis: params.startedAtMillis,
        submittedAtMillis: nowMillis,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      if (!params.quiz.allowedRetryStudentIds.includes(uid)) {
        throw new Error('Bu testə ikinci dəfə daxil olmaq üçün müəllimin icazəsi tələb olunur.');
      }
      const mergedParents = Array.from(
        new Set([...params.existingAttempt.parentIds, ...ownParents])
      ).slice(0, 5);
      await updateDoc(doc(firestore, 'quiz_attempts', attemptId), {
        answers: rawAnswerMaps,
        topicScores: {},
        autoScore: 0,
        openScore: 0,
        totalScore: 0,
        percentage: 0,
        status: 'SUBMITTED',
        attemptNumber: params.existingAttempt.attemptNumber + 1,
        startedAtMillis: params.startedAtMillis,
        submittedAtMillis: nowMillis,
        parentIds: mergedParents,
        updatedAt: serverTimestamp(),
      });
    }

    // Step 2: Now that attempt status == SUBMITTED, rules allow reading quiz_keys
    const keySnap = await getDoc(doc(firestore, 'quiz_keys', params.quiz.id));
    if (!keySnap.exists()) {
      throw new Error('Cavab açarı tapılmadı.');
    }
    const quizKey = keySnap.data() as QuizKey;
    const keyMap = new Map<string, QuizAnswerKeyItem>();
    (quizKey.answers || []).forEach((k) => keyMap.set(k.questionId, k));

    let autoScore = 0;
    let hasOpenEnded = false;
    const topicEarned: Record<string, number> = {};
    const topicPossible: Record<string, number> = {};

    const gradedAnswers: StudentAnswerItem[] = params.quiz.questions.map((q) => {
      const ans = params.draftAnswers[q.id];
      const key = keyMap.get(q.id);
      const topicName = q.topic || params.quiz.subject;
      topicPossible[topicName] = (topicPossible[topicName] ?? 0) + q.points;

      let isCorrect = false;
      let earned = 0;
      const selectedIndices = ans?.selectedIndices ?? [];
      const textAnswer = (ans?.textAnswer ?? '').trim();
      const matchingAnswers = ans?.matchingAnswers ?? {};

      switch (q.type) {
        case 'SINGLE_CHOICE':
        case 'TRUE_FALSE': {
          const expected = key?.correctIndices?.[0];
          isCorrect = expected !== undefined && selectedIndices[0] === expected;
          earned = isCorrect ? q.points : 0;
          break;
        }
        case 'MULTI_CHOICE': {
          const expectedSet = new Set(key?.correctIndices ?? []);
          const actualSet = new Set(selectedIndices);
          isCorrect =
            expectedSet.size > 0 &&
            expectedSet.size === actualSet.size &&
            Array.from(expectedSet).every((v) => actualSet.has(v));
          earned = isCorrect ? q.points : 0;
          break;
        }
        case 'FILL_BLANK': {
          const expectedText = (key?.correctText ?? '').trim().toLowerCase();
          const actualText = textAnswer.toLowerCase();
          isCorrect = expectedText.length > 0 && actualText === expectedText;
          earned = isCorrect ? q.points : 0;
          break;
        }
        case 'MATCHING': {
          const expectedPairs = key?.matchingPairs ?? {};
          const entries = Object.entries(expectedPairs);
          isCorrect =
            entries.length > 0 &&
            entries.every(([left, right]) => (matchingAnswers[left] ?? '').trim() === right.trim());
          earned = isCorrect ? q.points : 0;
          break;
        }
        case 'OPEN_ENDED': {
          hasOpenEnded = true;
          isCorrect = false;
          earned = 0;
          break;
        }
      }

      autoScore += earned;
      topicEarned[topicName] = (topicEarned[topicName] ?? 0) + earned;

      return {
        questionId: q.id,
        selectedIndices,
        textAnswer,
        matchingAnswers,
        earnedPoints: earned,
        maxPoints: q.points,
        correct: isCorrect,
      };
    });

    const topicPercentages: Record<string, number> = {};
    Object.entries(topicPossible).forEach(([topic, maxP]) => {
      topicPercentages[topic] = maxP <= 0 ? 0 : Math.round(((topicEarned[topic] ?? 0) * 100) / maxP);
    });
    const pct =
      params.quiz.maxScore <= 0 ? 0 : Math.round((autoScore * 100) / params.quiz.maxScore);
    const finalStatus: AttemptStatus = hasOpenEnded ? 'PENDING_OPEN_GRADE' : 'AUTO_GRADED';

    await updateDoc(doc(firestore, 'quiz_attempts', attemptId), {
      answers: gradedAnswers,
      topicScores: topicPercentages,
      autoScore,
      totalScore: autoScore,
      percentage: pct,
      status: finalStatus,
      updatedAt: serverTimestamp(),
    });

    if (params.existingAttempt) {
      await updateDoc(doc(firestore, 'quizzes', params.quiz.id), {
        allowedRetryStudentIds: arrayRemove(uid),
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    }

    if (params.studentLinkCode) {
      await updateDoc(doc(firestore, 'student_links', params.studentLinkCode), {
        attemptIds: arrayUnion(attemptId),
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    }

    await Promise.all(
      ownParents.map((pId) =>
        sendNotification({
          recipientId: pId,
          senderId: uid,
          title: 'Test nəticəsi açıqlandı',
          message: `${params.studentName} '${params.quiz.title}' testindən ${autoScore}/${params.quiz.maxScore} (${pct}%) topladı.`,
          type: 'QUIZ_RESULT',
          relatedId: attemptId,
        })
      )
    );

    return {
      id: attemptId,
      quizId: params.quiz.id,
      quizTitle: params.quiz.title,
      subject: params.quiz.subject,
      classId: params.quiz.classId,
      className: params.quiz.className,
      teacherId: params.quiz.teacherId,
      studentId: uid,
      studentName: params.studentName,
      parentIds: ownParents,
      answers: gradedAnswers,
      topicScores: topicPercentages,
      autoScore,
      openScore: 0,
      totalScore: autoScore,
      maxScore: params.quiz.maxScore,
      percentage: pct,
      status: finalStatus,
      attemptNumber: (params.existingAttempt?.attemptNumber ?? 0) + 1,
      startedAtMillis: params.startedAtMillis,
      submittedAtMillis: nowMillis,
    };
  },

  async getQuizKeyForDisplay(quizId: string): Promise<QuizKey | null> {
    const firestore = requireDb();
    try {
      requireUid();
      const snap = await getDoc(doc(firestore, 'quiz_keys', quizId));
      if (!snap.exists()) return null;
      const data = snap.data();
      return {
        id: snap.id,
        quizId: String(data.quizId ?? quizId),
        teacherId: String(data.teacherId ?? ''),
        answers: Array.isArray(data.answers) ? (data.answers as QuizAnswerKeyItem[]) : [],
      };
    } catch {
      return null;
    }
  },

  async grantQuizRetry(quizId: string, studentId: string): Promise<void> {
    const firestore = requireDb();
    requireUid();
    await updateDoc(doc(firestore, 'quizzes', quizId), {
      allowedRetryStudentIds: arrayUnion(studentId),
      updatedAt: serverTimestamp(),
    });
  },

  async gradeOpenQuizAttempt(attempt: QuizAttempt, openScore: number): Promise<void> {
    const firestore = requireDb();
    const uid = requireUid();
    const maxOpen = Math.max(0, attempt.maxScore - attempt.autoScore);
    if (openScore < 0 || openScore > maxOpen) {
      throw new Error(`Açıq sual balı 0 ilə ${maxOpen} arasında olmalıdır.`);
    }
    const cleanOpen = Math.round(openScore);
    const total = Math.min(attempt.maxScore, attempt.autoScore + cleanOpen);
    const pct = attempt.maxScore <= 0 ? 0 : Math.round((total * 100) / attempt.maxScore);

    await updateDoc(doc(firestore, 'quiz_attempts', attempt.id), {
      openScore: cleanOpen,
      totalScore: total,
      percentage: pct,
      status: 'FULLY_GRADED',
      updatedAt: serverTimestamp(),
    });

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

  observeNotifications(
    userId: string,
    onData: (items: NotificationItem[]) => void,
    onError: (err: Error) => void
  ): Unsubscribe {
    const firestore = requireDb();
    const q = query(collection(firestore, 'notifications'), where('recipientId', '==', userId));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapNotification(d.id, d.data()))
          .sort((a, b) => (b.createdAtMillis ?? 0) - (a.createdAtMillis ?? 0));
        onData(list);
      },
      onError
    );
  },

  async markNotificationRead(notificationId: string): Promise<void> {
    const firestore = requireDb();
    requireUid();
    await updateDoc(doc(firestore, 'notifications', notificationId), {
      read: true,
      updatedAt: serverTimestamp(),
    });
  },
};
