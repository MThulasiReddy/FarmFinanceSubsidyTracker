import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { LoadingSpinner } from "./components/ui";
import { AuthProvider, useAuth } from "./context/AuthContext";
import DashboardLayout from "./layouts/DashboardLayout";
import AdminApplicationsPage from "./pages/AdminApplicationsPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import AdminFarmersPage from "./pages/AdminFarmersPage";
import AdminSchemesPage from "./pages/AdminSchemesPage";
import AIAdvisorPage from "./pages/AIAdvisorPage";
import CropsPage from "./pages/CropsPage";
import FarmerDashboardPage from "./pages/FarmerDashboardPage";
import FarmsPage from "./pages/FarmsPage";
import LoansPage from "./pages/LoansPage";
import LoginPage from "./pages/LoginPage";
import NotificationsPage from "./pages/NotificationsPage";
import ProfilePage from "./pages/ProfilePage";
import RegisterPage from "./pages/RegisterPage";
import ReportsPage from "./pages/ReportsPage";
import SubsidiesPage from "./pages/SubsidiesPage";
import TransactionsPage from "./pages/TransactionsPage";

function ProtectedRoute({ children, allowRole }) {
  const { isAuthenticated, user, loading } = useAuth();
  if (loading) return <LoadingSpinner label="Verifying session..." />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (allowRole && user?.role !== allowRole) {
    return <Navigate to={user?.role === "admin" ? "/admin" : "/dashboard"} replace />;
  }
  return children;
}

function HomeRedirect() {
  const { isAuthenticated, user, loading } = useAuth();
  if (loading) return <LoadingSpinner />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={user?.role === "admin" ? "/admin" : "/dashboard"} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/" element={<HomeRedirect />} />

          <Route
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            {/* Farmer Routes */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute allowRole="farmer">
                  <FarmerDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/farms"
              element={
                <ProtectedRoute allowRole="farmer">
                  <FarmsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/crops"
              element={
                <ProtectedRoute allowRole="farmer">
                  <CropsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/transactions"
              element={
                <ProtectedRoute allowRole="farmer">
                  <TransactionsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/loans"
              element={
                <ProtectedRoute allowRole="farmer">
                  <LoansPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/subsidies"
              element={
                <ProtectedRoute allowRole="farmer">
                  <SubsidiesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports"
              element={
                <ProtectedRoute allowRole="farmer">
                  <ReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/ai-advisor"
              element={
                <ProtectedRoute allowRole="farmer">
                  <AIAdvisorPage />
                </ProtectedRoute>
              }
            />

            {/* Admin Routes */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowRole="admin">
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/farmers"
              element={
                <ProtectedRoute allowRole="admin">
                  <AdminFarmersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/schemes"
              element={
                <ProtectedRoute allowRole="admin">
                  <AdminSchemesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/applications"
              element={
                <ProtectedRoute allowRole="admin">
                  <AdminApplicationsPage />
                </ProtectedRoute>
              }
            />

            {/* Shared Routes */}
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>

          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
