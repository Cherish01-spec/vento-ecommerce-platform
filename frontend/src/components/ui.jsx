import {
  createContext,
  useCallback,
  useSyncExternalStore,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Check,
  Copy,
  X,
  Heart,
  User,
  Lock,
  TriangleAlert,
  MapPin,
  ShoppingBag,
  Search,
  Tag,
  Package,
  CreditCard,
  Wallet,
  FlaskConical,
} from "vento-frontend/icons";

import { progressVisible, subscribeProgress } from '../activity';

export function TopProgressBar() {
  const visible = useSyncExternalStore(subscribeProgress, progressVisible);
  return visible ? <div className="top-progress" role="progressbar" aria-label="Loading" /> : null;
}

export function Spinner() {
  return <svg className="action-spinner" aria-hidden="true" width="17" height="17" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="3"
      strokeLinecap="round" strokeDasharray="40 57" />
  </svg>;
}

const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);

const symbols = {
  heart: Heart,
  user: User,
  lock: Lock,
  warning: TriangleAlert,
  pin: MapPin,
  bag: ShoppingBag,
  search: Search,
  tag: Tag,
  package: Package,
  card: CreditCard,
  wallet: Wallet,
  flask: FlaskConical,
};

export function StatusIcon({ name, size = 24 }) {
  const Icon = symbols[name] ?? Check;
  return (
    <Icon
      className={"status-icon status-" + name}
      size={size}
      aria-hidden="true"
    />
  );
}

export function Toast({ message, dismiss, tone, leaving }) {
  return (
    <div className={leaving ? "toast leaving" : "toast"} role="status" aria-live="polite">
      <StatusIcon name={tone} size={32} />
      <div>
        <strong>{tone === "warning" ? "Please check" : "Vento"}</strong>
        <div>{message}</div>
      </div>
      <button aria-label="Dismiss notification" onClick={dismiss}>
        <X size={17} />
      </button>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [notice, setNotice] = useState(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(
      () => {
        setNotice(notice.leaving ? null : { ...notice, leaving: true });
      },
      notice.leaving ? 165 : 3050,
    );
    return () => clearTimeout(timer);
  }, [notice]);

  const notify = useCallback((message, tone = "check") => setNotice({ message, tone }), []);
  return (
    <ToastContext.Provider value={notify}>
      {children}
      {notice && (
        <Toast
          message={notice.message}
          tone={notice.tone}
          dismiss={() => setNotice({ ...notice, leaving: true })}
        />
      )}
    </ToastContext.Provider>
  );
}

export function CopyButton({
  value,
  label = "Copy",
  success = "Copied",
  ariaLabel,
}) {
  const notify = useToast();
  const [state, setState] = useState("idle");
  useEffect(() => {
    if (state !== "copied") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState("copied");
      notify(success);
    } catch {
      setState("manual");
    }
  }

  return (
    <>
      <button
        className="action"
        type="button"
        aria-label={ariaLabel}
        onClick={copy}
      >
        {state === "copied" ? (
          <>
            <Check />
            {success}
          </>
        ) : (
          <>
            <Copy />
            {label}
          </>
        )}
      </button>
      {state === "manual" && (
        <label className="manual-copy">
          Copy manually
          <input
            readOnly
            value={value}
            onFocus={(event) => event.target.select()}
          />
        </label>
      )}
    </>
  );
}

export function Skeleton({ width = "100%", height = "1em" }) {
  return (
    <span className="skeleton" aria-hidden="true" style={{ width, height }} />
  );
}

export function Modal({ title, children, onClose }) {
  const ref = useRef(null);
  const id = useId();
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector("[data-initial-focus]")?.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal-body">
        <div className="modal-heading">
          <h2 id={id}>{title}</h2>
          <button className="round" aria-label="Close dialog" onClick={onClose}>
            <X />
          </button>
        </div>
        <ToastProvider>{children}</ToastProvider>
      </div>
    </dialog>
  );
}
