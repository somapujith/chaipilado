import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__grid">
          <div>
            <div style={{ color: 'var(--marigold-500)' }}><Logo size="lg" /></div>
            <p className="deva" lang="hi" style={{ fontSize: 'var(--fs-xl)', margin: 'var(--s-3) 0 var(--s-2)' }}>चाय पिला दो</p>
            <p style={{ maxWidth: 320, color: 'var(--ink-300)' }}>Fund your creative work, one chai at a time. 0% platform fee — every rupee goes straight to the creator's UPI.</p>
          </div>
          <div>
            <h2 className="footer__title">Product</h2>
            <ul>
              <li><Link to="/signup">Start my page</Link></li>
              <li><Link to="/explore">Explore creators</Link></li>
              <li><Link to="/tools/upi-qr">UPI QR generator</Link></li>
              <li><Link to="/pricing">Pricing</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="footer__title">Company</h2>
            <ul>
              <li><Link to="/about">About</Link></li>
              <li><Link to="/login">Log in</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="footer__title">Legal</h2>
            <ul>
              <li><Link to="/terms">Terms</Link></li>
              <li><Link to="/privacy">Privacy</Link></li>
            </ul>
          </div>
        </div>
        <div className="footer__bottom">
          <span>© {new Date().getFullYear()} ChaiPilaDo. Made with chai, in India.</span>
          <span>Free for creators. Free for supporters. Always.</span>
        </div>
      </div>
    </footer>
  );
}
