"use client"; // perlu karena pakai usePathname() untuk cek halaman yang lagi aktif

import Link from "next/link";
import { usePathname } from "next/navigation";

// Daftar 5 halaman utama sesuai alur inspeksi carwash
const NAV_ITEMS = [
  { href: "/registrasi", label: "1. Registrasi" },
  { href: "/inspeksi", label: "2. Inspeksi Pra-Cuci" },
  { href: "/verifikasi", label: "3. Verifikasi" },
  { href: "/antrean", label: "4. Antrean & Serah" },
  { href: "/riwayat", label: "5. Riwayat & Keluhan" },
];

export default function Navbar() {
  const pathname = usePathname();

  return (
    <nav className="border-b bg-white px-6 py-3">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
        <Link href="/" className="text-lg font-bold text-slate-900">
          Nusantara Carwash
        </Link>

        <div className="flex flex-wrap gap-2">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                  active
                    ? "bg-blue-600 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
