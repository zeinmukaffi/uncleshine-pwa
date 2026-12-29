import { Component, lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { getHomeRouteByRole, logoutUser } from "./services/authService";
import LoginPage from "./pages/LoginPage";
import OrdersPage from "./pages/OrdersPage";
import NewOrderPage from "./pages/NewOrderPage";
import OrderDetailPage from "./pages/OrderDetailPage";
import CapturePage from "./pages/CapturePage";

const GalleryPage = lazy(() => import("./pages/GalleryPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));

class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error("RouteErrorBoundary:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-dvh items-center justify-center bg-slate-50 p-6">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
            <h1 className="text-lg font-bold text-slate-900">
              Gagal Memuat Halaman
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Koneksi tidak stabil atau aplikasi baru diperbarui. Silakan muat
              ulang halaman.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 min-h-[48px] w-full cursor-pointer rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}

function PageFallback() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 p-6">
      <div className="flex flex-col items-center gap-3 text-slate-600">
        <div className="h-8 w-8 animate-spin rounded-full border-3 border-emerald-200 border-t-emerald-800" />
        <p className="text-sm font-medium">Memuat halaman...</p>
      </div>
    </div>
  );
}

function HomeRedirect() {
  const { user, role, loading, profileLoadFailed, retryProfile } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-50 p-6">
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-emerald-200 border-t-emerald-800" />
          <p className="text-sm font-medium">Memuat sesi...</p>
        </div>
      </div>
    );
  }
  if (user && !role && profileLoadFailed) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-sm rounded-2xl border border-yellow-300 bg-yellow-50 p-6 text-center shadow-xs">
          <h1 className="text-base font-bold text-yellow-950">
            Koneksi Lambat
          </h1>
          <p className="mt-1.5 text-sm text-yellow-900">
            Gagal memuat profil akun. Periksa koneksi internet Anda lalu coba
            lagi.
          </p>
          <div className="mt-4 grid gap-2">
            <button
              type="button"
              onClick={retryProfile}
              className="min-h-[48px] w-full cursor-pointer rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900"
            >
              Coba Lagi
            </button>
            <button
              type="button"
              onClick={logoutUser}
              className="min-h-[48px] w-full cursor-pointer rounded-xl border border-yellow-400 bg-white px-4 text-sm font-medium text-yellow-950 hover:bg-yellow-100"
            >
              Logout
            </button>
          </div>
        </div>
      </main>
    );
  }
  if (!user || !role) return <Navigate to="/login" replace />;
  return <Navigate to={getHomeRouteByRole(role)} replace />;
}

function App() {
  useEffect(() => {
    try {
      sessionStorage.removeItem("us_preload_reload");
    } catch {
      // Ignore storage access errors in restricted webviews
    }
  }, []);

  return (
    <AuthProvider>
      <BrowserRouter>
        <RouteErrorBoundary>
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
        </RouteErrorBoundary>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
