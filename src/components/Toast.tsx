import React from 'react';
import { CheckCircle2, Sparkles } from 'lucide-react';

interface ToastProps {
  toast: { id: number; message: string; tone?: 'coral' | 'mint' } | null;
}

export const Toast: React.FC<ToastProps> = ({ toast }) => {
  if (!toast) return null;
  const isCoral = toast.tone === 'coral';
  return (
    <div className="fixed top-4 inset-x-0 z-[70] flex justify-center px-4 pointer-events-none">
      <div
        key={toast.id}
        className={`animate-pop flex items-center gap-2 px-4 py-2.5 rounded-full shadow-nav text-[13px] font-semibold backdrop-blur-md border ${
          isCoral
            ? 'bg-coral-500 text-white border-coral-400/50'
            : 'bg-ink-900/90 text-white border-white/10'
        }`}
      >
        {isCoral ? (
          <Sparkles className="w-4 h-4 shrink-0" />
        ) : (
          <CheckCircle2 className="w-4 h-4 text-mint-300 shrink-0" />
        )}
        <span>{toast.message}</span>
      </div>
    </div>
  );
};
