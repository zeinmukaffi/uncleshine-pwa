import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { logoutUser } from "../services/authService";
import {
  getOrdersByStatus,
  ORDER_STATUS_LABELS,
  searchOrdersByNota,
} from "../services/orderService";

const TABS = ["waiting_before", "in_progress", "completed"];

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
      <header style={{ marginBottom: 16 }}>
        <h1 style={{ marginBottom: 4 }}>Antrean Order (/orders)</h1>
        <p style={{ marginTop: 0 }}>
          Halo, {profile?.name} (Role: {role})
        </p>

        <nav style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          {(role === "staff" || role === "admin") && (
            <Link to="/orders/new">+ Input Nota Baru</Link>
          )}
          {(role === "admin" || role === "owner") && <Link to="/gallery">Ke Galeri</Link>}
          {role === "owner" && <Link to="/dashboard">Ke Dashboard</Link>}
          <button onClick={logoutUser}>Logout</button>
        </nav>
      </header>

      <form
        onSubmit={handleSearch}
        style={{ display: "flex", gap: 8, marginBottom: 16 }}
      >
        <input
          type="text"
          placeholder="Cari nomor nota persis (misal: 014)"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          style={{ flex: 1 }}
        />
        <button type="submit" disabled={searching}>
          {searching ? "Mencari..." : "Cari"}
        </button>
        {isSearchMode && (
          <button type="button" onClick={handleResetSearch}>
            Reset
          </button>
        )}
      </form>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => handleTabChange(tab)}
            style={{
              fontWeight: !isSearchMode && activeTab === tab ? "bold" : "normal",
            }}
          >
            {ORDER_STATUS_LABELS[tab]}
          </button>
        ))}
      </div>

      {error && <p style={{ color: "red" }}>{error}</p>}

      {isSearchMode && (
        <p>
          Hasil pencarian untuk nomor nota <strong>{searchText.trim().toUpperCase()}</strong>:
        </p>
      )}

      {loading && !isSearchMode ? (
        <p>Memuat daftar order...</p>
      ) : displayedOrders.length === 0 ? (
        <p>
          {isSearchMode
            ? "Nomor nota tidak ditemukan."
            : "Belum ada order pada tab ini."}
        </p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 12 }}>
          {displayedOrders.map((order) => (
            <li
              key={order.id}
              style={{ border: "1px solid #ccc", padding: 12 }}
            >
              <div style={{ fontWeight: "bold" }}>
                Nota {order.notaNumber} - {order.brandModel}
              </div>
              <div>ID: {order.id}</div>
              <div>Status: {ORDER_STATUS_LABELS[order.status] || order.status}</div>
              <div>Treatment: {(order.treatments || []).join(", ")}</div>
              {order.color && <div>Warna: {order.color}</div>}
              <div style={{ marginTop: 8 }}>
                <Link to={`/orders/${order.id}`}>Lihat Detail →</Link>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!isSearchMode && !loading && hasMore && (
        <div style={{ marginTop: 16 }}>
          <button onClick={handleLoadMore} disabled={loadingMore}>
            {loadingMore ? "Memuat..." : "Muat Lebih Banyak"}
          </button>
        </div>
      )}
    </main>
  );
}

export default OrdersPage;