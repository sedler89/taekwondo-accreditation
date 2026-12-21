import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { NotificationProvider } from "./contexts/NotificationContext";
import { ToastProvider } from "./contexts/ToastContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import Login from "./components/Login";
import Landing from "./components/Landing";
import Dashboard from "./Dashboard";
import Moderation from "./components/Moderation";
import ModerationCompare from "./components/ModerationCompare";
import Settings from "./components/Settings";
import Clubs from "./components/Clubs";
import ClubDetail from "./components/ClubDetail";
import Accounts from "./components/Accounts";
import CreateCoach from "./components/CreateCoach";
import EditCoach from "./components/EditCoach";
import EditAthlete from "./components/EditAthlete";
import ChangePassword from "./components/ChangePassword";
import PasswordResetRequests from "./components/PasswordResetRequests";
import ForgotPassword from "./components/ForgotPassword";
import References from "./components/References";
import AthleteTransfer from "./components/AthleteTransfer";
import DeletionRequests from "./components/DeletionRequests";
import Accreditation from "./components/Accreditation";
import AuditLogs from "./components/AuditLogs";
import Notifications from "./components/Notifications";
import MyProfile from "./components/MyProfile";
import MyRequests from "./components/MyRequests";
import MyAthletes from "./components/MyAthletes";
import Search from "./components/Search";
import AdminUsers from "./components/AdminUsers";
import PublicAthleteProfile from "./components/PublicAthleteProfile";
import PublicCoachProfile from "./components/PublicCoachProfile";
import Restore from "./components/Restore";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" />;
}

// Мы в EXE-приложении (Electron)?
const isElectron = typeof window !== "undefined" && window.navigator.userAgent.includes("Electron");

function AppRoutes() {
  const { isAuthenticated, user } = useAuth();

  return (
    <Routes>
      <Route
        path="/"
        element={
          isElectron
            ? (isAuthenticated
              ? user?.role === "athlete"
                ? <Navigate to="/my-profile" />
                : <Navigate to="/dashboard" />
              : <Navigate to="/login" />)
            : (isAuthenticated
              ? user?.role === "athlete"
                ? <Navigate to="/my-profile" />
                : <Navigate to="/dashboard" />
              : <Landing />)
        }
      />
      <Route
        path="/login"
        element={
          isAuthenticated
            ? user?.role === "athlete"
              ? <Navigate to="/my-profile" />
              : <Navigate to="/dashboard" />
            : <Login />
        }
      />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            {user?.role === "athlete" ? <Navigate to="/my-profile" /> : <Dashboard />}
          </ProtectedRoute>
        }
      />
      <Route
        path="/my-profile"
        element={
          <ProtectedRoute>
            <MyProfile />
          </ProtectedRoute>
        }
      />
      <Route
        path="/moderation"
        element={
          <ProtectedRoute>
            <Moderation />
          </ProtectedRoute>
        }
      />
      <Route
        path="/moderation/:versionId"
        element={
          <ProtectedRoute>
            <ModerationCompare />
          </ProtectedRoute>
        }
      />
      <Route
        path="/moderation/:versionId/view"
        element={
          <ProtectedRoute>
            <ModerationCompare />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <Settings />
          </ProtectedRoute>
        }
      />
      <Route
        path="/clubs"
        element={
          <ProtectedRoute>
            <Clubs />
          </ProtectedRoute>
        }
      />
      <Route
        path="/clubs/:id"
        element={
          <ProtectedRoute>
            <ClubDetail />
          </ProtectedRoute>
        }
      />
      <Route
        path="/accounts"
        element={
          <ProtectedRoute>
            <Accounts />
          </ProtectedRoute>
        }
      />
      <Route
        path="/create-coach"
        element={
          <ProtectedRoute>
            <CreateCoach />
          </ProtectedRoute>
        }
      />
      <Route
        path="/coach/:coachId/edit"
        element={
          <ProtectedRoute>
            <EditCoach />
          </ProtectedRoute>
        }
      />
      <Route
        path="/change-password"
        element={
          <ProtectedRoute>
            <ChangePassword />
          </ProtectedRoute>
        }
      />
      <Route path="/password-reset" element={<PasswordResetRequests />} />
      <Route path="/password-reset-requests" element={<PasswordResetRequests />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/restore" element={<Restore />} />
      <Route
        path="/references"
        element={
          <ProtectedRoute>
            <References />
          </ProtectedRoute>
        }
      />
      <Route
        path="/athletes/:athleteId/transfer"
        element={
          <ProtectedRoute>
            <AthleteTransfer />
          </ProtectedRoute>
        }
      />
      <Route
        path="/deletion-requests"
        element={
          <ProtectedRoute>
            <DeletionRequests />
          </ProtectedRoute>
        }
      />
      <Route
        path="/archive"
        element={
          <ProtectedRoute>
            <DeletionRequests />
          </ProtectedRoute>
        }
      />
      <Route
        path="/accreditation/:athleteId?"
        element={
          <ProtectedRoute>
            <Accreditation />
          </ProtectedRoute>
        }
      />
      <Route
        path="/audit-logs"
        element={
          <ProtectedRoute>
            <AuditLogs />
          </ProtectedRoute>
        }
      />
      <Route
        path="/notifications"
        element={
          <ProtectedRoute>
            <Notifications />
          </ProtectedRoute>
        }
      />
      <Route
        path="/my-requests"
        element={
          <ProtectedRoute>
            <MyRequests />
          </ProtectedRoute>
        }
      />
      <Route
        path="/my-athletes"
        element={
          <ProtectedRoute>
            <MyAthletes />
          </ProtectedRoute>
        }
      />
      <Route
        path="/search"
        element={
          <ProtectedRoute>
            <Search />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/users"
        element={
          <ProtectedRoute>
            <AdminUsers />
          </ProtectedRoute>
        }
      />
      <Route
        path="/athlete/:athleteId"
        element={
          <ProtectedRoute>
            <PublicAthleteProfile />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile/athlete/:athleteId"
        element={
          <ProtectedRoute>
            <PublicAthleteProfile />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile/athlete/:athleteId/edit"
        element={
          <ProtectedRoute>
            <EditAthlete />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile/coach/:coachId"
        element={
          <ProtectedRoute>
            <PublicCoachProfile />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <ThemeProvider>
          <NotificationProvider>
            <ToastProvider>
              <AppRoutes />
            </ToastProvider>
          </NotificationProvider>
        </ThemeProvider>
      </AuthProvider>
    </HashRouter>
  );
}

export default App;
