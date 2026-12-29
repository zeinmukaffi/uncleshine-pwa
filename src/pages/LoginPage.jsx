import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getHomeRouteByRole, loginUser } from "../services/authService";

function LoginPage() {
  const { user, role, loading, authError, clearAuthError } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return <p style={{ padding: 24 }}>Memuat sesi...</p>;
  }

  if (user && role) {
    return <Navigate to={getHomeRouteByRole(role)} replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    clearAuthError();
    setSubmitting(true);

    try {
      await loginUser(email.trim(), password);
    } catch (err) {
      console.error(err);
      setError("Email atau password salah. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  const displayError = error || authError;

  return (
    <main style={{ padding: 24, fontFamily: "sans-serif", maxWidth: 360, margin: "0 auto" }}>
      <h1>Login Uncle Shine</h1>
      <form onSubmit={handleSubmit} style={{ display: "grid", gap: 12 }}>
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <button type="submit" disabled={submitting}>
          {submitting ? "Memproses..." : "Masuk"}
        </button>
      </form>
      {displayError && <p style={{ color: "red" }}>{displayError}</p>}
    </main>
  );
}

export default LoginPage;