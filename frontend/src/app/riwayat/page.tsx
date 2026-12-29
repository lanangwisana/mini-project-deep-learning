"use client";

import { FormEvent, useEffect, useState } from "react";
import BoundingBoxOverlay from "@/components/BoundingBoxOverlay";
import { createComplaint, updateComplaint } from "@/lib/api";
import {
  Complaint,
  DAMAGE_LABELS,
  Detection,
  Transaction,
} from "@/types/inspection";

interface InspectionHistory {
  transaction_id: string;
  car_part: string;
  image_url: string;
  unreadable: boolean;
  initial_detections: Detection[];
  final_detections: Detection[];
  confirmed_at: string;
}

const COMPLAINT_STATUS_LABEL: Record<Complaint["status"], string> = {
  open: "Baru Masuk",
  in_progress: "Ditindaklanjuti",
  resolved: "Selesai",
};

export default function RiwayatPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [inspections, setInspections] = useState<InspectionHistory[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [handoverPhotos, setHandoverPhotos] = useState<Record<string, string>>({});
  const [selectedTxId, setSelectedTxId] = useState("");

  const [description, setDescription] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const txs: Transaction[] = JSON.parse(
      localStorage.getItem("ncw_transactions") || "[]"
    );
    setTransactions(txs);
    setInspections(JSON.parse(localStorage.getItem("ncw_inspections") || "[]"));
    setComplaints(JSON.parse(localStorage.getItem("ncw_complaints") || "[]"));
    setHandoverPhotos(
      JSON.parse(localStorage.getItem("ncw_handover_photos") || "{}")
    );

    if (txs.length > 0) {
      setSelectedTxId(txs[0].id);
    }
  }, []);

  const filteredTransactions = transactions.filter((tx) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      tx.id.toLowerCase().includes(q) ||
      tx.plate_number.toLowerCase().includes(q) ||
      tx.vehicle_model.toLowerCase().includes(q)
    );
  });

  const selectedTx = transactions.find((tx) => tx.id === selectedTxId) || null;
  const txInspections = inspections.filter(
    (ins) => ins.transaction_id === selectedTxId
  );
  const txComplaints = complaints.filter(
    (cmp) => cmp.transaction_id === selectedTxId
  );

  async function handleAddComplaint(e: FormEvent) {
    e.preventDefault();
    if (!selectedTxId || !description.trim()) return;

    setSubmitting(true);
    try {
      const created = await createComplaint({
        transaction_id: selectedTxId,
        description: description.trim(),
        follow_up: followUp.trim() || "Menunggu peninjauan pemilik",
        status: "open",
      });

      const nextList: Complaint[] = [created, ...complaints];
      setComplaints(nextList);
      localStorage.setItem("ncw_complaints", JSON.stringify(nextList));
      setDescription("");
      setFollowUp("");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateComplaintStatus(
    complaintId: string,
    nextStatus: Complaint["status"],
    nextFollowUp: string
  ) {
    await updateComplaint(complaintId, {
      status: nextStatus,
      follow_up: nextFollowUp,
    });

    const updated = complaints.map((cmp) =>
      cmp.id === complaintId
        ? { ...cmp, status: nextStatus, follow_up: nextFollowUp }
        : cmp
    );
    setComplaints(updated);
    localStorage.setItem("ncw_complaints", JSON.stringify(updated));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Riwayat &amp; Keluhan Pelanggan
        </h1>
        <p className="text-sm text-slate-600">
          Cari transaksi di panel kiri untuk meninjau bukti foto pra-cuci dan mencatat keluhan.
        </p>
      </div>

      {/* Master-detail layout: kiri daftar transaksi scrollable, kanan detail & keluhan */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Panel Kiri: Pencarian + Daftar Transaksi */}
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari plat nomor / ID transaksi..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-500 focus:ring-1 focus:ring-red-500 focus:outline-none"
          />

          <p className="text-xs text-slate-500">
            Menampilkan {filteredTransactions.length} dari {transactions.length} transaksi
          </p>

          {filteredTransactions.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
              Tidak ada transaksi yang cocok.
            </p>
          ) : (
            <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
              {filteredTransactions.map((tx) => {
                const active = selectedTxId === tx.id;
                const cmpCount = complaints.filter(
                  (c) => c.transaction_id === tx.id
                ).length;

                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => setSelectedTxId(tx.id)}
                    className={`w-full rounded-lg border p-3 text-left transition-colors ${
                      active
                        ? "border-red-600 bg-red-50"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {tx.plate_number}
                      </span>
                      <span className="text-xs text-slate-500">{tx.id}</span>
                    </div>
                    <p className="text-xs text-slate-600">
                      {tx.vehicle_model} • {tx.service_type}
                    </p>
                    {cmpCount > 0 && (
                      <span className="mt-1 inline-block rounded bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                        {cmpCount} Keluhan
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Panel Kanan: Detail Bukti Foto & Keluhan */}
        <div className="space-y-6 lg:col-span-8">
          {!selectedTx ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-xs">
              Pilih salah satu transaksi di sebelah kiri untuk melihat detailnya.
            </div>
          ) : (
            <>
              <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-sm shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <h2 className="text-lg font-semibold text-slate-900">
                    {selectedTx.plate_number} — {selectedTx.vehicle_model}
                  </h2>
                  <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                    {selectedTx.id} • {selectedTx.service_type}
                  </span>
                </div>

                {selectedTx.inspection_status === "not_inspected" && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-800">
                    <strong>Kendaraan Tidak Diinspeksi Sebelum Cuci.</strong> Alasan:{" "}
                    {selectedTx.not_inspected_reason || "-"}. Sistem tidak mengklaim
                    kendaraan bebas kerusakan.
                  </div>
                )}

                {txInspections.length === 0 ? (
                  <p className="text-slate-500">
                    Belum ada foto inspeksi pra-cuci tersimpan untuk transaksi ini.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {txInspections.map((ins, idx) => (
                      <div
                        key={`${ins.confirmed_at}-${idx}`}
                        className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 md:grid-cols-2"
                      >
                        <div>
                          <p className="mb-2 text-xs font-semibold text-slate-700">
                            Bukti Foto — Bagian {ins.car_part}
                            {ins.unreadable ? " (Ditandai tidak dapat dinilai)" : ""}
                          </p>
                          {ins.image_url ? (
                            <BoundingBoxOverlay
                              imageUrl={ins.image_url}
                              detections={ins.final_detections}
                            />
                          ) : (
                            <p className="text-xs text-slate-500">
                              Foto tidak tersedia.
                            </p>
                          )}
                        </div>

                        <div className="space-y-3 text-xs">
                          <div>
                            <p className="font-semibold text-slate-700">
                              Prediksi Awal Model ({ins.initial_detections.length}):
                            </p>
                            {ins.initial_detections.length === 0 ? (
                              <p className="text-slate-500">Tidak ada deteksi model.</p>
                            ) : (
                              <ul className="mt-1 list-disc pl-4">
                                {ins.initial_detections.map((d) => (
                                  <li key={d.id}>
                                    {DAMAGE_LABELS[d.class_name] || d.class_name} (
                                    {Math.round(d.confidence * 100)}%)
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>

                          <div>
                            <p className="font-semibold text-slate-700">
                              Hasil Verifikasi Petugas ({ins.final_detections.length}):
                            </p>
                            {ins.final_detections.length === 0 ? (
                              <p className="text-slate-500">
                                Tidak ada kerusakan tercatat setelah verifikasi.
                              </p>
                            ) : (
                              <ul className="mt-1 list-disc pl-4">
                                {ins.final_detections.map((d) => (
                                  <li key={d.id}>
                                    {DAMAGE_LABELS[d.class_name] || d.class_name}{" "}
                                    {d.is_manual
                                      ? "(Manual petugas)"
                                      : `(${Math.round(d.confidence * 100)}%)`}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {handoverPhotos[selectedTx.id] && (
                  <div className="pt-2">
                    <p className="mb-1 text-xs font-semibold text-slate-700">
                      Foto Tambahan Saat Penyerahan:
                    </p>
                    <img
                      src={handoverPhotos[selectedTx.id]}
                      alt="Foto penyerahan"
                      className="h-36 rounded-lg border object-cover"
                    />
                  </div>
                )}
              </div>

              <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-sm shadow-xs">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    Catatan Keluhan
                  </h2>
                  <p className="text-xs text-slate-500">
                    Catat keluhan dan respons tindak lanjut secara manual (tanpa
                    keputusan otomatis oleh sistem).
                  </p>
                </div>

                <form onSubmit={handleAddComplaint} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Isi Keluhan Pelanggan
                    </label>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Contoh: Pelanggan mengklaim ada baret baru di bumper depan"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-500 focus:ring-1 focus:ring-red-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Tindak Lanjut Awal (Opsional)
                    </label>
                    <input
                      type="text"
                      value={followUp}
                      onChange={(e) => setFollowUp(e.target.value)}
                      placeholder="Contoh: Pemilik meninjau foto pra-cuci bersama pelanggan"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-500 focus:ring-1 focus:ring-red-500 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !description.trim()}
                    className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:bg-slate-300"
                  >
                    {submitting ? "Menyimpan..." : "Catat Keluhan"}
                  </button>
                </form>

                {txComplaints.length > 0 && (
                  <div className="space-y-3 border-t border-slate-200 pt-4">
                    {txComplaints.map((cmp) => (
                      <div
                        key={cmp.id}
                        className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-800">{cmp.id}</span>
                          <span className="rounded-full bg-slate-200 px-2.5 py-0.5 font-medium text-slate-700">
                            {COMPLAINT_STATUS_LABEL[cmp.status]}
                          </span>
                        </div>
                        <p className="text-sm text-slate-800">{cmp.description}</p>
                        <p className="text-slate-600">
                          Tindak lanjut: {cmp.follow_up || "-"}
                        </p>

                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateComplaintStatus(
                                cmp.id,
                                "in_progress",
                                "Sedang ditinjau berdasarkan bukti foto pra-cuci"
                              )
                            }
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium hover:bg-slate-100"
                          >
                            Tandai Ditindaklanjuti
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateComplaintStatus(
                                cmp.id,
                                "resolved",
                                "Selesai dijelaskan ke pelanggan dengan bukti inspeksi"
                              )
                            }
                            className="rounded-md bg-green-600 px-2.5 py-1 font-medium text-white hover:bg-green-700"
                          >
                            Tandai Selesai
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
