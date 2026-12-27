"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BoundingBoxOverlay from "@/components/BoundingBoxOverlay";
import { confirmInspection } from "@/lib/api";
import { DamageClass, Detection } from "@/types/inspection";

const DAMAGE_CLASSES: { id: number; name: DamageClass }[] = [
  { id: 0, name: "dent" },
  { id: 1, name: "scratch" },
  { id: 2, name: "crack" },
  { id: 3, name: "shattered_glass" },
  { id: 4, name: "broken_lamp" },
  { id: 5, name: "flat_tire" },
];

interface ActiveInspection {
  transaction_id: string;
  car_part: string;
  image_url: string;
  initial_detections: Detection[];
  unreadable?: boolean;
}

export default function VerifikasiPage() {
  const router = useRouter();

  const [inspection, setInspection] = useState<ActiveInspection | null>(null);
  const [initialDetections, setInitialDetections] = useState<Detection[]>([]);
  const [finalDetections, setFinalDetections] = useState<Detection[]>([]);
  const [manualClass, setManualClass] = useState<DamageClass>("scratch");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const raw = localStorage.getItem("ncw_active_inspection");
    if (!raw) return;

    const parsed: ActiveInspection = JSON.parse(raw);
    setInspection(parsed);
    setInitialDetections(parsed.initial_detections || []);
    setFinalDetections(parsed.initial_detections || []);
  }, []);

  function handleChangeClass(detId: string, newClass: DamageClass) {
    const cls = DAMAGE_CLASSES.find((c) => c.name === newClass);
    if (!cls) return;

    setFinalDetections((prev) =>
      prev.map((d) =>
        d.id === detId
          ? { ...d, class_id: cls.id, class_name: cls.name }
          : d
      )
    );
  }

  function handleRemove(detId: string) {
    setFinalDetections((prev) => prev.filter((d) => d.id !== detId));
  }

  function handleAddManual() {
    const cls = DAMAGE_CLASSES.find((c) => c.name === manualClass);
    if (!cls) return;

    // Posisi kotak default untuk temuan manual (nanti bisa dikembangkan jadi drag-box kalau perlu)
    const offset = (finalDetections.length % 4) * 30;
    const newDet: Detection = {
      id: `manual-${Date.now()}`,
      class_id: cls.id,
      class_name: cls.name,
      confidence: 1,
      bbox: [60 + offset, 60 + offset, 220 + offset, 160 + offset],
      is_manual: true,
    };

    setFinalDetections((prev) => [...prev, newDet]);
  }

  async function handleConfirm() {
    if (!inspection) return;
    setError("");
    setSaving(true);

    try {
      await confirmInspection({
        transaction_id: inspection.transaction_id,
        initial_detections: initialDetections,
        final_detections: finalDetections,
      });

      // Simpan terpisah antara prediksi awal & hasil koreksi biar kebaca di halaman Riwayat
      const history = JSON.parse(localStorage.getItem("ncw_inspections") || "[]");
      const record = {
        transaction_id: inspection.transaction_id,
        car_part: inspection.car_part,
        image_url: inspection.image_url,
        unreadable: Boolean(inspection.unreadable),
        initial_detections: initialDetections,
        final_detections: finalDetections,
        confirmed_at: new Date().toISOString(),
      };
      localStorage.setItem("ncw_inspections", JSON.stringify([record, ...history]));
      setSaved(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan hasil verifikasi."
      );
    } finally {
      setSaving(false);
    }
  }

  if (!inspection) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 rounded-lg border bg-white p-6">
        <h1 className="text-2xl font-bold">Verifikasi Inspeksi</h1>
        <p className="text-sm text-slate-600">
          Belum ada foto inspeksi yang dipilih. Silakan unggah foto di halaman
          Inspeksi Pra-Cuci terlebih dahulu.
        </p>
        <Link
          href="/inspeksi"
          className="inline-block rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Ke Halaman Inspeksi →
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Verifikasi Hasil Inspeksi</h1>
        <p className="text-sm text-slate-600">
          Transaksi <strong>{inspection.transaction_id}</strong> — Bagian{" "}
          <strong>{inspection.car_part}</strong>. Terima, ubah, hapus, atau
          tambah temuan manual sebelum disimpan.
        </p>
      </div>

      {error && (
        <div className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3 rounded-lg border bg-white p-4">
          <h2 className="text-base font-semibold">Preview Foto &amp; Penanda</h2>
          {inspection.image_url ? (
            <BoundingBoxOverlay
              imageUrl={inspection.image_url}
              detections={finalDetections}
              onRemove={handleRemove}
            />
          ) : (
            <p className="text-sm text-slate-500">Preview foto tidak tersedia.</p>
          )}
          <p className="text-xs text-slate-500">
            Prediksi awal model: {initialDetections.length} temuan | Hasil akhir
            verifikasi: {finalDetections.length} temuan
          </p>
        </div>

        <div className="space-y-4 rounded-lg border bg-white p-4">
          <h2 className="text-base font-semibold">Daftar Temuan Kerusakan</h2>

          {finalDetections.length === 0 ? (
            <p className="rounded border border-dashed p-4 text-sm text-slate-500">
              Tidak ada temuan kerusakan tercatat. Anda dapat menambah temuan
              manual di bawah atau langsung konfirmasi.
            </p>
          ) : (
            <ul className="space-y-2">
              {finalDetections.map((det) => (
                <li
                  key={det.id}
                  className="flex items-center justify-between gap-2 rounded border bg-slate-50 p-2.5 text-sm"
                >
                  <div className="flex items-center gap-2">
                    <select
                      value={det.class_name}
                      onChange={(e) =>
                        handleChangeClass(det.id, e.target.value as DamageClass)
                      }
                      className="rounded border bg-white px-2 py-1 text-sm"
                    >
                      {DAMAGE_CLASSES.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <span className="text-xs text-slate-500">
                      {det.is_manual
                        ? "Manual"
                        : `AI ${Math.round(det.confidence * 100)}%`}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemove(det.id)}
                    className="rounded bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                  >
                    Hapus
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="border-t pt-4">
            <p className="mb-2 text-sm font-medium">Tambah Temuan Manual</p>
            <div className="flex gap-2">
              <select
                value={manualClass}
                onChange={(e) => setManualClass(e.target.value as DamageClass)}
                className="flex-1 rounded-md border px-3 py-1.5 text-sm"
              >
                {DAMAGE_CLASSES.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddManual}
                className="rounded-md bg-slate-800 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-900"
              >
                + Tambah Manual
              </button>
            </div>
          </div>

          <div className="border-t pt-4">
            <button
              type="button"
              onClick={handleConfirm}
              disabled={saving || saved}
              className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:bg-slate-300"
            >
              {saving
                ? "Menyimpan..."
                : saved
                ? "Verifikasi Tersimpan"
                : "Konfirmasi & Simpan Inspeksi"}
            </button>
          </div>

          {saved && (
            <div className="space-y-2 rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-800">
              <p className="font-medium">
                Hasil prediksi awal dan koreksi petugas berhasil disimpan terpisah.
              </p>
              <button
                type="button"
                onClick={() => router.push("/antrean")}
                className="rounded bg-green-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-800"
              >
                Lanjut ke Antrean Cuci →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
