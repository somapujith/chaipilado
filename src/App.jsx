import { lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import Layout from './components/ui/Layout.jsx';

// Route registry — owned by the integrator. Each page lives in src/pages/<Name>/index.jsx (default export).
// Pages are lazy; <Layout> owns the Suspense boundary so the site chrome persists while a page chunk loads.
const Home = lazy(() => import('./pages/Home/index.jsx'));
const Explore = lazy(() => import('./pages/Explore/index.jsx'));
const Pricing = lazy(() => import('./pages/Pricing/index.jsx'));
const Signup = lazy(() => import('./pages/Onboarding/Signup.jsx'));
const Login = lazy(() => import('./pages/Onboarding/Login.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard/index.jsx'));
const UpiQr = lazy(() => import('./pages/UpiQr/index.jsx'));
const Creator = lazy(() => import('./pages/Creator/index.jsx'));
const About = lazy(() => import('./pages/Info/About.jsx'));
const Terms = lazy(() => import('./pages/Info/Terms.jsx'));
const Privacy = lazy(() => import('./pages/Info/Privacy.jsx'));
const NotFound = lazy(() => import('./pages/Info/NotFound.jsx'));

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="explore" element={<Explore />} />
        <Route path="pricing" element={<Pricing />} />
        <Route path="signup" element={<Signup />} />
        <Route path="login" element={<Login />} />
        <Route path="dashboard/*" element={<Dashboard />} />
        <Route path="tools/upi-qr" element={<UpiQr />} />
        <Route path="about" element={<About />} />
        <Route path="terms" element={<Terms />} />
        <Route path="privacy" element={<Privacy />} />
        <Route path="notfound" element={<NotFound />} />
        {/* creator pages live at the root, like buymeacoffee.com/<handle> — keep AFTER all fixed routes */}
        <Route path=":handle" element={<Creator />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
