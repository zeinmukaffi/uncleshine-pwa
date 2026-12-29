import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getHomeRouteByRole, loginUser } from "../services/authService";

function LoginPage() {
  const { user, role, loading, authError, clearAuthError } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-slate-50 p-6">
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-emerald-200 border-t-emerald-800" />
          <p className="text-sm font-medium">Memuat sesi...</p>
        </div>
      </main>
    );
  }

  if (user && role) {
    return <Navigate to={getHomeRouteByRole(role)} replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    clearAuthError();
    setSubmitting(true);

    try {
      await loginUser(email.trim(), password);
    } catch (err) {
      console.error(err);
      setError("Email atau password salah. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  const displayError = error || authError;

  return (
    <main className="safe-top flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-4 py-8">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-800 text-lg font-bold tracking-tight text-white shadow-xs">
            US
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Uncle Shine
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Masuk ke sistem operasional workshop
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid gap-4">
          <label className="grid gap-1.5 text-sm font-medium text-slate-700">
            Email
            <input
              type="email"
              placeholder="nama@uncleshine.id"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
            />
          </label>

          <label className="grid gap-1.5 text-sm font-medium text-slate-700">
            Password
            <input
              type="password"
              placeholder="Masukkan password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
            />
          </label>

          {displayError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
            >
              {displayError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 min-h-[48px] w-full cursor-pointer rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-900 disabled:cursor-wait disabled:opacity-60"
          >
            {submitting ? "Memproses..." : "Masuk"}
          </button>
        </form>
      </div>
      <p className="mt-6 text-xs text-slate-400">
        Akun dikelola oleh Owner Uncle Shine
      </p>
    </main>
  );
}

export default LoginPage;
