import { Complaint, Detection } from "@/types/inspection";

// Alamat backend FastAPI -> nanti bisa diatur lewat .env.local (NEXT_PUBLIC_API_URL)
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// Selama backend Lanang belum jalan, biarkan true. Nanti ubah ke false pas integrasi.
const USE_MOCK = true;

// 1. Kirim foto ke backend untuk deteksi kerusakan (POST /inspections/predict)
export async function predictInspection(file: File): Promise<Detection[]> {
    if (USE_MOCK) {
        // Contoh balikan palsu buat ngetes UI sebelum nyambung ke FastAPI
        return [
            {
                id: "det-1",
                class_id: 1,
                class_name: "scratch",
                confidence: 0.87,
                bbox: [80, 120, 260, 210],
            },
        ];
    }

    const formData = new FormData();
    formData.append("file", file); // cek ke Lanang apakah nama field-nya "file" atau "image"

    const res = await fetch(`${API_BASE}/inspections/predict`, {
        method: "POST",
        body: formData,
    });
    if (!res.ok) throw new Error("Gagal memproses gambar inspeksi");
    return res.json();
}

// 2. Simpan hasil verifikasi petugas (prediksi awal & hasil koreksi dipisah)
export async function confirmInspection(payload: {
    transaction_id: string;
    initial_detections: Detection[];
    final_detections: Detection[];
}) {
    if (USE_MOCK) {
        return { ok: true, saved: payload };
    }

    const res = await fetch(`${API_BASE}/inspections/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error("Gagal menyimpan hasil verifikasi");
    return res.json();
}

// 3. Ambil riwayat inspeksi & foto bukti berdasarkan ID transaksi
export async function getTransactionInspections(transactionId: string) {
    if (USE_MOCK) {
        return {
            transaction_id: transactionId,
            detections: [] as Detection[],
            image_url: "",
        };
    }

    const res = await fetch(`${API_BASE}/transactions/${transactionId}/inspections`);
    if (!res.ok) throw new Error("Transaksi tidak ditemukan");
    return res.json();
}

// 4. Catat keluhan baru setelah cuci (POST /complaints)
export async function createComplaint(
    payload: Omit<Complaint, "id" | "created_at">
) {
    if (USE_MOCK) {
        return {
            id: `CMP-${Date.now()}`,
            created_at: new Date().toISOString(),
            ...payload,
        };
    }

    const res = await fetch(`${API_BASE}/complaints`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error("Gagal mencatat keluhan");
    return res.json();
}

// 5. Update tindak lanjut / penyelesaian keluhan (PATCH /complaints/{id})
export async function updateComplaint(
    complaintId: string,
    payload: Partial<Pick<Complaint, "follow_up" | "status">>
) {
    if (USE_MOCK) {
        return { id: complaintId, ...payload };
    }

    const res = await fetch(`${API_BASE}/complaints/${complaintId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error("Gagal memperbarui keluhan");
    return res.json();
}