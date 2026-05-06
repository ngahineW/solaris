import { Routes, Route, Navigate } from 'react-router-dom';
import Marketing from './pages/Marketing';
import Onboarding from './pages/Onboarding';
import WebApp from './pages/WebApp';
import Mobile from './pages/Mobile';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Marketing />} />
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="/app/*" element={<WebApp />} />
      <Route path="/mobile" element={<Mobile />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
