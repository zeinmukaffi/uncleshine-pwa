import { useState } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase/config";

function App() {
  const [status, setStatus] = useState("Belum dites");

  async function handleTestFirestore() {
    setStatus("Mengirim data...");
    try {
      const docRef = await addDoc(collection(db, "test_connection"), {
        pesan: "Halo dari Uncle Shine PWA",
        createdAt: serverTimestamp(),
      });
      setStatus(`Berhasil! Document ID: ${docRef.id}`);
    } catch (err) {
      console.error(err);
      setStatus(`Gagal: ${err.message}`);
    }
  }

  return (
    <main style={{ padding: 24, fontFamily: "sans-serif" }}>
      <h1>Uncle Shine - Tes Koneksi Firebase</h1>
      <button onClick={handleTestFirestore}>Tes Simpan ke Firestore</button>
      <p>Status: {status}</p>
    </main>
  );
}

export default App;