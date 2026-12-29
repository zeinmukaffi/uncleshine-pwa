import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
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

const CARD_STYLE = {
  border: "1px solid #cbd5e1",
  borderRadius: 8,
  padding: 14,
  background: "#f8fafc",
};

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
    <main
      style={{
        padding: 20,
        fontFamily: "sans-serif",
        maxWidth: 900,
        margin: "0 auto",
        textAlign: "left",
        background: "#ffffff",
        color: "#0f172a",
      }}
    >
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 16,
          paddingBottom: 12,
          borderBottom: "1px solid #e2e8f0",
        }}
      >
        <div>
          <h1 style={{ margin: "0 0 4px", fontSize: 24, color: "#0f172a" }}>
            Dashboard Owner
          </h1>
          <p style={{ margin: 0, fontSize: 14, color: "#475569" }}>
            Halo, {profile?.name} ({role})
          </p>
        </div>

        <nav
          style={{
            display: "flex",
            gap: 12,
            flexWrap: "wrap",
            alignItems: "center",
            fontSize: 14,
          }}
        >
          <Link to="/orders">Antrean Order</Link>
          <Link to="/gallery">Galeri</Link>
          <Link to="/settings">Settings</Link>
          <button type="button" onClick={loadMetrics} disabled={loading}>
            Refresh
          </button>
          <button type="button" onClick={logoutUser}>
            Logout
          </button>
        </nav>
      </header>

      {error && (
        <p style={{ color: "#b91c1c", marginBottom: 12, fontSize: 14 }}>
          {error}
        </p>
      )}

      {loading ? (
        <p>Memuat metrik...</p>
      ) : metrics ? (
        <div style={{ display: "grid", gap: 20 }}>
          {/* Summary cards */}
          <section
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
              gap: 12,
            }}
          >
            <div style={CARD_STYLE}>
              <div style={{ fontSize: 13, color: "#475569" }}>Order Hari Ini</div>
              <div style={{ fontSize: 28, fontWeight: "bold", color: "#166534" }}>
                {metrics.todayTotal}
              </div>
            </div>

            <div style={CARD_STYLE}>
              <div style={{ fontSize: 13, color: "#475569" }}>Order Bulan Ini</div>
              <div style={{ fontSize: 28, fontWeight: "bold", color: "#166534" }}>
                {metrics.monthTotal}
                {metrics.monthTruncated ? "+" : ""}
              </div>
              {metrics.monthTruncated && (
                <div style={{ fontSize: 11, color: "#854d0e" }}>
                  Dibatasi {metrics.monthQueryLimit} order terbaru
                </div>
              )}
            </div>

            <div style={CARD_STYLE}>
              <div style={{ fontSize: 13, color: "#475569" }}>
                Total Semua Order
              </div>
              <div style={{ fontSize: 28, fontWeight: "bold" }}>
                {metrics.totalOrdersAllTime}
              </div>
            </div>
          </section>

          {/* Status breakdown */}
          <section>
            <h2 style={{ fontSize: 18, margin: "0 0 10px", color: "#0f172a" }}>
              Jumlah Order per Status
            </h2>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                gap: 12,
              }}
            >
              {["waiting_before", "in_progress", "completed"].map((statusKey) => (
                <div key={statusKey} style={CARD_STYLE}>
                  <div style={{ fontSize: 13, color: "#475569" }}>
                    {ORDER_STATUS_LABELS[statusKey]}
                  </div>
                  <div style={{ fontSize: 24, fontWeight: "bold" }}>
                    {metrics.statusCounts[statusKey]}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Photo count per staff (month query) */}
          <section>
            <h2 style={{ fontSize: 18, margin: "0 0 6px", color: "#0f172a" }}>
              Jumlah Foto per Staff (Bulan Ini)
            </h2>
            {metrics.monthTruncated && (
              <p style={{ fontSize: 12, color: "#854d0e", marginBottom: 8 }}>
                Dihitung dari {metrics.monthQueryLimit} order terbaru bulan ini.
              </p>
            )}
            {metrics.photoCountsByStaff.length === 0 ? (
              <p style={{ fontSize: 14, color: "#475569" }}>
                Belum ada foto terunggah bulan ini.
              </p>
            ) : (
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 14,
                }}
              >
                <thead>
                  <tr style={{ background: "#f8fafc" }}>
                    <th
                      style={{
                        textAlign: "left",
                        padding: 8,
                        border: "1px solid #cbd5e1",
                      }}
                    >
                      Nama Staff
                    </th>
                    <th
                      style={{
                        textAlign: "right",
                        padding: 8,
                        border: "1px solid #cbd5e1",
                      }}
                    >
                      Jumlah Foto
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.photoCountsByStaff.map((row) => (
                    <tr key={row.name}>
                      <td
                        style={{
                          padding: 8,
                          border: "1px solid #cbd5e1",
                        }}
                      >
                        {row.name}
                      </td>
                      <td
                        style={{
                          padding: 8,
                          border: "1px solid #cbd5e1",
                          textAlign: "right",
                          fontWeight: "bold",
                        }}
                      >
                        {row.count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {/* Completed orders missing photos.after.samping */}
          <section>
            <h2 style={{ fontSize: 18, margin: "0 0 6px", color: "#0f172a" }}>
              Order Selesai Tanpa Foto After (Samping) (
              {metrics.missingAfterOrders.length})
            </h2>
            {metrics.completedScanTruncated && (
              <p style={{ fontSize: 12, color: "#854d0e", marginBottom: 8 }}>
                Dipindai dari {metrics.completedScanLimit} order selesai terbaru.
              </p>
            )}
            {metrics.missingAfterOrders.length === 0 ? (
              <p style={{ fontSize: 14, color: "#166534" }}>
                Semua order selesai sudah memiliki foto After samping.
              </p>
            ) : (
              <ul
                style={{
                  listStyle: "none",
                  padding: 0,
                  margin: 0,
                  display: "grid",
                  gap: 8,
                }}
              >
                {metrics.missingAfterOrders.map((order) => (
                  <li
                    key={order.id}
                    style={{
                      border: "1px solid #fde047",
                      background: "#fef9c3",
                      borderRadius: 6,
                      padding: 10,
                    }}
                  >
                    <Link
                      to={`/orders/${order.id}`}
                      style={{ fontWeight: "bold", color: "#854d0e" }}
                    >
                      Nota {order.notaNumber} — {order.brandModel}
                    </Link>
                    <div style={{ fontSize: 12, color: "#713f12" }}>
                      {order.id} · Diinput oleh {order.createdByName || "-"} ·{" "}
                      {formatDate(order.createdAt)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}
    </main>
  );
}

export default DashboardPage;
