import React, { useEffect, useState } from 'react';
import { CalendarDays, LogOut, Mail, Save, ShieldCheck } from 'lucide-react';
import { useEduTrack } from '../../context/EduTrackContext';
import { USER_ROLE_LABELS } from '../../types/models';
import { CopyCodeChip } from '../ui/Common';

export const ProfileSettingsView: React.FC = () => {
  const { profile, isDemoMode, darkMode, updateProfile, exitAppSession, isBusy } = useEduTrack();

  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [subject, setSubject] = useState(profile?.subject ?? '');
  const [gradeLevel, setGradeLevel] = useState(profile?.gradeLevel ?? '');
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    profile?.notificationsEnabled ?? true
  );
  const [darkModeEnabled, setDarkModeEnabled] = useState(darkMode);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName);
    setSubject(profile.subject ?? '');
    setGradeLevel(profile.gradeLevel ?? '');
    setNotificationsEnabled(profile.notificationsEnabled);
    setDarkModeEnabled(darkMode);
  }, [profile, darkMode]);

  if (!profile) return null;

  const formattedRegisteredAt = profile.createdAtMillis
    ? new Intl.DateTimeFormat('az-AZ', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(new Date(profile.createdAtMillis))
    : isDemoMode
      ? 'Demo Sessiya'
      : 'Bu gün';

  const initials = (profile.fullName || profile.email || 'E')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile({
      fullName,
      subject: profile.role === 'TEACHER' ? subject : undefined,
      gradeLevel: profile.role === 'STUDENT' ? gradeLevel : undefined,
      notificationsEnabled,
      darkModeEnabled,
    });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-4">
          {profile.photoUrl ? (
            <img
              src={profile.photoUrl}
              alt={profile.fullName}
              referrerPolicy="no-referrer"
              className="h-16 w-16 rounded-2xl object-cover shadow-sm ring-2 ring-blue-500/20"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 font-display text-xl font-extrabold text-white shadow-sm">
              {initials || 'E'}
            </div>
          )}
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                {profile.fullName}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                <ShieldCheck className="h-3 w-3" />
                {USER_ROLE_LABELS[profile.role]}
              </span>
            </div>
            <p className="flex items-center gap-1.5 truncate text-xs text-slate-500 dark:text-slate-400">
              <Mail className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{profile.email}</span>
            </p>
            <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <CalendarDays className="h-3.5 w-3.5 shrink-0" />
              <span>Qeydiyyat tarixi: {formattedRegisteredAt}</span>
            </p>
          </div>
        </div>
        {profile.studentLinkCode && (
          <CopyCodeChip label="Əlaqə kodu" code={profile.studentLinkCode} />
        )}
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
          Profil və Tənzimləmələr
        </h3>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Ad və Soyad
          </label>
          <input
            type="text"
            required
            minLength={2}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        {profile.role === 'TEACHER' && (
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Fənn
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        )}

        {profile.role === 'STUDENT' && (
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Sinif
            </label>
            <input
              type="text"
              value={gradeLevel}
              onChange={(e) => setGradeLevel(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        )}

        <div className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
          <label className="flex items-center justify-between text-sm font-medium">
            <span>Bildirişləri aktiv saxla</span>
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(e) => setNotificationsEnabled(e.target.checked)}
              className="h-4 w-4 rounded accent-blue-600"
            />
          </label>
          <label className="flex items-center justify-between text-sm font-medium">
            <span>Qaranlıq tema (Dark Mode)</span>
            <input
              type="checkbox"
              checked={darkModeEnabled}
              onChange={(e) => setDarkModeEnabled(e.target.checked)}
              className="h-4 w-4 rounded accent-blue-600"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
          <button
            type="button"
            onClick={exitAppSession}
            className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
          >
            <LogOut className="h-4 w-4" />
            {isDemoMode ? 'Demo Rejimindən Çıx' : 'Hesabdan Çıx'}
          </button>

          <button
            type="submit"
            disabled={isBusy}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700"
          >
            <Save className="h-4 w-4" />
            Yadda Saxla
          </button>
        </div>
      </form>
    </div>
  );
};
