import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { getHomeRouteByRole } from "./services/authService";
import LoginPage from "./pages/LoginPage";
import OrdersPage from "./pages/OrdersPage";
import NewOrderPage from "./pages/NewOrderPage";
import OrderDetailPage from "./pages/OrderDetailPage";
import CapturePage from "./pages/CapturePage";

const GalleryPage = lazy(() => import("./pages/GalleryPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));

function PageFallback() {
  return <p style={{ padding: 24, fontFamily: "sans-serif" }}>Memuat halaman...</p>;
}

function HomeRedirect() {
  const { user, role, loading } = useAuth();
  if (loading) return <p style={{ padding: 24 }}>Memuat sesi...</p>;
  if (!user || !role) return <Navigate to="/login" replace />;
  return <Navigate to={getHomeRouteByRole(role)} replace />;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/orders"
              element={
                <ProtectedRoute allowedRoles={["staff", "admin", "owner"]}>
                  <OrdersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/orders/new"
              element={
                <ProtectedRoute allowedRoles={["staff", "admin"]}>
                  <NewOrderPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/orders/:id"
              element={
                <ProtectedRoute allowedRoles={["staff", "admin", "owner"]}>
                  <OrderDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/orders/:id/capture"
              element={
                <ProtectedRoute allowedRoles={["staff", "admin"]}>
                  <CapturePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/gallery"
              element={
                <ProtectedRoute allowedRoles={["admin", "owner"]}>
                  <GalleryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute allowedRoles={["owner"]}>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute allowedRoles={["owner"]}>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<HomeRedirect />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
