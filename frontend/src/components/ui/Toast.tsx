import { useEffect, useState } from 'react';

interface ToastProps {
  message: string;
  type?: 'success' | 'info' | 'warning' | 'error';
  duration?: number;
  onDismiss?: () => void;
}

const COLORS = {
  success: 'bg-emerald-50 border-emerald-300 text-emerald-800',
  info: 'bg-blue-50 border-blue-300 text-blue-800',
  warning: 'bg-amber-50 border-amber-300 text-amber-800',
  error: 'bg-red-50 border-red-300 text-red-800',
};

const ICONS: Record<string, string> = {
  success: '✓',
  info: 'ℹ',
  warning: '⚠',
  error: '✕',
};

export default function Toast({ message, type = 'info', duration = 8000, onDismiss }: ToastProps) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (duration > 0) {
      const timer = setTimeout(() => {
        setVisible(false);
        onDismiss?.();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [duration, onDismiss]);

  if (!visible) return null;

  return (
    <div
      className={`fixed top-4 right-4 z-50 max-w-sm w-full border rounded-lg shadow-lg p-4 animate-slide-in ${COLORS[type]}`}
      role="alert"
    >
      <div className="flex items-start gap-3">
        <span className="text-lg font-bold shrink-0">{ICONS[type]}</span>
        <div className="flex-1 text-sm font-medium">{message}</div>
        <button
          onClick={() => {
            setVisible(false);
            onDismiss?.();
          }}
          className="shrink-0 text-lg leading-none opacity-60 hover:opacity-100"
        >
          ×
        </button>
      </div>
    </div>
  );
}
