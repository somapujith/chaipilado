import { Outlet, useLocation } from 'react-router-dom';
import { Suspense, useEffect, useRef } from 'react';
import Navbar from './Navbar.jsx';
import Footer from './Footer.jsx';
import ChaiCup from './ChaiCup.jsx';
import { Toaster } from './toast.jsx';

// Pages are lazy-loaded. The Suspense boundary lives INSIDE the layout so the navbar/footer never flash away
// while a page chunk loads, and <main> (which we focus on navigation) always exists.
function PageFallback() {
  return (
    <div style={{ display: 'grid', placeItems: 'center', minHeight: '60vh' }} role="status" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <ChaiCup size={96} />
    </div>
  );
}

/** Site chrome. Routes listed in `NO_FOOTER` render without footer (app-like screens). */
const NO_FOOTER = [/^\/dashboard/, /^\/signup/, /^\/login/, /^\/onboarding/];
/** Auth screens bring their own branded rail, so the site navbar is hidden there. */
const NO_NAV = [/^\/signup/, /^\/login/];

export default function Layout() {
  const { pathname } = useLocation();
  const mainRef = useRef(null);
  const firstRender = useRef(true);

  // SPA route change: scroll to top and move focus to <main> so keyboard / screen-reader users land on the new page
  // (skipped on the very first render so a normal page load keeps the browser's own focus behaviour).
  useEffect(() => {
    window.scrollTo(0, 0);
    if (firstRender.current) { firstRender.current = false; return; }
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  const bare = NO_FOOTER.some((r) => r.test(pathname));
  const noNav = NO_NAV.some((r) => r.test(pathname));
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      {!noNav && <Navbar />}
      <main id="main" ref={mainRef} tabIndex={-1} className="page-main" style={noNav ? { '--nav-h': '0px' } : undefined}>
        <Suspense fallback={<PageFallback />}><Outlet /></Suspense>
      </main>
      {!bare && <Footer />}
      <Toaster />
    </>
  );
}
