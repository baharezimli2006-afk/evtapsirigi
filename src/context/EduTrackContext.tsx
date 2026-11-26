import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  DEMO_PARENT_PROFILE,
  DEMO_STUDENT_PROFILE,
  DEMO_TEACHER_PROFILE,
  INITIAL_DEMO_ASSIGNMENTS,
  INITIAL_DEMO_ATTEMPTS,
  INITIAL_DEMO_CLASSROOMS,
  INITIAL_DEMO_LESSONS,
  INITIAL_DEMO_NOTIFICATIONS,
  INITIAL_DEMO_QUIZZES,
  INITIAL_DEMO_QUIZ_KEYS,
  INITIAL_DEMO_SUBMISSIONS,
} from '../data/demoData';
import { eduTrackRepository } from '../lib/eduTrackRepository';
import {
  auth,
  consumeGoogleRedirectResult,
  isFirebaseConfigured,
  signInWithGoogle,
  signOutFirebase,
} from '../lib/firebase';
import type {
  AppNavTab,
  Assignment,
  AssignmentType,
  Classroom,
  Lesson,
  NotificationItem,
  Quiz,
  QuizAnswerKeyItem,
  QuizAttempt,
  QuizKey,
  QuizQuestion,
  ShowResultsMode,
  StudentAnswerItem,
  Submission,
  UserProfile,
  UserRole,
} from '../types/models';

export type AuthScreenState = 'LOADING' | 'SIGNED_OUT' | 'NEEDS_ONBOARDING' | 'READY';

interface EduTrackContextValue {
  authState: AuthScreenState;
  firebaseUser: User | null;
  profile: UserProfile | null;
  isDemoMode: boolean;
  isBusy: boolean;
  darkMode: boolean;
  activeTab: AppNavTab;
  setActiveTab: (tab: AppNavTab) => void;
  actionMessage: string | null;
  errorMessage: string | null;
  clearMessages: () => void;

  classrooms: Classroom[];
  lessons: Lesson[];
  assignments: Assignment[];
  submissions: Submission[];
  quizzes: Quiz[];
  quizAttempts: QuizAttempt[];
  notifications: NotificationItem[];
  unreadNotificationsCount: number;

  // Auth & Demo actions
  loginWithGoogle: () => Promise<void>;
  enterDemoMode: (role: UserRole) => void;
  switchDemoRole: (role: UserRole) => void;
  exitAppSession: () => Promise<void>;
  toggleDarkMode: () => Promise<void>;

  // Profile & Linking
  completeOnboarding: (params: {
    fullName: string;
    role: UserRole;
    teacherCode?: string;
    subject?: string;
    gradeLevel?: string;
    parentChildLinkCode?: string;
  }) => Promise<void>;
  linkParentToStudent: (linkCode: string) => Promise<void>;
  updateProfile: (params: {
    fullName: string;
    subject?: string;
    gradeLevel?: string;
    notificationsEnabled: boolean;
    darkModeEnabled: boolean;
  }) => Promise<void>;

  // Classroom & Lessons
  createClassroom: (params: { name: string; gradeLevel: string; subject: string }) => Promise<void>;
  joinClassroomByCode: (joinCode: string) => Promise<void>;
  addStudentByLinkCode: (classroom: Classroom, studentLinkCode: string) => Promise<void>;
  logLesson: (params: { classroom: Classroom; title: string; topic: string; notes: string }) => Promise<void>;

  // Assignments & Submissions
  createAssignment: (params: {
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
  }) => Promise<boolean>;
  submitAssignment: (params: {
    assignment: Assignment;
    textAnswer: string;
    attachmentName?: string;
    attachmentMimeType?: string;
    attachmentSizeBytes?: number;
    attachmentPreview?: string;
    existingSubmission?: Submission;
  }) => Promise<boolean>;
  gradeSubmission: (params: {
    submission: Submission;
    score?: number;
    feedback: string;
    returnForRevision: boolean;
  }) => Promise<boolean>;

  // Quizzes
  createQuiz: (params: {
    classroom: Classroom;
    title: string;
    lessonRange: string;
    timeLimitMinutes: number;
    startAtMillis: number;
    endAtMillis: number;
    showResultsMode: ShowResultsMode;
    questionsWithKeys: Array<{ question: QuizQuestion; key: QuizAnswerKeyItem }>;
  }) => Promise<boolean>;
  submitQuiz: (params: {
    quiz: Quiz;
    draftAnswers: Record<string, StudentAnswerItem>;
    startedAtMillis: number;
    existingAttempt?: QuizAttempt;
  }) => Promise<QuizAttempt | null>;
  loadQuizKeyIfAvailable: (quizId: string) => Promise<QuizKey | null>;
  grantQuizRetry: (quizId: string, studentId: string) => Promise<void>;
  gradeOpenQuizAttempt: (attempt: QuizAttempt, openScore: number) => Promise<boolean>;

