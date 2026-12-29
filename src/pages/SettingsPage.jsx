import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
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
  const [notice, setNotice] = useState("");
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
    setNotice("");

    try {
      await updateUserProfile(uid, draft, user?.uid);
      setNotice(`Profil user ${draft.name} (${uid}) berhasil diperbarui.`);
      await loadAll();
    } catch (err) {
      console.error(err);
      setError(err.message || "Gagal memperbarui profil user.");
    } finally {
      setBusyKey("");
    }
  }

  async function handleAddUser(e) {
    e.preventDefault();
    setBusyKey("user:new");
    setError("");
    setNotice("");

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
      setNotice(`Profil user baru (${createdUid}) berhasil ditambahkan.`);
      await loadAll();
    } catch (err) {
      console.error(err);
      setError(err.message || "Gagal menambahkan profil user.");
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
    setNotice("");

    try {
      await createService({
        name: newServiceName,
        sortOrder: Number(newServiceOrder || 0),
        active: newServiceActive,
      });
      setNewServiceName("");
      setNewServiceOrder(String(services.length + 1));
      setNewServiceActive(true);
      setNotice("Layanan treatment baru berhasil ditambahkan.");
      await loadAll();
    } catch (err) {
      console.error(err);
      setError(err.message || "Gagal menambahkan layanan.");
    } finally {
      setBusyKey("");
    }
  }

  async function handleSaveService(id) {
    const draft = serviceDrafts[id];
    if (!draft) return;

    setBusyKey(`service:${id}`);
    setError("");
    setNotice("");

    try {
      await updateService(id, {
        name: draft.name,
        sortOrder: Number(draft.sortOrder || 0),
        active: draft.active,
      });
      setNotice(`Layanan "${draft.name}" berhasil diperbarui.`);
      await loadAll();
    } catch (err) {
      console.error(err);
      setError(err.message || "Gagal memperbarui layanan.");
    } finally {
      setBusyKey("");
    }
  }

  async function handleDeleteService(item) {
    if (!window.confirm(`Hapus layanan "${item.name}"?`)) return;

    setBusyKey(`service-del:${item.id}`);
    setError("");
    setNotice("");

    try {
      await deleteService(item.id);
      setNotice(`Layanan "${item.name}" telah dihapus.`);
      await loadAll();
    } catch (err) {
      console.error(err);
      setError(err.message || "Gagal menghapus layanan.");
    } finally {
      setBusyKey("");
    }
  }

  return (
    <main
      style={{
        padding: 20,
        fontFamily: "sans-serif",
        maxWidth: 900,
        margin: "0 auto",
        textAlign: "left",
        background: "#ffffff",
        color: "#0f172a",
      }}
    >
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 16,
          paddingBottom: 12,
          borderBottom: "1px solid #e2e8f0",
        }}
      >
        <div>
          <h1 style={{ margin: "0 0 4px", fontSize: 24, color: "#0f172a" }}>
            Pengaturan (Owner)
          </h1>
          <p style={{ margin: 0, fontSize: 14, color: "#475569" }}>
            Halo, {profile?.name} ({role})
          </p>
        </div>

        <nav
          style={{
            display: "flex",
            gap: 12,
            flexWrap: "wrap",
            alignItems: "center",
            fontSize: 14,
          }}
        >
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/gallery">Galeri</Link>
          <Link to="/orders">Antrean Order</Link>
          <button type="button" onClick={logoutUser}>
            Logout
          </button>
        </nav>
      </header>

      {error && (
        <p style={{ color: "#b91c1c", marginBottom: 12, fontSize: 14 }}>
          {error}
        </p>
      )}
      {notice && (
        <p style={{ color: "#166534", marginBottom: 12, fontSize: 14 }}>
          {notice}
        </p>
      )}

      {loading ? (
        <p>Memuat pengaturan...</p>
      ) : (
        <div style={{ display: "grid", gap: 28 }}>
          {/* USERS MANAGEMENT */}
          <section>
            <h2 style={{ fontSize: 18, margin: "0 0 8px", color: "#0f172a" }}>
              Manajemen User
            </h2>
            <p
              style={{
                fontSize: 13,
                color: "#475569",
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: 6,
                padding: 10,
                marginBottom: 12,
              }}
            >
              Untuk menambah akun login baru: buat user terlebih dahulu di{" "}
              <strong>Firebase Console → Authentication → Users → Add user</strong>,
              lalu salin <strong>User UID</strong> dan daftarkan profilnya di form
              bawah ini (akun email/password tidak dibuat dari client agar sesi
              owner tidak keluar).
            </p>

            <form
              onSubmit={handleAddUser}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                gap: 8,
                padding: 12,
                border: "1px solid #cbd5e1",
                borderRadius: 6,
                marginBottom: 16,
                alignItems: "end",
              }}
            >
              <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                Auth UID *
                <input
                  type="text"
                  placeholder="Salin UID dari Firebase Console"
                  value={newUid}
                  onChange={(e) => setNewUid(e.target.value)}
                  required
                />
              </label>

              <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                Nama *
                <input
                  type="text"
                  placeholder="Misal: Budi"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  required
                />
              </label>

              <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                Role
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value)}
                >
                  {VALID_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </label>

              <label
                style={{
                  display: "flex",
                  gap: 6,
                  alignItems: "center",
                  fontSize: 13,
                  paddingBottom: 4,
                }}
              >
                <input
                  type="checkbox"
                  checked={newUserActive}
                  onChange={(e) => setNewUserActive(e.target.checked)}
                />
                Aktif
              </label>

              <button type="submit" disabled={busyKey === "user:new"}>
                {busyKey === "user:new" ? "Menambahkan..." : "+ Tambah Profil"}
              </button>
            </form>

            <div style={{ display: "grid", gap: 10 }}>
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
                    style={{
                      border: "1px solid #cbd5e1",
                      borderRadius: 6,
                      padding: 10,
                      display: "grid",
                      gap: 8,
                    }}
                  >
                    <div style={{ fontSize: 12, color: "#475569" }}>
                      UID: <code>{item.uid}</code>{" "}
                      {isSelf && (
                        <strong style={{ color: "#166534" }}>(Akun Anda)</strong>
                      )}
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                        gap: 8,
                        alignItems: "end",
                      }}
                    >
                      <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                        Nama
                        <input
                          type="text"
                          value={draft.name}
                          onChange={(e) =>
                            handleUserDraftChange(item.uid, "name", e.target.value)
                          }
                        />
                      </label>

                      <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                        Role
                        <select
                          value={draft.role}
                          disabled={isSelf}
                          onChange={(e) =>
                            handleUserDraftChange(item.uid, "role", e.target.value)
                          }
                        >
                          {VALID_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label
                        style={{
                          display: "flex",
                          gap: 6,
                          alignItems: "center",
                          fontSize: 13,
                          paddingBottom: 4,
                        }}
                      >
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
                        />
                        Aktif
                      </label>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSaveUser(item.uid)}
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
          <section>
            <h2 style={{ fontSize: 18, margin: "0 0 8px", color: "#0f172a" }}>
              Manajemen Layanan / Treatment
            </h2>

            {services.length === 0 && (
              <p
                style={{
                  fontSize: 13,
                  background: "#fef9c3",
                  color: "#854d0e",
                  border: "1px solid #fde047",
                  borderRadius: 6,
                  padding: 10,
                  marginBottom: 12,
                }}
              >
                Koleksi <code>services</code> masih kosong. Form Input Nota saat
                ini memakai daftar bawaan:{" "}
                <strong>{TREATMENT_OPTIONS.join(", ")}</strong>. Tambahkan layanan
                di bawah untuk mulai mengatur daftar treatment secara dinamis.
              </p>
            )}

            <form
              onSubmit={handleAddService}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                gap: 8,
                padding: 12,
                border: "1px solid #cbd5e1",
                borderRadius: 6,
                marginBottom: 16,
                alignItems: "end",
              }}
            >
              <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                Nama Layanan *
                <input
                  type="text"
                  placeholder="Misal: Unyellowing"
                  value={newServiceName}
                  onChange={(e) => setNewServiceName(e.target.value)}
                  required
                />
              </label>

              <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                Urutan (sortOrder)
                <input
                  type="number"
                  value={newServiceOrder}
                  onChange={(e) => setNewServiceOrder(e.target.value)}
                />
              </label>

              <label
                style={{
                  display: "flex",
                  gap: 6,
                  alignItems: "center",
                  fontSize: 13,
                  paddingBottom: 4,
                }}
              >
                <input
                  type="checkbox"
                  checked={newServiceActive}
                  onChange={(e) => setNewServiceActive(e.target.checked)}
                />
                Aktif
              </label>

              <button type="submit" disabled={busyKey === "service:new"}>
                {busyKey === "service:new" ? "Menambahkan..." : "+ Tambah Layanan"}
              </button>
            </form>

            {services.length > 0 && (
              <div style={{ display: "grid", gap: 10 }}>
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
                      style={{
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        padding: 10,
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                        gap: 8,
                        alignItems: "end",
                      }}
                    >
                      <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                        Nama Layanan
                        <input
                          type="text"
                          value={draft.name}
                          onChange={(e) =>
                            handleServiceDraftChange(item.id, "name", e.target.value)
                          }
                        />
                      </label>

                      <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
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
                        />
                      </label>

                      <label
                        style={{
                          display: "flex",
                          gap: 6,
                          alignItems: "center",
                          fontSize: 13,
                          paddingBottom: 4,
                        }}
                      >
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
                        />
                        Aktif
                      </label>

                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          disabled={saveBusy}
                          onClick={() => handleSaveService(item.id)}
                        >
                          {saveBusy ? "Menyimpan..." : "Simpan"}
                        </button>
                        <button
                          type="button"
                          disabled={delBusy}
                          onClick={() => handleDeleteService(item)}
                        >
                          {delBusy ? "Menghapus..." : "Hapus"}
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
  );
}

export default SettingsPage;
