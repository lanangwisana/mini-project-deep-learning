"use client";

import { ChangeEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Transaction } from "@/types/inspection";

type StatusFilter = "all" | Transaction["wash_status"];

const STATUS_TABS: { key: StatusFilter; label: string }[] = [
  { key: "all", label: "Semua" },
  { key: "antrean", label: "Dalam Antrean" },
  { key: "proses", label: "Sedang Dicuci" },
  { key: "selesai", label: "Selesai Dicuci" },
  { key: "diserahkan", label: "Sudah Diserahkan" },
];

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
  selesai: { next: "diserahkan", label: "Serahkan" },
};

export default function AntreanPage() {
  const router = useRouter();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [verifiedTxIds, setVerifiedTxIds] = useState<string[]>([]);
  const [handoverPhotos, setHandoverPhotos] = useState<Record<string, string>>({});
  const [activeTab, setActiveTab] = useState<StatusFilter>("all");

  useEffect(() => {
    const saved: Transaction[] = JSON.parse(
      localStorage.getItem("ncw_transactions") || "[]"
    );
    setTransactions(saved);

    const inspections: { transaction_id: string }[] = JSON.parse(
      localStorage.getItem("ncw_inspections") || "[]"
    );
    setVerifiedTxIds(inspections.map((i) => i.transaction_id));

    const savedPhotos = JSON.parse(
      localStorage.getItem("ncw_handover_photos") || "{}"
    );
    setHandoverPhotos(savedPhotos);
  }, []);

  function handleUpdateStatus(txId: string, nextStatus: Transaction["wash_status"]) {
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

  function handleGoToInspect(txId: string) {
    localStorage.setItem("ncw_active_tx", txId);
    router.push("/inspeksi");
  }

  const filtered =
    activeTab === "all"
      ? transactions
      : transactions.filter((tx) => tx.wash_status === activeTab);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Antrean &amp; Penyerahan
          </h1>
          <p className="text-sm text-slate-600">
            Filter status pencucian, tandai selesai, dan unggah foto tambahan saat penyerahan.
          </p>
        </div>

        <Link
          href="/registrasi"
          className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
        >
          + Registrasi Baru
        </Link>
      </div>

      {/* Tab Filter Status */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => {
          const count =
            tab.key === "all"
              ? transactions.length
              : transactions.filter((t) => t.wash_status === tab.key).length;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? "border-red-600 bg-red-600 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Tabel Antrean */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {filtered.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            Tidak ada kendaraan pada status ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Kendaraan &amp; ID</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Status Inspeksi</th>
                  <th className="px-4 py-3">Status Cuci</th>
                  <th className="px-4 py-3">Foto Serah</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((tx) => {
                  const action = NEXT_STATUS[tx.wash_status];
                  const isVerified = verifiedTxIds.includes(tx.id);
                  const needsInspection =
                    tx.inspection_status === "inspected" && !isVerified;

                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">
                          {tx.plate_number} — {tx.vehicle_model}
                        </p>
                        <p className="text-xs text-slate-500">{tx.id}</p>
                      </td>

                      <td className="px-4 py-3 text-xs text-slate-700">
                        {tx.service_type}
                      </td>

                      <td className="px-4 py-3 text-xs">
                        {tx.inspection_status === "not_inspected" ? (
                          <div>
                            <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                              Tidak Diinspeksi
                            </span>
                            <p className="mt-1 max-w-[200px] truncate text-slate-500" title={tx.not_inspected_reason}>
                              Alasan: {tx.not_inspected_reason || "-"}
                            </p>
                          </div>
                        ) : isVerified ? (
                          <span className="rounded bg-green-100 px-2 py-0.5 font-medium text-green-700">
                            Sudah Diverifikasi
                          </span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-amber-100 px-2 py-0.5 font-medium text-amber-800">
                              Belum Diinspeksi
                            </span>
                            <button
                              type="button"
                              onClick={() => handleGoToInspect(tx.id)}
                              className="font-semibold text-red-600 underline hover:text-red-700"
                            >
                              Inspeksi
                            </button>
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
                          {STATUS_LABEL[tx.wash_status]}
                        </span>
                      </td>

                      <td className="px-4 py-3 text-xs">
                        <label className="cursor-pointer font-medium text-slate-600 underline hover:text-red-700">
                          {handoverPhotos[tx.id] ? "Sudah ada (Ganti)" : "+ Upload"}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(e) => handleUploadHandoverPhoto(tx.id, e)}
                            className="hidden"
                          />
                        </label>
                      </td>

                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {action && (
                            <button
                              type="button"
                              onClick={() => handleUpdateStatus(tx.id, action.next)}
                              disabled={needsInspection}
                              title={
                                needsInspection
                                  ? "Selesaikan inspeksi pra-cuci terlebih dahulu"
                                  : ""
                              }
                              className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:bg-slate-300"
                            >
                              {action.label}
                            </button>
                          )}
                          <Link
                            href="/riwayat"
                            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Riwayat
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
