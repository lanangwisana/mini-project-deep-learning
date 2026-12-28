import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Nusantara Carwash — Sistem Inspeksi Kendaraan",
  description: "Inspeksi dan dokumentasi kerusakan kendaraan berbasis Deep Learning",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        <Navbar />
        {/* Semua halaman akan dirender di dalam main ini */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-6 py-6 lg:px-10">
          {children}
        </main>
        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-2 px-6 py-4 text-xs text-slate-500 lg:px-10">
            <span>Nusantara Car Wash Walikukun</span>
            <span>Sistem Inspeksi &amp; Dokumentasi Kerusakan Kendaraan</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
