import Link from "next/link";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Registrasi",
    desc: "Input kendaraan, layanan, dan status inspeksi.",
    href: "/registrasi",
  },
  {
    step: "02",
    title: "Inspeksi Pra-Cuci",
    desc: "Upload foto untuk deteksi kerusakan awal.",
    href: "/inspeksi",
  },
  {
    step: "03",
    title: "Verifikasi",
    desc: "Koreksi hasil deteksi atau tambah temuan manual.",
    href: "/verifikasi",
  },
  {
    step: "04",
    title: "Antrean & Serah",
    desc: "Pantau status cuci hingga penyerahan.",
    href: "/antrean",
  },
  {
    step: "05",
    title: "Riwayat & Keluhan",
    desc: "Cek bukti foto dan catat keluhan pelanggan.",
    href: "/riwayat",
  },
];

// 6 kelas kerusakan kendaraan yang dideteksi model YOLOv8 (dataset CarDD)
const DAMAGE_CLASSES = [
  "Dent (Penyok)",
  "Scratch (Baret)",
  "Crack (Retak)",
  "Shattered Glass (Kaca Pecah)",
  "Broken Lamp (Lampu Rusak)",
  "Flat Tire (Ban Kempis)",
];

export default function HomePage() {
  return (
    <div className="space-y-5">
      <section className="rounded-2xl bg-gradient-to-r from-red-600 to-red-700 p-6 text-white shadow-sm">
        <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
          <div className="space-y-2.5">
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
              Inspeksi Kendaraan Nusantara Car Wash
            </h1>
            <p className="max-w-xl text-sm text-red-50">
              Dokumentasi kondisi kendaraan sebelum dicuci berbasis Deep Learning
              untuk mendukung penanganan keluhan pelanggan.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/registrasi"
                className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
              >
                Mulai Registrasi →
              </Link>
              <Link
                href="/riwayat"
                className="rounded-lg border border-white/40 px-4 py-2 text-sm font-medium text-white hover:bg-white/10"
              >
                Cari Riwayat
              </Link>
            </div>
          </div>

          <div className="shrink-0 rounded-xl bg-white p-2 shadow-md">
            <img
              src="/images/logo-white.png"
              alt="Nusantara Car Wash Walikukun"
              className="h-24 w-24 object-contain"
            />
          </div>
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
        <span className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
          6 Kelas Kerusakan Terdeteksi
        </span>
        <div className="flex flex-wrap gap-2">
          {DAMAGE_CLASSES.map((label) => (
            <span
              key={label}
              className="rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700"
            >
              {label}
            </span>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-slate-900">Alur Inspeksi</h2>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {WORKFLOW_STEPS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-all hover:border-red-300 hover:shadow-md"
            >
              <div>
                <span className="inline-block rounded-md bg-red-50 px-2 py-0.5 text-xs font-bold text-red-700">
                  {item.step}
                </span>
                <h3 className="mt-2.5 text-sm font-semibold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs text-slate-600">{item.desc}</p>
              </div>
              <span className="mt-3 text-xs font-medium text-slate-400 group-hover:text-red-600">
                Buka →
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
