"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Transaction } from "@/types/inspection";

// Layanan cuci Nusantara Car Wash dibedakan berdasarkan kategori ukuran kendaraan
const SERVICE_CATEGORIES = [
  "Mobil Kecil",
  "Mobil Besar",
  "Mobil Minibus",
  "Truk",
];

export default function RegistrasiPage() {
  const router = useRouter();

  const [plateNumber, setPlateNumber] = useState("");
  const [vehicleModel, setVehicleModel] = useState("");
  const [serviceType, setServiceType] = useState(SERVICE_CATEGORIES[0]);
  const [inspectionStatus, setInspectionStatus] = useState<"inspected" | "not_inspected">("inspected");
  const [notInspectedReason, setNotInspectedReason] = useState("");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [verifiedTxIds, setVerifiedTxIds] = useState<string[]>([]);
  const [successMsg, setSuccessMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const saved: Transaction[] = JSON.parse(
      localStorage.getItem("ncw_transactions") || "[]"
    );
    setTransactions(saved);

    const inspections: { transaction_id: string }[] = JSON.parse(
      localStorage.getItem("ncw_inspections") || "[]"
    );
    setVerifiedTxIds(inspections.map((i) => i.transaction_id));
  }, []);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!plateNumber.trim() || !vehicleModel.trim()) {
      setError("Nomor polisi dan model kendaraan wajib diisi.");
      return;
    }

    if (inspectionStatus === "not_inspected" && !notInspectedReason.trim()) {
      setError("Alasan tidak diinspeksi wajib diisi.");
      return;
    }

    const newTransaction: Transaction = {
      id: `TRX-${Date.now().toString().slice(-6)}`,
      plate_number: plateNumber.trim().toUpperCase(),
      vehicle_model: vehicleModel.trim(),
      service_type: serviceType,
      inspection_status: inspectionStatus,
      not_inspected_reason:
        inspectionStatus === "not_inspected" ? notInspectedReason.trim() : undefined,
      wash_status: "antrean",
      created_at: new Date().toISOString(),
    };

    const nextList = [newTransaction, ...transactions];
    setTransactions(nextList);
    localStorage.setItem("ncw_transactions", JSON.stringify(nextList));
    localStorage.setItem("ncw_active_tx", newTransaction.id);

    setSuccessMsg(`Transaksi ${newTransaction.id} (${newTransaction.plate_number}) tersimpan.`);
    setPlateNumber("");
    setVehicleModel("");
    setNotInspectedReason("");
  }

  function handleGoToInspection(txId: string) {
    localStorage.setItem("ncw_active_tx", txId);
    router.push("/inspeksi");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Registrasi Kendaraan</h1>
        <p className="text-sm text-slate-600">
          Catat identitas kendaraan, kategori layanan cuci, dan status inspeksi awal.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7"
        >
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
              {successMsg}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Nomor Polisi <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                placeholder="Contoh: B 1234 XYZ"
                value={plateNumber}
                onChange={(e) => setPlateNumber(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-500 focus:ring-1 focus:ring-red-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Model Kendaraan <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                placeholder="Contoh: Honda Brio Merah"
                value={vehicleModel}
                onChange={(e) => setVehicleModel(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-500 focus:ring-1 focus:ring-red-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Kategori Layanan (Berdasarkan Jenis Mobil)
            </label>
            <select
              value={serviceType}
              onChange={(e) => setServiceType(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-500 focus:ring-1 focus:ring-red-500 focus:outline-none"
            >
              {SERVICE_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Status Inspeksi Pra-Cuci
            </label>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="inspection_status"
                  checked={inspectionStatus === "inspected"}
                  onChange={() => setInspectionStatus("inspected")}
                  className="accent-red-600"
                />
                Dilakukan Inspeksi
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="inspection_status"
                  checked={inspectionStatus === "not_inspected"}
                  onChange={() => setInspectionStatus("not_inspected")}
                  className="accent-red-600"
                />
                Tidak Diinspeksi
              </label>
            </div>
          </div>

          {inspectionStatus === "not_inspected" && (
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Alasan Tidak Diinspeksi <span className="text-red-600">*</span>
              </label>
              <textarea
                rows={2}
                placeholder="Contoh: Pelanggan menolak inspeksi / antrean penuh"
                value={notInspectedReason}
                onChange={(e) => setNotInspectedReason(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-500 focus:ring-1 focus:ring-red-500 focus:outline-none"
              />
              <p className="mt-1 text-xs text-amber-700">
                Catatan: Kendaraan tanpa inspeksi tidak dicatat sebagai bebas kerusakan.
              </p>
            </div>
          )}

          <button
            type="submit"
            className="rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-red-700"
          >
            Simpan Registrasi
          </button>
        </form>

        {/* Daftar registrasi terbaru agar semua mobil yang baru didaftarkan tetap terlihat */}
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              Daftar Registrasi Terbaru ({transactions.length})
            </h2>
            <span className="text-xs text-slate-500">Langkah selanjutnya</span>
          </div>

          {transactions.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 p-4 text-xs text-slate-500">
              Belum ada kendaraan terdaftar. Data yang baru disimpan akan muncul
              di sini agar tidak tertimpa.
            </p>
          ) : (
            <div className="max-h-[380px] space-y-2.5 overflow-y-auto pr-1">
              {transactions.map((tx) => {
                const isVerified = verifiedTxIds.includes(tx.id);
                const needsInspection =
                  tx.inspection_status === "inspected" && !isVerified;

                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {tx.plate_number} — {tx.vehicle_model}
                      </p>
                      <p className="text-slate-500">
                        {tx.id} • {tx.service_type}
                      </p>
                      <div className="mt-1">
                        {tx.inspection_status === "not_inspected" ? (
                          <span className="rounded bg-slate-200 px-2 py-0.5 font-medium text-slate-700">
                            Tanpa Inspeksi
                          </span>
                        ) : isVerified ? (
                          <span className="rounded bg-green-100 px-2 py-0.5 font-medium text-green-700">
                            Sudah Diinspeksi
                          </span>
                        ) : (
                          <span className="rounded bg-amber-100 px-2 py-0.5 font-medium text-amber-800">
                            Wajib Inspeksi
                          </span>
                        )}
                      </div>
                    </div>

                    {needsInspection ? (
                      <button
                        type="button"
                        onClick={() => handleGoToInspection(tx.id)}
                        className="shrink-0 rounded-lg bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-700"
                      >
                        Inspeksi →
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => router.push("/antrean")}
                        className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Antrean →
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
