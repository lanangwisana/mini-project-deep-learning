// 6 kelas kerusakan dari dataset CarDD (urutan class_id: 0 - 5)
export type DamageClass =
    | "dent"
    | "scratch"
    | "crack"
    | "shattered_glass"
    | "broken_lamp"
    | "flat_tire";

// Label Bahasa Indonesia untuk tampilan UI (tetap simpan class_name asli buat API YOLO)
export const DAMAGE_LABELS: Record<DamageClass, string> = {
    dent: "Penyok",
    scratch: "Baret",
    crack: "Retak",
    shattered_glass: "Kaca Pecah",
    broken_lamp: "Lampu Rusak",
    flat_tire: "Ban Kempis",
};

// Struktur 1 kotak deteksi dari hasil prediksi YOLO
export interface Detection {
    id: string;
    class_id: number;
    class_name: DamageClass;
    confidence: number;
    // Format koordinat [x1, y1, x2, y2] -> cek lagi ke Lanang kalau API-nya pakai format lain
    bbox: [number, number, number, number];
    is_manual?: boolean; // true kalau ditambahkan manual oleh petugas di halaman verifikasi
}

// Data transaksi kendaraan saat registrasi & antrean cuci
export interface Transaction {
    id: string;
    plate_number: string;
    vehicle_model: string;
    service_type: string;
    inspection_status: "inspected" | "not_inspected";
    not_inspected_reason?: string; // diisi kalau pelanggan/petugas pilih tidak diinspeksi
    wash_status: "antrean" | "proses" | "selesai" | "diserahkan";
    created_at: string;
}

// Data keluhan pelanggan setelah cuci
export interface Complaint {
    id: string;
    transaction_id: string;
    description: string;
    follow_up: string;
    status: "open" | "in_progress" | "resolved";
    created_at: string;
}