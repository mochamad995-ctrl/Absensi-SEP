import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pemesanan Kaos SEP — SMA Progresif Bumi Shalawat",
  description: "Form pemesanan kaos ekstrakurikuler SEP untuk wali kelas",
};

export default function SeragamLayout({ children }: { children: React.ReactNode }) {
  return children;
}
