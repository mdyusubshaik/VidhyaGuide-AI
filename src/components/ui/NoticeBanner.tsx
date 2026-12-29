import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface NoticeState {
  type: 'success' | 'error';
  message: string;
}

export function NoticeBanner({
  notice,
  onDismiss,
}: {
  notice: NoticeState | null;
  onDismiss: () => void;
}) {
  if (!notice) return null;
  const isSuccess = notice.type === 'success';
  return (
    <div
      role={isSuccess ? 'status' : 'alert'}
      className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm transition-all ${
        isSuccess
          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
          : 'bg-rose-50 border-rose-200 text-rose-900'
      }`}
    >
      <div className="flex items-start gap-2.5">
        {isSuccess ? (
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700" />
        ) : (
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-700" />
        )}
        <p className="leading-snug">{notice.message}</p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="text-current opacity-60 hover:opacity-100 transition-opacity shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
