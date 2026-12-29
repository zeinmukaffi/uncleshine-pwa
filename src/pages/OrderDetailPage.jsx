import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BottomNav } from "../components/BottomNav";
import { EmptyState } from "../components/EmptyState";
import { Skeleton } from "../components/Skeleton";
import { Toast } from "../components/Toast";
import { useAuth } from "../context/AuthContext";
import { getOrderById, ORDER_STATUS_LABELS } from "../services/orderService";
import {
  PHOTO_SLOTS,
  STAGE_LABELS,
  uploadOrderPhoto,
} from "../services/photoService";

const STAGES = ["before", "progress", "after"];

const STATUS_BADGE_CLASSES = {
  waiting_before: "border-yellow-300 bg-yellow-50 text-yellow-900",
  in_progress: "border-sky-200 bg-sky-50 text-sky-900",
  completed: "border-emerald-200 bg-emerald-50 text-emerald-900",
};

function OrderDetailPage() {
  const { id } = useParams();
  const { profile, role } = useAuth();
  const canEdit = role === "staff" || role === "admin";

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [uploadingKey, setUploadingKey] = useState("");
  const [toast, setToast] = useState({ message: "", type: "info" });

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
    let cancelled = false;

    async function fetchInitial() {
      try {
        const data = await getOrderById(id);
        if (!cancelled) {
          setOrder(data);
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setError("Gagal memuat detail nota.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchInitial();
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function handleQuickUpload(stage, slot, e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !order) return;

    const key = `${stage}.${slot}`;
    setUploadingKey(key);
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

      setToast({
        message: `Upload ${STAGE_LABELS[stage]} (${slot}) sukses: ${result.originalSizeKB} KB → ${result.compressedSizeKB} KB`,
        type: "success",
      });
      await loadDetail();
    } catch (err) {
      console.error(err);
      const msg = err.message || "Gagal mengunggah foto.";
      setError(msg);
      setToast({ message: msg, type: "error" });
    } finally {
      setUploadingKey("");
    }
  }

  const createdLabel = order?.createdAt?.toDate
    ? order.createdAt.toDate().toLocaleString("id-ID")
    : "-";

  return (
    <div className="app-shell bg-slate-50">
      <header className="safe-top sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-3 py-2">
          <div className="flex min-w-0 items-center gap-1">
            <Link
              to="/orders"
              className="inline-flex min-h-[48px] shrink-0 items-center rounded-xl px-3 text-sm font-medium text-emerald-800 hover:bg-emerald-50"
            >
              ← Antrean
            </Link>
            <h1 className="truncate text-base font-bold text-slate-900">
              {order ? `Nota ${order.notaNumber}` : "Detail Nota"}
            </h1>
          </div>
          {order && (
            <span
              className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                STATUS_BADGE_CLASSES[order.status] ||
                "border-slate-200 bg-slate-100 text-slate-800"
              }`}
            >
              {ORDER_STATUS_LABELS[order.status] || order.status}
            </span>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-4">
        {loading ? (
          <div className="grid gap-4">
            <Skeleton className="h-44 w-full rounded-2xl" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </div>
        ) : !order ? (
          <div className="grid gap-3">
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                {error}
              </div>
            )}
            <EmptyState
              title="Data nota tidak ditemukan"
              description="Periksa kembali nomor nota atau kembali ke antrean order."
              action={
                <Link
                  to="/orders"
                  className="inline-flex min-h-[48px] items-center rounded-xl bg-emerald-800 px-5 text-sm font-semibold text-white hover:bg-emerald-900"
                >
                  Kembali ke Antrean
                </Link>
              }
            />
          </div>
        ) : (
          <div className="grid gap-5">
            {/* Order metadata card */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {order.brandModel}
                  </h2>
                  <p className="text-xs text-slate-500">{order.id}</p>
                </div>
                {order.allowContent === false ? (
                  <span className="rounded-full border border-yellow-300 bg-yellow-50 px-3 py-1 text-xs font-semibold text-yellow-900">
                    Tidak Izin Konten
                  </span>
                ) : (
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900">
                    Izin Konten
                  </span>
                )}
              </div>

              <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2.5 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-500">Warna</dt>
                  <dd className="font-medium text-slate-900">
                    {order.color || "-"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Material</dt>
                  <dd className="font-medium text-slate-900">
                    {order.material || "-"}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-500">Treatment</dt>
                  <dd className="mt-1 flex flex-wrap gap-1.5">
                    {(order.treatments || []).map((item) => (
                      <span
                        key={item}
                        className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-800"
                      >
                        {item}
                      </span>
                    ))}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-500">Catatan Kondisi</dt>
                  <dd className="font-medium text-slate-900">
                    {order.notes || "-"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Status Konten</dt>
                  <dd className="font-medium text-slate-900">
                    {order.contentStatus || "unreviewed"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Diinput oleh</dt>
                  <dd className="font-medium text-slate-900">
                    {order.createdByName || "-"} · {createdLabel}
                  </dd>
                </div>
              </dl>

              {order.ownerNote && (
                <div className="mt-4 rounded-xl border border-yellow-300 bg-yellow-50 px-3.5 py-2.5 text-sm text-yellow-900">
                  <strong>Catatan Owner:</strong> {order.ownerNote}
                </div>
              )}
            </section>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            {/* Photo sections */}
            <section className="grid gap-5">
              {STAGES.map((stage) => (
                <div key={stage}>
                  <h2 className="mb-2.5 text-base font-bold text-slate-900">
                    {STAGE_LABELS[stage]}
                  </h2>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {PHOTO_SLOTS[stage].map((slotItem) => {
                      const photo = order.photos?.[stage]?.[slotItem.key];
                      const slotKey = `${stage}.${slotItem.key}`;
                      const isUploading = uploadingKey === slotKey;

                      return (
                        <div
                          key={slotKey}
                          className="flex flex-col rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs"
                        >
                          <div className="mb-2.5 flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900">
                              {slotItem.label}
                            </span>
                            {!photo && slotItem.required && (
                              <span className="rounded-full border border-yellow-300 bg-yellow-50 px-2 py-0.5 text-[10px] font-semibold text-yellow-900">
                                Wajib
                              </span>
                            )}
                          </div>

                          {photo ? (
                            <div className="mb-3">
                              <img
                                src={photo.url}
                                alt={`${stage} ${slotItem.key}`}
                                loading="lazy"
                                crossOrigin="anonymous"
                                className="aspect-[4/5] w-full rounded-xl bg-slate-100 object-cover"
                              />
                              <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-xs text-slate-500">
                                <span>{photo.sizeKB || "-"} KB</span>
                                <span>Oleh: {photo.takenByName || "-"}</span>
                              </div>
                            </div>
                          ) : (
                            <div className="mb-3 flex aspect-[4/5] w-full items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-400">
                              Belum ada foto
                            </div>
                          )}

                          {canEdit && (
                            <div className="mt-auto grid gap-2">
                              <Link
                                to={`/orders/${order.id}/capture?stage=${stage}&slot=${slotItem.key}`}
                                className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-emerald-800 px-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-900"
                              >
                                {photo ? "Foto Ulang (Kamera)" : "Buka Kamera"}
                              </Link>

                              <label
                                className={[
                                  "flex min-h-[48px] w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50",
                                  isUploading
                                    ? "cursor-wait opacity-60"
                                    : "cursor-pointer",
                                ].join(" ")}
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
                                  className="hidden"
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
          </div>
        )}
      </main>

      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "info" })}
      />

      <BottomNav />
    </div>
  );
}

export default OrderDetailPage;
