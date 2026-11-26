import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api.js';
import { useAuth } from '@/lib/auth.jsx';
import Field from '@/components/ui/Field.jsx';
import { toast } from '@/components/ui/toast.jsx';
import Icon from './Icons.jsx';
import { setDashboardExit, useDash } from './ctx.js';

// Move focus to the first field flagged invalid once React has rendered the errors.
const focusInvalid = (root) => requestAnimationFrame(() => root.current?.querySelector('[aria-invalid="true"]')?.focus());

function PasswordCard() {
  const formRef = useRef(null);
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const on = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setErrors((x) => ({ ...x, [k]: undefined })); };

  const submit = async (e) => {
    e.preventDefault();
    const v = {};
    if (!form.current) v.current = 'Enter your current password.';
    if (form.next.length < 8) v.next = 'Use at least 8 characters.';
    if (form.confirm !== form.next) v.confirm = "Passwords don't match.";
    if (Object.keys(v).length) { setErrors(v); focusInvalid(formRef); return; }
    if (saving) return;
    setSaving(true);
    try {
      await api.me.changePassword({ currentPassword: form.current, newPassword: form.next });
      toast('Password updated.', 'success');
      setForm({ current: '', next: '', confirm: '' });
      setErrors({});
    } catch (ex) {
      if (ex instanceof ApiError && ex.fields) {
        setErrors({ current: ex.fields.currentPassword, next: ex.fields.newPassword });
        focusInvalid(formRef);
      } else if (ex instanceof ApiError && ex.status === 401) {
        setErrors({ current: 'That current password is not right.' });
        focusInvalid(formRef);
      } else {
        toast(ex.message || "Couldn't change the password.", 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card dash-card" aria-labelledby="pw-h">
      <h2 id="pw-h" className="dash-card__title">Change password</h2>
      <form ref={formRef} onSubmit={submit} noValidate>
        <Field label="Current password" error={errors.current}>
          {(p) => <input className="input" {...p} type="password" autoComplete="current-password" value={form.current} onChange={on('current')} />}
        </Field>
        <Field label="New password" hint="At least 8 characters." error={errors.next}>
          {(p) => <input className="input" {...p} type="password" autoComplete="new-password" value={form.next} onChange={on('next')} />}
        </Field>
        <Field label="Confirm new password" error={errors.confirm}>
          {(p) => <input className="input" {...p} type="password" autoComplete="new-password" value={form.confirm} onChange={on('confirm')} />}
        </Field>
        <button type="submit" className="btn btn--dark" aria-disabled={saving || undefined}>{saving ? 'Updating…' : 'Update password'}</button>
      </form>
    </section>
  );
}

function DangerZone({ creator }) {
  const { logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const ready = typed.trim() === creator.handle && password.length > 0;
  const triggerRef = useRef(null);
  const typedRef = useRef(null);
  const passwordRef = useRef(null);
  const closedByUser = useRef(false);

  // The trigger unmounts when the form opens (and vice versa), so hand focus over explicitly.
  useEffect(() => {
    if (open) typedRef.current?.focus();
    else if (closedByUser.current) { closedByUser.current = false; triggerRef.current?.focus(); }
  }, [open]);

  const del = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!ready) { (typed.trim() === creator.handle ? passwordRef : typedRef).current?.focus(); return; }
    setBusy(true);
    setErr('');
    try {
      await api.me.deleteAccount({ password });
      toast('Your account has been deleted. Goodbye, and thanks for the chai.', 'success');
      setDashboardExit('/');
      try { await logout(); } catch { /* session is already gone */ }
    } catch (ex) {
      setErr(ex.fields?.password || (ex.status === 401 || ex.status === 403 ? 'That password is not right.' : ex.message));
      setBusy(false);
      requestAnimationFrame(() => passwordRef.current?.focus());
    }
  };

  return (
    <section className="card dash-card dash-danger" aria-labelledby="danger-h">
      <h2 id="danger-h" className="dash-card__title"><Icon name="alert" size={22} /> Danger zone</h2>
      <p>Deleting your account removes your page, supporters and history for good. There's no undo. Money already sent to your UPI ID stays with you, of course.</p>
      {!open ? (
        <button type="button" ref={triggerRef} className="btn btn--white" onClick={() => setOpen(true)}><Icon name="trash" size={18} /> Delete my account…</button>
      ) : (
        <form onSubmit={del} noValidate className="dash-danger__form">
          <Field label={`Type your handle (${creator.handle}) to confirm`}>
            {(p) => <input ref={typedRef} className="input" {...p} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} />}
          </Field>
          <Field label="Your password" error={err}>
            {(p) => <input ref={passwordRef} className="input" {...p} type="password" autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setErr(''); }} />}
          </Field>
          <div className="row">
            <button type="submit" className="btn btn--kulhad" aria-disabled={!ready || busy || undefined}>{busy ? 'Deleting…' : 'Delete forever'}</button>
            <button type="button" className="btn btn--ghost" aria-disabled={busy || undefined} onClick={() => { if (busy) return; closedByUser.current = true; setOpen(false); setTyped(''); setPassword(''); setErr(''); }}>Keep my account</button>
          </div>
        </form>
      )}
    </section>
  );
}

export default function Account() {
  const { creator } = useDash();
  const { logout } = useAuth();
  const [busy, setBusy] = useState(false);

  const out = async () => {
    if (busy) return;
    setBusy(true);
    setDashboardExit('/'); // the dashboard guard then sends us home instead of to /login
    try { await logout(); } catch { /* cookie may already be invalid */ }
  };

  return (
    <div className="dash-page dash-narrow">
      <section className="card dash-card" aria-labelledby="acct-h">
        <h2 id="acct-h" className="dash-card__title">Your account</h2>
        <Field label="Email" hint="Used to log in. Contact us if you need to change it.">
          {(p) => <input className="input" {...p} value={creator.email || ''} readOnly />}
        </Field>
        <Field label="Handle" hint="Your page lives at this address. Handles can't be changed.">
          {(p) => <input className="input" {...p} value={`${window.location.host}/${creator.handle}`} readOnly />}
        </Field>
        <button type="button" className="btn btn--white" onClick={out} aria-disabled={busy || undefined}><Icon name="logout" size={18} /> {busy ? 'Logging out…' : 'Log out'}</button>
      </section>

      <PasswordCard />
      <DangerZone creator={creator} />
    </div>
  );
}
