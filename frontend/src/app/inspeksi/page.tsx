"use client";

import { ChangeEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import BoundingBoxOverlay from "@/components/BoundingBoxOverlay";
import { predictInspection } from "@/lib/api";
import { Detection, Transaction } from "@/types/inspection";

const CAR_PARTS = [
  "Depan",
  "Belakang",
  "Samping Kiri",
  "Samping Kanan",
  "Atap / Lainnya",
];

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function InspeksiPage() {
  const router = useRouter();

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedTxId, setSelectedTxId] = useState("");
  const [carPart, setCarPart] = useState(CAR_PARTS[0]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [detections, setDetections] = useState<Detection[]>([]);
  const [hasPredicted, setHasPredicted] = useState(false);
  const [unreadableNote, setUnreadableNote] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const saved: Transaction[] = JSON.parse(
      localStorage.getItem("ncw_transactions") || "[]"
    );
    setTransactions(saved);

    const activeId = localStorage.getItem("ncw_active_tx");
    if (activeId) {
      setSelectedTxId(activeId);
    } else if (saved.length > 0) {
      setSelectedTxId(saved[0].id);
    }
  }, []);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setError("");
    setHasPredicted(false);
    setDetections([]);
    setUnreadableNote(false);

    const file = e.target.files?.[0];
    if (!file) return;

    // Validasi tipe file supaya file non-gambar tidak diproses/disimpan sebagai bukti
    if (!ALLOWED_TYPES.includes(file.type)) {
      setSelectedFile(null);
      setPreviewUrl("");
      setError("Format file tidak valid. Gunakan foto JPG, PNG, atau WEBP.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setSelectedFile(null);
      setPreviewUrl("");
      setError("Ukuran foto terlalu besar (maksimal 10 MB).");
      return;
    }

    setSelectedFile(file);

    // Pakai FileReader (base64) biar gambar masih terbaca pas pindah ke halaman /verifikasi
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleAnalyze() {
    if (!selectedFile) {
      setError("Pilih foto kendaraan terlebih dahulu.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      const result = await predictInspection(selectedFile);
      setDetections(result);
      setHasPredicted(true);

      // Simpan sementara buat dibaca di halaman Verifikasi
      localStorage.setItem(
        "ncw_active_inspection",
        JSON.stringify({
          transaction_id: selectedTxId || "TRX-DEMO",
          car_part: carPart,
          image_url: previewUrl,
          initial_detections: result,
        })
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memproses deteksi gambar."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleGoToVerification() {
    // Pastikan tetap bisa lanjut ke verifikasi manual meski tidak ada deteksi / foto buram
    localStorage.setItem(
      "ncw_active_inspection",
      JSON.stringify({
        transaction_id: selectedTxId || "TRX-DEMO",
        car_part: carPart,
        image_url: previewUrl,
        initial_detections: detections,
        unreadable: unreadableNote,
      })
    );
    router.push("/verifikasi");
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Inspeksi Pra-Cuci</h1>
        <p className="text-sm text-slate-600">
          Unggah foto bagian kendaraan untuk mendeteksi kerusakan awal sebelum dicuci.
        </p>
      </div>

      <div className="space-y-4 rounded-lg border bg-white p-6">
        {error && (
          <div className="rounded-md bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium">ID Transaksi</label>
            {transactions.length > 0 ? (
              <select
                value={selectedTxId}
                onChange={(e) => setSelectedTxId(e.target.value)}
                className="w-full rounded-md border px-3 py-2 text-sm"
              >
                {transactions.map((tx) => (
                  <option key={tx.id} value={tx.id}>
                    {tx.id} — {tx.plate_number} ({tx.vehicle_model})
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={selectedTxId}
                onChange={(e) => setSelectedTxId(e.target.value)}
                placeholder="Contoh: TRX-DEMO (atau isi di Registrasi)"
                className="w-full rounded-md border px-3 py-2 text-sm"
              />
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Bagian Kendaraan</label>
            <select
              value={carPart}
              onChange={(e) => setCarPart(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-sm"
            >
              {CAR_PARTS.map((part) => (
                <option key={part} value={part}>
                  {part}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">
            Foto Kendaraan (JPG / PNG / WEBP)
          </label>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="block w-full text-sm text-slate-600 file:mr-4 file:rounded-md file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:text-sm file:font-medium file:text-blue-700 hover:file:bg-blue-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={!selectedFile || loading}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:bg-slate-300"
          >
            {loading ? "Memproses Deteksi..." : "Deteksi Kerusakan"}
          </button>

          {previewUrl && (
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={unreadableNote}
                onChange={(e) => setUnreadableNote(e.target.checked)}
              />
              Tandai foto tidak dapat dinilai (lanjut inspeksi manual)
            </label>
          )}
        </div>
      </div>

      {previewUrl && (
        <div className="space-y-4 rounded-lg border bg-white p-6">
          <h2 className="text-lg font-semibold">
            Hasil Deteksi — Bagian {carPart}
          </h2>

          <BoundingBoxOverlay imageUrl={previewUrl} detections={detections} />

          {hasPredicted && detections.length === 0 && (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              Tidak ada kerusakan terdeteksi oleh model. Anda tetap dapat
              melanjutkan ke halaman Verifikasi untuk inspeksi manual.
            </div>
          )}

          {unreadableNote && (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              Foto ditandai tidak dapat dinilai. Silakan lanjut ke Verifikasi
              untuk mencatat temuan secara manual.
            </div>
          )}

          {detections.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Daftar Deteksi Awal:</p>
              <ul className="space-y-1 text-sm">
                {detections.map((det) => (
                  <li
                    key={det.id}
                    className="flex items-center justify-between rounded border bg-slate-50 px-3 py-2"
                  >
                    <span className="font-medium">{det.class_name}</span>
                    <span className="text-slate-600">
                      Confidence: {Math.round(det.confidence * 100)}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(hasPredicted || unreadableNote) && (
            <button
              type="button"
              onClick={handleGoToVerification}
              className="rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
            >
              Lanjut ke Verifikasi Petugas →
            </button>
          )}
        </div>
      )}
    </div>
  );
}
