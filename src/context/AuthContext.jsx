import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../firebase/config";
import { getUserProfile, logoutUser } from "../services/authService";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const userProfile = await getUserProfile(firebaseUser.uid);

        if (!userProfile) {
          setAuthError("Profil akun belum terdaftar di database users.");
          await logoutUser();
          return;
        }

        if (userProfile.active === false) {
          setAuthError("Akun ini sedang dinonaktifkan.");
          await logoutUser();
          return;
        }

        setAuthError("");
        setUser(firebaseUser);
        setProfile(userProfile);
      } catch (err) {
        console.error(err);
        setAuthError("Gagal mengambil profil user. Cek koneksi atau rules Firestore.");
        await logoutUser();
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const value = {
    user,
    profile,
    role: profile?.role ?? null,
    loading,
    authError,
    clearAuthError: () => setAuthError(""),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}