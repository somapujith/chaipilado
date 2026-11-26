import { useEffect, useRef, useState } from 'react';

// Tiny global toast bus:  import { toast } from '@/components/ui/toast';  toast('Link copied!', 'success')
// Errors stay longer (they carry information), every toast can be dismissed, and the timer pauses on hover/focus.
let listeners = [];
let nextId = 1;

export function toast(message, kind = 'info', ms) {
  const t = { id: nextId++, message, kind, ms: ms ?? (kind === 'error' ? 8000 : 3500) };
  listeners.forEach((l) => l({ type: 'add', toast: t }));
}

function ToastItem({ t, onDone }) {
  const [paused, setPaused] = useState(false);
  const remaining = useRef(t.ms);
  const startedAt = useRef(0);

  useEffect(() => {
    if (paused) return undefined;
    startedAt.current = Date.now();
    const timer = setTimeout(() => onDone(t.id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(1000, remaining.current - (Date.now() - startedAt.current));
    };
  }, [paused, t.id, onDone]);

  const cls = `toast${t.kind === 'error' ? ' toast--error' : t.kind === 'success' ? ' toast--success' : ''}`;
  return (
    <div
      className={cls}
      role={t.kind === 'error' ? 'alert' : undefined}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span className="toast__msg">{t.message}</span>
      <button type="button" className="toast__close" aria-label="Dismiss notification" onClick={() => onDone(t.id)}>×</button>
    </div>
  );
}

export function Toaster() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const l = (e) => setItems((cur) => (e.type === 'add' ? [...cur, e.toast].slice(-3) : cur.filter((t) => t.id !== e.id)));
    listeners.push(l);
    return () => { listeners = listeners.filter((x) => x !== l); };
  }, []);
  const remove = (id) => listeners.forEach((l) => l({ type: 'remove', id }));
  return (
    <div className="toaster" role="status" aria-live="polite">
      {items.map((t) => <ToastItem key={t.id} t={t} onDone={remove} />)}
    </div>
  );
}

/** Copy text to clipboard and toast the result. */
export async function copyText(text, okMsg = 'Copied!') {
  try {
    await navigator.clipboard.writeText(text);
    toast(okMsg, 'success');
    return true;
  } catch {
    toast("Couldn't copy — select and copy manually", 'error');
    return false;
  }
}
