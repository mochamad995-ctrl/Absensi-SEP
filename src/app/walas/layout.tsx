import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Bidang SEP per Kelas — SMA Progresif Bumi Shalawat",
  description: "Halaman wali kelas untuk melihat dan mengganti bidang SEP siswa",
};

export default function WalasLayout({ children }: { children: React.ReactNode }) {
  return children;
}
