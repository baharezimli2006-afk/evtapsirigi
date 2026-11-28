import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CheckSquare,
  ClipboardList,
  Home,
  LogOut,
  Menu,
  Moon,
  Sun,
  UserCircle2,
  X,
} from 'lucide-react';
import { useEduTrack } from '../../context/EduTrackContext';
import { USER_ROLE_LABELS, type AppNavTab, type UserRole } from '../../types/models';

interface NavItem {
  id: AppNavTab;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    profile,
    isDemoMode,
    canSwitchLiveRoles,
    isBusy,
    switchDemoRole,
    switchExceptionRole,
    exitAppSession,
    darkMode,
    toggleDarkMode,
    activeTab,
    setActiveTab,
    unreadNotificationsCount,
  } = useEduTrack();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: NavItem[] = useMemo(() => {
    const role = profile?.role ?? 'STUDENT';
    if (role === 'TEACHER') {
      return [
        { id: 'dashboard', label: 'Panel', icon: <Home className="h-5 w-5" /> },
        { id: 'classes', label: 'Siniflər', icon: <BookOpen className="h-5 w-5" /> },
        { id: 'grading', label: 'Yoxlama', icon: <CheckSquare className="h-5 w-5" /> },
        { id: 'calendar', label: 'Təqvim', icon: <Calendar className="h-5 w-5" /> },
        {
          id: 'notifications',
          label: 'Bildirişlər',
          icon: <Bell className="h-5 w-5" />,
          badge: unreadNotificationsCount,
        },
        { id: 'profile', label: 'Profil', icon: <UserCircle2 className="h-5 w-5" /> },
      ];
    }
    if (role === 'STUDENT') {
      return [
        { id: 'dashboard', label: 'Panel', icon: <Home className="h-5 w-5" /> },
        { id: 'assignments', label: 'Tapşırıqlar', icon: <ClipboardList className="h-5 w-5" /> },
        { id: 'quizzes', label: 'Testlər', icon: <CheckSquare className="h-5 w-5" /> },
        { id: 'analytics', label: 'Analitika', icon: <BarChart3 className="h-5 w-5" /> },
        { id: 'calendar', label: 'Təqvim', icon: <Calendar className="h-5 w-5" /> },
        {
          id: 'notifications',
          label: 'Bildirişlər',
          icon: <Bell className="h-5 w-5" />,
          badge: unreadNotificationsCount,
        },
        { id: 'profile', label: 'Profil', icon: <UserCircle2 className="h-5 w-5" /> },
      ];
    }
    return [
      { id: 'dashboard', label: 'Panel', icon: <Home className="h-5 w-5" /> },
      { id: 'calendar', label: 'Təqvim', icon: <Calendar className="h-5 w-5" /> },
      {
        id: 'notifications',
        label: 'Bildirişlər',
        icon: <Bell className="h-5 w-5" />,
        badge: unreadNotificationsCount,
      },
      { id: 'profile', label: 'Profil', icon: <UserCircle2 className="h-5 w-5" /> },
    ];
  }, [profile?.role, unreadNotificationsCount]);

  const currentLabel = navItems.find((n) => n.id === activeTab)?.label ?? 'EduTrack';

  const handleNavClick = (id: AppNavTab) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-50">
      {/* Desktop Sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <img
            src="/assets/edutrack-icon.jpg"
            alt="EduTrack"
            className="h-9 w-9 rounded-xl object-cover shadow-xs"
          />
          <div className="min-w-0">
            <p className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              EduTrack
            </p>
            <p className="truncate text-[11px] font-medium text-blue-600 dark:text-blue-400">
              {profile ? USER_ROLE_LABELS[profile.role] : ''}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/20'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-red-500 text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-3 dark:border-slate-800">
          {(isDemoMode || canSwitchLiveRoles) && (
            <div
              className={`rounded-xl p-2.5 ${
                canSwitchLiveRoles
                  ? 'border border-emerald-200 bg-emerald-50/80 dark:border-emerald-900/70 dark:bg-emerald-950/40'
                  : 'bg-amber-50 dark:bg-amber-950/50'
              }`}
            >
              <p
                className={`mb-1.5 text-[11px] font-bold ${
                  canSwitchLiveRoles
                    ? 'text-emerald-800 dark:text-emerald-300'
                    : 'text-amber-800 dark:text-amber-300'
                }`}
              >
                {canSwitchLiveRoles ? 'Çox-Rollu Hesab (İstisna)' : 'Demo Rol Dəyişdirici'}
              </p>
              <div className="grid grid-cols-3 gap-1">
                {(['TEACHER', 'STUDENT', 'PARENT'] as UserRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      canSwitchLiveRoles ? switchExceptionRole(r) : switchDemoRole(r)
                    }
                    className={`rounded-lg px-1.5 py-1 text-[11px] font-bold transition disabled:opacity-50 ${
                      profile?.role === r
                        ? canSwitchLiveRoles
                          ? 'bg-emerald-600 text-white'
                          : 'bg-amber-600 text-white'
                        : canSwitchLiveRoles
                          ? 'bg-white text-slate-700 hover:bg-emerald-100 dark:bg-slate-800 dark:text-slate-300'
                          : 'bg-white text-slate-700 hover:bg-amber-100 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {r === 'TEACHER' ? 'Müəllim' : r === 'STUDENT' ? 'Şagird' : 'Valideyn'}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleNavClick('profile')}
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1 text-left transition hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {profile?.photoUrl ? (
                <img
                  src={profile.photoUrl}
                  alt={profile.fullName}
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                />
              ) : (
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                  {(profile?.fullName?.[0] || profile?.email?.[0] || 'E').toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                  {profile?.fullName}
                </p>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {profile?.email}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={exitAppSession}
              title={isDemoMode ? 'Demo rejimdən çıx' : 'Hesabdan çıx'}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-red-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-red-400"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Slide-out Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 lg:hidden"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <div className="flex h-full w-72 flex-col bg-white p-4 shadow-2xl dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <img src="/assets/edutrack-icon.jpg" alt="EduTrack" className="h-8 w-8 rounded-lg" />
                <span className="font-display text-lg font-extrabold">EduTrack</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="mt-4 flex-1 space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                    activeTab === item.id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              ))}
            </nav>

            {(isDemoMode || canSwitchLiveRoles) && (
              <div
                className={`mb-3 rounded-xl p-3 ${
                  canSwitchLiveRoles
                    ? 'border border-emerald-200 bg-emerald-50/80 dark:border-emerald-900/70 dark:bg-emerald-950/40'
                    : 'bg-amber-50 dark:bg-amber-950/50'
                }`}
              >
                <p
                  className={`mb-2 text-xs font-bold ${
                    canSwitchLiveRoles
                      ? 'text-emerald-800 dark:text-emerald-300'
                      : 'text-amber-800 dark:text-amber-300'
                  }`}
                >
                  {canSwitchLiveRoles ? 'Çox-Rollu Hesab (İstisna)' : 'Demo Rolu Dəyiş'}
                </p>
                <div className="grid grid-cols-3 gap-1">
                  {(['TEACHER', 'STUDENT', 'PARENT'] as UserRole[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        if (canSwitchLiveRoles) {
                          switchExceptionRole(r);
                        } else {
                          switchDemoRole(r);
                        }
                        setMobileMenuOpen(false);
                      }}
                      className={`rounded-lg px-2 py-1.5 text-xs font-bold disabled:opacity-50 ${
                        profile?.role === r
                          ? canSwitchLiveRoles
                            ? 'bg-emerald-600 text-white'
                            : 'bg-amber-600 text-white'
                          : 'bg-white text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {r === 'TEACHER' ? 'Müəllim' : r === 'STUDENT' ? 'Şagird' : 'Valideyn'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={exitAppSession}
              className="flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 py-2.5 text-sm font-bold text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
            >
              <LogOut className="h-4 w-4" />
              {isDemoMode ? 'Demo Rejimindən Çıx' : 'Hesabdan Çıx'}
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="no-print sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-200/80 bg-white/85 px-4 py-3 backdrop-blur-md md:px-6 dark:border-slate-800 dark:bg-slate-900/85">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Menyu"
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {currentLabel}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isDemoMode && (
              <span className="hidden rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 sm:inline-flex dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                Demo Rejimi • {profile ? USER_ROLE_LABELS[profile.role] : ''}
              </span>
            )}
            {canSwitchLiveRoles && (
              <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 sm:inline-flex dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                İstisna Hesab • {profile ? USER_ROLE_LABELS[profile.role] : ''}
              </span>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('notifications')}
              aria-label="Bildirişlər"
              className="relative rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Bell className="h-5 w-5" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Temanı dəyiş"
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="h-5 w-5 text-amber-400" /> : <Moon className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('profile')}
              aria-label="Profil"
              className="rounded-full p-0.5 transition hover:ring-2 hover:ring-blue-500/40"
            >
              {profile?.photoUrl ? (
                <img
                  src={profile.photoUrl}
                  alt={profile.fullName}
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                  {(profile?.fullName?.[0] || profile?.email?.[0] || 'E').toUpperCase()}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 md:px-6 lg:pb-8">
          {children}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className="no-print fixed inset-x-0 bottom-0 z-20 flex items-center justify-around border-t border-slate-200 bg-white/95 px-1 py-1.5 backdrop-blur-md lg:hidden dark:border-slate-800 dark:bg-slate-900/95">
          {navItems.slice(0, 5).map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative flex min-w-14 flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[11px] font-semibold ${
                  active
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {item.icon}
                <span className="truncate max-w-16">{item.label}</span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="absolute top-0.5 right-2 h-2 w-2 rounded-full bg-red-500" />
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
