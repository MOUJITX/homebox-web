import { Navigate, Route, Routes } from "react-router";
import { Toaster } from "sonner";
import { AuthProvider } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import RoleGuard from "@/components/RoleGuard";
import AppShell from "@/components/AppShell";
import SessionExpiredDialog from "@/components/SessionExpiredDialog";
import LoginPage from "@/pages/LoginPage";
import OidcCallbackPage from "@/pages/OidcCallbackPage";
import ChangePasswordPage from "@/pages/ChangePasswordPage";
import DashboardPage from "@/pages/DashboardPage";
import MembersPage from "@/pages/MembersPage";
import RolesPage from "@/pages/RolesPage";
import ProfilePage from "@/pages/ProfilePage";
import ExpirationPage from "@/pages/ExpirationPage";
import AssetsPage from "@/pages/AssetsPage";
import FilesPage from "@/pages/FilesPage";
import InvoicesPage from "@/pages/InvoicesPage";
import SettingsPage from "@/pages/SettingsPage";
import NotificationsPage from "@/pages/NotificationsPage";
import MedicationsPage from "@/pages/MedicationsPage";
import SubscriptionsPage from "@/pages/SubscriptionsPage";
import MedicalRecordsPage from "@/pages/MedicalRecordsPage";
import ArchivesPage from "@/pages/ArchivesPage";
import BooksPage from "@/pages/BooksPage";
import TripsPage from "@/pages/TripsPage";
import OAuthConsentPage from "@/pages/OAuthConsentPage";

const App = () => (
  <AuthProvider>
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/change-password" element={<ChangePasswordPage />} />
      <Route path="/oidc/callback" element={<OidcCallbackPage />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/oauth/consent" element={<OAuthConsentPage />} />
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/expiration" element={<ExpirationPage />} />
          <Route path="/medications" element={<MedicationsPage />} />
          <Route path="/assets" element={<AssetsPage />} />
          <Route path="/invoices" element={<InvoicesPage />} />
          <Route path="/subscriptions" element={<SubscriptionsPage />} />
          <Route path="/medical-records" element={<MedicalRecordsPage />} />
          <Route path="/archives" element={<ArchivesPage />} />
          <Route path="/books" element={<BooksPage />} />
          <Route path="/trips" element={<TripsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route element={<RoleGuard requiredRole="root" />}>
            <Route path="/files" element={<FilesPage />} />
            <Route path="/members" element={<MembersPage />} />
            <Route path="/roles" element={<RolesPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
    <Toaster position="top-right" richColors />
    <SessionExpiredDialog />
  </AuthProvider>
);

export default App;
