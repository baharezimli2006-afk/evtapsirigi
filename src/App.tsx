import React from 'react';
import { Loader2 } from 'lucide-react';
import { AuthScreen } from './components/auth/AuthScreen';
import { RoleOnboardingScreen } from './components/auth/RoleOnboardingScreen';
import { AppShell } from './components/layout/AppShell';
import { ParentDashboard } from './components/parent/ParentDashboard';
import { CalendarDeadlinesView } from './components/shared/CalendarDeadlinesView';
import { NotificationsView } from './components/shared/NotificationsView';
import { ProfileSettingsView } from './components/shared/ProfileSettingsView';
import { StudentAnalytics } from './components/student/StudentAnalytics';
import { StudentAssignments } from './components/student/StudentAssignments';
import { StudentDashboard } from './components/student/StudentDashboard';
import { StudentQuizzes } from './components/student/StudentQuizzes';
import { TeacherClasses } from './components/teacher/TeacherClasses';
import { TeacherDashboard } from './components/teacher/TeacherDashboard';
import { TeacherGrading } from './components/teacher/TeacherGrading';
import { ToastBanner } from './components/ui/Common';
import { EduTrackProvider, useEduTrack } from './context/EduTrackContext';

const MainRouter: React.FC = () => {
  const { authState, profile, activeTab, actionMessage, errorMessage, clearMessages } =
    useEduTrack();

  if (authState === 'LOADING') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 dark:bg-slate-950">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">
          EduTrack yüklənir...
        </p>
      </div>
    );
  }

  if (authState === 'SIGNED_OUT') {
    return <AuthScreen />;
  }

  if (authState === 'NEEDS_ONBOARDING') {
    return <RoleOnboardingScreen />;
  }

  const renderContent = () => {
    if (activeTab === 'calendar') return <CalendarDeadlinesView />;
    if (activeTab === 'notifications') return <NotificationsView />;
    if (activeTab === 'profile') return <ProfileSettingsView />;

    const role = profile?.role ?? 'STUDENT';
    if (role === 'TEACHER') {
      if (activeTab === 'classes') return <TeacherClasses />;
      if (activeTab === 'grading') return <TeacherGrading />;
      return <TeacherDashboard />;
    }

    if (role === 'STUDENT') {
      if (activeTab === 'assignments') return <StudentAssignments />;
      if (activeTab === 'quizzes') return <StudentQuizzes />;
      if (activeTab === 'analytics') return <StudentAnalytics />;
      return <StudentDashboard />;
    }

    return <ParentDashboard />;
  };

  return (
    <>
      <AppShell>{renderContent()}</AppShell>
      <ToastBanner
        actionMessage={actionMessage}
        errorMessage={errorMessage}
        onDismiss={clearMessages}
      />
    </>
  );
};

export const App: React.FC = () => (
  <EduTrackProvider>
    <MainRouter />
  </EduTrackProvider>
);

export default App;
