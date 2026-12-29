import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BottomNav } from "../components/BottomNav";
import { EmptyState } from "../components/EmptyState";
import { OrderCardSkeleton } from "../components/Skeleton";
import { useAuth } from "../context/AuthContext";
import { logoutUser } from "../services/authService";
import {
  getOrdersByStatus,
  ORDER_STATUS_LABELS,
  searchOrdersByNota,
} from "../services/orderService";

const TABS = ["waiting_before", "in_progress", "completed"];

const STATUS_BADGE_CLASSES = {
  waiting_before: "border-yellow-300 bg-yellow-50 text-yellow-900",
  in_progress: "border-sky-200 bg-sky-50 text-sky-900",
  completed: "border-emerald-200 bg-emerald-50 text-emerald-900",
};

function OrdersPage() {
  const { profile, role } = useAuth();

  const [activeTab, setActiveTab] = useState("waiting_before");
  const [orders, setOrders] = useState([]);
  const [lastDoc, setLastDoc] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadOrders() {
      setLoading(true);
      setError("");
      try {
        const result = await getOrdersByStatus(activeTab, null, 20);
        if (cancelled) return;
        setOrders(result.orders);
        setLastDoc(result.lastDoc);
        setHasMore(result.hasMore);
      } catch (err) {
        console.error(err);
        if (cancelled) return;
        setError(
          "Gagal memuat daftar order. Cek Console browser (F12) bila Firestore meminta membuat index."
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadOrders();
    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  async function handleLoadMore() {
    if (!lastDoc || loadingMore) return;
    setLoadingMore(true);
    setError("");

    try {
      const result = await getOrdersByStatus(activeTab, lastDoc, 20);
      setOrders((prev) => [...prev, ...result.orders]);
      setLastDoc(result.lastDoc);
      setHasMore(result.hasMore);
    } catch (err) {
      console.error(err);
      setError("Gagal memuat data berikutnya.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleSearch(e) {
    e.preventDefault();
    if (!searchText.trim()) {
      setSearchResults(null);
      return;
    }

    setSearching(true);
    setError("");
    try {
      const found = await searchOrdersByNota(searchText);
      setSearchResults(found);
    } catch (err) {
      console.error(err);
      setError("Gagal mencari nomor nota.");
    } finally {
      setSearching(false);
    }
  }

  function handleResetSearch() {
    setSearchText("");
    setSearchResults(null);
    setError("");
  }

  function handleTabChange(tab) {
    setSearchResults(null);
    setSearchText("");
    setActiveTab(tab);
  }

  const isSearchMode = searchResults !== null;
  const displayedOrders = isSearchMode ? searchResults : orders;
  const canCreate = role === "staff" || role === "admin";

  return (
    <div className="app-shell bg-slate-50">
      <header className="safe-top sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold text-slate-900">
              Antrean Order
            </h1>
            <p className="truncate text-xs text-slate-500">
              {profile?.name} · <span className="capitalize">{role}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={logoutUser}
            className="min-h-[48px] shrink-0 cursor-pointer rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-4">
        {canCreate && (
          <Link
            to="/orders/new"
            className="mb-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-900 sm:w-auto sm:inline-flex"
          >
            <span>+ Input Nota Baru</span>
          </Link>
        )}

        <form onSubmit={handleSearch} className="mb-4 flex gap-2">
          <input
            type="text"
            placeholder="Cari nomor nota (misal: 014)"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
          />
          <button
            type="submit"
            disabled={searching}
            className="min-h-[48px] shrink-0 cursor-pointer rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
          >
            {searching ? "..." : "Cari"}
          </button>
          {isSearchMode && (
            <button
              type="button"
              onClick={handleResetSearch}
              className="min-h-[48px] shrink-0 cursor-pointer rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Reset
            </button>
          )}
        </form>

        <div
          role="tablist"
          aria-label="Filter status order"
          className="mb-4 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-200/70 p-1"
        >
          {TABS.map((tab) => {
            const isActive = !isSearchMode && activeTab === tab;
            return (
              <button
                key={tab}
                role="tab"
                aria-selected={isActive}
                type="button"
                onClick={() => handleTabChange(tab)}
                className={[
                  "min-h-[48px] cursor-pointer rounded-lg px-2 py-1.5 text-center text-xs font-semibold leading-tight transition-colors sm:text-sm",
                  isActive
                    ? "bg-white text-emerald-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900",
                ].join(" ")}
              >
                {tab === "waiting_before"
                  ? "Butuh Before"
                  : tab === "in_progress"
                    ? "Butuh After"
                    : "Selesai"}
              </button>
            );
          })}
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {isSearchMode && (
          <p className="mb-3 text-sm text-slate-600">
            Hasil pencarian nota{" "}
            <strong className="text-slate-900">
              {searchText.trim().toUpperCase()}
            </strong>
            :
          </p>
        )}

        {loading && !isSearchMode ? (
          <OrderCardSkeleton count={3} />
        ) : displayedOrders.length === 0 ? (
          <EmptyState
            title={
              isSearchMode
                ? "Nomor nota tidak ditemukan"
                : "Belum ada order di tahap ini"
            }
            description={
              isSearchMode
                ? "Pastikan nomor nota sama persis seperti yang tercatat di nota fisik."
                : "Order yang sesuai status akan tampil otomatis di sini."
            }
            action={
              isSearchMode ? (
                <button
                  type="button"
                  onClick={handleResetSearch}
                  className="min-h-[48px] cursor-pointer rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Kembali ke Antrean
                </button>
              ) : canCreate && activeTab === "waiting_before" ? (
                <Link
                  to="/orders/new"
                  className="inline-flex min-h-[48px] items-center rounded-xl bg-emerald-800 px-5 text-sm font-semibold text-white hover:bg-emerald-900"
                >
                  + Input Nota Baru
                </Link>
              ) : null
            }
          />
        ) : (
          <ul className="grid gap-3">
            {displayedOrders.map((order) => {
              const badgeClass =
                STATUS_BADGE_CLASSES[order.status] ||
                "border-slate-200 bg-slate-100 text-slate-800";
              return (
                <li
                  key={order.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-shadow hover:shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-base font-bold text-slate-900">
                        Nota {order.notaNumber}
                      </div>
                      <div className="mt-0.5 text-sm font-medium text-slate-700">
                        {order.brandModel}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${badgeClass}`}
                    >
                      {ORDER_STATUS_LABELS[order.status] || order.status}
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span>ID: {order.id}</span>
                    {order.color && <span>Warna: {order.color}</span>}
                  </div>

                  {(order.treatments || []).length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {order.treatments.map((t) => (
                        <span
                          key={t}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}

                  {order.allowContent === false && (
                    <div className="mt-2.5 inline-flex items-center rounded-md border border-yellow-300 bg-yellow-50 px-2 py-0.5 text-[11px] font-semibold text-yellow-900">
                      Tidak Izin Konten
                    </div>
                  )}

                  <div className="mt-3 pt-3 border-t border-slate-100">
                    <Link
                      to={`/orders/${order.id}`}
                      className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-emerald-800/20 bg-emerald-50 px-4 text-sm font-semibold text-emerald-900 transition-colors hover:bg-emerald-100"
                    >
                      Lihat Detail &amp; Foto →
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {!isSearchMode && !loading && hasMore && (
          <div className="mt-4">
            <button
              type="button"
              onClick={handleLoadMore}
              disabled={loadingMore}
              className="min-h-[48px] w-full cursor-pointer rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
            >
              {loadingMore ? "Memuat..." : "Muat Lebih Banyak"}
            </button>
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}

export default OrdersPage;
