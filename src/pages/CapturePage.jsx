import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getOrderById } from "../services/orderService";
import {
  isValidStageSlot,
  PHOTO_SLOTS,
  STAGE_LABELS,
  uploadOrderPhoto,
} from "../services/photoService";

function CapturePage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { profile } = useAuth();

  const rawStage = searchParams.get("stage") || "before";
  const rawSlot = searchParams.get("slot") || "samping";
  const isValid = isValidStageSlot(rawStage, rawSlot);
  const stage = isValid ? rawStage : "before";
  const slot = isValid ? rawSlot : "samping";

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [order, setOrder] = useState(null);
  const [loadingOrder, setLoadingOrder] = useState(true);
  const [cameraError, setCameraError] = useState("");
  const [cameraReady, setCameraReady] = useState(false);

  const [showGhost, setShowGhost] = useState(true);
  const [capturedFile, setCapturedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");

  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  // 1. Muat data nota untuk cek status & foto ghost overlay
  useEffect(() => {
    let cancelled = false;

    async function loadOrder() {
      setLoadingOrder(true);
      try {
        const data = await getOrderById(id);
        if (!cancelled) setOrder(data);
      } catch (err) {
        console.error(err);
        if (!cancelled) setError("Gagal memuat data nota.");
      } finally {
        if (!cancelled) setLoadingOrder(false);
      }
    }

    loadOrder();
    return () => {
      cancelled = true;
    };
  }, [id]);

  // 2. Nyalakan kamera belakang & pastikan mati saat keluar halaman
  useEffect(() => {
    let active = true;

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          "Browser ini tidak mendukung kamera web langsung. Gunakan tombol Kamera HP / Galeri di bawah."
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 1600 },
          },
          audio: false,
        });

        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
          setCameraReady(true);
        }
      } catch (err) {
        console.error(err);
        if (active) {
          setCameraError(
            "Izin kamera ditolak atau perangkat tidak punya kamera. Gunakan tombol Kamera HP / Galeri di bawah."
          );
        }
      }
    }

    startCamera();

    return () => {
      active = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  // 3. Bersihkan object URL preview agar memori tidak bocor
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const ghostUrl =
    stage === "after" ? order?.photos?.before?.[slot]?.url || "" : "";

  const slotInfo = PHOTO_SLOTS[stage].find((item) => item.key === slot);

  function setPreviewFromFile(file) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setCapturedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setError("");
  }

  function handleSnap() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    // Crop tengah ke rasio 4:5 supaya hasil foto sama persis dengan bingkai panduan
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const targetRatio = 4 / 5;

    let sx = 0;
    let sy = 0;
    let sw = vw;
    let sh = vh;

    if (vw / vh > targetRatio) {
      sw = vh * targetRatio;
      sx = (vw - sw) / 2;
    } else {
      sh = vw / targetRatio;
      sy = (vh - sh) / 2;
    }

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(sw);
    canvas.height = Math.round(sh);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setError("Gagal mengambil gambar dari kamera.");
          return;
        }
        const file = new File([blob], `${stage}_${slot}.jpg`, {
          type: "image/jpeg",
        });
        setPreviewFromFile(file);
      },
      "image/jpeg",
      0.92
    );
  }

  function handleFallbackFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPreviewFromFile(file);
  }

  function handleRetake() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl("");
    setCapturedFile(null);
    setError("");
  }

  async function handleUpload() {
    if (!capturedFile || !order) return;
    setUploading(true);
    setError("");

    try {
      await uploadOrderPhoto({
        orderId: order.id,
        currentStatus: order.status,
        stage,
        slot,
        file: capturedFile,
        profile,
      });

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }

      navigate(`/orders/${order.id}`);
    } catch (err) {
      console.error(err);
      setError(err.message || "Gagal mengunggah foto.");
    } finally {
      setUploading(false);
    }
  }

  if (loadingOrder) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-slate-50 p-6">
        <p className="text-sm font-medium text-slate-600">Memuat kamera...</p>
      </main>
    );
  }

  if (!order) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-slate-50 p-6 text-center">
        <p className="text-sm font-medium text-slate-700">
          Data nota tidak ditemukan.
        </p>
        <Link
          to="/orders"
          className="inline-flex min-h-[48px] items-center rounded-xl bg-emerald-800 px-5 text-sm font-semibold text-white"
        >
          ← Kembali ke Antrean
        </Link>
      </main>
    );
  }

  return (
    <div className="safe-top flex min-h-dvh flex-col bg-slate-50 pb-[env(safe-area-inset-bottom)]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-md items-center gap-2 px-3 py-2">
          <Link
            to={`/orders/${order.id}`}
            className="inline-flex min-h-[48px] shrink-0 items-center rounded-xl px-3 text-sm font-medium text-emerald-800 hover:bg-emerald-50"
          >
            ← Detail
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold text-slate-900">
              {STAGE_LABELS[stage]} · {slotInfo?.label}
            </h1>
            <p className="truncate text-xs text-slate-500">
              Nota {order.notaNumber} ({order.brandModel})
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-4 py-3">
        <div className="rounded-lg border border-yellow-300 bg-yellow-50 px-3 py-2 text-xs text-yellow-900">
          <strong>SOP:</strong> Nyalakan lampu meja dan pastikan alas foto polos bersih.
        </div>

        {/* Bingkai kamera / preview 4:5 — ZERO backdrop-blur atau filter CSS pada <video> */}
        <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-neutral-900">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`h-full w-full object-cover ${previewUrl ? "hidden" : "block"}`}
          />

          {!previewUrl && ghostUrl && showGhost && (
            <img
              src={ghostUrl}
              alt="Ghost overlay before"
              crossOrigin="anonymous"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30"
            />
          )}

          {previewUrl && (
            <img
              src={previewUrl}
              alt="Preview hasil foto"
              className="block h-full w-full object-cover"
            />
          )}
        </div>

        {cameraError && (
          <p className="rounded-xl border border-yellow-300 bg-yellow-50 px-3.5 py-2.5 text-xs text-yellow-900">
            {cameraError}
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
          >
            {error}
          </p>
        )}

        {!previewUrl ? (
          <div className="mt-auto grid gap-2.5 pb-3">
            {ghostUrl && (
              <label className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={showGhost}
                  onChange={(e) => setShowGhost(e.target.checked)}
                  className="h-5 w-5 rounded accent-emerald-800"
                />
                <span>Panduan transparan foto Before (30%)</span>
              </label>
            )}

            <button
              type="button"
              onClick={handleSnap}
              disabled={!cameraReady}
              className="min-h-[52px] w-full cursor-pointer rounded-xl bg-emerald-800 px-4 text-base font-semibold text-white transition-colors hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Ambil Foto
            </button>

            <label className="flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100">
              Gunakan Kamera HP / Galeri
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFallbackFile}
                className="hidden"
              />
            </label>
          </div>
        ) : (
          <div className="mt-auto flex gap-2.5 pb-3">
            <button
              type="button"
              onClick={handleRetake}
              disabled={uploading}
              className="min-h-[52px] flex-1 cursor-pointer rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-60"
            >
              Foto Ulang
            </button>
            <button
              type="button"
              onClick={handleUpload}
              disabled={uploading}
              className="min-h-[52px] flex-1 cursor-pointer rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-900 disabled:cursor-wait disabled:opacity-60"
            >
              {uploading ? "Mengompres & Upload..." : "Simpan Foto"}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

export default CapturePage;
