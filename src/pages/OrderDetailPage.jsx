import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getOrderById, ORDER_STATUS_LABELS } from "../services/orderService";

function OrderDetailPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadDetail() {
      setLoading(true);
      setError("");
      try {
        const data = await getOrderById(id);
        if (cancelled) return;
        setOrder(data);
      } catch (err) {
        console.error(err);
        if (!cancelled) setError("Gagal memuat detail nota.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDetail();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return <p style={{ padding: 24, fontFamily: "sans-serif" }}>Memuat detail...</p>;
  }

  if (error) {
    return (
      <main style={{ padding: 24, fontFamily: "sans-serif" }}>
        <p style={{ color: "red" }}>{error}</p>
        <Link to="/orders">← Kembali ke Antrean</Link>
      </main>
    );
  }

  if (!order) {
    return (
      <main style={{ padding: 24, fontFamily: "sans-serif" }}>
        <p>Data nota tidak ditemukan.</p>
        <Link to="/orders">← Kembali ke Antrean</Link>
      </main>
    );
  }

  const createdLabel = order.createdAt?.toDate
    ? order.createdAt.toDate().toLocaleString("id-ID")
    : "-";

  return (
    <main
      style={{
        padding: 24,
        fontFamily: "sans-serif",
        maxWidth: 560,
        margin: "0 auto",
        textAlign: "left",
      }}
    >
      <p>
        <Link to="/orders">← Kembali ke Antrean</Link>
      </p>
      <h1>Nota {order.notaNumber}</h1>

      <dl style={{ display: "grid", gap: 6 }}>
        <div>
          <strong>Order ID:</strong> {order.id}
        </div>
        <div>
          <strong>Status:</strong> {ORDER_STATUS_LABELS[order.status] || order.status}
        </div>
        <div>
          <strong>Brand / Model:</strong> {order.brandModel}
        </div>
        <div>
          <strong>Warna:</strong> {order.color || "-"}
        </div>
        <div>
          <strong>Material:</strong> {order.material || "-"}
        </div>
        <div>
          <strong>Treatment:</strong> {(order.treatments || []).join(", ")}
        </div>
        <div>
          <strong>Catatan:</strong> {order.notes || "-"}
        </div>
        <div>
          <strong>Izin Konten:</strong> {order.allowContent ? "Ya" : "Tidak"}
        </div>
        <div>
          <strong>Status Konten:</strong> {order.contentStatus}
        </div>
        <div>
          <strong>Diinput oleh:</strong> {order.createdByName || "-"}
        </div>
        <div>
          <strong>Waktu Input:</strong> {createdLabel}
        </div>
      </dl>

      <hr style={{ margin: "20px 0" }} />
      <section>
        <h2>Foto Before / Progress / After</h2>
        <p>Bagian kamera, kompresi WebP, dan upload foto akan kita pasang di Langkah 4.</p>
      </section>
    </main>
  );
}

export default OrderDetailPage;