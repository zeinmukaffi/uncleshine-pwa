import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BottomNav } from "../components/BottomNav";
import { EmptyState } from "../components/EmptyState";
import { GalleryCardSkeleton } from "../components/Skeleton";
import { Toast } from "../components/Toast";
import { useAuth } from "../context/AuthContext";
import { logoutUser } from "../services/authService";
import {
  CONTENT_STATUS_LABELS,
  CONTENT_STATUS_OPTIONS,
  downloadOrderPhotosZip,
  downloadSinglePhoto,
  getGalleryOrders,
  getOrderPhotosList,
  updateContentStatus,
  updateOwnerGalleryFields,
} from "../services/galleryService";
import { ORDER_STATUS_LABELS } from "../services/orderService";
import { STAGE_LABELS } from "../services/photoService";

const PAGE_SIZE = 30;

function formatDate(ts) {
  if (!ts?.toDate) return "-";
  return ts.toDate().toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function GalleryPage() {
  const { profile, role } = useAuth();
  const isOwner = role === "owner";

  const [orders, setOrders] = useState([]);
  const [lastDoc, setLastDoc] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState({ message: "", type: "info" });

  // Client-side filters
  const [statusFilter, setStatusFilter] = useState("all");
  const [treatmentFilter, setTreatmentFilter] = useState("all");
  const [brandSearch, setBrandSearch] = useState("");
  const [allowContentFilter, setAllowContentFilter] = useState("all");

  // Per-order interactive states
  const [busyMap, setBusyMap] = useState({});
  const [ownerNoteDrafts, setOwnerNoteDrafts] = useState({});

  const setBusy = useCallback((key, value) => {
    setBusyMap((prev) => ({ ...prev, [key]: value }));
  }, []);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await getGalleryOrders(null, PAGE_SIZE);
      setOrders(result.orders);
      setLastDoc(result.lastDoc);
      setHasMore(result.hasMore);
      setOwnerNoteDrafts((prev) => {
        const next = { ...prev };
        for (const order of result.orders) {
          if (next[order.id] === undefined) {
            next[order.id] = order.ownerNote || "";
          }
        }
        return next;
      });
    } catch (err) {
      console.error(err);
      setError("Gagal memuat galeri order. Cek koneksi atau aturan Firestore.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchInitial() {
      try {
        const result = await getGalleryOrders(null, PAGE_SIZE);
        if (cancelled) return;
        setOrders(result.orders);
        setLastDoc(result.lastDoc);
        setHasMore(result.hasMore);
        setOwnerNoteDrafts((prev) => {
          const next = { ...prev };
          for (const order of result.orders) {
            if (next[order.id] === undefined) {
              next[order.id] = order.ownerNote || "";
            }
          }
          return next;
        });
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setError("Gagal memuat galeri order. Cek koneksi atau aturan Firestore.");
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
  }, []);

  async function handleLoadMore() {
    if (!lastDoc || loadingMore) return;
    setLoadingMore(true);
    setError("");

    try {
      const result = await getGalleryOrders(lastDoc, PAGE_SIZE);
      setOrders((prev) => {
        const existingIds = new Set(prev.map((item) => item.id));
        const uniqueNext = result.orders.filter(
          (item) => !existingIds.has(item.id)
        );
        return [...prev, ...uniqueNext];
      });
      setLastDoc(result.lastDoc);
      setHasMore(result.hasMore);
      setOwnerNoteDrafts((prev) => {
        const next = { ...prev };
        for (const order of result.orders) {
          if (next[order.id] === undefined) {
            next[order.id] = order.ownerNote || "";
          }
        }
        return next;
      });
    } catch (err) {
      console.error(err);
      setError("Gagal memuat order berikutnya.");
    } finally {
      setLoadingMore(false);
    }
  }

  const treatmentOptions = useMemo(() => {
    const set = new Set();
    for (const order of orders) {
      for (const item of order.treatments || []) {
        if (item) set.add(item);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id-ID"));
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const queryText = brandSearch.trim().toLowerCase();

    return orders.filter((order) => {
      const contentStatus = order.contentStatus || "unreviewed";
      if (statusFilter !== "all" && contentStatus !== statusFilter) {
        return false;
      }

      if (
        treatmentFilter !== "all" &&
        !(order.treatments || []).includes(treatmentFilter)
      ) {
        return false;
      }

      if (allowContentFilter === "yes" && order.allowContent !== true) {
        return false;
      }

      if (allowContentFilter === "no" && order.allowContent !== false) {
        return false;
      }

      if (queryText) {
        const brand = String(order.brandModel || "").toLowerCase();
        if (!brand.includes(queryText)) {
          return false;
        }
      }

      return true;
    });
  }, [orders, statusFilter, treatmentFilter, brandSearch, allowContentFilter]);

  async function handleContentStatusChange(orderId, nextStatus) {
    const busyKey = `status:${orderId}`;
    setBusy(busyKey, true);
    setError("");

    try {
      await updateContentStatus(orderId, nextStatus);
      setOrders((prev) =>
        prev.map((item) =>
          item.id === orderId ? { ...item, contentStatus: nextStatus } : item
        )
      );
      setToast({
        message: `Status konten ${orderId}: ${CONTENT_STATUS_LABELS[nextStatus]}`,
        type: "success",
      });
    } catch (err) {
      console.error(err);
      const msg = err.message || "Gagal memperbarui status konten.";
      setError(msg);
      setToast({ message: msg, type: "error" });
    } finally {
      setBusy(busyKey, false);
    }
  }

  async function handleToggleFeatured(order) {
    if (!isOwner) return;
    const busyKey = `featured:${order.id}`;
    const nextValue = !order.isFeatured;
    setBusy(busyKey, true);
    setError("");

    try {
      await updateOwnerGalleryFields(order.id, { isFeatured: nextValue });
      setOrders((prev) =>
        prev.map((item) =>
          item.id === order.id ? { ...item, isFeatured: nextValue } : item
        )
      );
      setToast({
        message: nextValue
          ? `${order.id} ditandai Featured`
          : `${order.id} dihapus dari Featured`,
        type: "success",
      });
    } catch (err) {
      console.error(err);
      const msg = err.message || "Gagal memperbarui status featured.";
      setError(msg);
      setToast({ message: msg, type: "error" });
    } finally {
      setBusy(busyKey, false);
    }
  }

  async function handleSaveOwnerNote(order) {
    if (!isOwner) return;
    const busyKey = `note:${order.id}`;
    const draft = ownerNoteDrafts[order.id] ?? "";
    setBusy(busyKey, true);
    setError("");

    try {
      await updateOwnerGalleryFields(order.id, { ownerNote: draft });
      const cleaned = draft.trim();
      setOrders((prev) =>
        prev.map((item) =>
          item.id === order.id ? { ...item, ownerNote: cleaned } : item
        )
      );
      setOwnerNoteDrafts((prev) => ({ ...prev, [order.id]: cleaned }));
      setToast({
        message: `Catatan owner ${order.id} disimpan`,
        type: "success",
      });
    } catch (err) {
      console.error(err);
      const msg = err.message || "Gagal menyimpan catatan owner.";
      setError(msg);
      setToast({ message: msg, type: "error" });
    } finally {
      setBusy(busyKey, false);
    }
  }

  async function handleDownloadSingle(order, stage, slot, photo) {
    const busyKey = `dl:${order.id}:${stage}:${slot}`;
    setBusy(busyKey, true);
    setError("");

    try {
      const filename = await downloadSinglePhoto(order, stage, slot, photo);
      setToast({ message: `Mengunduh ${filename}`, type: "info" });
    } catch (err) {
      console.error(err);
      const msg = err.message || "Gagal mengunduh foto.";
      setError(msg);
      setToast({ message: msg, type: "error" });
    } finally {
      setBusy(busyKey, false);
    }
  }

  async function handleDownloadZip(order) {
    const busyKey = `zip:${order.id}`;
    setBusy(busyKey, true);
    setError("");

    try {
      const res = await downloadOrderPhotosZip(order);
      const failSuffix =
        res.failedCount > 0 ? ` (${res.failedCount} gagal)` : "";
      setToast({
        message: `ZIP siap: ${res.addedCount} foto${failSuffix}`,
        type: "success",
      });
    } catch (err) {
      console.error(err);
      const msg = err.message || "Gagal membuat file ZIP.";
      setError(msg);
      setToast({ message: msg, type: "error" });
    } finally {
      setBusy(busyKey, false);
    }
  }

  function handleResetFilters() {
    setStatusFilter("all");
    setTreatmentFilter("all");
    setBrandSearch("");
    setAllowContentFilter("all");
  }

  return (
    <div className="app-shell bg-slate-50">
      <header className="safe-top sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold text-slate-900">
              Galeri Konten
            </h1>
            <p className="truncate text-xs text-slate-500">
              {profile?.name} · <span className="capitalize">{role}</span>
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={loadInitial}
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

      <main className="mx-auto max-w-5xl px-4 py-4">
        {/* Filters */}
        <section
          aria-label="Filter galeri"
          className="mb-4 grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-5"
        >
          <label className="grid gap-1 text-xs font-medium text-slate-600">
            Status Konten
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
            >
              <option value="all">Semua Status</option>
              {CONTENT_STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {CONTENT_STATUS_LABELS[opt]}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1 text-xs font-medium text-slate-600">
            Treatment
            <select
              value={treatmentFilter}
              onChange={(e) => setTreatmentFilter(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
            >
              <option value="all">Semua Treatment</option>
              {treatmentOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1 text-xs font-medium text-slate-600">
            Izin Konten
            <select
              value={allowContentFilter}
              onChange={(e) => setAllowContentFilter(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
            >
              <option value="all">Semua</option>
              <option value="yes">Diizinkan</option>
              <option value="no">Tidak Diizinkan</option>
            </select>
          </label>

          <label className="grid gap-1 text-xs font-medium text-slate-600">
            Cari Brand / Model
            <input
              type="text"
              placeholder="Misal: New Balance"
              value={brandSearch}
              onChange={(e) => setBrandSearch(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
            />
          </label>

          <div className="flex items-end">
            <button
              type="button"
              onClick={handleResetFilters}
              className="min-h-[48px] w-full cursor-pointer rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100"
            >
              Reset Filter
            </button>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        <p className="mb-3 text-xs font-medium text-slate-500">
          Menampilkan {filteredOrders.length} dari {orders.length} order termuat
        </p>

        {loading ? (
          <GalleryCardSkeleton count={2} />
        ) : filteredOrders.length === 0 ? (
          <EmptyState
            title="Tidak ada order yang cocok"
            description="Coba ubah atau reset filter untuk melihat order lain yang sudah dimuat."
            action={
              <button
                type="button"
                onClick={handleResetFilters}
                className="min-h-[48px] cursor-pointer rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Reset Filter
              </button>
            }
          />
        ) : (
          <div className="grid gap-4">
            {filteredOrders.map((order) => {
              const beforeMain = order.photos?.before?.samping;
              const afterMain = order.photos?.after?.samping;
              const allPhotos = getOrderPhotosList(order);
              const currentContentStatus = order.contentStatus || "unreviewed";
              const statusBusy = Boolean(busyMap[`status:${order.id}`]);
              const featuredBusy = Boolean(busyMap[`featured:${order.id}`]);
              const noteBusy = Boolean(busyMap[`note:${order.id}`]);
              const zipBusy = Boolean(busyMap[`zip:${order.id}`]);

              return (
                <article
                  key={order.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
                >
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        to={`/orders/${order.id}`}
                        className="text-base font-bold text-slate-900 hover:text-emerald-800 hover:underline"
                      >
                        Nota {order.notaNumber} — {order.brandModel}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {order.id} · {formatDate(order.createdAt)} ·{" "}
                        {ORDER_STATUS_LABELS[order.status] || order.status}
                      </p>
                      <p className="mt-1 text-xs text-slate-700">
                        Treatment: {(order.treatments || []).join(", ") || "-"}
                        {order.color ? ` · Warna: ${order.color}` : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {order.allowContent === false ? (
                        <span className="rounded-full border border-yellow-300 bg-yellow-50 px-2.5 py-1 text-[11px] font-semibold text-yellow-900">
                          Tidak Izin Konten
                        </span>
                      ) : (
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-900">
                          Izin Konten
                        </span>
                      )}

                      {order.isFeatured && (
                        <span className="rounded-full bg-emerald-800 px-2.5 py-1 text-[11px] font-semibold text-white">
                          Featured
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDownloadZip(order)}
                        disabled={zipBusy || allPhotos.length === 0}
                        className="min-h-[48px] cursor-pointer rounded-xl bg-emerald-800 px-4 text-xs font-semibold text-white transition-colors hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {zipBusy
                          ? "Membuat ZIP..."
                          : `Download ZIP (${allPhotos.length})`}
                      </button>
                    </div>
                  </div>

                  {/* Side-by-side Before / After comparison */}
                  <div className="mb-3 grid grid-cols-2 gap-3">
                    <figure className="m-0">
                      <figcaption className="mb-1.5 text-xs font-semibold text-slate-700">
                        Before (Samping)
                      </figcaption>
                      {beforeMain?.url ? (
                        <div>
                          <img
                            src={beforeMain.url}
                            alt={`Before ${order.brandModel}`}
                            loading="lazy"
                            crossOrigin="anonymous"
                            className="aspect-[4/5] max-h-[360px] w-full rounded-xl bg-slate-100 object-cover"
                          />
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                            <span className="truncate text-xs text-slate-500">
                              Oleh: {beforeMain.takenByName || "-"}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleDownloadSingle(
                                  order,
                                  "before",
                                  "samping",
                                  beforeMain
                                )
                              }
                              disabled={Boolean(
                                busyMap[`dl:${order.id}:before:samping`]
                              )}
                              className="min-h-[48px] cursor-pointer rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                            >
                              Unduh
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex aspect-[4/5] max-h-[360px] w-full items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-center text-xs text-slate-400">
                          Belum ada foto Before
                        </div>
                      )}
                    </figure>

                    <figure className="m-0">
                      <figcaption className="mb-1.5 text-xs font-semibold text-slate-700">
                        After (Samping)
                      </figcaption>
                      {afterMain?.url ? (
                        <div>
                          <img
                            src={afterMain.url}
                            alt={`After ${order.brandModel}`}
                            loading="lazy"
                            crossOrigin="anonymous"
                            className="aspect-[4/5] max-h-[360px] w-full rounded-xl bg-slate-100 object-cover"
                          />
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                            <span className="truncate text-xs text-slate-500">
                              Oleh: {afterMain.takenByName || "-"}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleDownloadSingle(
                                  order,
                                  "after",
                                  "samping",
                                  afterMain
                                )
                              }
                              disabled={Boolean(
                                busyMap[`dl:${order.id}:after:samping`]
                              )}
                              className="min-h-[48px] cursor-pointer rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                            >
                              Unduh
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex aspect-[4/5] max-h-[360px] w-full items-center justify-center rounded-xl border border-dashed border-yellow-400 bg-yellow-50 p-3 text-center text-xs font-medium text-yellow-900">
                          Belum ada foto After (samping)
                        </div>
                      )}
                    </figure>
                  </div>

                  {/* Extra photo download shortcuts */}
                  {allPhotos.some((item) => item.slot !== "samping") && (
                    <div className="mb-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      <span className="text-xs font-medium text-slate-500">
                        Foto lain:
                      </span>
                      {allPhotos
                        .filter((item) => item.slot !== "samping")
                        .map((item) => {
                          const dlKey = `dl:${order.id}:${item.stage}:${item.slot}`;
                          return (
                            <button
                              key={dlKey}
                              type="button"
                              onClick={() =>
                                handleDownloadSingle(
                                  order,
                                  item.stage,
                                  item.slot,
                                  item.photo
                                )
                              }
                              disabled={Boolean(busyMap[dlKey])}
                              className="min-h-[48px] cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                            >
                              Unduh {STAGE_LABELS[item.stage]} {item.slot}
                            </button>
                          );
                        })}
                    </div>
                  )}

                  {/* Content Status Buttons (admin & owner) */}
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    <span className="mr-1 text-xs font-semibold text-slate-700">
                      Status Konten:
                    </span>
                    {CONTENT_STATUS_OPTIONS.map((opt) => {
                      const isActive = currentContentStatus === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={statusBusy || isActive}
                          onClick={() => handleContentStatusChange(order.id, opt)}
                          className={[
                            "min-h-[48px] rounded-xl border px-3.5 text-xs font-semibold transition-colors",
                            isActive
                              ? "cursor-default border-emerald-800 bg-emerald-800 text-white"
                              : "cursor-pointer border-emerald-800/30 bg-white text-emerald-900 hover:bg-emerald-50",
                          ].join(" ")}
                        >
                          {CONTENT_STATUS_LABELS[opt]}
                        </button>
                      );
                    })}
                  </div>

                  {/* Owner-only Featured & Note editor */}
                  {isOwner ? (
                    <div className="mt-3 grid gap-3 border-t border-slate-100 pt-3">
                      <label className="inline-flex min-h-[48px] w-fit cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-800">
                        <input
                          type="checkbox"
                          checked={Boolean(order.isFeatured)}
                          disabled={featuredBusy}
                          onChange={() => handleToggleFeatured(order)}
                          className="h-5 w-5 rounded accent-emerald-800"
                        />
                        <span>Tandai Featured (Highlight)</span>
                      </label>

                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
                        <textarea
                          rows={2}
                          placeholder="Catatan owner untuk tim konten..."
                          value={ownerNoteDrafts[order.id] ?? ""}
                          onChange={(e) =>
                            setOwnerNoteDrafts((prev) => ({
                              ...prev,
                              [order.id]: e.target.value,
                            }))
                          }
                          className="min-h-[64px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={noteBusy}
                          onClick={() => handleSaveOwnerNote(order)}
                          className="min-h-[48px] shrink-0 cursor-pointer rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                        >
                          {noteBusy ? "Menyimpan..." : "Simpan Catatan"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    order.ownerNote && (
                      <div className="mt-3 rounded-xl border border-yellow-300 bg-yellow-50 px-3.5 py-2.5 text-xs text-yellow-900">
                        <strong>Catatan Owner:</strong> {order.ownerNote}
                      </div>
                    )
                  )}
                </article>
              );
            })}
          </div>
        )}

        {!loading && hasMore && (
          <div className="mt-4">
            <button
              type="button"
              onClick={handleLoadMore}
              disabled={loadingMore}
              className="min-h-[48px] w-full cursor-pointer rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              {loadingMore ? "Memuat..." : "Muat Lebih Banyak"}
            </button>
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

export default GalleryPage;
