"use client";

import { ChangeEvent, useEffect, useState } from "react";
import Link from "next/link";
import { Transaction } from "@/types/inspection";

const STATUS_LABEL: Record<Transaction["wash_status"], string> = {
  antrean: "Dalam Antrean",
  proses: "Sedang Dicuci",
  selesai: "Selesai Dicuci",
  diserahkan: "Sudah Diserahkan",
};

const NEXT_STATUS: Partial<
  Record<Transaction["wash_status"], { next: Transaction["wash_status"]; label: string }>
> = {
  antrean: { next: "proses", label: "Mulai Cuci" },
  proses: { next: "selesai", label: "Tandai Selesai" },
  selesai: { next: "diserahkan", label: "Serahkan ke Pelanggan" },
};

export default function AntreanPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [handoverPhotos, setHandoverPhotos] = useState<Record<string, string>>({});

  useEffect(() => {
    const saved: Transaction[] = JSON.parse(
      localStorage.getItem("ncw_transactions") || "[]"
    );
    setTransactions(saved);

    const savedPhotos = JSON.parse(
      localStorage.getItem("ncw_handover_photos") || "{}"
    );
    setHandoverPhotos(savedPhotos);
  }, []);

  function handleUpdateStatus(txId: string, nextStatus: Transaction["wash_status"]) {
    // Update status sementara di localStorage (nanti diganti PATCH ke backend Lanang)
    const updated = transactions.map((tx) =>
      tx.id === txId ? { ...tx, wash_status: nextStatus } : tx
    );
    setTransactions(updated);
    localStorage.setItem("ncw_transactions", JSON.stringify(updated));
  }

  function handleUploadHandoverPhoto(
    txId: string,
    e: ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      alert("Format foto harus JPG, PNG, atau WEBP.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        const nextPhotos = { ...handoverPhotos, [txId]: reader.result };
        setHandoverPhotos(nextPhotos);
        localStorage.setItem("ncw_handover_photos", JSON.stringify(nextPhotos));
      }
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Antrean &amp; Penyerahan</h1>
        <p className="text-sm text-slate-600">
          Pantau proses pencucian, tandai selesai, dan unggah foto tambahan saat
          penyerahan jika diperlukan.
        </p>
      </div>

      {transactions.length === 0 ? (
        <div className="space-y-3 rounded-lg border bg-white p-6 text-sm text-slate-600">
          <p>Belum ada kendaraan di antrean.</p>
          <Link
            href="/registrasi"
            className="inline-block rounded-md bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
          >
            + Registrasi Kendaraan
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {transactions.map((tx) => {
            const action = NEXT_STATUS[tx.wash_status];
            return (
              <div
                key={tx.id}
                className="space-y-3 rounded-lg border bg-white p-5 text-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-base font-semibold">
                      {tx.plate_number} — {tx.vehicle_model}
                    </p>
                    <p className="text-xs text-slate-500">
                      ID: {tx.id} | Layanan: {tx.service_type}
                    </p>
                  </div>

                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                    {STATUS_LABEL[tx.wash_status]}
                  </span>
                </div>

                {tx.inspection_status === "not_inspected" ? (
                  <div className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    <strong>Tidak Diinspeksi</strong> — Alasan:{" "}
                    {tx.not_inspected_reason || "-"} (status bebas kerusakan
                    tidak diklaim).
                  </div>
                ) : (
                  <div className="text-xs text-green-700">
                    Inspeksi pra-cuci: Dilakukan
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                  <div className="flex items-center gap-2">
                    {action && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(tx.id, action.next)}
                        className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                      >
                        {action.label}
                      </button>
                    )}

                    <Link
                      href="/riwayat"
                      className="rounded-md border px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Lihat Riwayat
                    </Link>
                  </div>

                  <label className="cursor-pointer text-xs text-slate-600 hover:text-slate-900">
                    <span className="underline">
                      {handoverPhotos[tx.id]
                        ? "Ganti foto penyerahan"
                        : "+ Foto tambahan penyerahan"}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => handleUploadHandoverPhoto(tx.id, e)}
                      className="hidden"
                    />
                  </label>
                </div>

                {handoverPhotos[tx.id] && (
                  <div className="pt-2">
                    <p className="mb-1 text-xs font-medium text-slate-600">
                      Foto Tambahan Penyerahan:
                    </p>
                    <img
                      src={handoverPhotos[tx.id]}
                      alt={`Foto penyerahan ${tx.plate_number}`}
                      className="h-32 rounded border object-cover"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
