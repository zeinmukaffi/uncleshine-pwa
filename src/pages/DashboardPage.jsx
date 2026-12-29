import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { logoutUser } from "../services/authService";

function DashboardPage() {
  const { profile, role } = useAuth();

  return (
    <main style={{ padding: 24, fontFamily: "sans-serif" }}>
      <h1>Dashboard Owner (/dashboard)</h1>
      <p>Halo, {profile?.name} (Role: {role})</p>
      <div style={{ display: "flex", gap: 12, justifyContent: "center", marginBottom: 16 }}>
        <Link to="/orders">Ke Orders</Link>
        <Link to="/gallery">Ke Galeri</Link>
      </div>
      <button onClick={logoutUser}>Logout</button>
    </main>
  );
}

export default DashboardPage;