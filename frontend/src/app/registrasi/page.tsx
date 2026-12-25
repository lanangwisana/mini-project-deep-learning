"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Transaction } from "@/types/inspection";

export default function RegistrasiPage() {
  const router = useRouter();

  const [plateNumber, setPlateNumber] = useState("");
  const [vehicleModel, setVehicleModel] = useState("");
  const [serviceType, setServiceType] = useState("Cuci Reguler");
  const [inspectionStatus, setInspectionStatus] = useState<"inspected" | "not_inspected">("inspected");
  const [notInspectedReason, setNotInspectedReason] = useState("");
  const [savedTx, setSavedTx] = useState<Transaction | null>(null);
  const [error, setError] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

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

    // Simpan sementara di localStorage biar kebaca di halaman lain (nanti ganti POST ke FastAPI Lanang)
    const existing: Transaction[] = JSON.parse(
      localStorage.getItem("ncw_transactions") || "[]"
    );
    localStorage.setItem(
      "ncw_transactions",
      JSON.stringify([newTransaction, ...existing])
    );
    localStorage.setItem("ncw_active_tx", newTransaction.id);

    setSavedTx(newTransaction);
    setPlateNumber("");
    setVehicleModel("");
    setNotInspectedReason("");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Registrasi Kendaraan</h1>
        <p className="text-sm text-slate-600">
          Catat identitas kendaraan, layanan cuci, dan status inspeksi awal.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border bg-white p-6">
        {error && (
          <div className="rounded-md bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div>
          <label className="mb-1 block text-sm font-medium">Nomor Polisi</label>
          <input
            type="text"
            placeholder="Contoh: B 1234 XYZ"
            value={plateNumber}
            onChange={(e) => setPlateNumber(e.target.value)}
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Jenis / Model Kendaraan</label>
          <input
            type="text"
            placeholder="Contoh: Honda Brio Merah"
            value={vehicleModel}
            onChange={(e) => setVehicleModel(e.target.value)}
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Jenis Layanan</label>
          <select
            value={serviceType}
            onChange={(e) => setServiceType(e.target.value)}
            className="w-full rounded-md border px-3 py-2 text-sm"
          >
            <option value="Cuci Reguler">Cuci Reguler</option>
            <option value="Cuci + Wax">Cuci + Wax</option>
            <option value="Cuci Interior & Eksterior">Cuci Interior &amp; Eksterior</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Status Inspeksi Pra-Cuci</label>
          <div className="flex gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="inspection_status"
                checked={inspectionStatus === "inspected"}
                onChange={() => setInspectionStatus("inspected")}
              />
              Dilakukan Inspeksi
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="inspection_status"
                checked={inspectionStatus === "not_inspected"}
                onChange={() => setInspectionStatus("not_inspected")}
              />
              Tidak Diinspeksi
            </label>
          </div>
        </div>

        {inspectionStatus === "not_inspected" && (
          <div>
            <label className="mb-1 block text-sm font-medium">Alasan Tidak Diinspeksi</label>
            <textarea
              rows={2}
              placeholder="Contoh: Pelanggan menolak inspeksi / antrean penuh"
              value={notInspectedReason}
              onChange={(e) => setNotInspectedReason(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-sm"
            />
            <p className="mt-1 text-xs text-amber-700">
              Catatan: Kendaraan tanpa inspeksi tidak dicatat sebagai bebas kerusakan.
            </p>
          </div>
        )}

        <button
          type="submit"
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Simpan Registrasi
        </button>
      </form>

      {savedTx && (
        <div className="space-y-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm">
          <p className="font-semibold text-green-800">
            Registrasi berhasil! ID Transaksi: {savedTx.id}
          </p>
          <p className="text-green-700">
            {savedTx.plate_number} — {savedTx.vehicle_model} ({savedTx.service_type})
          </p>
          {savedTx.inspection_status === "inspected" ? (
            <button
              onClick={() => router.push("/inspeksi")}
              className="rounded-md bg-green-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-800"
            >
              Lanjut ke Inspeksi Pra-Cuci →
            </button>
          ) : (
            <button
              onClick={() => router.push("/antrean")}
              className="rounded-md bg-slate-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
            >
              Masuk ke Antrean Cuci →
            </button>
          )}
        </div>
      )}
    </div>
  );
}
