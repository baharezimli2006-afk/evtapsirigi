import React, { useEffect } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clipboard,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ATTEMPT_STATUS_LABELS,
  SUBMISSION_STATUS_LABELS,
  type AttemptStatus,
  type SubmissionStatus,
} from '../../types/models';

export const StatusBadge: React.FC<{
  label: string;
  variant?: 'blue' | 'violet' | 'cyan' | 'green' | 'amber' | 'red' | 'slate';
}> = ({ label, variant = 'blue' }) => {
  const styles: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/60',
    violet:
      'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/60',
    cyan: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800/60',
    green:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60',
    amber:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
    red: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/60',
    slate:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[variant]}`}
    >
      {label}
    </span>
  );
};

export const SubmissionStatusBadge: React.FC<{ status: SubmissionStatus; late?: boolean }> = ({
  status,
  late,
}) => {
  const variant =
    status === 'GRADED'
      ? 'green'
      : status === 'RETURNED'
        ? 'red'
        : status === 'RESUBMITTED'
          ? 'violet'
          : 'blue';
  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <StatusBadge label={SUBMISSION_STATUS_LABELS[status]} variant={variant} />
      {late && <StatusBadge label="Gecikmiş" variant="amber" />}
    </div>
  );
};

export const AttemptStatusBadge: React.FC<{ status: AttemptStatus }> = ({ status }) => {
  const variant =
    status === 'FULLY_GRADED' || status === 'AUTO_GRADED'
      ? 'green'
      : status === 'PENDING_OPEN_GRADE'
        ? 'amber'
        : 'blue';
  return <StatusBadge label={ATTEMPT_STATUS_LABELS[status]} variant={variant} />;
};

export const StatCard: React.FC<{
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  accent?: 'blue' | 'violet' | 'cyan' | 'green' | 'amber';
  onClick?: () => void;
}> = ({ title, value, subtitle, icon, accent = 'blue', onClick }) => {
  const iconBg: Record<string, string> = {
    blue: 'bg-blue-100 text-blue-600 dark:bg-blue-950/80 dark:text-blue-400',
    violet: 'bg-violet-100 text-violet-600 dark:bg-violet-950/80 dark:text-violet-400',
    cyan: 'bg-cyan-100 text-cyan-600 dark:bg-cyan-950/80 dark:text-cyan-400',
    green: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/80 dark:text-emerald-400',
    amber: 'bg-amber-100 text-amber-600 dark:bg-amber-950/80 dark:text-amber-400',
  };

  return (
    <div
      onClick={onClick}
      className={`rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition dark:border-slate-800 dark:bg-slate-900 ${
        onClick ? 'cursor-pointer hover:border-blue-300 hover:shadow-md dark:hover:border-blue-700' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{title}</p>
          <p className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          )}
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconBg[accent]}`}>
          {icon}
        </div>
      </div>
    </div>
  );
};

export const LessonCycleStepper: React.FC<{ lessonCount: number }> = ({ lessonCount }) => {
  const mod = lessonCount % 5;
  const filledSteps = lessonCount > 0 && mod === 0 ? 5 : mod;
  const unlocked = lessonCount >= 5;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-700 dark:text-slate-300">
          5 Dərs Dövrü ({lessonCount} dərs qeyd edilib)
        </span>
        {unlocked && (
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
            <Sparkles className="h-3.5 w-3.5" />
            Təkrar testi aktivdir
          </span>
        )}
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((step) => {
          const active = step <= filledSteps;
          return (
            <div
              key={step}
              className={`h-2.5 rounded-full transition-colors ${
                active
                  ? filledSteps === 5
                    ? 'bg-emerald-500'
                    : 'bg-blue-600 dark:bg-blue-500'
                  : 'bg-slate-200 dark:bg-slate-800'
              }`}
              title={`${step}-ci addım`}
            />
          );
        })}
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {filledSteps === 5
          ? '5 dərs tamamlandı! İndi mövzu təkrarı testi yarada bilərsiniz.'
          : `Növbəti təkrar testinə ${5 - filledSteps} dərs qalıb.`}
      </p>
    </div>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900/50">
    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
      {icon}
    </div>
    <h3 className="mt-4 font-display text-base font-bold text-slate-900 dark:text-white">{title}</h3>
    <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidthClass = 'max-w-2xl', children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`flex max-h-[90vh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">{title}</h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Bağla"
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
};

export const ToastBanner: React.FC<{
  actionMessage: string | null;
  errorMessage: string | null;
  onDismiss: () => void;
}> = ({ actionMessage, errorMessage, onDismiss }) => {
  if (!actionMessage && !errorMessage) return null;
  const isErr = Boolean(errorMessage);
  return (
    <div className="fixed right-4 bottom-20 z-50 max-w-md md:bottom-6">
      <div
        className={`flex items-start gap-3 rounded-xl border px-4 py-3 shadow-lg ${
          isErr
            ? 'border-red-200 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100'
            : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100'
        }`}
      >
        {isErr ? (
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
        ) : (
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        )}
        <p className="text-sm font-medium leading-snug">{errorMessage || actionMessage}</p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Bildirişi bağla"
          className="ml-1 rounded p-0.5 opacity-70 hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export const CopyCodeChip: React.FC<{ label: string; code: string }> = ({ label, code }) => {
  const [copied, setCopied] = React.useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };
  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/80 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
      title="Kodu kopyala"
    >
      <span className="text-slate-500 dark:text-slate-400">{label}:</span>
      <span className="font-mono tracking-wider">{code}</span>
      <Clipboard className="h-3.5 w-3.5" />
      {copied && <span className="text-emerald-600 dark:text-emerald-400">Kopyalandı!</span>}
    </button>
  );
};
