import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getOrderById, ORDER_STATUS_LABELS } from "../services/orderService";
import {
  PHOTO_SLOTS,
  STAGE_LABELS,
  uploadOrderPhoto,
} from "../services/photoService";

const STAGES = ["before", "progress", "after"];

function OrderDetailPage() {
  const { id } = useParams();
  const { profile, role } = useAuth();
  const canEdit = role === "staff" || role === "admin";

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [uploadingKey, setUploadingKey] = useState("");
  const [uploadMessage, setUploadMessage] = useState("");

  const loadDetail = useCallback(async () => {
    setError("");
    try {
      const data = await getOrderById(id);
      setOrder(data);
    } catch (err) {
      console.error(err);
      setError("Gagal memuat detail nota.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setLoading(true);
    loadDetail();
  }, [loadDetail]);

  async function handleQuickUpload(stage, slot, e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !order) return;

    const key = `${stage}.${slot}`;
    setUploadingKey(key);
    setUploadMessage("");
    setError("");

    try {
      const result = await uploadOrderPhoto({
        orderId: order.id,
        currentStatus: order.status,
        stage,
        slot,
        file,
        profile,
      });

      setUploadMessage(
        `Berhasil upload ${STAGE_LABELS[stage]} (${slot}): ${result.originalSizeKB} KB -> ${result.compressedSizeKB} KB. Status: ${ORDER_STATUS_LABELS[result.nextStatus]}.`
      );
      await loadDetail();
    } catch (err) {
      console.error(err);
      setError(err.message || "Gagal mengunggah foto.");
    } finally {
      setUploadingKey("");
    }
  }

  if (loading) {
    return <p style={{ padding: 24, fontFamily: "sans-serif" }}>Memuat detail...</p>;
  }

  if (!order) {
    return (
      <main style={{ padding: 24, fontFamily: "sans-serif" }}>
        {error && <p style={{ color: "red" }}>{error}</p>}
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
        maxWidth: 640,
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
        {uploadMessage && (
          <p style={{ color: "green", fontSize: 14 }}>{uploadMessage}</p>
        )}
        {error && <p style={{ color: "red", fontSize: 14 }}>{error}</p>}

        {STAGES.map((stage) => (
          <div key={stage} style={{ marginBottom: 24 }}>
            <h3 style={{ marginBottom: 8 }}>{STAGE_LABELS[stage]}</h3>
            <div style={{ display: "grid", gap: 12 }}>
              {PHOTO_SLOTS[stage].map((slotItem) => {
                const photo = order.photos?.[stage]?.[slotItem.key];
                const slotKey = `${stage}.${slotItem.key}`;
                const isUploading = uploadingKey === slotKey;

                return (
                  <div
                    key={slotKey}
                    style={{ border: "1px solid #ccc", padding: 12 }}
                  >
                    <div style={{ fontWeight: "bold", marginBottom: 6 }}>
                      {slotItem.label}
                    </div>

                    {photo ? (
                      <div style={{ marginBottom: 8 }}>
                        <img
                          src={photo.url}
                          alt={`${stage} ${slotItem.key}`}
                          loading="lazy"
                          style={{
                            width: "100%",
                            maxWidth: 260,
                            aspectRatio: "4 / 5",
                            objectFit: "cover",
                            display: "block",
                            marginBottom: 6,
                          }}
                        />
                        <div style={{ fontSize: 12 }}>
                          Ukuran: {photo.sizeKB || "-"} KB | Oleh:{" "}
                          {photo.takenByName || "-"}
                        </div>
                        <div style={{ fontSize: 11, wordBreak: "break-all" }}>
                          Path: {photo.path}
                        </div>
                      </div>
                    ) : (
                      <p style={{ fontSize: 13, margin: "4px 0 8px" }}>
                        Belum ada foto.
                      </p>
                    )}

                    {canEdit && (
                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          flexWrap: "wrap",
                          alignItems: "center",
                        }}
                      >
                        <Link
                          to={`/orders/${order.id}/capture?stage=${stage}&slot=${slotItem.key}`}
                        >
                          {photo ? "Foto Ulang (Kamera)" : "Buka Kamera"}
                        </Link>

                        <label
                          style={{
                            border: "1px solid #999",
                            padding: "4px 8px",
                            cursor: isUploading ? "wait" : "pointer",
                            fontSize: 13,
                          }}
                        >
                          {isUploading
                            ? "Mengompres & upload..."
                            : "Upload / Kamera HP"}
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            disabled={isUploading}
                            onChange={(e) =>
                              handleQuickUpload(stage, slotItem.key, e)
                            }
                            style={{ display: "none" }}
                          />
                        </label>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}

export default OrderDetailPage;