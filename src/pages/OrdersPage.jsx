import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { logoutUser } from "../services/authService";

function OrdersPage() {
  const { profile, role } = useAuth();

  return (
    <main style={{ padding: 24, fontFamily: "sans-serif" }}>
      <h1>Halaman Antrean Order (/orders)</h1>
      <p>Halo, {profile?.name} (Role: {role})</p>
      <div style={{ display: "flex", gap: 12, justifyContent: "center", marginBottom: 16 }}>
        {(role === "admin" || role === "owner") && <Link to="/gallery">Ke Galeri</Link>}
        {role === "owner" && <Link to="/dashboard">Ke Dashboard</Link>}
      </div>
      <button onClick={logoutUser}>Logout</button>
    </main>
  );
}

export default OrdersPage;