  // Notifications
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
}

const EduTrackContext = createContext<EduTrackContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export const EduTrackProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authInitialized, setAuthInitialized] = useState(!isFirebaseConfigured);
  const [liveProfile, setLiveProfile] = useState<UserProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);

  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoRole, setDemoRole] = useState<UserRole>('TEACHER');
  const [demoProfileOverrides, setDemoProfileOverrides] = useState<
    Partial<Record<UserRole, Partial<UserProfile>>>
  >({});

  const [demoClassrooms, setDemoClassrooms] = useState<Classroom[]>(INITIAL_DEMO_CLASSROOMS);
  const [demoLessons, setDemoLessons] = useState<Lesson[]>(INITIAL_DEMO_LESSONS);
  const [demoAssignments, setDemoAssignments] = useState<Assignment[]>(INITIAL_DEMO_ASSIGNMENTS);
  const [demoSubmissions, setDemoSubmissions] = useState<Submission[]>(INITIAL_DEMO_SUBMISSIONS);
  const [demoQuizzes, setDemoQuizzes] = useState<Quiz[]>(INITIAL_DEMO_QUIZZES);
  const [demoQuizKeys, setDemoQuizKeys] = useState<Record<string, QuizKey>>(INITIAL_DEMO_QUIZ_KEYS);
  const [demoAttempts, setDemoAttempts] = useState<QuizAttempt[]>(INITIAL_DEMO_ATTEMPTS);
  const [demoNotifications, setDemoNotifications] = useState<NotificationItem[]>(
    INITIAL_DEMO_NOTIFICATIONS
  );

  const [liveClassrooms, setLiveClassrooms] = useState<Classroom[]>([]);
  const [liveLessons, setLiveLessons] = useState<Lesson[]>([]);
  const [liveAssignments, setLiveAssignments] = useState<Assignment[]>([]);
  const [liveSubmissions, setLiveSubmissions] = useState<Submission[]>([]);
  const [liveQuizzes, setLiveQuizzes] = useState<Quiz[]>([]);
  const [liveAttempts, setLiveAttempts] = useState<QuizAttempt[]>([]);
  const [liveNotifications, setLiveNotifications] = useState<NotificationItem[]>([]);

  const [isBusy, setIsBusy] = useState(false);
  const [activeTab, setActiveTab] = useState<AppNavTab>('dashboard');
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [localDarkMode, setLocalDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('edutrack_dark') === 'true';
    } catch {
      return false;
    }
  });

  const clearMessages = useCallback(() => {
    setActionMessage(null);
    setErrorMessage(null);
  }, []);

  // Auto-dismiss success banners after 4s
  useEffect(() => {
    if (!actionMessage) return;
    const t = window.setTimeout(() => setActionMessage(null), 4000);
    return () => window.clearTimeout(t);
  }, [actionMessage]);

  // Listen to Firebase Auth state
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthInitialized(true);
      return;
    }
    consumeGoogleRedirectResult().then(({ error }) => {
      if (error) setErrorMessage(error);
    });
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthInitialized(true);
      if (!user) {
        setLiveProfile(null);
        setProfileLoaded(false);
      }
    });
    return () => unsub();
  }, []);

  // Listen to Live User Profile
  useEffect(() => {
    if (isDemoMode || !firebaseUser) return;
    setProfileLoaded(false);
    const unsub = eduTrackRepository.observeUserProfile(
      firebaseUser.uid,
      (prof) => {
        setLiveProfile(prof);
        setProfileLoaded(true);
        if (prof) {
          setLocalDarkMode(prof.darkModeEnabled);
        }
      },
      (err) => {
        setProfileLoaded(true);
        setErrorMessage(err.message);
      }
    );
    return () => unsub();
  }, [firebaseUser, isDemoMode]);

  // Listen to Live Firestore collections once profile is ready
  useEffect(() => {
    if (isDemoMode || !liveProfile) {
      setLiveClassrooms([]);
      setLiveLessons([]);
      setLiveAssignments([]);
      setLiveSubmissions([]);
      setLiveQuizzes([]);
      setLiveAttempts([]);
      setLiveNotifications([]);
      return;
    }
    const uid = liveProfile.userId;
    const role = liveProfile.role;
    const onErr = (err: Error) => setErrorMessage(err.message);

    const unsubs = [
      eduTrackRepository.observeClassrooms(uid, setLiveClassrooms, onErr),
      eduTrackRepository.observeLessons(uid, setLiveLessons, onErr),
      eduTrackRepository.observeAssignments(uid, setLiveAssignments, onErr),
      eduTrackRepository.observeSubmissionsByRole(uid, role, setLiveSubmissions, onErr),
      eduTrackRepository.observeQuizzes(uid, setLiveQuizzes, onErr),
      eduTrackRepository.observeQuizAttemptsByRole(uid, role, setLiveAttempts, onErr),
      eduTrackRepository.observeNotifications(uid, setLiveNotifications, onErr),
    ];

    return () => unsubs.forEach((u) => u());
  }, [isDemoMode, liveProfile]);

  const demoProfile: UserProfile = useMemo(() => {
    const base =
      demoRole === 'TEACHER'
        ? DEMO_TEACHER_PROFILE
        : demoRole === 'STUDENT'
          ? DEMO_STUDENT_PROFILE
          : DEMO_PARENT_PROFILE;
    return { ...base, ...(demoProfileOverrides[demoRole] ?? {}) };
  }, [demoRole, demoProfileOverrides]);

  const profile = isDemoMode ? demoProfile : liveProfile;

  const darkMode = profile?.darkModeEnabled ?? localDarkMode;
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('edutrack_dark', String(darkMode));
    } catch {
      // ignore storage failure
    }
  }, [darkMode]);

  const authState: AuthScreenState = useMemo(() => {
    if (isDemoMode) return 'READY';
    if (!authInitialized) return 'LOADING';
    if (!firebaseUser) return 'SIGNED_OUT';
    if (!profileLoaded) return 'LOADING';
    if (!liveProfile) return 'NEEDS_ONBOARDING';
    return 'READY';
  }, [isDemoMode, authInitialized, firebaseUser, profileLoaded, liveProfile]);

  const classrooms = isDemoMode ? demoClassrooms : liveClassrooms;
  const lessons = isDemoMode ? demoLessons : liveLessons;
  const assignments = isDemoMode ? demoAssignments : liveAssignments;
  const submissions = isDemoMode ? demoSubmissions : liveSubmissions;
  const quizzes = isDemoMode ? demoQuizzes : liveQuizzes;
  const quizAttempts = isDemoMode ? demoAttempts : liveAttempts;
  const notifications = useMemo(() => {
    if (isDemoMode) {
      return demoNotifications.filter((n) => n.recipientId === demoProfile.userId);
    }
    return liveNotifications;
  }, [isDemoMode, demoNotifications, demoProfile.userId, liveNotifications]);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Actions
  const loginWithGoogle = useCallback(async () => {
    clearMessages();
    setIsBusy(true);
    const res = await signInWithGoogle();
    setIsBusy(false);
    if (res.error) setErrorMessage(res.error);
  }, [clearMessages]);

  const enterDemoMode = useCallback(
    (role: UserRole) => {
      clearMessages();
      setDemoRole(role);
      setIsDemoMode(true);
      setActiveTab('dashboard');
    },
    [clearMessages]
  );

  const switchDemoRole = useCallback(
    (role: UserRole) => {
      if (!isDemoMode) return;
      clearMessages();
      setDemoRole(role);
      setActiveTab('dashboard');
    },
    [isDemoMode, clearMessages]
  );

  const exitAppSession = useCallback(async () => {
    clearMessages();
    if (isDemoMode) {
      setIsDemoMode(false);
      setActiveTab('dashboard');
      return;
    }
    await signOutFirebase();
    setActiveTab('dashboard');
  }, [isDemoMode, clearMessages]);

  const toggleDarkMode = useCallback(async () => {
    const next = !darkMode;
    setLocalDarkMode(next);
    if (isDemoMode) {
      setDemoProfileOverrides((prev) => ({
        ...prev,
        [demoRole]: { ...(prev[demoRole] ?? {}), darkModeEnabled: next },
      }));
      return;
    }
    if (liveProfile) {
      try {
        await eduTrackRepository.updateUserProfile({
          fullName: liveProfile.fullName,
          subject: liveProfile.subject,
          gradeLevel: liveProfile.gradeLevel,
          notificationsEnabled: liveProfile.notificationsEnabled,
          darkModeEnabled: next,
        });
      } catch (err) {
        setErrorMessage((err as Error).message);
      }
    }
  }, [darkMode, isDemoMode, demoRole, liveProfile]);

  const completeOnboarding = useCallback(
    async (params: {
      fullName: string;
      role: UserRole;
      teacherCode?: string;
      subject?: string;
      gradeLevel?: string;
      parentChildLinkCode?: string;
    }) => {
      clearMessages();
      setIsBusy(true);
      try {
        await eduTrackRepository.registerUserProfile(params);
        setActiveTab('dashboard');
        setActionMessage('Profil uğurla yaradıldı!');
      } catch (err) {
        setErrorMessage((err as Error).message);
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages]
  );

  const linkParentToStudent = useCallback(
    async (linkCode: string) => {
      clearMessages();
      if (isDemoMode) {
        setActionMessage('Demo rejimində şagird artıq əlaqələndirilib: Aysel Məmmədova');
        return;
      }
      setIsBusy(true);
      try {
        const studentName = await eduTrackRepository.linkParentToStudent(linkCode);
        setActionMessage(`${studentName} ilə əlaqə yaradıldı!`);
      } catch (err) {
        setErrorMessage((err as Error).message);
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode]
  );

  const updateProfile = useCallback(
    async (params: {
      fullName: string;
      subject?: string;
      gradeLevel?: string;
      notificationsEnabled: boolean;
      darkModeEnabled: boolean;
    }) => {
      clearMessages();
      if (isDemoMode) {
        setDemoProfileOverrides((prev) => ({
          ...prev,
          [demoRole]: {
            ...(prev[demoRole] ?? {}),
            fullName: params.fullName,
            subject: params.subject,
            gradeLevel: params.gradeLevel,
            notificationsEnabled: params.notificationsEnabled,
            darkModeEnabled: params.darkModeEnabled,
          },
        }));
        setActionMessage('Profil məlumatları yeniləndi (Demo).');
        return;
      }
      setIsBusy(true);
      try {
        await eduTrackRepository.updateUserProfile(params);
        setActionMessage('Profil məlumatları yeniləndi.');
      } catch (err) {
        setErrorMessage((err as Error).message);
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode, demoRole]
  );

  const createClassroom = useCallback(
    async (params: { name: string; gradeLevel: string; subject: string }) => {
      clearMessages();
      const teacherName = profile?.fullName || 'Müəllim';
      if (isDemoMode) {
        if (!params.name.trim() || !params.gradeLevel.trim() || !params.subject.trim()) {
          setErrorMessage('Sinif adı, səviyyə və fənn daxil edilməlidir.');
          return;
        }
        const newCls: Classroom = {
          id: makeId('demo_cls'),
          name: params.name.trim(),
          gradeLevel: params.gradeLevel.trim(),
          subject: params.subject.trim(),
          joinCode: 'ET' + Math.floor(1000 + Math.random() * 8999),
          teacherId: DEMO_TEACHER_PROFILE.userId,
          teacherName,
          lessonCount: 0,
          studentIds: [],
          parentIds: [],
          memberUids: [DEMO_TEACHER_PROFILE.userId],
          studentNames: {},
          assignmentIds: [],
          quizIds: [],
          lessonIds: [],
          createdAtMillis: Date.now(),
        };
        setDemoClassrooms((prev) => [newCls, ...prev]);
        setActionMessage(`${newCls.name} sinfi yaradıldı! Kod: ${newCls.joinCode}`);
        return;
      }
      setIsBusy(true);
      try {
        const cls = await eduTrackRepository.createClassroom({ ...params, teacherName });
        setActionMessage(`Sinif yaradıldı! Qoşulma kodu: ${cls.joinCode}`);
      } catch (err) {
        setErrorMessage((err as Error).message);
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode, profile]
  );

  const joinClassroomByCode = useCallback(
    async (joinCode: string) => {
      clearMessages();
      if (!profile) return;
      if (isDemoMode) {
        setActionMessage('Demo rejimində 8A (Biologiya) sinfinə qoşulmusunuz.');
        return;
      }
      setIsBusy(true);
      try {
        const label = await eduTrackRepository.joinClassroomByCode({
          joinCodeInput: joinCode,
          studentName: profile.fullName,
          studentLinkCode: profile.studentLinkCode,
        });
        setActionMessage(`${label} sinfinə qoşuldunuz!`);
      } catch (err) {
        setErrorMessage((err as Error).message);
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode, profile]
  );

  const addStudentByLinkCode = useCallback(
    async (classroom: Classroom, studentLinkCode: string) => {
      clearMessages();
      if (isDemoMode) {
        const fakeId = makeId('demo_stu');
        const fakeName = `Şagird (${studentLinkCode.toUpperCase()})`;
        setDemoClassrooms((prev) =>
          prev.map((c) =>
            c.id === classroom.id
              ? {
                  ...c,
                  studentIds: [...c.studentIds, fakeId],
                  memberUids: [...c.memberUids, fakeId],
                  studentNames: { ...c.studentNames, [fakeId]: fakeName },
                }
              : c
          )
        );
        setActionMessage(`${fakeName} sinfə əlavə edildi.`);
        return;
      }
      setIsBusy(true);
      try {
        const name = await eduTrackRepository.addStudentToClassroomByLinkCode(
          classroom,
          studentLinkCode
        );
        setActionMessage(`${name} sinfə əlavə edildi!`);
      } catch (err) {
        setErrorMessage((err as Error).message);
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode]
  );

  const logLesson = useCallback(
    async (params: { classroom: Classroom; title: string; topic: string; notes: string }) => {
      clearMessages();
      if (params.title.trim().length < 2 || params.topic.trim().length < 2) {
        setErrorMessage('Dərs başlığı və mövzu ən azı 2 simvol olmalıdır.');
        return;
      }
      if (isDemoMode) {
        const nextNum = params.classroom.lessonCount + 1;
        const lesson: Lesson = {
          id: makeId('demo_lsn'),
          classId: params.classroom.id,
          className: params.classroom.name,
          subject: params.classroom.subject,
          teacherId: params.classroom.teacherId,
          lessonNumber: nextNum,
          title: params.title.trim(),
          topic: params.topic.trim(),
          notes: params.notes.trim(),
          memberUids: params.classroom.memberUids,
          createdAtMillis: Date.now(),
        };
        setDemoLessons((prev) => [lesson, ...prev]);
        setDemoClassrooms((prev) =>
          prev.map((c) =>
            c.id === params.classroom.id
              ? { ...c, lessonCount: nextNum, lessonIds: [...c.lessonIds, lesson.id] }
              : c
          )
        );
        setActionMessage(
          nextNum % 5 === 0
            ? `${nextNum}-ci dərs qeyd edildi! 5 dərs tamamlandı — mövzu təkrarı testi aktivdir!`
            : `${nextNum}-ci dərs qeyd edildi.`
        );
        return;
      }
      setIsBusy(true);
      try {
        const lesson = await eduTrackRepository.logLesson(params);
        setActionMessage(
          lesson.lessonNumber % 5 === 0
            ? `${lesson.lessonNumber}-ci dərs qeyd edildi! Mövzu təkrarı testi aktivdir!`
            : `${lesson.lessonNumber}-ci dərs qeyd edildi.`
        );
      } catch (err) {
        setErrorMessage((err as Error).message);
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode]
  );

  const createAssignment = useCallback(
    async (params: {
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
    }): Promise<boolean> => {
      clearMessages();
      if (params.classrooms.length === 0) {
        setErrorMessage('Ən azı bir sinif seçilməlidir.');
        return false;
      }
      if (params.title.trim().length < 2 || params.description.trim().length < 2) {
        setErrorMessage('Tapşırıq adı və izahı doldurulmalıdır.');
        return false;
      }
      if (isDemoMode) {
        const created = params.classrooms.map<Assignment>((cls) => ({
          id: makeId('demo_asg'),
          title: params.title.trim(),
          subject: params.subject.trim() || cls.subject,
          classId: cls.id,
          className: cls.name,
          topic: params.topic.trim() || 'Ümumi mövzu',
          description: params.description.trim(),
          assignmentType: params.assignmentType,
          dueAtMillis: params.dueAtMillis,
          maxScore: params.maxScore,
          rubric: params.rubric.trim(),
          allowLateSubmission: params.allowLateSubmission,
          attachmentName: params.attachmentName,
          attachmentSummary: params.attachmentSummary,
          teacherId: DEMO_TEACHER_PROFILE.userId,
          teacherName: profile?.fullName || DEMO_TEACHER_PROFILE.fullName,
          memberUids: cls.memberUids,
          createdAtMillis: Date.now(),
        }));
        setDemoAssignments((prev) => [...created, ...prev]);
        setActionMessage(`Tapşırıq ${created.length} sinfə göndərildi!`);
        return true;
      }
      setIsBusy(true);
      try {
        const count = await eduTrackRepository.createAssignmentForClassrooms({
          ...params,
          teacherName: profile?.fullName || 'Müəllim',
        });
        setActionMessage(`Tapşırıq ${count} sinfə göndərildi!`);
        return true;
      } catch (err) {
        setErrorMessage((err as Error).message);
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode, profile]
  );

  const submitAssignment = useCallback(
    async (params: {
      assignment: Assignment;
      textAnswer: string;
      attachmentName?: string;
      attachmentMimeType?: string;
      attachmentSizeBytes?: number;
      attachmentPreview?: string;
      existingSubmission?: Submission;
    }): Promise<boolean> => {
      clearMessages();
      if (!profile) return false;
      if (!params.textAnswer.trim() && !params.attachmentName?.trim()) {
        setErrorMessage('Cavab mətni yazın və ya fayl əlavə edin.');
        return false;
      }
      if (isDemoMode) {
        const now = Date.now();
        const isLate = now > params.assignment.dueAtMillis;
        if (isLate && !params.assignment.allowLateSubmission) {
          setErrorMessage('Bu tapşırığın təhvil müddəti bitib və gecikmiş təqdimata icazə verilmir.');
          return false;
        }
        const subId = params.existingSubmission?.id || `${params.assignment.id}_${profile.userId}`;
        const newSub: Submission = {
          id: subId,
          assignmentId: params.assignment.id,
          assignmentTitle: params.assignment.title,
          subject: params.assignment.subject,
          classId: params.assignment.classId,
          className: params.assignment.className,
          teacherId: params.assignment.teacherId,
          studentId: profile.userId,
          studentName: profile.fullName,
          parentIds: [DEMO_PARENT_PROFILE.userId],
          textAnswer: params.textAnswer.trim(),
          attachmentName: params.attachmentName ?? params.existingSubmission?.attachmentName,
          attachmentMimeType: params.attachmentMimeType ?? params.existingSubmission?.attachmentMimeType,
          attachmentSizeBytes:
            params.attachmentSizeBytes ?? params.existingSubmission?.attachmentSizeBytes,
          attachmentPreview: params.attachmentPreview ?? params.existingSubmission?.attachmentPreview,
          status: params.existingSubmission ? 'RESUBMITTED' : 'SUBMITTED',
          late: isLate,
          maxScore: params.assignment.maxScore,
          revisionHistory: [
            ...(params.existingSubmission?.revisionHistory ?? []),
            params.existingSubmission
              ? `Yenidən təqdim edildi (${isLate ? 'gecikmiş' : 'vaxtında'})`
              : `Təqdim edildi (${isLate ? 'gecikmiş' : 'vaxtında'})`,
          ],
          submittedAtMillis: now,
        };
        setDemoSubmissions((prev) => [newSub, ...prev.filter((s) => s.id !== subId)]);
        setActionMessage('Tapşırıq uğurla təqdim edildi!');
        return true;
      }
      setIsBusy(true);
      try {
        await eduTrackRepository.submitAssignment({
          ...params,
          studentName: profile.fullName,
          studentLinkCode: profile.studentLinkCode,
        });
        setActionMessage('Tapşırıq uğurla təqdim edildi!');
        return true;
      } catch (err) {
        setErrorMessage((err as Error).message);
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode, profile]
  );

  const gradeSubmission = useCallback(
    async (params: {
      submission: Submission;
      score?: number;
      feedback: string;
      returnForRevision: boolean;
    }): Promise<boolean> => {
      clearMessages();
      if (!params.returnForRevision) {
        if (
          typeof params.score !== 'number' ||
          Number.isNaN(params.score) ||
          params.score < 0 ||
          params.score > params.submission.maxScore
        ) {
          setErrorMessage(`Bal 0 ilə ${params.submission.maxScore} arasında olmalıdır.`);
          return false;
        }
      }
      if (isDemoMode) {
        const entry = params.returnForRevision
          ? `Yenidən işlənməyə qaytarıldı: ${params.feedback.trim().slice(0, 80)}`
          : `Qiymət: ${params.score}/${params.submission.maxScore} | Rəy: ${params.feedback.trim().slice(0, 80)}`;
        setDemoSubmissions((prev) =>
          prev.map((s) =>
            s.id === params.submission.id
              ? {
                  ...s,
                  status: params.returnForRevision ? 'RETURNED' : 'GRADED',
                  score: params.score ?? s.score,
                  feedback: params.feedback.trim(),
                  gradedAtMillis: Date.now(),
                  revisionHistory: [...s.revisionHistory, entry],
                }
              : s
          )
        );
        setActionMessage(
          params.returnForRevision
            ? 'Tapşırıq düzəliş üçün qaytarıldı.'
            : 'Qiymət və rəy qeydə alındı!'
        );
        return true;
      }
      setIsBusy(true);
      try {
        await eduTrackRepository.gradeSubmission(params);
        setActionMessage(
          params.returnForRevision
            ? 'Tapşırıq düzəliş üçün qaytarıldı.'
            : 'Qiymət və rəy qeydə alındı!'
        );
        return true;
      } catch (err) {
        setErrorMessage((err as Error).message);
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode]
  );

  const createQuiz = useCallback(
    async (params: {
      classroom: Classroom;
      title: string;
      lessonRange: string;
      timeLimitMinutes: number;
      startAtMillis: number;
      endAtMillis: number;
      showResultsMode: ShowResultsMode;
      questionsWithKeys: Array<{ question: QuizQuestion; key: QuizAnswerKeyItem }>;
    }): Promise<boolean> => {
      clearMessages();
      if (params.title.trim().length < 2) {
        setErrorMessage('Testin adı daxil edilməlidir.');
        return false;
      }
      if (params.questionsWithKeys.length === 0) {
        setErrorMessage('Ən azı 1 sual əlavə edilməlidir.');
        return false;
      }
      if (isDemoMode) {
        const qId = makeId('demo_qz');
        const maxScore = params.questionsWithKeys.reduce((acc, q) => acc + q.question.points, 0);
        const newQuiz: Quiz = {
          id: qId,
          title: params.title.trim(),
          subject: params.classroom.subject,
          classId: params.classroom.id,
          className: params.classroom.name,
          teacherId: DEMO_TEACHER_PROFILE.userId,
          teacherName: profile?.fullName || DEMO_TEACHER_PROFILE.fullName,
          lessonRange: params.lessonRange.trim() || '1-5',
          timeLimitMinutes: params.timeLimitMinutes,
          maxScore,
          startAtMillis: params.startAtMillis,
          endAtMillis: params.endAtMillis,
          showResultsMode: params.showResultsMode,
          published: true,
          questions: params.questionsWithKeys.map((q) => q.question),
          memberUids: params.classroom.memberUids,
          allowedRetryStudentIds: [],
        };
        setDemoQuizzes((prev) => [newQuiz, ...prev]);
        setDemoQuizKeys((prev) => ({
          ...prev,
          [qId]: {
            id: qId,
            quizId: qId,
            teacherId: DEMO_TEACHER_PROFILE.userId,
            answers: params.questionsWithKeys.map((q) => q.key),
          },
        }));
        setActionMessage('Mövzu təkrarı testi dərc edildi!');
        return true;
      }
      setIsBusy(true);
      try {
        await eduTrackRepository.createQuizWithKeys({
          ...params,
          teacherName: profile?.fullName || 'Müəllim',
        });
        setActionMessage('Mövzu təkrarı testi dərc edildi!');
        return true;
      } catch (err) {
        setErrorMessage((err as Error).message);
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode, profile]
  );

  const submitQuiz = useCallback(
    async (params: {
      quiz: Quiz;
      draftAnswers: Record<string, StudentAnswerItem>;
      startedAtMillis: number;
      existingAttempt?: QuizAttempt;
    }): Promise<QuizAttempt | null> => {
      clearMessages();
      if (!profile) return null;

      if (isDemoMode) {
        const keyMap = new Map<string, QuizAnswerKeyItem>();
        (demoQuizKeys[params.quiz.id]?.answers ?? []).forEach((k) => keyMap.set(k.questionId, k));
        let autoScore = 0;
        let hasOpen = false;
        const topicEarned: Record<string, number> = {};
        const topicPossible: Record<string, number> = {};

        const graded: StudentAnswerItem[] = params.quiz.questions.map((q) => {
          const ans = params.draftAnswers[q.id];
          const key = keyMap.get(q.id);
          const topicName = q.topic || params.quiz.subject;
          topicPossible[topicName] = (topicPossible[topicName] ?? 0) + q.points;
          let isCorrect = false;
          let earned = 0;
          const selectedIndices = ans?.selectedIndices ?? [];
          const textAnswer = (ans?.textAnswer ?? '').trim();
          const matchingAnswers = ans?.matchingAnswers ?? {};

          if (q.type === 'SINGLE_CHOICE' || q.type === 'TRUE_FALSE') {
            isCorrect = selectedIndices[0] === key?.correctIndices?.[0];
            earned = isCorrect ? q.points : 0;
          } else if (q.type === 'MULTI_CHOICE') {
            const exp = new Set(key?.correctIndices ?? []);
            const act = new Set(selectedIndices);
            isCorrect = exp.size > 0 && exp.size === act.size && [...exp].every((v) => act.has(v));
            earned = isCorrect ? q.points : 0;
          } else if (q.type === 'FILL_BLANK') {
            isCorrect =
              Boolean(key?.correctText) &&
              textAnswer.toLowerCase() === key!.correctText.trim().toLowerCase();
            earned = isCorrect ? q.points : 0;
          } else if (q.type === 'MATCHING') {
            const entries = Object.entries(key?.matchingPairs ?? {});
            isCorrect =
              entries.length > 0 &&
              entries.every(([l, r]) => (matchingAnswers[l] ?? '').trim() === r.trim());
            earned = isCorrect ? q.points : 0;
          } else if (q.type === 'OPEN_ENDED') {
            hasOpen = true;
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

        const topicScores: Record<string, number> = {};
        Object.entries(topicPossible).forEach(([t, maxP]) => {
          topicScores[t] = maxP <= 0 ? 0 : Math.round(((topicEarned[t] ?? 0) * 100) / maxP);
        });
        const pct = params.quiz.maxScore > 0 ? Math.round((autoScore * 100) / params.quiz.maxScore) : 0;
        const attempt: QuizAttempt = {
          id: `${params.quiz.id}_${profile.userId}`,
          quizId: params.quiz.id,
          quizTitle: params.quiz.title,
          subject: params.quiz.subject,
          classId: params.quiz.classId,
          className: params.quiz.className,
          teacherId: params.quiz.teacherId,
          studentId: profile.userId,
          studentName: profile.fullName,
          parentIds: [DEMO_PARENT_PROFILE.userId],
          answers: graded,
          topicScores,
          autoScore,
          openScore: 0,
          totalScore: autoScore,
          maxScore: params.quiz.maxScore,
          percentage: pct,
          status: hasOpen ? 'PENDING_OPEN_GRADE' : 'AUTO_GRADED',
          attemptNumber: (params.existingAttempt?.attemptNumber ?? 0) + 1,
          startedAtMillis: params.startedAtMillis,
          submittedAtMillis: Date.now(),
        };
        setDemoAttempts((prev) => [attempt, ...prev.filter((a) => a.id !== attempt.id)]);
        setDemoQuizzes((prev) =>
          prev.map((q) =>
            q.id === params.quiz.id
              ? { ...q, allowedRetryStudentIds: q.allowedRetryStudentIds.filter((id) => id !== profile.userId) }
              : q
          )
        );
        setActionMessage(`Test avtomatik yoxlanıldı: ${autoScore}/${params.quiz.maxScore} (${pct}%)`);
        return attempt;
      }

      setIsBusy(true);
      try {
        const attempt = await eduTrackRepository.submitAndAutoGradeQuiz({
          ...params,
          studentName: profile.fullName,
          studentLinkCode: profile.studentLinkCode,
        });
        setActionMessage(
          `Test göndərildi! Nəticə: ${attempt.totalScore}/${attempt.maxScore} (${attempt.percentage}%)`
        );
        return attempt;
      } catch (err) {
        setErrorMessage((err as Error).message);
        return null;
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode, profile, demoQuizKeys]
  );

  const loadQuizKeyIfAvailable = useCallback(
    async (quizId: string): Promise<QuizKey | null> => {
      if (isDemoMode) return demoQuizKeys[quizId] ?? null;
      return eduTrackRepository.getQuizKeyForDisplay(quizId);
    },
    [isDemoMode, demoQuizKeys]
  );

  const grantQuizRetry = useCallback(
    async (quizId: string, studentId: string) => {
      clearMessages();
      if (isDemoMode) {
        setDemoQuizzes((prev) =>
          prev.map((q) =>
            q.id === quizId
              ? {
                  ...q,
                  allowedRetryStudentIds: Array.from(new Set([...q.allowedRetryStudentIds, studentId])),
                }
              : q
          )
        );
        setActionMessage('Şagirdə yenidən test icazəsi verildi.');
        return;
      }
      setIsBusy(true);
      try {
        await eduTrackRepository.grantQuizRetry(quizId, studentId);
        setActionMessage('Şagirdə yenidən testə giriş icazəsi verildi.');
      } catch (err) {
        setErrorMessage((err as Error).message);
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode]
  );

  const gradeOpenQuizAttempt = useCallback(
    async (attempt: QuizAttempt, openScore: number): Promise<boolean> => {
      clearMessages();
      const maxOpen = Math.max(0, attempt.maxScore - attempt.autoScore);
      if (openScore < 0 || openScore > maxOpen) {
        setErrorMessage(`Açıq sual balı 0 ilə ${maxOpen} arasında olmalıdır.`);
        return false;
      }
      if (isDemoMode) {
        const total = attempt.autoScore + Math.round(openScore);
        const pct = attempt.maxScore > 0 ? Math.round((total * 100) / attempt.maxScore) : 0;
        setDemoAttempts((prev) =>
          prev.map((a) =>
            a.id === attempt.id
              ? { ...a, openScore: Math.round(openScore), totalScore: total, percentage: pct, status: 'FULLY_GRADED' }
              : a
          )
        );
        setActionMessage('Açıq sual balı qeydə alındı.');
        return true;
      }
      setIsBusy(true);
      try {
        await eduTrackRepository.gradeOpenQuizAttempt(attempt, openScore);
        setActionMessage('Açıq sual balı qeydə alındı.');
        return true;
      } catch (err) {
        setErrorMessage((err as Error).message);
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode]
  );

  const markNotificationRead = useCallback(
    async (notificationId: string) => {
      if (isDemoMode) {
        setDemoNotifications((prev) =>
          prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
        );
        return;
      }
      try {
        await eduTrackRepository.markNotificationRead(notificationId);
      } catch {
        // ignore
      }
    },
    [isDemoMode]
  );

  const markAllNotificationsRead = useCallback(async () => {
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    if (isDemoMode) {
      setDemoNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      return;
    }
    await Promise.all(unread.map((n) => eduTrackRepository.markNotificationRead(n.id).catch(() => undefined)));
  }, [notifications, isDemoMode]);

  const value: EduTrackContextValue = {
    authState,
    firebaseUser,
    profile,
    isDemoMode,
    isBusy,
    darkMode,
    activeTab,
    setActiveTab,
    actionMessage,
    errorMessage,
    clearMessages,
    classrooms,
    lessons,
    assignments,
    submissions,
    quizzes,
    quizAttempts,
    notifications,
    unreadNotificationsCount,
    loginWithGoogle,
    enterDemoMode,
    switchDemoRole,
    exitAppSession,
    toggleDarkMode,
    completeOnboarding,
    linkParentToStudent,
    updateProfile,
    createClassroom,
    joinClassroomByCode,
    addStudentByLinkCode,
    logLesson,
    createAssignment,
    submitAssignment,
    gradeSubmission,
    createQuiz,
    submitQuiz,
    loadQuizKeyIfAvailable,
    grantQuizRetry,
    gradeOpenQuizAttempt,
    markNotificationRead,
    markAllNotificationsRead,
  };

  return <EduTrackContext.Provider value={value}>{children}</EduTrackContext.Provider>;
};

export function useEduTrack(): EduTrackContextValue {
  const ctx = useContext(EduTrackContext);
  if (!ctx) throw new Error('useEduTrack must be used inside EduTrackProvider');
  return ctx;
}
