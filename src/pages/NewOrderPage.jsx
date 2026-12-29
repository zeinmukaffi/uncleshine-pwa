import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { createOrder, TREATMENT_OPTIONS } from "../services/orderService";

function NewOrderPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();

  const [notaNumber, setNotaNumber] = useState("");
  const [brandModel, setBrandModel] = useState("");
  const [color, setColor] = useState("");
  const [material, setMaterial] = useState("");
  const [treatments, setTreatments] = useState(["Shoes Cleaning"]);
  const [notes, setNotes] = useState("");
  const [allowContent, setAllowContent] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  function handleToggleTreatment(option) {
    setTreatments((prev) =>
      prev.includes(option)
        ? prev.filter((item) => item !== option)
        : [...prev, option]
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const orderId = await createOrder(
        {
          notaNumber,
          brandModel,
          color,
          material,
          treatments,
          notes,
          allowContent,
        },
        profile
      );
      navigate(`/orders/${orderId}`);
    } catch (err) {
      console.error(err);
      setError(err.message || "Gagal menyimpan nota.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main
      style={{
        padding: 24,
        fontFamily: "sans-serif",
        maxWidth: 480,
        margin: "0 auto",
        textAlign: "left",
      }}
    >
      <p>
        <Link to="/orders">← Kembali ke Antrean</Link>
      </p>
      <h1>Input Nota Baru</h1>

      <form onSubmit={handleSubmit} style={{ display: "grid", gap: 12 }}>
        <label style={{ display: "grid", gap: 4 }}>
          Nomor Nota Fisik *
          <input
            type="text"
            placeholder="Contoh: 014"
            value={notaNumber}
            onChange={(e) => setNotaNumber(e.target.value)}
            required
          />
        </label>

        <label style={{ display: "grid", gap: 4 }}>
          Brand / Model Sepatu *
          <input
            type="text"
            placeholder="Contoh: New Balance 1000"
            value={brandModel}
            onChange={(e) => setBrandModel(e.target.value)}
            required
          />
        </label>

        <label style={{ display: "grid", gap: 4 }}>
          Warna
          <input
            type="text"
            placeholder="Contoh: Hitam abu-abu"
            value={color}
            onChange={(e) => setColor(e.target.value)}
          />
        </label>

        <label style={{ display: "grid", gap: 4 }}>
          Material
          <input
            type="text"
            placeholder="Contoh: Mesh & suede"
            value={material}
            onChange={(e) => setMaterial(e.target.value)}
          />
        </label>

        <fieldset style={{ display: "grid", gap: 6, padding: 10 }}>
          <legend>Jenis Treatment *</legend>
          {TREATMENT_OPTIONS.map((option) => (
            <label key={option} style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input
                type="checkbox"
                checked={treatments.includes(option)}
                onChange={() => handleToggleTreatment(option)}
              />
              {option}
            </label>
          ))}
        </fieldset>

        <label style={{ display: "grid", gap: 4 }}>
          Catatan Noda / Kondisi
          <textarea
            rows={3}
            placeholder="Contoh: Lumpur tebal di midsole, ujung sepatu kusam"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>

        <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input
            type="checkbox"
            checked={allowContent}
            onChange={(e) => setAllowContent(e.target.checked)}
          />
          Boleh dipakai untuk konten media sosial
        </label>

        {error && <p style={{ color: "red", margin: 0 }}>{error}</p>}

        <button type="submit" disabled={submitting}>
          {submitting ? "Menyimpan..." : "Simpan Nota"}
        </button>
      </form>
    </main>
  );
}

export default NewOrderPage;