"use client";

import { ChangeEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BoundingBoxOverlay from "@/components/BoundingBoxOverlay";
import { predictInspection } from "@/lib/api";
import { DAMAGE_LABELS, Detection, Transaction } from "@/types/inspection";

const CAR_PARTS = [
  "Depan",
  "Belakang",
  "Samping Kiri",
  "Samping Kanan",
  "Atap / Lainnya",
];

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

interface PartUpload {
  file: File;
  previewUrl: string;
  detections: Detection[];
  predicted: boolean;
  unreadable: boolean;
}

export default function InspeksiPage() {
  const router = useRouter();

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedTxId, setSelectedTxId] = useState("");
  const [activePart, setActivePart] = useState(CAR_PARTS[0]);
  const [uploads, setUploads] = useState<Record<string, PartUpload>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const saved: Transaction[] = JSON.parse(
      localStorage.getItem("ncw_transactions") || "[]"
    );
    const inspections: { transaction_id: string }[] = JSON.parse(
      localStorage.getItem("ncw_inspections") || "[]"
    );
    const verifiedIds = inspections.map((i) => i.transaction_id);

    // Hanya tampilkan transaksi yang wajib inspeksi dan BELUM selesai diverifikasi
    const pending = saved.filter(
      (tx) => tx.inspection_status === "inspected" && !verifiedIds.includes(tx.id)
    );
    setTransactions(pending);

    const activeId = localStorage.getItem("ncw_active_tx");
    if (activeId && pending.some((tx) => tx.id === activeId)) {
      setSelectedTxId(activeId);
    } else if (pending.length > 0) {
      setSelectedTxId(pending[0].id);
    }
  }, []);

  function handleFileChange(part: string, e: ChangeEvent<HTMLInputElement>) {
    setError("");
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError(`Format file untuk bagian ${part} tidak valid. Gunakan JPG, PNG, atau WEBP.`);
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError(`Ukuran foto bagian ${part} terlalu besar (maksimal 10 MB).`);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setUploads((prev) => ({
          ...prev,
          [part]: {
            file,
            previewUrl: reader.result as string,
            detections: [],
            predicted: false,
            unreadable: false,
          },
        }));
        setActivePart(part);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleRemovePart(part: string) {
    setUploads((prev) => {
      const copy = { ...prev };
      delete copy[part];
      return copy;
    });
  }

  function handleToggleUnreadable(part: string, checked: boolean) {
    setUploads((prev) => {
      const target = prev[part];
      if (!target) return prev;
      return { ...prev, [part]: { ...target, unreadable: checked } };
    });
  }

  const uploadedParts = CAR_PARTS.filter((p) => Boolean(uploads[p]));
  const readyForVerification =
    uploadedParts.length > 0 &&
    uploadedParts.every((p) => uploads[p].predicted || uploads[p].unreadable);

  async function handleAnalyzeAll() {
    if (uploadedParts.length === 0 || !selectedTxId) {
      setError("Unggah minimal 1 foto bagian kendaraan terlebih dahulu.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      const nextUploads = { ...uploads };
      for (const part of uploadedParts) {
        const result = await predictInspection(nextUploads[part].file);
        nextUploads[part] = {
          ...nextUploads[part],
          detections: result,
          predicted: true,
        };
      }
      setUploads(nextUploads);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memproses deteksi gambar."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleGoToVerification() {
    const items = uploadedParts.map((part) => ({
      car_part: part,
      image_url: uploads[part].previewUrl,
      initial_detections: uploads[part].detections,
      unreadable: uploads[part].unreadable,
    }));

    localStorage.setItem(
      "ncw_active_inspection",
      JSON.stringify({
        transaction_id: selectedTxId,
        items,
      })
    );
    router.push("/verifikasi");
  }

  if (transactions.length === 0) {
    return (
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h1 className="text-2xl font-bold text-slate-900">Inspeksi Pra-Cuci</h1>
        <p className="text-sm text-slate-600">
          Belum ada kendaraan terdaftar yang membutuhkan inspeksi. Silakan
          selesaikan <strong>Tahap 1 (Registrasi)</strong> terlebih dahulu.
        </p>
        <Link
          href="/registrasi"
          className="inline-block rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
        >
          Ke Halaman Registrasi →
        </Link>
      </div>
    );
  }

  const currentPreview = uploads[activePart];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Inspeksi Pra-Cuci</h1>
        <p className="text-sm text-slate-600">
          Unggah satu atau beberapa bagian kendaraan sekaligus, lalu jalankan
          deteksi kerusakan sebelum masuk ke tahap verifikasi.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Kiri: Pilih Transaksi & Upload Multi-Bagian */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Pilih Transaksi (Dari Tahap 1)
            </label>
            <select
              value={selectedTxId}
              onChange={(e) => setSelectedTxId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-500 focus:ring-1 focus:ring-red-500 focus:outline-none"
            >
              {transactions.map((tx) => (
                <option key={tx.id} value={tx.id}>
                  {tx.id} — {tx.plate_number} ({tx.vehicle_model})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-slate-700">
                Upload Foto per Bagian Kendaraan
              </label>
              <span className="text-xs text-slate-500">
                {uploadedParts.length} / {CAR_PARTS.length} terisi
              </span>
            </div>

            <div className="space-y-2">
              {CAR_PARTS.map((part) => {
                const data = uploads[part];
                const isSelected = activePart === part;

                return (
                  <div
                    key={part}
                    onClick={() => setActivePart(part)}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border p-3 text-sm transition-colors ${
                      isSelected
                        ? "border-red-500 bg-red-50/50"
                        : "border-slate-200 bg-slate-50/60 hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{part}</p>
                      {data ? (
                        <p className="truncate text-xs text-slate-600">
                          {data.file.name}{" "}
                          {data.predicted && (
                            <span className="font-semibold text-green-700">
                              • {data.detections.length} temuan
                            </span>
                          )}
                          {data.unreadable && (
                            <span className="font-semibold text-amber-700">
                              • Tidak dapat dinilai
                            </span>
                          )}
                        </p>
                      ) : (
                        <p className="text-xs text-slate-400">Belum ada foto</p>
                      )}
                    </div>

                    <div
                      className="flex shrink-0 items-center gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <label className="cursor-pointer rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50">
                        {data ? "Ganti" : "+ Foto"}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => handleFileChange(part, e)}
                          className="hidden"
                        />
                      </label>
                      {data && (
                        <button
                          type="button"
                          onClick={() => handleRemovePart(part)}
                          className="rounded-md px-2 py-1.5 text-xs text-slate-500 hover:bg-slate-200 hover:text-slate-800"
                          title="Hapus foto bagian ini"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={handleAnalyzeAll}
              disabled={uploadedParts.length === 0 || loading}
              className="w-full rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-red-700 disabled:bg-slate-300"
            >
              {loading
                ? "Memproses Deteksi Semua Foto..."
                : `Deteksi Semua Foto (${uploadedParts.length})`}
            </button>

            {readyForVerification && (
              <button
                type="button"
                onClick={handleGoToVerification}
                className="w-full rounded-lg bg-green-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-700"
              >
                Lanjut ke Tahap 3: Verifikasi ({uploadedParts.length} Bagian) →
              </button>
            )}
          </div>
        </div>

        {/* Kanan: Preview Foto & Deteksi Bagian yang Dipilih */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              Preview — Bagian {activePart}
            </h2>
            {uploadedParts.length > 1 && (
              <div className="flex flex-wrap gap-1">
                {uploadedParts.map((part) => (
                  <button
                    key={part}
                    type="button"
                    onClick={() => setActivePart(part)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                      activePart === part
                        ? "bg-red-600 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {part}
                  </button>
                ))}
              </div>
            )}
          </div>

          {currentPreview ? (
            <div className="space-y-4">
              <BoundingBoxOverlay
                imageUrl={currentPreview.previewUrl}
                detections={currentPreview.detections}
              />

              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={currentPreview.unreadable}
                  onChange={(e) =>
                    handleToggleUnreadable(activePart, e.target.checked)
                  }
                  className="accent-red-600"
                />
                Tandai foto bagian {activePart} tidak dapat dinilai (lanjut
                inspeksi manual)
              </label>

              {currentPreview.predicted && currentPreview.detections.length === 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  Tidak ada kerusakan terdeteksi pada bagian {activePart}. Anda
                  tetap dapat menambah temuan manual di tahap Verifikasi.
                </div>
              )}

              {currentPreview.detections.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-700">
                    Deteksi Awal ({currentPreview.detections.length}):
                  </p>
                  <ul className="space-y-1 text-xs">
                    {currentPreview.detections.map((det) => (
                      <li
                        key={det.id}
                        className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                      >
                        <span className="font-medium text-slate-800">
                          {DAMAGE_LABELS[det.class_name] || det.class_name}
                        </span>
                        <span className="rounded-full bg-red-50 px-2 py-0.5 font-semibold text-red-700">
                          {Math.round(det.confidence * 100)}%
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="flex h-72 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
              <p className="max-w-xs leading-relaxed">
                Klik <strong>+ Foto</strong> pada bagian{" "}
                <strong>{activePart}</strong> di sebelah kiri untuk mengunggah
                dan melihat preview di sini.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
