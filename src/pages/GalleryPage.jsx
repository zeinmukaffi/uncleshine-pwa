import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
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
  const [notice, setNotice] = useState("");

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
    setNotice("");

    try {
      await updateContentStatus(orderId, nextStatus);
      setOrders((prev) =>
        prev.map((item) =>
          item.id === orderId ? { ...item, contentStatus: nextStatus } : item
        )
      );
      setNotice(
        `Status konten ${orderId} diubah menjadi "${CONTENT_STATUS_LABELS[nextStatus]}".`
      );
    } catch (err) {
      console.error(err);
      setError(err.message || "Gagal memperbarui status konten.");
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
    setNotice("");

    try {
      await updateOwnerGalleryFields(order.id, { isFeatured: nextValue });
      setOrders((prev) =>
        prev.map((item) =>
          item.id === order.id ? { ...item, isFeatured: nextValue } : item
        )
      );
      setNotice(
        nextValue
          ? `${order.id} ditandai sebagai Featured.`
          : `${order.id} dihapus dari Featured.`
      );
    } catch (err) {
      console.error(err);
      setError(err.message || "Gagal memperbarui status featured.");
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
    setNotice("");

    try {
      await updateOwnerGalleryFields(order.id, { ownerNote: draft });
      const cleaned = draft.trim();
      setOrders((prev) =>
        prev.map((item) =>
          item.id === order.id ? { ...item, ownerNote: cleaned } : item
        )
      );
      setOwnerNoteDrafts((prev) => ({ ...prev, [order.id]: cleaned }));
      setNotice(`Catatan owner untuk ${order.id} disimpan.`);
    } catch (err) {
      console.error(err);
      setError(err.message || "Gagal menyimpan catatan owner.");
    } finally {
      setBusy(busyKey, false);
    }
  }

  async function handleDownloadSingle(order, stage, slot, photo) {
    const busyKey = `dl:${order.id}:${stage}:${slot}`;
    setBusy(busyKey, true);
    setError("");
    setNotice("");

    try {
      const filename = await downloadSinglePhoto(order, stage, slot, photo);
      setNotice(`Mengunduh ${filename}`);
    } catch (err) {
      console.error(err);
      setError(err.message || "Gagal mengunduh foto.");
    } finally {
      setBusy(busyKey, false);
    }
  }

  async function handleDownloadZip(order) {
    const busyKey = `zip:${order.id}`;
    setBusy(busyKey, true);
    setError("");
    setNotice("");

    try {
      const res = await downloadOrderPhotosZip(order);
      const failSuffix =
        res.failedCount > 0 ? ` (${res.failedCount} foto gagal)` : "";
      setNotice(
        `ZIP siap: ${res.filename} (${res.addedCount} foto${failSuffix}).`
      );
    } catch (err) {
      console.error(err);
      setError(err.message || "Gagal membuat file ZIP.");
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
    <main
      style={{
        padding: 20,
        fontFamily: "sans-serif",
        maxWidth: 960,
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
            Galeri Konten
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
          {isOwner && <Link to="/dashboard">Dashboard</Link>}
          {isOwner && <Link to="/settings">Settings</Link>}
          <button type="button" onClick={loadInitial} disabled={loading}>
            Refresh
          </button>
          <button type="button" onClick={logoutUser}>
            Logout
          </button>
        </nav>
      </header>

      <section
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
          gap: 10,
          padding: 12,
          background: "#f8fafc",
          border: "1px solid #e2e8f0",
          borderRadius: 6,
          marginBottom: 16,
        }}
      >
        <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
          Status Konten
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">Semua Status</option>
            {CONTENT_STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {CONTENT_STATUS_LABELS[opt]}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
          Treatment
          <select
            value={treatmentFilter}
            onChange={(e) => setTreatmentFilter(e.target.value)}
          >
            <option value="all">Semua Treatment</option>
            {treatmentOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
          Izin Konten
          <select
            value={allowContentFilter}
            onChange={(e) => setAllowContentFilter(e.target.value)}
          >
            <option value="all">Semua</option>
            <option value="yes">Diizinkan</option>
            <option value="no">Tidak Diizinkan</option>
          </select>
        </label>

        <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
          Cari Brand / Model
          <input
            type="text"
            placeholder="Misal: New Balance"
            value={brandSearch}
            onChange={(e) => setBrandSearch(e.target.value)}
          />
        </label>

        <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
          <button type="button" onClick={handleResetFilters}>
            Reset Filter
          </button>
        </div>
      </section>

      {error && (
        <p style={{ color: "#b91c1c", marginBottom: 12, fontSize: 14 }}>
          {error}
        </p>
      )}
      {notice && (
        <p style={{ color: "#166534", marginBottom: 12, fontSize: 14 }}>
          {notice}
        </p>
      )}

      <p style={{ fontSize: 13, color: "#475569", marginBottom: 12 }}>
        Menampilkan {filteredOrders.length} dari {orders.length} order termuat.
      </p>

      {loading ? (
        <p>Memuat galeri...</p>
      ) : filteredOrders.length === 0 ? (
        <p style={{ color: "#475569" }}>
          Tidak ada order yang cocok dengan filter saat ini.
        </p>
      ) : (
        <div style={{ display: "grid", gap: 16 }}>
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
                style={{
                  border: "1px solid #cbd5e1",
                  borderRadius: 8,
                  padding: 14,
                  background: "#ffffff",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    flexWrap: "wrap",
                    gap: 8,
                    marginBottom: 10,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: "bold", fontSize: 16 }}>
                      <Link to={`/orders/${order.id}`}>
                        Nota {order.notaNumber} — {order.brandModel}
                      </Link>
                    </div>
                    <div style={{ fontSize: 12, color: "#475569" }}>
                      {order.id} · {formatDate(order.createdAt)} · Status:{" "}
                      {ORDER_STATUS_LABELS[order.status] || order.status}
                    </div>
                    <div style={{ fontSize: 13, marginTop: 2 }}>
                      Treatment: {(order.treatments || []).join(", ") || "-"}
                      {order.color ? ` · Warna: ${order.color}` : ""}
                    </div>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      gap: 6,
                      flexWrap: "wrap",
                      alignItems: "center",
                    }}
                  >
                    {order.allowContent === false ? (
                      <span
                        style={{
                          fontSize: 12,
                          padding: "3px 8px",
                          borderRadius: 4,
                          background: "#fef9c3",
                          color: "#854d0e",
                          border: "1px solid #fde047",
                        }}
                      >
                        Tidak Izin Konten
                      </span>
                    ) : (
                      <span
                        style={{
                          fontSize: 12,
                          padding: "3px 8px",
                          borderRadius: 4,
                          background: "#dcfce7",
                          color: "#166534",
                          border: "1px solid #86efac",
                        }}
                      >
                        Izin Konten
                      </span>
                    )}

                    {order.isFeatured && (
                      <span
                        style={{
                          fontSize: 12,
                          padding: "3px 8px",
                          borderRadius: 4,
                          background: "#166534",
                          color: "#ffffff",
                        }}
                      >
                        Featured
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDownloadZip(order)}
                      disabled={zipBusy || allPhotos.length === 0}
                    >
                      {zipBusy
                        ? "Membuat ZIP..."
                        : `Download ZIP (${allPhotos.length})`}
                    </button>
                  </div>
                </div>

                {/* Side-by-side Before / After comparison */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                    gap: 10,
                    marginBottom: 12,
                  }}
                >
                  <figure style={{ margin: 0 }}>
                    <figcaption
                      style={{
                        fontSize: 12,
                        fontWeight: "bold",
                        marginBottom: 4,
                      }}
                    >
                      Before (Samping)
                    </figcaption>
                    {beforeMain?.url ? (
                      <div>
                        <img
                          src={beforeMain.url}
                          alt={`Before ${order.brandModel}`}
                          loading="lazy"
                          style={{
                            width: "100%",
                            maxHeight: 340,
                            aspectRatio: "4 / 5",
                            objectFit: "cover",
                            borderRadius: 4,
                            background: "#f8fafc",
                            display: "block",
                          }}
                        />
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            fontSize: 12,
                            marginTop: 4,
                            gap: 6,
                          }}
                        >
                          <span style={{ color: "#475569" }}>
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
                          >
                            Unduh
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        style={{
                          aspectRatio: "4 / 5",
                          maxHeight: 340,
                          background: "#f8fafc",
                          border: "1px dashed #cbd5e1",
                          borderRadius: 4,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 12,
                          color: "#64748b",
                        }}
                      >
                        Belum ada foto Before
                      </div>
                    )}
                  </figure>

                  <figure style={{ margin: 0 }}>
                    <figcaption
                      style={{
                        fontSize: 12,
                        fontWeight: "bold",
                        marginBottom: 4,
                      }}
                    >
                      After (Samping)
                    </figcaption>
                    {afterMain?.url ? (
                      <div>
                        <img
                          src={afterMain.url}
                          alt={`After ${order.brandModel}`}
                          loading="lazy"
                          style={{
                            width: "100%",
                            maxHeight: 340,
                            aspectRatio: "4 / 5",
                            objectFit: "cover",
                            borderRadius: 4,
                            background: "#f8fafc",
                            display: "block",
                          }}
                        />
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            fontSize: 12,
                            marginTop: 4,
                            gap: 6,
                          }}
                        >
                          <span style={{ color: "#475569" }}>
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
                          >
                            Unduh
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        style={{
                          aspectRatio: "4 / 5",
                          maxHeight: 340,
                          background: "#fef9c3",
                          border: "1px dashed #eab308",
                          borderRadius: 4,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 12,
                          color: "#854d0e",
                          padding: 8,
                          textAlign: "center",
                        }}
                      >
                        Belum ada foto After (samping)
                      </div>
                    )}
                  </figure>
                </div>

                {/* Extra photo download shortcuts */}
                {allPhotos.some((item) => item.slot !== "samping") && (
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      flexWrap: "wrap",
                      alignItems: "center",
                      marginBottom: 12,
                      fontSize: 12,
                    }}
                  >
                    <span style={{ color: "#475569" }}>Foto lain:</span>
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
                          >
                            Unduh {STAGE_LABELS[item.stage]} {item.slot}
                          </button>
                        );
                      })}
                  </div>
                )}

                {/* Content Status Buttons (admin & owner) */}
                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    flexWrap: "wrap",
                    alignItems: "center",
                    paddingTop: 10,
                    borderTop: "1px solid #e2e8f0",
                  }}
                >
                  <span style={{ fontSize: 13, fontWeight: "bold" }}>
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
                        style={{
                          background: isActive ? "#166534" : "#ffffff",
                          color: isActive ? "#ffffff" : "#0f172a",
                          border: "1px solid #166534",
                          borderRadius: 4,
                          padding: "4px 10px",
                          fontSize: 13,
                          cursor: isActive ? "default" : "pointer",
                        }}
                      >
                        {CONTENT_STATUS_LABELS[opt]}
                      </button>
                    );
                  })}
                </div>

                {/* Owner-only Featured & Note editor */}
                {isOwner ? (
                  <div
                    style={{
                      marginTop: 10,
                      paddingTop: 10,
                      borderTop: "1px solid #e2e8f0",
                      display: "grid",
                      gap: 8,
                    }}
                  >
                    <label
                      style={{
                        display: "inline-flex",
                        gap: 8,
                        alignItems: "center",
                        fontSize: 13,
                        cursor: "pointer",
                        width: "fit-content",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(order.isFeatured)}
                        disabled={featuredBusy}
                        onChange={() => handleToggleFeatured(order)}
                      />
                      Tandai Featured (Portofolio / Highlight)
                    </label>

                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        flexWrap: "wrap",
                        alignItems: "flex-start",
                      }}
                    >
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
                        style={{ flex: "1 1 240px", fontSize: 13 }}
                      />
                      <button
                        type="button"
                        disabled={noteBusy}
                        onClick={() => handleSaveOwnerNote(order)}
                      >
                        {noteBusy ? "Menyimpan..." : "Simpan Catatan"}
                      </button>
                    </div>
                  </div>
                ) : (
                  order.ownerNote && (
                    <div
                      style={{
                        marginTop: 10,
                        padding: 8,
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        borderRadius: 4,
                        fontSize: 13,
                      }}
                    >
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
        <div style={{ marginTop: 16 }}>
          <button
            type="button"
            onClick={handleLoadMore}
            disabled={loadingMore}
          >
            {loadingMore ? "Memuat..." : "Muat Lebih Banyak"}
          </button>
        </div>
      )}
    </main>
  );
}

export default GalleryPage;
