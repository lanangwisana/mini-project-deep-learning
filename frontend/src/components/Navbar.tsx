"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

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
    <nav className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-4 px-6 py-3 lg:px-10">
        <Link href="/" className="flex items-center gap-3">
          <img
            src="/images/logo-red.png"
            alt="Logo Nusantara Car Wash Walikukun"
            className="h-10 w-10 rounded-lg object-cover shadow-sm"
          />
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight text-slate-900">
              Nusantara Car Wash
            </span>
            <span className="block text-xs font-medium text-red-600">
              Walikukun • Sistem Inspeksi
            </span>
          </div>
        </Link>

        <div className="flex flex-wrap gap-1.5">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-red-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-red-50 hover:text-red-700"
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
