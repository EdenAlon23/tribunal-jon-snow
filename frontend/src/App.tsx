import { Link, Navigate, Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { Problem } from './components/Notices';
import { AgentsPage } from './pages/AgentsPage';
import { BuiltPage } from './pages/BuiltPage';
import { HomePage } from './pages/HomePage';
import { TourPage } from './pages/TourPage';
import { TrialPage } from './pages/TrialPage';
import { TrialsPage } from './pages/TrialsPage';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="tour" element={<Navigate to="/tour/the-gate" replace />} />
        <Route path="tour/:stop" element={<TourPage />} />
        <Route path="trials" element={<TrialsPage />} />
        <Route path="trials/:id" element={<TrialPage />} />
        <Route path="agents" element={<AgentsPage />} />
        <Route path="how-it-was-built" element={<BuiltPage />} />
        <Route path="*" element={<Problem title="This page does not exist"><p>Go to <Link to="/">the front page</Link>.</p></Problem>} />
      </Route>
    </Routes>
  );
}
