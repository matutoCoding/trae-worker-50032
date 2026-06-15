import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Layout from '@/components/Layout';
import InputPage from '@/pages/InputPage';
import FermentationPage from '@/pages/FermentationPage';
import DashboardPage from '@/pages/DashboardPage';
import AgingPage from '@/pages/AgingPage';
import RecipePage from '@/pages/RecipePage';

export default function App() {
  return (
    <Router>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Navigate to="/input" replace />} />
          <Route path="/input" element={<InputPage />} />
          <Route path="/fermentation" element={<FermentationPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/aging" element={<AgingPage />} />
          <Route path="/recipes" element={<RecipePage />} />
        </Route>
      </Routes>
    </Router>
  );
}
