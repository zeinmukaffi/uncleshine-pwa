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
    return <p style={{ padding: 24, fontFamily: "sans-serif" }}>Memuat kamera...</p>;
  }

  if (!order) {
    return (
      <main style={{ padding: 24, fontFamily: "sans-serif" }}>
        <p>Data nota tidak ditemukan.</p>
        <Link to="/orders">← Kembali ke Antrean</Link>
      </main>
    );
  }

  return (
    <main
      style={{
        padding: 16,
        fontFamily: "sans-serif",
        maxWidth: 420,
        margin: "0 auto",
        textAlign: "left",
      }}
    >
      <p style={{ marginTop: 0 }}>
        <Link to={`/orders/${order.id}`}>← Kembali ke Detail Nota</Link>
      </p>

      <h1 style={{ fontSize: 20, marginBottom: 4 }}>
        Foto {STAGE_LABELS[stage]} - {slotInfo?.label}
      </h1>
      <p style={{ marginTop: 0, fontSize: 13 }}>
        Nota {order.notaNumber} ({order.brandModel})
      </p>
      <p style={{ fontSize: 12, marginTop: 0 }}>
        SOP: Pastikan lampu meja menyala dan alas foto polos bersih.
      </p>

      {/* Bingkai kamera / preview 4:5 */}
      <div
        style={{
          position: "relative",
          width: "100%",
          aspectRatio: "4 / 5",
          background: "#111",
          overflow: "hidden",
          marginBottom: 12,
        }}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            display: previewUrl ? "none" : "block",
          }}
        />

        {!previewUrl && ghostUrl && showGhost && (
          <img
            src={ghostUrl}
            alt="Ghost overlay before"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              opacity: 0.3,
              pointerEvents: "none",
            }}
          />
        )}

        {previewUrl && (
          <img
            src={previewUrl}
            alt="Preview hasil foto"
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: "block",
            }}
          />
        )}
      </div>

      {cameraError && (
        <p style={{ color: "orange", fontSize: 13 }}>{cameraError}</p>
      )}
      {error && <p style={{ color: "red", fontSize: 13 }}>{error}</p>}

      {!previewUrl ? (
        <div style={{ display: "grid", gap: 8 }}>
          {ghostUrl && (
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }}>
              <input
                type="checkbox"
                checked={showGhost}
                onChange={(e) => setShowGhost(e.target.checked)}
              />
              Tampilkan panduan transparan foto Before (30%)
            </label>
          )}

          <button
            type="button"
            onClick={handleSnap}
            disabled={!cameraReady}
            style={{ padding: "12px 16px", fontSize: 16 }}
          >
            Ambil Foto
          </button>

          <label
            style={{
              display: "block",
              border: "1px solid #999",
              padding: "10px 12px",
              textAlign: "center",
              cursor: "pointer",
              fontSize: 14,
            }}
          >
            Gunakan Kamera HP / Galeri
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFallbackFile}
              style={{ display: "none" }}
            />
          </label>
        </div>
      ) : (
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            onClick={handleRetake}
            disabled={uploading}
            style={{ flex: 1, padding: "12px 16px" }}
          >
            Foto Ulang
          </button>
          <button
            type="button"
            onClick={handleUpload}
            disabled={uploading}
            style={{ flex: 1, padding: "12px 16px", fontWeight: "bold" }}
          >
            {uploading ? "Mengompres & Upload..." : "Simpan Foto"}
          </button>
        </div>
      )}
    </main>
  );
}

export default CapturePage;