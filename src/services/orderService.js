import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  where,
} from "firebase/firestore";
import { db } from "../firebase/config";

export const TREATMENT_OPTIONS = [
  "Shoes Cleaning",
  "Dry Clean & Deep Clean",
  "Shoes Repaint",
];

export const ORDER_STATUS_LABELS = {
  waiting_before: "Butuh Before",
  in_progress: "Proses (Butuh After)",
  completed: "Selesai",
};

function buildOrderId(notaNumber) {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  // Hindari karakter "/" di ID dokumen Firestore
  const safeNota = notaNumber.replace(/[^A-Z0-9-]/g, "-");
  return `US-${year}${month}-${safeNota}`;
}

export async function createOrder(formData, profile) {
  const notaNumber = formData.notaNumber.trim().toUpperCase();
  if (!notaNumber) {
    throw new Error("Nomor nota wajib diisi.");
  }

  if (!formData.brandModel.trim()) {
    throw new Error("Merek atau model sepatu wajib diisi.");
  }

  if (!formData.treatments || formData.treatments.length === 0) {
    throw new Error("Pilih minimal 1 jenis treatment.");
  }

  const orderId = buildOrderId(notaNumber);
  const orderRef = doc(db, "orders", orderId);

  // Cegah nomor nota yang sama menimpa data lama di bulan yang sama
  const existing = await getDoc(orderRef);
  if (existing.exists()) {
    throw new Error(`Nomor nota ${notaNumber} sudah terdaftar bulan ini (${orderId}).`);
  }

  const payload = {
    notaNumber,
    brandModel: formData.brandModel.trim(),
    color: formData.color.trim(),
    material: formData.material.trim(),
    treatments: formData.treatments,
    notes: formData.notes.trim(),
    allowContent: Boolean(formData.allowContent),
    status: "waiting_before",
    contentStatus: "unreviewed",
    isFeatured: false,
    ownerNote: "",
    createdBy: profile.uid,
    createdByName: profile.name || "Tanpa Nama",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    photos: {
      before: {},
      progress: {},
      after: {},
    },
  };

  await setDoc(orderRef, payload);
  return orderId;
}

export async function getOrdersByStatus(status, lastDoc = null, pageSize = 20) {
  const constraints = [
    where("status", "==", status),
    orderBy("createdAt", "desc"),
  ];

  if (lastDoc) {
    constraints.push(startAfter(lastDoc));
  }

  constraints.push(limit(pageSize));

  const q = query(collection(db, "orders"), ...constraints);
  const snap = await getDocs(q);

  const orders = snap.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }));

  return {
    orders,
    lastDoc: snap.docs[snap.docs.length - 1] ?? null,
    hasMore: snap.docs.length === pageSize,
  };
}

export async function searchOrdersByNota(notaInput) {
  const cleanNota = notaInput.trim().toUpperCase();
  if (!cleanNota) return [];

  const q = query(
    collection(db, "orders"),
    where("notaNumber", "==", cleanNota),
    limit(20)
  );
  const snap = await getDocs(q);

  return snap.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }));
}

export async function getOrderById(orderId) {
  const snap = await getDoc(doc(db, "orders", orderId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}