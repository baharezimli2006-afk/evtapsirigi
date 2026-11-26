import React from 'react';
import {
  Award,
  Bell,
  BookOpen,
  CheckCheck,
  CheckSquare,
  ClipboardList,
  Clock,
} from 'lucide-react';
import { useEduTrack } from '../../context/EduTrackContext';
import { formatDateTimeAz } from '../../lib/analytics';
import { NOTIFICATION_TYPE_LABELS, type NotificationType } from '../../types/models';
import { EmptyState, StatusBadge } from '../ui/Common';

export const NotificationsView: React.FC = () => {
  const { notifications, unreadNotificationsCount, markNotificationRead, markAllNotificationsRead } =
    useEduTrack();

  const iconForType = (type: NotificationType) => {
    switch (type) {
      case 'GRADE':
      case 'QUIZ_RESULT':
        return <Award className="h-5 w-5 text-emerald-600" />;
      case 'QUIZ':
        return <CheckSquare className="h-5 w-5 text-violet-600" />;
      case 'CLASSROOM':
        return <BookOpen className="h-5 w-5 text-cyan-600" />;
      case 'DEADLINE':
        return <Clock className="h-5 w-5 text-amber-600" />;
      default:
        return <ClipboardList className="h-5 w-5 text-blue-600" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Bildirişlər
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Yeni tapşırıqlar, qiymətlər, test nəticələri və sinif yenilikləri
          </p>
        </div>
        {unreadNotificationsCount > 0 && (
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <CheckCheck className="h-4 w-4 text-blue-600" />
            Hamısını oxunmuş et ({unreadNotificationsCount})
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="Bildiriş yoxdur"
          description="Yeni fəaliyyətlər baş verdikdə burada bildiriş alacaqsınız."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((ntf) => (
            <div
              key={ntf.id}
              onClick={() => {
                if (!ntf.read) markNotificationRead(ntf.id);
              }}
              className={`flex cursor-pointer items-start gap-4 rounded-2xl border p-4 transition ${
                ntf.read
                  ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                  : 'border-blue-300 bg-blue-50/50 shadow-xs dark:border-blue-800 dark:bg-blue-950/30'
              }`}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-xs dark:bg-slate-800">
                {iconForType(ntf.type)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {ntf.title}
                    </h3>
                    {!ntf.read && (
                      <span className="h-2 w-2 rounded-full bg-blue-600" title="Oxunmamış" />
                    )}
                  </div>
                  <StatusBadge label={NOTIFICATION_TYPE_LABELS[ntf.type]} variant="slate" />
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {ntf.message}
                </p>
                {ntf.createdAtMillis && (
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    {formatDateTimeAz(ntf.createdAtMillis)}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
