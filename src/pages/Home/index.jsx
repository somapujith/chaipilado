import { useEffect } from 'react';
import './Home.css';
import Hero, { Marquee } from './Hero.jsx';
import { HowItWorks, Features, Featured, Compare, QrPromo, Faq, FinalCta } from './Sections.jsx';

export default function Home() {
  useEffect(() => {
    document.title = 'ChaiPilaDo — Chai pila do. Get support from fans over UPI, 0% fees';
  }, []);

  return (
    <div className="home">
      <Hero />
      <Marquee />
      <HowItWorks />
      <Features />
      <Featured />
      <Compare />
      <QrPromo />
      <Faq />
      <FinalCta />
    </div>
  );
}
