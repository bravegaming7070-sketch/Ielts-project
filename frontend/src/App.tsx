import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider } from './controllers/AppController';
import { Navbar } from './views/components/Navbar';
import { Footer } from './views/components/Footer';
import { GlobalModals } from './views/components/GlobalModals';
import { HomePage } from './views/pages/HomePage';
import { IeltsHubPage } from './views/pages/IeltsHubPage';
import { ReadingTestPage } from './views/pages/ReadingTestPage';
import { ListeningTestPage } from './views/pages/ListeningTestPage';
import { WritingTestPage } from './views/pages/WritingTestPage';
import { SpeakingTestPage } from './views/pages/SpeakingTestPage';
import { CalculatorsPage } from './views/pages/CalculatorsPage';
import { FlashcardsPage } from './views/pages/FlashcardsPage';
import { ToolsPage } from './views/pages/ToolsPage';
import { DailyChallengePage } from './views/pages/DailyChallengePage';
import { ProgressPage } from './views/pages/ProgressPage';

const AppLayout: React.FC = () => {
  const location = useLocation();
  const isExamMode = location.pathname.startsWith('/test/');

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {!isExamMode && <Navbar />}
      <div style={{ flex: '1 0 auto' }}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/ielts" element={<IeltsHubPage />} />
          <Route path="/ielts/:skill" element={<IeltsHubPage />} />
          <Route path="/test/reading/:testId" element={<ReadingTestPage />} />
          <Route path="/test/listening/:testId" element={<ListeningTestPage />} />
          <Route path="/test/writing/:testId" element={<WritingTestPage />} />
          <Route path="/test/speaking/:testId" element={<SpeakingTestPage />} />
          <Route path="/calculators" element={<CalculatorsPage />} />
          <Route path="/calculators/:type" element={<CalculatorsPage />} />
          <Route path="/flashcards" element={<FlashcardsPage />} />
          <Route path="/tools" element={<ToolsPage />} />
          <Route path="/tools/:toolId" element={<ToolsPage />} />
          <Route path="/daily-challenge" element={<DailyChallengePage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      {!isExamMode && <Footer />}
      <GlobalModals />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppLayout />
      </AppProvider>
    </BrowserRouter>
  );
};

export default App;
