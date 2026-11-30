import { Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { StudioProvider } from "@/context/StudioContext";
import { useStudio } from "@/context/useStudio";
import { AppShell } from "@/components/AppShell";
import LandingPage from "@/routes/LandingPage";
import { LoginPage, RegisterPage } from "@/routes/AuthPages";
import OverviewPage from "@/routes/workspace/OverviewPage";
import TutorPage from "@/routes/workspace/TutorPage";
import LibraryPage from "@/routes/workspace/LibraryPage";
import PracticePage from "@/routes/workspace/PracticePage";
import ConceptsPage from "@/routes/workspace/ConceptsPage";
import NotesPage from "@/routes/workspace/NotesPage";
import AnalyticsPage from "@/routes/workspace/AnalyticsPage";
import SettingsPage from "@/routes/workspace/SettingsPage";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useStudio();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B1020] flex items-center justify-center text-xs font-mono text-sky-400">
        Loading LUMINA Studio...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <StudioProvider>
      <Toaster theme="dark" position="top-right" richColors />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route
          path="/workspace"
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<OverviewPage />} />
          <Route path="tutor" element={<TutorPage />} />
          <Route path="tutor/:conversationId" element={<TutorPage />} />
          <Route path="library" element={<LibraryPage />} />
          <Route path="practice" element={<PracticePage />} />
          <Route path="concepts" element={<ConceptsPage />} />
          <Route path="notes" element={<NotesPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </StudioProvider>
  );
}

export default App;
