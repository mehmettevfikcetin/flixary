import { useEffect, useState } from 'react';
import { LuCircleAlert, LuCircleCheck, LuInfo } from 'react-icons/lu';
import { onToast } from '../lib/toast';

const ICONS = { success: LuCircleCheck, error: LuCircleAlert, info: LuInfo };

export const Toaster = () => {
  const [toasts, setToasts] = useState([]);
  const dismiss = (id) => setToasts((all) => all.filter((t) => t.id !== id));

  useEffect(() => {
    const timers = new Set();
    const stop = onToast((toast) => {
      setToasts((all) => [...all.slice(-2), toast]);
      timers.add(setTimeout(() => dismiss(toast.id), toast.action || toast.type === 'error' ? 7000 : 3500));
    });
    return () => { stop(); timers.forEach(clearTimeout); };
  }, []);

  return (
    <div className="toaster" role="status" aria-live="polite">
      {toasts.map((toast) => {
        const Icon = ICONS[toast.type] ?? LuInfo;
        return (
          <div key={toast.id} className={`toast toast-${toast.type}`}>
            <Icon aria-hidden="true" />
            <span>{toast.message}</span>
            {toast.action && (
              <button type="button" onClick={() => { dismiss(toast.id); toast.action.run(); }}>
                {toast.action.label}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
};
