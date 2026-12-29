"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BoundingBoxOverlay from "@/components/BoundingBoxOverlay";
import { confirmInspection } from "@/lib/api";
import { DAMAGE_LABELS, DamageClass, Detection } from "@/types/inspection";

const DAMAGE_CLASSES: { id: number; name: DamageClass }[] = [
  { id: 0, name: "dent" },
  { id: 1, name: "scratch" },
  { id: 2, name: "crack" },
  { id: 3, name: "shattered_glass" },
  { id: 4, name: "broken_lamp" },
  { id: 5, name: "flat_tire" },
];

interface InspectionItem {
  car_part: string;
  image_url: string;
  initial_detections: Detection[];
  final_detections: Detection[];
  unreadable?: boolean;
}

export default function VerifikasiPage() {
  const router = useRouter();

  const [transactionId, setTransactionId] = useState("");
  const [items, setItems] = useState<InspectionItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [manualClass, setManualClass] = useState<DamageClass>("scratch");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const raw = localStorage.getItem("ncw_active_inspection");
    if (!raw) return;

    const parsed = JSON.parse(raw);
    setTransactionId(parsed.transaction_id || "");

    // Support format batch multi-bagian maupun format lama 1 bagian
    if (Array.isArray(parsed.items)) {
      setItems(
        parsed.items.map((item: Omit<InspectionItem, "final_detections">) => ({
          ...item,
          final_detections: [...(item.initial_detections || [])],
        }))
      );
    } else if (parsed.car_part) {
      setItems([
        {
          car_part: parsed.car_part,
          image_url: parsed.image_url,
          initial_detections: parsed.initial_detections || [],
          final_detections: [...(parsed.initial_detections || [])],
          unreadable: parsed.unreadable,
        },
      ]);
    }
  }, []);

  const currentItem = items[activeIndex];

  function updateCurrentFinal(updater: (prev: Detection[]) => Detection[]) {
    setItems((prev) =>
      prev.map((item, idx) =>
        idx === activeIndex
          ? { ...item, final_detections: updater(item.final_detections) }
          : item
      )
    );
  }

  function handleChangeClass(detId: string, newClass: DamageClass) {
    const cls = DAMAGE_CLASSES.find((c) => c.name === newClass);
    if (!cls) return;

    updateCurrentFinal((list) =>
      list.map((d) =>
        d.id === detId
          ? { ...d, class_id: cls.id, class_name: cls.name }
          : d
      )
    );
  }

  function handleRemove(detId: string) {
    updateCurrentFinal((list) => list.filter((d) => d.id !== detId));
  }

  function handleAddManual() {
    const cls = DAMAGE_CLASSES.find((c) => c.name === manualClass);
    if (!cls || !currentItem) return;

    const offset = (currentItem.final_detections.length % 4) * 30;
    const newDet: Detection = {
      id: `manual-${Date.now()}`,
      class_id: cls.id,
      class_name: cls.name,
      confidence: 1,
      bbox: [60 + offset, 60 + offset, 220 + offset, 160 + offset],
      is_manual: true,
    };

    updateCurrentFinal((list) => [...list, newDet]);
  }

  async function handleConfirmAll() {
    if (!transactionId || items.length === 0) return;
    setError("");
    setSaving(true);

    try {
      const confirmedAt = new Date().toISOString();
      const newRecords = [];

      for (const item of items) {
        await confirmInspection({
          transaction_id: transactionId,
          initial_detections: item.initial_detections,
          final_detections: item.final_detections,
        });

        newRecords.push({
          transaction_id: transactionId,
          car_part: item.car_part,
          image_url: item.image_url,
          unreadable: Boolean(item.unreadable),
          initial_detections: item.initial_detections,
          final_detections: item.final_detections,
          confirmed_at: confirmedAt,
        });
      }

      const history = JSON.parse(localStorage.getItem("ncw_inspections") || "[]");
      localStorage.setItem(
        "ncw_inspections",
        JSON.stringify([...newRecords, ...history])
      );
      localStorage.removeItem("ncw_active_inspection");
      setSaved(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan hasil verifikasi."
      );
    } finally {
      setSaving(false);
    }
  }

  if (!currentItem) {
    return (
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h1 className="text-2xl font-bold text-slate-900">Verifikasi Inspeksi</h1>
        <p className="text-sm text-slate-600">
          Belum ada hasil deteksi yang menunggu verifikasi. Selesaikan{" "}
          <strong>Tahap 2 (Inspeksi Pra-Cuci)</strong> terlebih dahulu.
        </p>
        <Link
          href="/inspeksi"
          className="inline-block rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
        >
          Ke Halaman Inspeksi →
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Verifikasi Hasil Inspeksi
        </h1>
        <p className="text-sm text-slate-600">
          Transaksi <strong>{transactionId}</strong> ({items.length} bagian
          kendaraan). Cek tiap tab bagian di bawah sebelum konfirmasi simpan.
        </p>
      </div>

      {/* Tab antar bagian kendaraan yang sudah diunggah di Tahap 2 */}
      {items.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {items.map((item, idx) => (
            <button
              key={item.car_part}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeIndex === idx
                  ? "border-red-600 bg-red-600 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {item.car_part} ({item.final_detections.length})
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Kiri: Daftar Temuan & Tombol Konfirmasi */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            Temuan Kerusakan — Bagian {currentItem.car_part}
          </h2>

          {currentItem.final_detections.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">
              Tidak ada temuan kerusakan tercatat pada bagian{" "}
              {currentItem.car_part}. Anda dapat menambah temuan manual di bawah.
            </p>
          ) : (
            <ul className="space-y-2">
              {currentItem.final_detections.map((det) => (
                <li
                  key={det.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-sm"
                >
                  <div className="flex items-center gap-2">
                    <select
                      value={det.class_name}
                      onChange={(e) =>
                        handleChangeClass(det.id, e.target.value as DamageClass)
                      }
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-sm focus:border-red-500 focus:outline-none"
                    >
                      {DAMAGE_CLASSES.map((c) => (
                        <option key={c.id} value={c.name}>
                          {DAMAGE_LABELS[c.name]}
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
                    className="rounded-md bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    Hapus
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="border-t border-slate-200 pt-4">
            <p className="mb-2 text-sm font-medium text-slate-700">
              Tambah Temuan Manual ({currentItem.car_part})
            </p>
            <div className="flex gap-2">
              <select
                value={manualClass}
                onChange={(e) => setManualClass(e.target.value as DamageClass)}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-500 focus:outline-none"
              >
                {DAMAGE_CLASSES.map((c) => (
                  <option key={c.id} value={c.name}>
                    {DAMAGE_LABELS[c.name]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddManual}
                className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-900"
              >
                + Tambah
              </button>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={handleConfirmAll}
              disabled={saving || saved}
              className="w-full rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-red-700 disabled:bg-slate-300"
            >
              {saving
                ? "Menyimpan Semua Bagian..."
                : saved
                ? "Verifikasi Tersimpan"
                : `Konfirmasi & Simpan Semua (${items.length} Bagian)`}
            </button>
          </div>

          {saved && (
            <div className="space-y-2 rounded-lg border border-green-200 bg-green-50 p-3.5 text-sm text-green-800">
              <p className="font-medium">
                Seluruh hasil prediksi awal dan koreksi petugas ({items.length}{" "}
                bagian) berhasil disimpan terpisah.
              </p>
              <button
                type="button"
                onClick={() => router.push("/antrean")}
                className="rounded-lg bg-green-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-800"
              >
                Lanjut ke Antrean Cuci →
              </button>
            </div>
          )}
        </div>

        {/* Kanan: Preview Foto & Penanda */}
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            Preview Foto &amp; Penanda — Bagian {currentItem.car_part}
          </h2>
          {currentItem.image_url ? (
            <BoundingBoxOverlay
              imageUrl={currentItem.image_url}
              detections={currentItem.final_detections}
              onRemove={handleRemove}
            />
          ) : (
            <p className="text-sm text-slate-500">Preview foto tidak tersedia.</p>
          )}
          <p className="text-xs text-slate-500">
            Prediksi awal model: {currentItem.initial_detections.length} temuan |
            Hasil akhir verifikasi: {currentItem.final_detections.length} temuan
          </p>
        </div>
      </div>
    </div>
  );
}
