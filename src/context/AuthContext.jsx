import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../firebase/config";
import { getUserProfile, logoutUser } from "../services/authService";

const AuthContext = createContext(null);
const PROFILE_TIMEOUT_MS = 10000;

function fetchProfileWithTimeout(uid, timeoutMs = PROFILE_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new Error("Waktu memuat profil habis (timeout).");
      err.code = "profile-timeout";
      reject(err);
    }, timeoutMs);

    getUserProfile(uid)
      .then((profile) => {
        clearTimeout(timer);
        resolve(profile);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [profileLoadFailed, setProfileLoadFailed] = useState(false);

  const requestSeqRef = useRef(0);
  const userRef = useRef(null);

  const loadProfileForUser = useCallback(async (firebaseUser) => {
    const reqId = requestSeqRef.current + 1;
    requestSeqRef.current = reqId;
    userRef.current = firebaseUser;

    if (!firebaseUser) {
      setUser(null);
      setProfile(null);
      setProfileLoadFailed(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    setProfileLoadFailed(false);
    try {
      const userProfile = await fetchProfileWithTimeout(firebaseUser.uid);
      if (requestSeqRef.current !== reqId) return;

      if (!userProfile) {
        setAuthError("Profil akun belum terdaftar di database users.");
        setUser(null);
        setProfile(null);
        setProfileLoadFailed(false);
        await logoutUser();
        return;
      }

      if (userProfile.active === false) {
        setAuthError("Akun ini sedang dinonaktifkan.");
        setUser(null);
        setProfile(null);
        setProfileLoadFailed(false);
        await logoutUser();
        return;
      }

      setAuthError("");
      setUser(firebaseUser);
      setProfile(userProfile);
      setProfileLoadFailed(false);
    } catch (err) {
      if (requestSeqRef.current !== reqId) return;
      console.error(err);
      // Do NOT sign out on transient network/timeout errors so staff stay logged in
      setUser(firebaseUser);
      setProfile(null);
      setProfileLoadFailed(true);
      setAuthError(
        err?.code === "profile-timeout"
          ? "Koneksi lambat saat memuat profil. Silakan coba lagi."
          : "Gagal mengambil profil user karena koneksi bermasalah. Silakan coba lagi."
      );
    } finally {
      if (requestSeqRef.current === reqId) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (!active) return;
      loadProfileForUser(firebaseUser);
    });

    return () => {
      active = false;
      requestSeqRef.current += 1;
      unsubscribe();
    };
  }, [loadProfileForUser]);

  const retryProfile = useCallback(() => {
    const currentUser = userRef.current || auth.currentUser;
    if (currentUser) {
      loadProfileForUser(currentUser);
    }
  }, [loadProfileForUser]);

  const value = {
    user,
    profile,
    role: profile?.role ?? null,
    loading,
    authError,
    clearAuthError: () => setAuthError(""),
    profileLoadFailed,
    retryProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
