import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import Logo from './Logo.jsx';
import Button from './Button.jsx';
import Avatar from './Avatar.jsx';
import { useAuth } from '@/lib/auth.jsx';

const LINKS = [
  { to: '/explore', label: 'Explore creators' },
  { to: '/tools/upi-qr', label: 'UPI QR tool' },
  { to: '/pricing', label: 'Pricing' },
];

export default function Navbar() {
  const { creator, loading, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const burgerRef = useRef(null);
  useEffect(() => setOpen(false), [pathname]);

  // Escape closes the mobile menu and hands focus back to the button that opened it.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') { setOpen(false); burgerRef.current?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const links = LINKS.map((l) => (
    <NavLink key={l.to} to={l.to} className="nav__link">{l.label}</NavLink>
  ));
  const actions = loading ? null : creator ? (
    <>
      <NavLink to={`/${creator.handle}`} className="nav__link row" style={{ gap: 8 }}>
        <Avatar avatar={creator.avatar} name={creator.name} size={28} decorative /> My page
      </NavLink>
      <Button to="/dashboard" variant="dark" size="sm">Dashboard</Button>
      <Button variant="white" size="sm" onClick={logout}>Log out</Button>
    </>
  ) : (
    <>
      <Button to="/login" variant="ghost" size="sm">Log in</Button>
      <Button to="/signup" variant="dark" size="sm">Start my page</Button>
    </>
  );

  return (
    <header className="nav">
      <div className="container nav__inner">
        <Logo animated />
        <nav className="nav__links" aria-label="Main">{links}</nav>
        <div className="nav__spacer" />
        <div className="nav__actions">{actions}</div>
        <button ref={burgerRef} className="nav__burger" aria-expanded={open} aria-controls="nav-panel" aria-label="Menu" onClick={() => setOpen((o) => !o)}>
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            {open ? <path d="M4 4l14 14M18 4L4 18" /> : <path d="M3 6h16M3 11h16M3 16h16" />}
          </svg>
        </button>
      </div>
      <div id="nav-panel" className="nav__panel" hidden={!open}>
        {links}
        {creator ? (
          <>
            <NavLink to={`/${creator.handle}`} className="nav__link">My page</NavLink>
            <NavLink to="/dashboard" className="nav__link">Dashboard</NavLink>
            <button className="nav__link" onClick={logout} style={{ textAlign: 'left' }}>Log out</button>
          </>
        ) : (
          <>
            <NavLink to="/login" className="nav__link">Log in</NavLink>
            <Button to="/signup" variant="dark">Start my page</Button>
          </>
        )}
      </div>
    </header>
  );
}
