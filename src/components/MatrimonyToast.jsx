import { useEffect, useState } from 'react';

export default function MatrimonyToast() {
  const [toast, setToast] = useState(null);
  useEffect(() => {
    const show = (event) => {
      setToast(event.detail);
      window.setTimeout(() => setToast(null), 4200);
    };
    window.addEventListener('matrimony-toast', show);
    return () => window.removeEventListener('matrimony-toast', show);
  }, []);
  if (!toast) return null;
  return <div className={`mat-toast ${toast.type}`} role="status">{toast.message}</div>;
}
