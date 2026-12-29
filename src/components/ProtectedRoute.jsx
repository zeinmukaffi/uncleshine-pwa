import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getHomeRouteByRole, logoutUser } from "../services/authService";

export function ProtectedRoute({ allowedRoles, children }) {
  const { user, role, loading, authError, profileLoadFailed, retryProfile } =
    useAuth();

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
            {authError ||
              "Gagal memuat profil akun. Periksa koneksi internet lalu coba lagi."}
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

  if (!user || !role) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to={getHomeRouteByRole(role)} replace />;
  }

  return children;
}
