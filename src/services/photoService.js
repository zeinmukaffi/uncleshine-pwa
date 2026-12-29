import imageCompression from "browser-image-compression";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "../firebase/config";

export const PHOTO_SLOTS = {
  before: [
    { key: "samping", label: "Samping (Wajib)", required: true },
    { key: "atas", label: "Atas / Toe Box (Opsional)", required: false },
    { key: "sol", label: "Sol / Belakang (Opsional)", required: false },
  ],
  progress: [
    { key: "detail", label: "Detail Noda / Proses (Opsional)", required: false },
  ],
  after: [
    { key: "samping", label: "Samping (Wajib)", required: true },
    { key: "atas", label: "Atas / Toe Box (Opsional)", required: false },
    { key: "sol", label: "Sol / Belakang (Opsional)", required: false },
  ],
};

export const STAGE_LABELS = {
  before: "Before",
  progress: "In Progress",
  after: "After",
};

export function isValidStageSlot(stage, slot) {
  const slots = PHOTO_SLOTS[stage];
  if (!slots) return false;
  return slots.some((item) => item.key === slot);
}

// Ambil bulan dari orderId (misal "US-202612-014" -> "2026-12")
// supaya foto before & after tetap satu folder meski beda bulan pengerjaan
function getFolderMonthFromOrderId(orderId) {
  const match = orderId.match(/^US-(\d{4})(\d{2})-/);
  if (match) return `${match[1]}-${match[2]}`;

  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export async function compressShoePhoto(file) {
  const options = {
    maxSizeMB: 0.35,
    maxWidthOrHeight: 1400,
    useWebWorker: true,
    fileType: "image/webp",
    initialQuality: 0.8,
  };

  let compressed = await imageCompression(file, options);

  // Fallback ke JPEG jika browser gagal encode WebP lewat canvas
  if (compressed.type !== "image/webp") {
    compressed = await imageCompression(file, {
      ...options,
      fileType: "image/jpeg",
    });
  }

  return compressed;
}

export async function uploadOrderPhoto({
  orderId,
  currentStatus,
  stage,
  slot,
  file,
  profile,
}) {
  if (!isValidStageSlot(stage, slot)) {
    throw new Error("Kombinasi tahap atau slot foto tidak valid.");
  }

  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

  if (!cloudName || !uploadPreset) {
    throw new Error(
      "Konfigurasi Cloudinary di .env.local belum lengkap. Cek lagi lalu restart npm run dev."
    );
  }

  const originalSizeKB = Math.round(file.size / 1024);
  const compressedFile = await compressShoePhoto(file);
  const compressedSizeKB = Math.round(compressedFile.size / 1024);

  const ext = compressedFile.type === "image/webp" ? "webp" : "jpg";
  const folderMonth = getFolderMonthFromOrderId(orderId);
  const folderPath = `uncleshine/orders/${folderMonth}/${orderId}/${stage}`;
  // Timestamp ditambahkan agar aksi Foto Ulang tidak bentrok dengan batasan no-overwrite di unsigned upload
  const publicId = `${slot}_${Date.now()}`;

  const formData = new FormData();
  formData.append("file", compressedFile, `${publicId}.${ext}`);
  formData.append("upload_preset", uploadPreset);
  formData.append("folder", folderPath);
  formData.append("public_id", publicId);
  formData.append("tags", `${orderId},${stage},${slot}`);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error?.message || "Gagal mengunggah foto ke Cloudinary.");
  }

  const savedSizeKB = data.bytes ? Math.round(data.bytes / 1024) : compressedSizeKB;

  const updates = {
    [`photos.${stage}.${slot}`]: {
      url: data.secure_url,
      path: data.public_id,
      sizeKB: savedSizeKB,
      contentType: compressedFile.type,
      takenBy: profile.uid,
      takenByName: profile.name || "Tanpa Nama",
      takenAt: serverTimestamp(),
    },
    updatedAt: serverTimestamp(),
  };

  // Transisi status otomatis maju saja (tidak menurunkan status yang sudah lebih jauh)
  let nextStatus = currentStatus;
  if (stage === "before" && slot === "samping" && currentStatus === "waiting_before") {
    updates.status = "in_progress";
    nextStatus = "in_progress";
  } else if (stage === "after" && slot === "samping" && currentStatus !== "completed") {
    updates.status = "completed";
    nextStatus = "completed";
  }

  await updateDoc(doc(db, "orders", orderId), updates);

  return {
    url: data.secure_url,
    path: data.public_id,
    originalSizeKB,
    compressedSizeKB: savedSizeKB,
    nextStatus,
  };
}