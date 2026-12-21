import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';

const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);

export function Toast({ message, dismiss }) {
  return (
    <div className="toast" role="status">
      {message}
      <button aria-label="Dismiss notification" onClick={dismiss}><X size={17} /></button>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [notice, setNotice] = useState(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3200);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <ToastContext.Provider value={message => setNotice({ message })}>
      {children}
      {notice && <Toast message={notice.message} dismiss={() => setNotice(null)} />}
    </ToastContext.Provider>
  );
}

export function CopyButton({ value, label = 'Copy', success = 'Copied', ariaLabel }) {
  const notify = useToast();
  const [state, setState] = useState('idle');
  useEffect(() => {
    if (state !== 'copied') return;
    const timer = setTimeout(() => setState('idle'), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState('copied');
      notify(success);
    } catch {
      setState('manual');
    }
  }

  return (
    <>
      <button className="action" type="button" aria-label={ariaLabel} onClick={copy}>
        {state === 'copied' ? <><Check />{success}</> : <><Copy />{label}</>}
      </button>
      {state === 'manual' && (
        <label className="manual-copy">Copy manually
          <input readOnly value={value} onFocus={event => event.target.select()} />
        </label>
      )}
    </>
  );
}

export function Skeleton({ width = '100%', height = '1em' }) {
  return <span className="skeleton" aria-hidden="true" style={{ width, height }} />;
}

export function Modal({ title, children, onClose }) {
  const ref = useRef(null);
  const id = useId();
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector('[data-initial-focus]')?.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={onClose}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="modal-body">
        <div className="modal-heading">
          <h2 id={id}>{title}</h2>
          <button className="round" aria-label="Close dialog" onClick={onClose}><X /></button>
        </div>
        <ToastProvider>{children}</ToastProvider>
      </div>
    </dialog>
  );
}
