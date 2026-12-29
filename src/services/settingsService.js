import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db } from "../firebase/config";
import { TREATMENT_OPTIONS } from "./orderService";

export const VALID_ROLES = ["staff", "admin", "owner"];

export const ROLE_LABELS = {
  staff: "Staff",
  admin: "Admin",
  owner: "Owner",
};

export async function getServices() {
  const q = query(collection(db, "services"), orderBy("sortOrder", "asc"));
  const snap = await getDocs(q);

  return snap.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }));
}

export async function getActiveTreatments() {
  const services = await getServices();

  if (services.length === 0) {
    return {
      treatments: [...TREATMENT_OPTIONS],
      isFallback: true,
    };
  }

  const activeNames = services
    .filter((item) => item.active !== false && item.name?.trim())
    .map((item) => item.name.trim());

  return {
    treatments: activeNames,
    isFallback: false,
  };
}

export async function createService({ name, active = true, sortOrder = 0 }) {
  const cleanName = String(name || "").trim();
  if (!cleanName) {
    throw new Error("Nama layanan wajib diisi.");
  }

  const numericSort = Number(sortOrder);
  if (!Number.isFinite(numericSort)) {
    throw new Error("Urutan (sortOrder) harus berupa angka.");
  }

  const ref = await addDoc(collection(db, "services"), {
    name: cleanName,
    active: Boolean(active),
    sortOrder: numericSort,
  });

  return ref.id;
}

export async function updateService(serviceId, { name, active, sortOrder }) {
  if (!serviceId) {
    throw new Error("ID layanan tidak valid.");
  }

  const payload = {};

  if (name !== undefined) {
    const cleanName = String(name).trim();
    if (!cleanName) {
      throw new Error("Nama layanan wajib diisi.");
    }
    payload.name = cleanName;
  }

  if (active !== undefined) {
    payload.active = Boolean(active);
  }

  if (sortOrder !== undefined) {
    const numericSort = Number(sortOrder);
    if (!Number.isFinite(numericSort)) {
      throw new Error("Urutan (sortOrder) harus berupa angka.");
    }
    payload.sortOrder = numericSort;
  }

  if (Object.keys(payload).length === 0) {
    throw new Error("Tidak ada data layanan yang diubah.");
  }

  await updateDoc(doc(db, "services", serviceId), payload);
}

export async function deleteService(serviceId) {
  if (!serviceId) {
    throw new Error("ID layanan tidak valid.");
  }

  await deleteDoc(doc(db, "services", serviceId));
}

export async function listUsers() {
  const snap = await getDocs(collection(db, "users"));
  const users = snap.docs.map((item) => ({
    uid: item.id,
    ...item.data(),
  }));

  return users.sort((a, b) =>
    String(a.name || a.uid).localeCompare(String(b.name || b.uid), "id-ID")
  );
}

export async function updateUserProfile(uid, updates, currentOwnerUid) {
  if (!uid) {
    throw new Error("UID user tidak valid.");
  }

  if (uid === currentOwnerUid) {
    if (updates.active === false) {
      throw new Error("Owner tidak dapat menonaktifkan akun sendiri.");
    }
    if (updates.role !== undefined && updates.role !== "owner") {
      throw new Error("Owner tidak dapat menurunkan role akun sendiri.");
    }
  }

  const payload = {};

  if (updates.name !== undefined) {
    const cleanName = String(updates.name).trim();
    if (!cleanName) {
      throw new Error("Nama user wajib diisi.");
    }
    payload.name = cleanName;
  }

  if (updates.role !== undefined) {
    if (!VALID_ROLES.includes(updates.role)) {
      throw new Error("Role user tidak valid.");
    }
    payload.role = updates.role;
  }

  if (updates.active !== undefined) {
    payload.active = Boolean(updates.active);
  }

  if (Object.keys(payload).length === 0) {
    throw new Error("Tidak ada perubahan profil user.");
  }

  await updateDoc(doc(db, "users", uid), payload);
}

export async function addUserProfileByUid({ uid, name, role, active = true }) {
  const cleanUid = String(uid || "").trim();
  const cleanName = String(name || "").trim();

  if (!cleanUid || cleanUid.includes("/")) {
    throw new Error("Auth UID wajib diisi dan tidak boleh mengandung karakter '/'.");
  }

  if (!cleanName) {
    throw new Error("Nama user wajib diisi.");
  }

  if (!VALID_ROLES.includes(role)) {
    throw new Error("Role harus salah satu dari: staff, admin, owner.");
  }

  const userRef = doc(db, "users", cleanUid);
  const existing = await getDoc(userRef);
  if (existing.exists()) {
    throw new Error(`Profil user dengan UID ${cleanUid} sudah terdaftar.`);
  }

  // Note: Do NOT call createUserWithEmailAndPassword from client so owner session stays intact
  await setDoc(userRef, {
    name: cleanName,
    role,
    active: Boolean(active),
  });

  return cleanUid;
}
