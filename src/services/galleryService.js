import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  startAfter,
  updateDoc,
} from "firebase/firestore";
import { db } from "../firebase/config";
import { PHOTO_SLOTS } from "./photoService";

export const CONTENT_STATUS_OPTIONS = [
  "unreviewed",
  "ready_to_post",
  "posted",
];

export const CONTENT_STATUS_LABELS = {
  unreviewed: "Belum Direview",
  ready_to_post: "Siap Posting",
  posted: "Sudah Posting",
};

const STAGE_ORDER = ["before", "progress", "after"];

export function getOrderPhotosList(order) {
  const photos = order?.photos || {};
  const list = [];

  for (const stage of STAGE_ORDER) {
    const slots = PHOTO_SLOTS[stage] || [];
    for (const slotItem of slots) {
      const photo = photos[stage]?.[slotItem.key];
      if (photo?.url) {
        list.push({
          stage,
          slot: slotItem.key,
          label: slotItem.label,
          photo,
        });
      }
    }
  }

  return list;
}

export function hasAnyPhoto(order) {
  return getOrderPhotosList(order).length > 0;
}

export async function getGalleryOrders(lastDoc = null, pageSize = 30) {
  const constraints = [orderBy("createdAt", "desc")];

  if (lastDoc) {
    constraints.push(startAfter(lastDoc));
  }

  constraints.push(limit(pageSize));

  // Query bounded by createdAt desc only (uses single-field index, no extra composite index)
  const q = query(collection(db, "orders"), ...constraints);
  const snap = await getDocs(q);

  const rawOrders = snap.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }));

  const orders = rawOrders.filter(
    (order) => order.status === "completed" || hasAnyPhoto(order)
  );

  return {
    orders,
    lastDoc: snap.docs[snap.docs.length - 1] ?? null,
    hasMore: snap.docs.length === pageSize,
    rawCount: snap.docs.length,
  };
}

export async function updateContentStatus(orderId, contentStatus) {
  if (!CONTENT_STATUS_OPTIONS.includes(contentStatus)) {
    throw new Error("Status konten tidak valid.");
  }

  await updateDoc(doc(db, "orders", orderId), {
    contentStatus,
    updatedAt: serverTimestamp(),
  });
}

export async function updateOwnerGalleryFields(orderId, updates = {}) {
  const payload = {
    updatedAt: serverTimestamp(),
  };

  let hasChange = false;

  if (typeof updates.isFeatured === "boolean") {
    payload.isFeatured = updates.isFeatured;
    hasChange = true;
  }

  if (updates.ownerNote !== undefined) {
    payload.ownerNote = String(updates.ownerNote).trim();
    hasChange = true;
  }

  if (!hasChange) {
    throw new Error("Tidak ada perubahan field owner yang diberikan.");
  }

  await updateDoc(doc(db, "orders", orderId), payload);
}

function sanitizeSegment(value, fallback = "item") {
  const cleaned = String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);

  return cleaned || fallback;
}

function resolveExtension(blobType, contentType, url) {
  const mime = (blobType || contentType || "").toLowerCase();
  if (mime.includes("webp")) return "webp";
  if (mime.includes("png")) return "png";
  if (mime.includes("jpeg") || mime.includes("jpg")) return "jpg";

  if (url) {
    const cleanUrl = url.split("?")[0];
    const match = cleanUrl.match(/\.([a-zA-Z0-9]{3,4})$/);
    if (match) return match[1].toLowerCase();
  }

  return "jpg";
}

export function buildPhotoFilename(order, stage, slot, ext = "jpg") {
  const orderId = sanitizeSegment(order?.id, "order");
  const brand = sanitizeSegment(order?.brandModel, "shoe").toLowerCase();
  const safeStage = sanitizeSegment(stage, "stage").toLowerCase();
  const safeSlot = sanitizeSegment(slot, "slot").toLowerCase();
  const safeExt = sanitizeSegment(ext, "jpg").toLowerCase();

  return `${orderId}_${brand}_${safeStage}_${safeSlot}.${safeExt}`;
}

function triggerBlobDownload(blob, filename) {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

function appendCacheBuster(url) {
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}cb=${Date.now()}`;
}

async function fetchPhotoBlobOnce(url) {
  const response = await fetch(url, { mode: "cors" });
  if (!response.ok) {
    console.error(`Gagal fetch foto (${response.status}): ${url}`);
    throw new Error(`HTTP ${response.status}`);
  }
  return response.blob();
}

async function fetchPhotoBlob(url) {
  try {
    return await fetchPhotoBlobOnce(url);
  } catch (firstErr) {
    // Retry once with a cache-busting query param in case an older SW cached an opaque response
    console.warn("Fetch foto gagal, mencoba ulang tanpa cache:", firstErr);
    return fetchPhotoBlobOnce(appendCacheBuster(url));
  }
}

export async function downloadSinglePhoto(order, stage, slot, photo) {
  if (!photo?.url) {
    throw new Error("URL foto tidak tersedia.");
  }

  const blob = await fetchPhotoBlob(photo.url);
  const ext = resolveExtension(blob.type, photo.contentType, photo.url);
  const filename = buildPhotoFilename(order, stage, slot, ext);
  triggerBlobDownload(blob, filename);
  return filename;
}

export async function downloadOrderPhotosZip(order) {
  const photoItems = getOrderPhotosList(order);
  if (photoItems.length === 0) {
    throw new Error("Belum ada foto pada nota ini untuk diunduh.");
  }

  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();

  const results = await Promise.allSettled(
    photoItems.map(async (item) => {
      const blob = await fetchPhotoBlob(item.photo.url);
      const ext = resolveExtension(blob.type, item.photo.contentType, item.photo.url);
      const filename = buildPhotoFilename(order, item.stage, item.slot, ext);
      return { filename, blob };
    })
  );

  let addedCount = 0;
  let failedCount = 0;

  for (const res of results) {
    if (res.status === "fulfilled") {
      zip.file(res.value.filename, res.value.blob);
      addedCount += 1;
    } else {
      failedCount += 1;
    }
  }

  if (addedCount === 0) {
    throw new Error("Semua foto gagal diunduh untuk dibuat ZIP.");
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  const orderId = sanitizeSegment(order?.id, "order");
  const brand = sanitizeSegment(order?.brandModel, "shoe").toLowerCase();
  const zipFilename = `${orderId}_${brand}_photos.zip`;

  triggerBlobDownload(zipBlob, zipFilename);

  return {
    filename: zipFilename,
    addedCount,
    failedCount,
  };
}
