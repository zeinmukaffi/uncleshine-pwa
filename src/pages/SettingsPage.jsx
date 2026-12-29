import { useCallback, useEffect, useState } from "react";
import { BottomNav } from "../components/BottomNav";
import { Skeleton } from "../components/Skeleton";
import { Toast } from "../components/Toast";
import { useAuth } from "../context/AuthContext";
import { logoutUser } from "../services/authService";
import { TREATMENT_OPTIONS } from "../services/orderService";
import {
  addUserProfileByUid,
  createService,
  deleteService,
  getServices,
  listUsers,
  ROLE_LABELS,
  updateService,
  updateUserProfile,
  VALID_ROLES,
} from "../services/settingsService";

function SettingsPage() {
  const { user, profile, role } = useAuth();

  const [users, setUsers] = useState([]);
  const [userDrafts, setUserDrafts] = useState({});
  const [services, setServices] = useState([]);
  const [serviceDrafts, setServiceDrafts] = useState({});

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState({ message: "", type: "info" });
  const [busyKey, setBusyKey] = useState("");

  // New user form
  const [newUid, setNewUid] = useState("");
  const [newUserName, setNewUserName] = useState("");
  const [newUserRole, setNewUserRole] = useState("staff");
  const [newUserActive, setNewUserActive] = useState(true);

  // New service form
  const [newServiceName, setNewServiceName] = useState("");
  const [newServiceOrder, setNewServiceOrder] = useState("0");
  const [newServiceActive, setNewServiceActive] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [usersData, servicesData] = await Promise.all([
        listUsers(),
        getServices(),
      ]);

      setUsers(usersData);
      const nextUserDrafts = {};
      for (const item of usersData) {
        nextUserDrafts[item.uid] = {
          name: item.name || "",
          role: item.role || "staff",
          active: item.active !== false,
        };
      }
      setUserDrafts(nextUserDrafts);

      setServices(servicesData);
      const nextServiceDrafts = {};
      for (const item of servicesData) {
        nextServiceDrafts[item.id] = {
          name: item.name || "",
          sortOrder: String(item.sortOrder ?? 0),
          active: item.active !== false,
        };
      }
      setServiceDrafts(nextServiceDrafts);
    } catch (err) {
      console.error(err);
      setError("Gagal memuat data pengaturan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchInitial() {
      try {
        const [usersData, servicesData] = await Promise.all([
          listUsers(),
          getServices(),
        ]);
        if (cancelled) return;

        setUsers(usersData);
        const nextUserDrafts = {};
        for (const item of usersData) {
          nextUserDrafts[item.uid] = {
            name: item.name || "",
            role: item.role || "staff",
            active: item.active !== false,
          };
        }
        setUserDrafts(nextUserDrafts);

        setServices(servicesData);
        const nextServiceDrafts = {};
        for (const item of servicesData) {
          nextServiceDrafts[item.id] = {
            name: item.name || "",
            sortOrder: String(item.sortOrder ?? 0),
            active: item.active !== false,
          };
        }
        setServiceDrafts(nextServiceDrafts);
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setError("Gagal memuat data pengaturan.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  function handleUserDraftChange(uid, field, value) {
    setUserDrafts((prev) => ({
      ...prev,
      [uid]: {
        ...prev[uid],
        [field]: value,
      },
    }));
  }

  async function handleSaveUser(uid) {
    const draft = userDrafts[uid];
    if (!draft) return;

    setBusyKey(`user:${uid}`);
    setError("");

    try {
      await updateUserProfile(uid, draft, user?.uid);
      setToast({
        message: `Profil ${draft.name} diperbarui`,
        type: "success",
      });
      await loadAll();
    } catch (err) {
      console.error(err);
      const msg = err.message || "Gagal memperbarui profil user.";
      setError(msg);
      setToast({ message: msg, type: "error" });
    } finally {
      setBusyKey("");
    }
  }

  async function handleAddUser(e) {
    e.preventDefault();
    setBusyKey("user:new");
    setError("");

    try {
      const createdUid = await addUserProfileByUid({
        uid: newUid,
        name: newUserName,
        role: newUserRole,
        active: newUserActive,
      });
      setNewUid("");
      setNewUserName("");
      setNewUserRole("staff");
      setNewUserActive(true);
      setToast({
        message: `Profil baru (${createdUid}) ditambahkan`,
        type: "success",
      });
      await loadAll();
    } catch (err) {
      console.error(err);
      const msg = err.message || "Gagal menambahkan profil user.";
      setError(msg);
      setToast({ message: msg, type: "error" });
    } finally {
      setBusyKey("");
    }
  }

  function handleServiceDraftChange(id, field, value) {
    setServiceDrafts((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        [field]: value,
      },
    }));
  }

  async function handleAddService(e) {
    e.preventDefault();
    setBusyKey("service:new");
    setError("");

    try {
      await createService({
        name: newServiceName,
        sortOrder: Number(newServiceOrder || 0),
        active: newServiceActive,
      });
      setNewServiceName("");
      setNewServiceOrder(String(services.length + 1));
      setNewServiceActive(true);
      setToast({ message: "Layanan baru ditambahkan", type: "success" });
      await loadAll();
    } catch (err) {
      console.error(err);
      const msg = err.message || "Gagal menambahkan layanan.";
      setError(msg);
      setToast({ message: msg, type: "error" });
    } finally {
      setBusyKey("");
    }
  }

  async function handleSaveService(id) {
    const draft = serviceDrafts[id];
    if (!draft) return;

    setBusyKey(`service:${id}`);
    setError("");

    try {
      await updateService(id, {
        name: draft.name,
        sortOrder: Number(draft.sortOrder || 0),
        active: draft.active,
      });
      setToast({ message: `Layanan "${draft.name}" disimpan`, type: "success" });
      await loadAll();
    } catch (err) {
      console.error(err);
      const msg = err.message || "Gagal memperbarui layanan.";
      setError(msg);
      setToast({ message: msg, type: "error" });
    } finally {
      setBusyKey("");
    }
  }

  async function handleDeleteService(item) {
    if (!window.confirm(`Hapus layanan "${item.name}"?`)) return;

    setBusyKey(`service-del:${item.id}`);
    setError("");

    try {
      await deleteService(item.id);
      setToast({ message: `Layanan "${item.name}" dihapus`, type: "info" });
      await loadAll();
    } catch (err) {
      console.error(err);
      const msg = err.message || "Gagal menghapus layanan.";
      setError(msg);
      setToast({ message: msg, type: "error" });
    } finally {
      setBusyKey("");
    }
  }

  return (
    <div className="app-shell bg-slate-50">
      <header className="safe-top sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold text-slate-900">
              Pengaturan
            </h1>
            <p className="truncate text-xs text-slate-500">
              {profile?.name} · <span className="capitalize">{role}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={logoutUser}
            className="min-h-[48px] shrink-0 cursor-pointer rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-4">
        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-4">
            <Skeleton className="h-56 w-full rounded-2xl" />
            <Skeleton className="h-56 w-full rounded-2xl" />
          </div>
        ) : (
          <div className="grid gap-6">
            {/* USERS MANAGEMENT */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
              <h2 className="text-base font-bold text-slate-900">
                Manajemen User
              </h2>
              <p className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                Untuk menambah akun login baru: buat user terlebih dahulu di{" "}
                <strong className="text-slate-900">
                  Firebase Console → Authentication → Users → Add user
                </strong>
                , lalu salin <strong className="text-slate-900">User UID</strong>{" "}
                dan daftarkan profilnya di form bawah ini (tanpa memanggil
                pendaftaran dari client agar sesi owner tidak keluar).
              </p>

              <form
                onSubmit={handleAddUser}
                className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
              >
                <label className="grid gap-1 text-xs font-medium text-slate-700">
                  Auth UID *
                  <input
                    type="text"
                    placeholder="Salin UID"
                    value={newUid}
                    onChange={(e) => setNewUid(e.target.value)}
                    required
                    className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
                  />
                </label>

                <label className="grid gap-1 text-xs font-medium text-slate-700">
                  Nama *
                  <input
                    type="text"
                    placeholder="Misal: Budi"
                    value={newUserName}
                    onChange={(e) => setNewUserName(e.target.value)}
                    required
                    className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
                  />
                </label>

                <label className="grid gap-1 text-xs font-medium text-slate-700">
                  Role
                  <select
                    value={newUserRole}
                    onChange={(e) => setNewUserRole(e.target.value)}
                    className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
                  >
                    {VALID_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={newUserActive}
                    onChange={(e) => setNewUserActive(e.target.checked)}
                    className="h-5 w-5 rounded accent-emerald-800"
                  />
                  <span>Aktif</span>
                </label>

                <button
                  type="submit"
                  disabled={busyKey === "user:new"}
                  className="min-h-[48px] w-full cursor-pointer rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-60"
                >
                  {busyKey === "user:new" ? "Menyimpan..." : "+ Tambah"}
                </button>
              </form>

              <div className="mt-4 grid gap-3">
                {users.map((item) => {
                  const draft = userDrafts[item.uid] || {
                    name: item.name || "",
                    role: item.role || "staff",
                    active: item.active !== false,
                  };
                  const isSelf = item.uid === user?.uid;
                  const isBusy = busyKey === `user:${item.uid}`;

                  return (
                    <div
                      key={item.uid}
                      className="rounded-xl border border-slate-200 bg-white p-3.5"
                    >
                      <div className="mb-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono text-slate-700">
                          {item.uid}
                        </span>
                        {isSelf && (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">
                            Akun Anda
                          </span>
                        )}
                        {!draft.active && (
                          <span className="rounded-full border border-yellow-300 bg-yellow-50 px-2 py-0.5 text-[11px] font-semibold text-yellow-900">
                            Nonaktif
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
                        <label className="grid gap-1 text-xs font-medium text-slate-600">
                          Nama
                          <input
                            type="text"
                            value={draft.name}
                            onChange={(e) =>
                              handleUserDraftChange(item.uid, "name", e.target.value)
                            }
                            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
                          />
                        </label>

                        <label className="grid gap-1 text-xs font-medium text-slate-600">
                          Role
                          <select
                            value={draft.role}
                            disabled={isSelf}
                            onChange={(e) =>
                              handleUserDraftChange(item.uid, "role", e.target.value)
                            }
                            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
                          >
                            {VALID_ROLES.map((r) => (
                              <option key={r} value={r}>
                                {ROLE_LABELS[r]}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-800">
                          <input
                            type="checkbox"
                            checked={draft.active}
                            disabled={isSelf}
                            onChange={(e) =>
                              handleUserDraftChange(
                                item.uid,
                                "active",
                                e.target.checked
                              )
                            }
                            className="h-5 w-5 rounded accent-emerald-800 disabled:opacity-50"
                          />
                          <span>Aktif</span>
                        </label>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSaveUser(item.uid)}
                          className="min-h-[48px] w-full cursor-pointer rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                        >
                          {isBusy ? "Menyimpan..." : "Simpan"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* SERVICES CRUD */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
              <h2 className="text-base font-bold text-slate-900">
                Manajemen Layanan / Treatment
              </h2>

              {services.length === 0 && (
                <p className="mt-2 rounded-xl border border-yellow-300 bg-yellow-50 p-3 text-xs leading-relaxed text-yellow-900">
                  Koleksi <code className="font-mono font-semibold">services</code>{" "}
                  masih kosong. Form Input Nota memakai daftar bawaan:{" "}
                  <strong>{TREATMENT_OPTIONS.join(", ")}</strong>. Tambahkan
                  layanan di bawah untuk mengatur daftar treatment secara dinamis.
                </p>
              )}

              <form
                onSubmit={handleAddService}
                className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-2 lg:grid-cols-4 lg:items-end"
              >
                <label className="grid gap-1 text-xs font-medium text-slate-700">
                  Nama Layanan *
                  <input
                    type="text"
                    placeholder="Misal: Unyellowing"
                    value={newServiceName}
                    onChange={(e) => setNewServiceName(e.target.value)}
                    required
                    className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
                  />
                </label>

                <label className="grid gap-1 text-xs font-medium text-slate-700">
                  Urutan (sortOrder)
                  <input
                    type="number"
                    value={newServiceOrder}
                    onChange={(e) => setNewServiceOrder(e.target.value)}
                    className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
                  />
                </label>

                <label className="flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={newServiceActive}
                    onChange={(e) => setNewServiceActive(e.target.checked)}
                    className="h-5 w-5 rounded accent-emerald-800"
                  />
                  <span>Aktif</span>
                </label>

                <button
                  type="submit"
                  disabled={busyKey === "service:new"}
                  className="min-h-[48px] w-full cursor-pointer rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-60"
                >
                  {busyKey === "service:new" ? "Menyimpan..." : "+ Tambah"}
                </button>
              </form>

              {services.length > 0 && (
                <div className="mt-4 grid gap-3">
                  {services.map((item) => {
                    const draft = serviceDrafts[item.id] || {
                      name: item.name || "",
                      sortOrder: String(item.sortOrder ?? 0),
                      active: item.active !== false,
                    };
                    const saveBusy = busyKey === `service:${item.id}`;
                    const delBusy = busyKey === `service-del:${item.id}`;

                    return (
                      <div
                        key={item.id}
                        className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 sm:grid-cols-2 lg:grid-cols-4 lg:items-end"
                      >
                        <label className="grid gap-1 text-xs font-medium text-slate-600">
                          Nama Layanan
                          <input
                            type="text"
                            value={draft.name}
                            onChange={(e) =>
                              handleServiceDraftChange(
                                item.id,
                                "name",
                                e.target.value
                              )
                            }
                            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
                          />
                        </label>

                        <label className="grid gap-1 text-xs font-medium text-slate-600">
                          Urutan
                          <input
                            type="number"
                            value={draft.sortOrder}
                            onChange={(e) =>
                              handleServiceDraftChange(
                                item.id,
                                "sortOrder",
                                e.target.value
                              )
                            }
                            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
                          />
                        </label>

                        <label className="flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-800">
                          <input
                            type="checkbox"
                            checked={draft.active}
                            onChange={(e) =>
                              handleServiceDraftChange(
                                item.id,
                                "active",
                                e.target.checked
                              )
                            }
                            className="h-5 w-5 rounded accent-emerald-800"
                          />
                          <span>Aktif</span>
                        </label>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={saveBusy}
                            onClick={() => handleSaveService(item.id)}
                            className="min-h-[48px] flex-1 cursor-pointer rounded-xl bg-slate-900 px-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                          >
                            {saveBusy ? "..." : "Simpan"}
                          </button>
                          <button
                            type="button"
                            disabled={delBusy}
                            onClick={() => handleDeleteService(item)}
                            className="min-h-[48px] cursor-pointer rounded-xl border border-red-200 bg-red-50 px-3.5 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
                          >
                            {delBusy ? "..." : "Hapus"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "info" })}
      />

      <BottomNav />
    </div>
  );
}

export default SettingsPage;
