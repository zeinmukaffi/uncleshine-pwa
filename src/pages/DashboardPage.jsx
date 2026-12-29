import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BottomNav } from "../components/BottomNav";
import { EmptyState } from "../components/EmptyState";
import { MetricGridSkeleton } from "../components/Skeleton";
import { useAuth } from "../context/AuthContext";
import { logoutUser } from "../services/authService";
import { getDashboardMetrics } from "../services/dashboardService";
import { ORDER_STATUS_LABELS } from "../services/orderService";

function formatDate(ts) {
  if (!ts?.toDate) return "-";
  return ts.toDate().toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function DashboardPage() {
  const { profile, role } = useAuth();
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getDashboardMetrics();
      setMetrics(data);
    } catch (err) {
      console.error(err);
      setError("Gagal memuat metrik dashboard. Cek koneksi atau index Firestore.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchMetrics() {
      try {
        const data = await getDashboardMetrics();
        if (!cancelled) {
          setMetrics(data);
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setError("Gagal memuat metrik dashboard. Cek koneksi atau index Firestore.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchMetrics();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="app-shell bg-slate-50">
      <header className="safe-top sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold text-slate-900">
              Dashboard Owner
            </h1>
            <p className="truncate text-xs text-slate-500">
              {profile?.name} · <span className="capitalize">{role}</span>
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={loadMetrics}
              disabled={loading}
              className="min-h-[48px] cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Refresh
            </button>
            <button
              type="button"
              onClick={logoutUser}
              className="min-h-[48px] cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-4">
        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {loading ? (
          <MetricGridSkeleton />
        ) : metrics ? (
          <div className="grid gap-5">
            {/* Summary cards */}
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <p className="text-xs font-medium text-slate-500">
                  Order Hari Ini
                </p>
                <p className="mt-1 text-3xl font-bold tracking-tight text-emerald-800">
                  {metrics.todayTotal}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <p className="text-xs font-medium text-slate-500">
                  Order Bulan Ini
                </p>
                <p className="mt-1 text-3xl font-bold tracking-tight text-emerald-800">
                  {metrics.monthTotal}
                  {metrics.monthTruncated ? "+" : ""}
                </p>
                {metrics.monthTruncated && (
                  <p className="mt-1 text-[11px] font-medium text-yellow-900">
                    Dibatasi {metrics.monthQueryLimit} order terbaru
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <p className="text-xs font-medium text-slate-500">
                  Total Semua Order
                </p>
                <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
                  {metrics.totalOrdersAllTime}
                </p>
              </div>
            </section>

            {/* Status breakdown */}
            <section>
              <h2 className="mb-2.5 text-sm font-bold uppercase tracking-wide text-slate-600">
                Jumlah Order per Status
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {["waiting_before", "in_progress", "completed"].map(
                  (statusKey) => (
                    <div
                      key={statusKey}
                      className={[
                        "rounded-2xl border p-4 shadow-xs",
                        statusKey === "waiting_before"
                          ? "border-yellow-300 bg-yellow-50/70"
                          : statusKey === "completed"
                            ? "border-emerald-200 bg-emerald-50/60"
                            : "border-slate-200 bg-white",
                      ].join(" ")}
                    >
                      <p className="text-xs font-medium text-slate-600">
                        {ORDER_STATUS_LABELS[statusKey]}
                      </p>
                      <p className="mt-1 text-2xl font-bold text-slate-900">
                        {metrics.statusCounts[statusKey]}
                      </p>
                    </div>
                  )
                )}
              </div>
            </section>

            {/* Photo count per staff (month query) */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
              <h2 className="text-base font-bold text-slate-900">
                Jumlah Foto per Staff (Bulan Ini)
              </h2>
              {metrics.monthTruncated && (
                <p className="mt-1 text-xs font-medium text-yellow-900">
                  Dihitung dari {metrics.monthQueryLimit} order terbaru bulan ini.
                </p>
              )}

              {metrics.photoCountsByStaff.length === 0 ? (
                <div className="mt-3">
                  <EmptyState
                    title="Belum ada foto bulan ini"
                    description="Jumlah foto per staff akan muncul setelah ada foto diunggah."
                  />
                </div>
              ) : (
                <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                        <th className="px-3.5 py-2.5">Nama Staff</th>
                        <th className="px-3.5 py-2.5 text-right">Jumlah Foto</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {metrics.photoCountsByStaff.map((row) => (
                        <tr key={row.name} className="bg-white">
                          <td className="px-3.5 py-2.5 font-medium text-slate-900">
                            {row.name}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-bold text-emerald-800">
                            {row.count}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Completed orders missing photos.after.samping */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  Order Selesai Tanpa Foto After (Samping)
                </h2>
                <span
                  className={[
                    "rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                    metrics.missingAfterOrders.length > 0
                      ? "border-yellow-300 bg-yellow-50 text-yellow-900"
                      : "border-emerald-200 bg-emerald-50 text-emerald-900",
                  ].join(" ")}
                >
                  {metrics.missingAfterOrders.length}
                </span>
              </div>

              {metrics.completedScanTruncated && (
                <p className="mt-1 text-xs font-medium text-yellow-900">
                  Dipindai dari {metrics.completedScanLimit} order selesai terbaru.
                </p>
              )}

              {metrics.missingAfterOrders.length === 0 ? (
                <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm font-medium text-emerald-900">
                  Semua order selesai sudah memiliki foto After samping.
                </p>
              ) : (
                <ul className="mt-3 grid gap-2.5">
                  {metrics.missingAfterOrders.map((order) => (
                    <li key={order.id}>
                      <Link
                        to={`/orders/${order.id}`}
                        className="flex min-h-[48px] flex-col justify-center rounded-xl border border-yellow-300 bg-yellow-50 px-3.5 py-2.5 transition-colors hover:bg-yellow-100/80"
                      >
                        <span className="text-sm font-bold text-yellow-950">
                          Nota {order.notaNumber} — {order.brandModel} →
                        </span>
                        <span className="mt-0.5 text-xs text-yellow-900/80">
                          {order.id} · Diinput oleh {order.createdByName || "-"} ·{" "}
                          {formatDate(order.createdAt)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        ) : null}
      </main>

      <BottomNav />
    </div>
  );
}

export default DashboardPage;
