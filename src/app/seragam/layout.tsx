import type { Metadata } from "next";
import { PEMESANAN_SERAGAM_DIBUKA } from "@/lib/seragam";

export const metadata: Metadata = {
  title: "Pemesanan Kaos SEP — SMA Progresif Bumi Shalawat",
  description: "Form pemesanan kaos ekstrakurikuler SEP untuk wali kelas",
};

export default function SeragamLayout({ children }: { children: React.ReactNode }) {
  if (PEMESANAN_SERAGAM_DIBUKA) return children;

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <h1 className="mb-2 font-['Plus_Jakarta_Sans'] text-2xl font-extrabold">
          Pemesanan Kaos SEP Ditutup
        </h1>
        <p className="text-sm text-slate-600">
          Pemesanan untuk periode ini sudah ditutup dan akan dibuka kembali bulan depan.
          Terima kasih, Bapak/Ibu Wali Kelas.
        </p>
      </section>
    </main>
  );
}
