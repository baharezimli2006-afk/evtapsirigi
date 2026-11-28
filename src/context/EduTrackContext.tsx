import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  DEMO_PARENT_PROFILE,
  DEMO_STUDENT_PROFILE,
  DEMO_TEACHER_PROFILE,
  INITIAL_DEMO_ASSIGNMENTS,
  INITIAL_DEMO_ATTEMPTS,
  INITIAL_DEMO_CLASSROOMS,
  INITIAL_DEMO_JOIN_REQUESTS,
  INITIAL_DEMO_LESSONS,
  INITIAL_DEMO_NOTIFICATIONS,
  INITIAL_DEMO_QUIZZES,
  INITIAL_DEMO_QUIZ_KEYS,
  INITIAL_DEMO_SUBMISSIONS,
} from '../data/demoData';
import {
  consumeOAuthCallbackFromUrl,
  isMultiRoleExceptionEmail,
  isSupabaseConfigured,
  isTeacherEduEmail,
  signInWithGoogleOAuth,
  signOutSupabase,
  supabase,
} from '../lib/supabase';
import { supabaseRepository } from '../lib/supabaseRepository';
import {
  CLASS_CODE_REGEX,
  generate5CharClassCode,
  type AppNavTab,
  type Assignment,
  type AssignmentType,
  type Classroom,
  type ClassroomJoinRequest,
  type Lesson,
  type NotificationItem,
  type Quiz,
  type QuizAnswerKeyItem,
  type QuizAttempt,
  type QuizKey,
  type QuizQuestion,
  type ShowResultsMode,
  type StudentAnswerItem,
  type Submission,
  type UserProfile,
  type UserRole,
} from '../types/models';

export type AuthScreenState = 'LOADING' | 'SIGNED_OUT' | 'NEEDS_ONBOARDING' | 'READY';
export type AuthIntentMode = 'REGISTER' | 'LOGIN';

interface PendingAuthIntent {
  mode: AuthIntentMode;
  role?: UserRole;
  ts: number;
}

const AUTH_INTENT_STORAGE_KEY = 'edutrack_auth_intent';

function roleToAzLabel(role: UserRole): string {
  if (role === 'TEACHER') return 'Müəllim';
  if (role === 'PARENT') return 'Valideyn';
  return 'Şagird';
}

function savePendingAuthIntent(intent: PendingAuthIntent): void {
  try {
    localStorage.setItem(AUTH_INTENT_STORAGE_KEY, JSON.stringify(intent));
  } catch {
    // ignore
  }
}

