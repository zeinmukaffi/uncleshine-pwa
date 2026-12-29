import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BottomNav } from "../components/BottomNav";
import { useAuth } from "../context/AuthContext";
import { createOrder, TREATMENT_OPTIONS } from "../services/orderService";
import { getActiveTreatments } from "../services/settingsService";

function NewOrderPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();

  const [notaNumber, setNotaNumber] = useState("");
  const [brandModel, setBrandModel] = useState("");
  const [color, setColor] = useState("");
  const [material, setMaterial] = useState("");
  const [treatmentOptions, setTreatmentOptions] = useState(TREATMENT_OPTIONS);
  const [treatments, setTreatments] = useState(["Shoes Cleaning"]);
  const [notes, setNotes] = useState("");
  const [allowContent, setAllowContent] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadTreatments() {
      try {
        const result = await getActiveTreatments();
        if (cancelled) return;
        const options = result.treatments;
        setTreatmentOptions(options);
        setTreatments((prev) => prev.filter((item) => options.includes(item)));
      } catch (err) {
        console.error(err);
        // Tetap fallback ke TREATMENT_OPTIONS jika koleksi services gagal dimuat
        if (!cancelled) {
          setTreatmentOptions(TREATMENT_OPTIONS);
        }
      }
    }

    loadTreatments();
    return () => {
      cancelled = true;
    };
  }, []);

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
    <div className="app-shell bg-slate-50">
      <header className="safe-top sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-xl items-center gap-2 px-3 py-2">
          <Link
            to="/orders"
            className="inline-flex min-h-[48px] items-center rounded-xl px-3 text-sm font-medium text-emerald-800 hover:bg-emerald-50"
          >
            ← Antrean
          </Link>
          <h1 className="text-base font-bold text-slate-900">Input Nota Baru</h1>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 pt-4 pb-28">
        <form
          onSubmit={handleSubmit}
          className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
        >
          <label className="grid gap-1.5 text-sm font-medium text-slate-700">
            <span>
              Nomor Nota Fisik <span className="text-red-600">*</span>
            </span>
            <input
              type="text"
              placeholder="Contoh: 014"
              value={notaNumber}
              onChange={(e) => setNotaNumber(e.target.value)}
              required
              className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
            />
          </label>

          <label className="grid gap-1.5 text-sm font-medium text-slate-700">
            <span>
              Brand / Model Sepatu <span className="text-red-600">*</span>
            </span>
            <input
              type="text"
              placeholder="Contoh: New Balance 1000"
              value={brandModel}
              onChange={(e) => setBrandModel(e.target.value)}
              required
              className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Warna
              <input
                type="text"
                placeholder="Hitam abu-abu"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
              />
            </label>

            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Material
              <input
                type="text"
                placeholder="Mesh & suede"
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
              />
            </label>
          </div>

          <fieldset className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <legend className="px-1 text-sm font-medium text-slate-700">
              Jenis Treatment <span className="text-red-600">*</span>
            </legend>
            {treatmentOptions.length === 0 ? (
              <p className="rounded-lg border border-yellow-300 bg-yellow-50 px-3 py-2 text-xs text-yellow-900">
                Belum ada layanan aktif. Hubungi owner untuk mengaktifkan layanan.
              </p>
            ) : (
              treatmentOptions.map((option) => {
                const checked = treatments.includes(option);
                return (
                  <label
                    key={option}
                    className={[
                      "flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border px-3.5 text-sm font-medium transition-colors",
                      checked
                        ? "border-emerald-700 bg-emerald-50 text-emerald-900"
                        : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50",
                    ].join(" ")}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleTreatment(option)}
                      className="h-5 w-5 rounded accent-emerald-800"
                    />
                    <span>{option}</span>
                  </label>
                );
              })
            )}
          </fieldset>

          <label className="grid gap-1.5 text-sm font-medium text-slate-700">
            Catatan Noda / Kondisi
            <textarea
              rows={3}
              placeholder="Contoh: Lumpur tebal di midsole, ujung sepatu kusam"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="min-h-[96px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
            />
          </label>

          <label className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-800">
            <input
              type="checkbox"
              checked={allowContent}
              onChange={(e) => setAllowContent(e.target.checked)}
              className="h-5 w-5 rounded accent-emerald-800"
            />
            <span>Boleh dipakai untuk konten media sosial</span>
          </label>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[48px] w-full cursor-pointer rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-900 disabled:cursor-wait disabled:opacity-60"
          >
            {submitting ? "Menyimpan..." : "Simpan Nota"}
          </button>
        </form>
      </main>

      <BottomNav />
    </div>
  );
}

export default NewOrderPage;