function readPendingAuthIntent(): PendingAuthIntent | null {
  try {
    const raw = localStorage.getItem(AUTH_INTENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingAuthIntent>;
    if (!parsed.ts || Date.now() - parsed.ts > 20 * 60 * 1000) {
      localStorage.removeItem(AUTH_INTENT_STORAGE_KEY);
      return null;
    }
    if (parsed.mode !== 'REGISTER' && parsed.mode !== 'LOGIN') return null;
    return {
      mode: parsed.mode,
      role:
        parsed.role === 'TEACHER' || parsed.role === 'STUDENT' || parsed.role === 'PARENT'
          ? parsed.role
          : undefined,
      ts: parsed.ts,
    };
  } catch {
    return null;
  }
}

function clearPendingAuthIntent(): void {
  try {
    localStorage.removeItem(AUTH_INTENT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

interface EduTrackContextValue {
  authState: AuthScreenState;
  authUser: User | null;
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
  classroomJoinRequests: ClassroomJoinRequest[];
  lessons: Lesson[];
  assignments: Assignment[];
  submissions: Submission[];
  quizzes: Quiz[];
  quizAttempts: QuizAttempt[];
  notifications: NotificationItem[];
  unreadNotificationsCount: number;

  // Auth & Demo actions
  preferredOnboardingRole: UserRole;
  setPreferredOnboardingRole: (role: UserRole) => void;
  hasPreselectedRegistrationRole: boolean;
  loginWithGoogle: (intendedRole?: UserRole, mode?: AuthIntentMode) => Promise<void>;
  enterDemoMode: (role: UserRole) => void;
  switchDemoRole: (role: UserRole) => void;
  canSwitchLiveRoles: boolean;
  switchExceptionRole: (role: UserRole) => Promise<void>;
  exitAppSession: () => Promise<void>;
  toggleDarkMode: () => Promise<void>;

  // Profile & Linking
  completeOnboarding: (params: {
    fullName: string;
    role: UserRole;
    teacherCode?: string;
    subject?: string;
    gradeLevel?: string;
    studentJoinClassCode?: string;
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
  createClassroom: (params: {
    name: string;
    gradeLevel: string;
    subject: string;
    joinCode?: string;
  }) => Promise<boolean>;
  joinClassroomByCode: (joinCode: string) => Promise<void>;
  respondToJoinRequest: (requestId: string, approve: boolean) => Promise<void>;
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

const TAB_TO_PATH: Record<AppNavTab, string> = {
  dashboard: '/',
  classes: '/sinifler',
  grading: '/yoxlama',
  assignments: '/tapsiriqlar',
  quizzes: '/testler',
  analytics: '/analitika',
  calendar: '/teqvim',
  notifications: '/bildirisler',
  profile: '/profil',
};

function pathToTab(pathname: string): AppNavTab {
  const clean = pathname.replace(/\/+$/, '') || '/';
  switch (clean) {
    case '/sinifler':
      return 'classes';
    case '/yoxlama':
      return 'grading';
    case '/tapsiriqlar':
      return 'assignments';
    case '/testler':
      return 'quizzes';
    case '/analitika':
      return 'analytics';
    case '/teqvim':
      return 'calendar';
    case '/bildirisler':
      return 'notifications';
    case '/profil':
      return 'profile';
    default:
      return 'dashboard';
  }
}

function isTabAllowedForRole(tab: AppNavTab, role: UserRole): boolean {
  if (tab === 'dashboard' || tab === 'calendar' || tab === 'notifications' || tab === 'profile') {
    return true;
  }
  if (role === 'TEACHER') return tab === 'classes' || tab === 'grading';
  if (role === 'STUDENT') return tab === 'assignments' || tab === 'quizzes' || tab === 'analytics';
  return false;
}

export const EduTrackProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authInitialized, setAuthInitialized] = useState(!isSupabaseConfigured);
  const [liveProfile, setLiveProfile] = useState<UserProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);

  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoRole, setDemoRole] = useState<UserRole>('TEACHER');
  const [demoProfileOverrides, setDemoProfileOverrides] = useState<
    Partial<Record<UserRole, Partial<UserProfile>>>
  >({});

  const [demoClassrooms, setDemoClassrooms] = useState<Classroom[]>(INITIAL_DEMO_CLASSROOMS);
  const [demoJoinRequests, setDemoJoinRequests] = useState<ClassroomJoinRequest[]>(
    INITIAL_DEMO_JOIN_REQUESTS
  );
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
  const [liveJoinRequests, setLiveJoinRequests] = useState<ClassroomJoinRequest[]>([]);
  const [liveLessons, setLiveLessons] = useState<Lesson[]>([]);
  const [liveAssignments, setLiveAssignments] = useState<Assignment[]>([]);
  const [liveSubmissions, setLiveSubmissions] = useState<Submission[]>([]);
  const [liveQuizzes, setLiveQuizzes] = useState<Quiz[]>([]);
  const [liveAttempts, setLiveAttempts] = useState<QuizAttempt[]>([]);
  const [liveNotifications, setLiveNotifications] = useState<NotificationItem[]>([]);

  const [isBusy, setIsBusy] = useState(false);
  const [hasPreselectedRegistrationRole, setHasPreselectedRegistrationRole] = useState<boolean>(() => {
    const intent = readPendingAuthIntent();
    return Boolean(intent?.mode === 'REGISTER' && intent.role);
  });
  const [preferredOnboardingRole, setPreferredOnboardingRoleState] = useState<UserRole>(() => {
    const intent = readPendingAuthIntent();
    if (intent?.role) return intent.role;
    try {
      const saved = sessionStorage.getItem('edutrack_pending_role');
      if (saved === 'TEACHER' || saved === 'STUDENT' || saved === 'PARENT') return saved;
    } catch {
      // ignore
    }
    return 'STUDENT';
  });

  const setPreferredOnboardingRole = useCallback((role: UserRole) => {
    setPreferredOnboardingRoleState(role);
    try {
      sessionStorage.setItem('edutrack_pending_role', role);
    } catch {
      // ignore
    }
  }, []);

  const [activeTab, setActiveTabState] = useState<AppNavTab>(() => {
    if (typeof window === 'undefined') return 'dashboard';
    return pathToTab(window.location.pathname);
  });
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

  useEffect(() => {
    if (!actionMessage) return;
    const t = window.setTimeout(() => setActionMessage(null), 4000);
    return () => window.clearTimeout(t);
  }, [actionMessage]);

  // 1. Initialize Supabase Auth & consume Google OAuth callback
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthInitialized(true);
      return;
    }

    let mounted = true;

    const init = async () => {
      const cb = await consumeOAuthCallbackFromUrl();
      if (!mounted) return;
      if (cb.error) {
        setErrorMessage(cb.error);
      }

      const { data } = await supabase!.auth.getSession();
      if (!mounted) return;
      const sessionUser = cb.user ?? data.session?.user ?? null;
      setAuthUser(sessionUser);
      setAuthInitialized(true);
    };

    init();

    const { data: authSub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const user = session?.user ?? null;
      setAuthUser(user);
      setAuthInitialized(true);
      if (!user) {
        setLiveProfile(null);
        setProfileLoaded(false);
      }
    });

    return () => {
      mounted = false;
      authSub.subscription.unsubscribe();
    };
  }, []);

  // 2. Auto-fetch or create User Profile on login + enforce 1 role per email
  useEffect(() => {
    if (isDemoMode || !authUser) return;
    let active = true;
    setProfileLoaded(false);

    supabaseRepository
      .ensureAndFetchUserProfile(authUser)
      .then(async (prof) => {
        if (!active) return;
        const intent = readPendingAuthIntent();

        if (prof.roleSelected) {
          clearPendingAuthIntent();
          if (intent?.mode === 'REGISTER' && intent.role && intent.role !== prof.role) {
            if (isMultiRoleExceptionEmail(prof.email || authUser.email)) {
              const switched = await supabaseRepository.switchExceptionRole(intent.role);
              if (!active) return;
              prof = switched;
              setActionMessage(
                `İstisna hesab (${prof.email}) ilə ${roleToAzLabel(intent.role)} roluna keçid edildi.`
              );
            } else {
              await signOutSupabase();
              if (!active) return;
              setAuthUser(null);
              setLiveProfile(null);
              setProfileLoaded(true);
              setErrorMessage(
                `Bu Google hesabı (${prof.email}) artıq ${roleToAzLabel(prof.role)} kimi qeydiyyatdan keçib. Eyni e-poçtla ${roleToAzLabel(intent.role)} kimi qeydiyyatdan keçmək mümkün deyil. Öz kabinetinizə girmək üçün «Mövcud Hesabla Giriş» bölməsindən daxil olun.`
              );
              return;
            }
          } else if (intent?.mode === 'REGISTER' && intent.role === prof.role) {
            setActionMessage(
              `Bu hesab artıq ${roleToAzLabel(prof.role)} kimi qeydiyyatdan keçib — mövcud kabinetiniz açıldı.`
            );
          }
        } else if (intent?.mode === 'REGISTER' && intent.role) {
          if (intent.role === 'TEACHER' && !isTeacherEduEmail(authUser.email || prof.email)) {
            clearPendingAuthIntent();
            await signOutSupabase();
            if (!active) return;
            setAuthUser(null);
            setLiveProfile(null);
            setProfileLoaded(true);
            setPreferredOnboardingRole('STUDENT');
            setHasPreselectedRegistrationRole(false);
            setErrorMessage(
              `Müəllim kimi yalnız .edu və ya .edu.az ilə bitən təhsil e-poçtları qeydiyyatdan keçə bilər (məs: ad@code.edu.az). Sizin hesabınız (${authUser.email || prof.email}) müəllim qeydiyyatı üçün uyğun deyil.`
            );
            return;
          }
          setPreferredOnboardingRole(intent.role);
          setHasPreselectedRegistrationRole(true);
        } else {
          setHasPreselectedRegistrationRole(false);
        }

        setLiveProfile(prof);
        setLocalDarkMode(prof.darkModeEnabled);
        setProfileLoaded(true);
      })
      .catch((err: Error) => {
        if (!active) return;
        setErrorMessage(err.message);
        setProfileLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [authUser, isDemoMode, setPreferredOnboardingRole]);

  const refreshLiveData = useCallback(async () => {
    if (isDemoMode || !authUser) return;
    try {
      const dataset = await supabaseRepository.fetchAllLiveData(authUser.id);
      setLiveClassrooms(dataset.classrooms);
      setLiveJoinRequests(dataset.classroomJoinRequests);
      setLiveLessons(dataset.lessons);
      setLiveAssignments(dataset.assignments);
      setLiveSubmissions(dataset.submissions);
      setLiveQuizzes(dataset.quizzes);
      setLiveAttempts(dataset.quizAttempts);
      setLiveNotifications(dataset.notifications);
    } catch (err) {
      setErrorMessage((err as Error).message);
    }
  }, [isDemoMode, authUser]);

  // 3. Load live data & subscribe to Supabase Realtime once profile is ready
  useEffect(() => {
    if (isDemoMode || !liveProfile || !liveProfile.roleSelected || !authUser) {
      setLiveClassrooms([]);
      setLiveJoinRequests([]);
      setLiveLessons([]);
      setLiveAssignments([]);
      setLiveSubmissions([]);
      setLiveQuizzes([]);
      setLiveAttempts([]);
      setLiveNotifications([]);
      return;
    }

    refreshLiveData();
    const unsubRealtime = supabaseRepository.subscribeToRealtime(authUser.id, () => {
      refreshLiveData();
    });
    const onFocus = () => refreshLiveData();
    window.addEventListener('focus', onFocus);

    return () => {
      unsubRealtime();
      window.removeEventListener('focus', onFocus);
    };
  }, [isDemoMode, liveProfile, authUser, refreshLiveData]);

  const demoProfile: UserProfile = useMemo(() => {
    const base =
      demoRole === 'TEACHER'
        ? DEMO_TEACHER_PROFILE
        : demoRole === 'STUDENT'
          ? DEMO_STUDENT_PROFILE
          : DEMO_PARENT_PROFILE;
    return { ...base, roleSelected: true, ...(demoProfileOverrides[demoRole] ?? {}) };
  }, [demoRole, demoProfileOverrides]);

  const enrichedLiveProfile = useMemo<UserProfile | null>(() => {
    if (!liveProfile) return null;
    const avatar =
      liveProfile.photoUrl ||
      (authUser?.user_metadata?.avatar_url as string | undefined) ||
      (authUser?.user_metadata?.picture as string | undefined) ||
      undefined;
    const authCreatedMs = authUser?.created_at ? Date.parse(authUser.created_at) : undefined;
    return {
      ...liveProfile,
      photoUrl: avatar,
      createdAtMillis:
        liveProfile.createdAtMillis ??
        (authCreatedMs && !Number.isNaN(authCreatedMs) ? authCreatedMs : undefined),
    };
  }, [liveProfile, authUser]);

  const profile = isDemoMode ? demoProfile : enrichedLiveProfile;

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
    if (!authUser) return 'SIGNED_OUT';
    if (!profileLoaded) return 'LOADING';
    if (!liveProfile || !liveProfile.roleSelected) return 'NEEDS_ONBOARDING';
    return 'READY';
  }, [isDemoMode, authInitialized, authUser, profileLoaded, liveProfile]);

  const setActiveTab = useCallback(
    (tab: AppNavTab) => {
      const targetTab =
        profile && !isTabAllowedForRole(tab, profile.role) ? 'dashboard' : tab;
      setActiveTabState(targetTab);
      if (typeof window !== 'undefined') {
        const nextPath = TAB_TO_PATH[targetTab] || '/';
        if (window.location.pathname !== nextPath) {
          window.history.pushState(null, '', nextPath);
        }
      }
    },
    [profile]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      const candidate = pathToTab(window.location.pathname);
      if (profile && !isTabAllowedForRole(candidate, profile.role)) {
        setActiveTabState('dashboard');
      } else {
        setActiveTabState(candidate);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [profile]);

  useEffect(() => {
    if (authState === 'READY' && profile && !isTabAllowedForRole(activeTab, profile.role)) {
      setActiveTabState('dashboard');
      if (typeof window !== 'undefined' && window.location.pathname !== '/') {
        window.history.replaceState(null, '', '/');
      }
    }
  }, [authState, profile, activeTab]);

  const classrooms = isDemoMode ? demoClassrooms : liveClassrooms;
  const classroomJoinRequests = isDemoMode ? demoJoinRequests : liveJoinRequests;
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
  const loginWithGoogle = useCallback(
    async (intendedRole?: UserRole, mode: AuthIntentMode = 'REGISTER') => {
      clearMessages();
      if (mode === 'REGISTER' && intendedRole) {
        setPreferredOnboardingRole(intendedRole);
        setHasPreselectedRegistrationRole(true);
        savePendingAuthIntent({ mode: 'REGISTER', role: intendedRole, ts: Date.now() });
      } else {
        setHasPreselectedRegistrationRole(false);
        savePendingAuthIntent({ mode: 'LOGIN', ts: Date.now() });
      }
      setIsBusy(true);
      const res = await signInWithGoogleOAuth();
      setIsBusy(false);
      if (res.error) setErrorMessage(res.error);
    },
    [clearMessages, setPreferredOnboardingRole]
  );

  const enterDemoMode = useCallback(
    (role: UserRole) => {
      clearMessages();
      setDemoRole(role);
      setIsDemoMode(true);
      setActiveTabState('dashboard');
    },
    [clearMessages]
  );

  const switchDemoRole = useCallback(
    (role: UserRole) => {
      if (!isDemoMode) return;
      clearMessages();
      setDemoRole(role);
      setActiveTabState('dashboard');
    },
    [isDemoMode, clearMessages]
  );

  const canSwitchLiveRoles = useMemo(
    () =>
      !isDemoMode &&
      Boolean(liveProfile?.roleSelected) &&
      isMultiRoleExceptionEmail(liveProfile?.email || authUser?.email),
    [isDemoMode, liveProfile?.roleSelected, liveProfile?.email, authUser?.email]
  );

  const switchExceptionRole = useCallback(
    async (role: UserRole) => {
      if (isDemoMode || !authUser) return;
      const email = liveProfile?.email || authUser.email;
      if (!isMultiRoleExceptionEmail(email)) return;
      if (liveProfile?.role === role) {
        setActiveTabState('dashboard');
        return;
      }
      clearMessages();
      setIsBusy(true);
      try {
        const updated = await supabaseRepository.switchExceptionRole(role);
        setLiveProfile(updated);
        await refreshLiveData();
        setActiveTabState('dashboard');
        if (typeof window !== 'undefined' && window.location.pathname !== '/') {
          window.history.replaceState(null, '', '/');
        }
        setActionMessage(`${roleToAzLabel(role)} roluna keçid edildi!`);
      } catch (err) {
        setErrorMessage((err as Error).message);
      } finally {
        setIsBusy(false);
      }
    },
    [isDemoMode, authUser, liveProfile?.email, liveProfile?.role, clearMessages, refreshLiveData]
  );

  const exitAppSession = useCallback(async () => {
    clearMessages();
    if (isDemoMode) {
      setIsDemoMode(false);
      setActiveTabState('dashboard');
      if (typeof window !== 'undefined' && window.location.pathname !== '/') {
        window.history.replaceState(null, '', '/');
      }
      return;
    }
    await signOutSupabase();
    clearPendingAuthIntent();
    setHasPreselectedRegistrationRole(false);
    setLiveProfile(null);
    setActiveTabState('dashboard');
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.replaceState(null, '', '/');
    }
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
        const updated = await supabaseRepository.updateUserProfile({
          fullName: liveProfile.fullName,
          subject: liveProfile.subject,
          gradeLevel: liveProfile.gradeLevel,
          notificationsEnabled: liveProfile.notificationsEnabled,
          darkModeEnabled: next,
        });
        setLiveProfile(updated);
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
      studentJoinClassCode?: string;
      parentChildLinkCode?: string;
    }) => {
      clearMessages();
      if (params.role === 'TEACHER' && !isTeacherEduEmail(authUser?.email || liveProfile?.email)) {
        setErrorMessage(
          `Müəllim qeydiyyatı yalnız .edu və ya .edu.az ilə bitən təhsil e-poçtları üçün açıqdır.`
        );
        return;
      }
      setIsBusy(true);
      try {
        const updatedProfile = await supabaseRepository.completeRoleSetup({
          fullName: params.fullName,
          role: params.role,
          teacherCode: params.teacherCode,
          subject: params.subject,
          gradeLevel: params.gradeLevel,
          parentChildLinkCode: params.parentChildLinkCode,
        });
        setLiveProfile(updatedProfile);

        let extraMsg = '';
        if (params.role === 'STUDENT' && params.studentJoinClassCode?.trim()) {
          try {
            const clsLabel = await supabaseRepository.requestJoinClassroom(
              params.studentJoinClassCode
            );
            extraMsg = ` və ${clsLabel} sinfinə qoşulma istəyiniz müəllimə göndərildi (müəllim icazə verdikdən sonra aktiv olacaq)`;
          } catch (joinErr) {
            setErrorMessage(
              `Kabinet yaradıldı, lakin sinif kodunda xəta oldu: ${(joinErr as Error).message}`
            );
          }
        }
        try {
          sessionStorage.removeItem('edutrack_pending_role');
        } catch {
          // ignore
        }
        clearPendingAuthIntent();
        setHasPreselectedRegistrationRole(false);
        setActiveTabState('dashboard');
        if (typeof window !== 'undefined' && window.location.pathname !== '/') {
          window.history.replaceState(null, '', '/');
        }
        setActionMessage(`Şəxsi kabinetiniz uğurla yaradıldı${extraMsg}!`);
      } catch (err) {
        setErrorMessage((err as Error).message);
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, authUser?.email, liveProfile?.email]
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
        const studentName = await supabaseRepository.linkParentToStudent(linkCode);
        if (authUser) {
          const refreshed = await supabaseRepository.ensureAndFetchUserProfile(authUser);
          setLiveProfile(refreshed);
        }
        await refreshLiveData();
        setActionMessage(`${studentName} ilə əlaqə yaradıldı!`);
      } catch (err) {
        setErrorMessage((err as Error).message);
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode, authUser, refreshLiveData]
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
        const updated = await supabaseRepository.updateUserProfile(params);
        setLiveProfile(updated);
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
    async (params: {
      name: string;
      gradeLevel: string;
      subject: string;
      joinCode?: string;
    }): Promise<boolean> => {
      clearMessages();
      const teacherName = profile?.fullName || 'Müəllim';
      const customCode = params.joinCode?.trim().toUpperCase();
      if (customCode && !CLASS_CODE_REGEX.test(customCode)) {
        setErrorMessage(
          'Sinif kodu 5 simvoldan ibarət olmalıdır (yalnız A–Z hərfləri və 0–9 rəqəmləri, məs: B8A4K).'
        );
        return false;
      }
      if (isDemoMode) {
        if (!params.name.trim() || !params.gradeLevel.trim() || !params.subject.trim()) {
          setErrorMessage('Sinif adı, səviyyə və fənn daxil edilməlidir.');
          return false;
        }
        const existingCodes = demoClassrooms.map((c) => c.joinCode.toUpperCase());
        if (customCode && existingCodes.includes(customCode)) {
          setErrorMessage(
            `Bu 5 simvollu sinif kodu (${customCode}) artıq başqa sinif tərəfindən istifadə olunur.`
          );
          return false;
        }
        const finalJoinCode = customCode || generate5CharClassCode(existingCodes);
        const newCls: Classroom = {
          id: makeId('demo_cls'),
          name: params.name.trim(),
          gradeLevel: params.gradeLevel.trim(),
          subject: params.subject.trim(),
          joinCode: finalJoinCode,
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
        setActionMessage(`${newCls.name} sinfi yaradıldı! Individual kod: ${newCls.joinCode}`);
        return true;
      }
      setIsBusy(true);
      try {
        const cls = await supabaseRepository.createClassroom({
          ...params,
          joinCode: customCode,
          teacherName,
        });
        await refreshLiveData();
        setActionMessage(`Sinif yaradıldı! Individual qoşulma kodu: ${cls.joinCode}`);
        return true;
      } catch (err) {
        setErrorMessage((err as Error).message);
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode, demoClassrooms, profile, refreshLiveData]
  );

  const joinClassroomByCode = useCallback(
    async (joinCode: string) => {
      clearMessages();
      if (!profile) return;
      const code = joinCode.trim().toUpperCase();
      if (!/^[A-Z0-9]{5,10}$/.test(code)) {
        setErrorMessage('Sinif kodu 5 simvoldan ibarət olmalıdır (məs: B8A4K).');
        return;
      }
      if (isDemoMode) {
        const target = demoClassrooms.find((c) => c.joinCode.toUpperCase() === code);
        if (!target) {
          const hint = demoClassrooms[0]?.joinCode || 'B8A4K';
          setErrorMessage(
            `Bu sinif kodu (${code}) ilə sinif tapılmadı. Demo sinif kodu: ${hint}`
          );
          return;
        }
        if (target.studentIds.includes(profile.userId)) {
          setErrorMessage(`Siz artıq ${target.name} (${target.subject}) sinfinin üzvüsünüz.`);
          return;
        }
        const existingReq = demoJoinRequests.find(
          (r) => r.classId === target.id && r.studentId === profile.userId
        );
        if (existingReq?.status === 'PENDING') {
          setErrorMessage(
            `${target.name} (${target.subject}) sinfinə qoşulma istəyiniz artıq göndərilib. Müəllimin icazəsi gözlənilir.`
          );
          return;
        }
        const newReq: ClassroomJoinRequest = {
          id: existingReq?.id ?? makeId('demo_req'),
          classId: target.id,
          className: target.name,
          subject: target.subject,
          gradeLevel: target.gradeLevel,
          teacherId: target.teacherId,
          studentId: profile.userId,
          studentName: profile.fullName,
          studentEmail: profile.email,
          studentGradeLevel: profile.gradeLevel || '',
          studentLinkCode: profile.studentLinkCode,
          status: 'PENDING',
          createdAtMillis: Date.now(),
        };
        setDemoJoinRequests((prev) => [
          newReq,
          ...prev.filter((r) => r.id !== newReq.id),
        ]);
        setActionMessage(
          `${target.name} (${target.subject}) sinfi tapıldı və qoşulma istəyiniz müəllimə göndərildi. Müəllim icazə verdikdən sonra sinif aktiv olacaq.`
        );
        return;
      }
      setIsBusy(true);
      try {
        const label = await supabaseRepository.requestJoinClassroom(code);
        await refreshLiveData();
        setActionMessage(
          `${label} sinfi tapıldı və qoşulma istəyiniz müəllimə göndərildi! Müəllim icazə verdikdən sonra sinfə daxil ola biləcəksiniz.`
        );
      } catch (err) {
        setErrorMessage((err as Error).message);
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode, profile, demoClassrooms, demoJoinRequests, refreshLiveData]
  );

  const respondToJoinRequest = useCallback(
    async (requestId: string, approve: boolean) => {
      clearMessages();
      if (isDemoMode) {
        const req = demoJoinRequests.find((r) => r.id === requestId);
        if (!req) return;
        setDemoJoinRequests((prev) =>
          prev.map((r) =>
            r.id === requestId
              ? {
                  ...r,
                  status: approve ? 'APPROVED' : 'REJECTED',
                  respondedAtMillis: Date.now(),
                }
              : r
          )
        );
        if (approve) {
          setDemoClassrooms((prev) =>
            prev.map((c) =>
              c.id === req.classId
                ? {
                    ...c,
                    studentIds: Array.from(new Set([...c.studentIds, req.studentId])),
                    memberUids: Array.from(new Set([...c.memberUids, req.studentId])),
                    studentNames: { ...c.studentNames, [req.studentId]: req.studentName },
                  }
                : c
            )
          );
          setDemoLessons((prev) =>
            prev.map((l) =>
              l.classId === req.classId
                ? { ...l, memberUids: Array.from(new Set([...l.memberUids, req.studentId])) }
                : l
            )
          );
          setDemoAssignments((prev) =>
            prev.map((a) =>
              a.classId === req.classId
                ? { ...a, memberUids: Array.from(new Set([...a.memberUids, req.studentId])) }
                : a
            )
          );
          setDemoQuizzes((prev) =>
            prev.map((q) =>
              q.classId === req.classId
                ? { ...q, memberUids: Array.from(new Set([...q.memberUids, req.studentId])) }
                : q
            )
          );
          setActionMessage(`${req.studentName} ${req.className} sinfinə qəbul edildi!`);
        } else {
          setActionMessage(`${req.studentName} üzrə qoşulma istəyi rədd edildi.`);
        }
        return;
      }
      setIsBusy(true);
      try {
        const msg = await supabaseRepository.respondToJoinRequest(requestId, approve);
        await refreshLiveData();
        setActionMessage(msg);
      } catch (err) {
        setErrorMessage((err as Error).message);
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode, demoJoinRequests, refreshLiveData]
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
        const name = await supabaseRepository.addStudentToClassroomByLinkCode(
          classroom,
          studentLinkCode
        );
        await refreshLiveData();
        setActionMessage(`${name} sinfə əlavə edildi!`);
      } catch (err) {
        setErrorMessage((err as Error).message);
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode, refreshLiveData]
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
        const lesson = await supabaseRepository.logLesson(params);
        await refreshLiveData();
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
    [clearMessages, isDemoMode, refreshLiveData]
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
        const count = await supabaseRepository.createAssignmentForClassrooms({
          ...params,
          teacherName: profile?.fullName || 'Müəllim',
        });
        await refreshLiveData();
        setActionMessage(`Tapşırıq ${count} sinfə göndərildi!`);
        return true;
      } catch (err) {
        setErrorMessage((err as Error).message);
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode, profile, refreshLiveData]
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
        await supabaseRepository.submitAssignment({
          ...params,
          studentName: profile.fullName,
        });
        await refreshLiveData();
        setActionMessage('Tapşırıq uğurla təqdim edildi!');
        return true;
      } catch (err) {
        setErrorMessage((err as Error).message);
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode, profile, refreshLiveData]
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
        await supabaseRepository.gradeSubmission(params);
        await refreshLiveData();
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
    [clearMessages, isDemoMode, refreshLiveData]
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
        await supabaseRepository.createQuizWithKeys({
          ...params,
          teacherName: profile?.fullName || 'Müəllim',
        });
        await refreshLiveData();
        setActionMessage('Mövzu təkrarı testi dərc edildi!');
        return true;
      } catch (err) {
        setErrorMessage((err as Error).message);
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode, profile, refreshLiveData]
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
        const attempt = await supabaseRepository.submitAndAutoGradeQuiz({
          quiz: params.quiz,
          draftAnswers: params.draftAnswers,
          startedAtMillis: params.startedAtMillis,
        });
        await refreshLiveData();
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
    [clearMessages, isDemoMode, profile, demoQuizKeys, refreshLiveData]
  );

  const loadQuizKeyIfAvailable = useCallback(
    async (quizId: string): Promise<QuizKey | null> => {
      if (isDemoMode) return demoQuizKeys[quizId] ?? null;
      return supabaseRepository.getQuizKeyForDisplay(quizId);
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
        await supabaseRepository.grantQuizRetry(quizId, studentId);
        await refreshLiveData();
        setActionMessage('Şagirdə yenidən testə giriş icazəsi verildi.');
      } catch (err) {
        setErrorMessage((err as Error).message);
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode, refreshLiveData]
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
        await supabaseRepository.gradeOpenQuizAttempt(attempt, openScore);
        await refreshLiveData();
        setActionMessage('Açıq sual balı qeydə alındı.');
        return true;
      } catch (err) {
        setErrorMessage((err as Error).message);
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [clearMessages, isDemoMode, refreshLiveData]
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
        await supabaseRepository.markNotificationRead(notificationId);
        setLiveNotifications((prev) =>
          prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
        );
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
    await Promise.all(
      unread.map((n) => supabaseRepository.markNotificationRead(n.id).catch(() => undefined))
    );
    setLiveNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, [notifications, isDemoMode]);

  const value: EduTrackContextValue = {
    authState,
    authUser,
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
    classroomJoinRequests,
    lessons,
    assignments,
    submissions,
    quizzes,
    quizAttempts,
    notifications,
    unreadNotificationsCount,
    preferredOnboardingRole,
    setPreferredOnboardingRole,
    hasPreselectedRegistrationRole,
    loginWithGoogle,
    enterDemoMode,
    switchDemoRole,
    canSwitchLiveRoles,
    switchExceptionRole,
    exitAppSession,
    toggleDarkMode,
    completeOnboarding,
    linkParentToStudent,
    updateProfile,
    createClassroom,
    joinClassroomByCode,
    respondToJoinRequest,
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
