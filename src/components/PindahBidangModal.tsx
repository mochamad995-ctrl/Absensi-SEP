"use client";

import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Loader2, Search, X } from "lucide-react";

interface Siswa {
  rowId: number;
  nama: string;
  bidang: string;
  kelas: string;
  gender: "Putra" | "Putri" | "";
}
type Opsi = Record<"Putra" | "Putri", string[]>;

const sama = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export default function PindahBidangModal({
  onClose,
  onPindah,
}: {
  onClose: () => void;
  onPindah: () => void;
}) {
  const [query, setQuery] = useState("");
  const [hasil, setHasil] = useState<Siswa[] | null>(null);
  const [opsi, setOpsi] = useState<Opsi>({ Putra: [], Putri: [] });
  const [pilihan, setPilihan] = useState<Record<number, string>>({});
  const [sibuk, setSibuk] = useState(0);
  const [pesan, setPesan] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setHasil(null);
    setPilihan({});
    setPesan(null);
    const cari = query.trim();
    if (cari.length < 3) return;
    const batal = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/kelas?cari=${encodeURIComponent(cari)}`, {
          cache: "no-store",
          signal: batal.signal,
        });
        const data = await res.json();
        if (batal.signal.aborted) return;
        if (!data.success) throw new Error(data.message);
        setOpsi(data.opsi);
        // rowId 0 = belum punya baris di Data_Siswa, jadi belum bisa dipindah.
        setHasil(data.hasil.filter((s: Siswa) => s.rowId));
      } catch {
        if (batal.signal.aborted) return;
        setPesan({ ok: false, text: "Gagal mencari siswa. Periksa koneksi lalu coba lagi." });
        setHasil([]);
      }
    }, 400);
    return () => {
      batal.abort();
      clearTimeout(t);
    };
  }, [query]);

  const pindahkan = async (s: Siswa) => {
    setSibuk(s.rowId);
    setPesan(null);
    try {
      const res = await fetch("/api/kelas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rowId: s.rowId,
          nama: s.nama,
          kelas: s.kelas,
          bidang: pilihan[s.rowId],
          walas: "Admin",
        }),
      });
      const data = await res.json();
      setPesan({ ok: data.success, text: data.message });
      if (data.success) {
        setHasil((xs) =>
          (xs || []).map((x) => (x.rowId === s.rowId ? { ...x, bidang: data.bidang } : x))
        );
        setPilihan((p) => ({ ...p, [s.rowId]: "" }));
        onPindah();
      }
    } catch {
      setPesan({ ok: false, text: "Koneksi terputus. Cari lagi namanya untuk memastikan." });
    } finally {
      setSibuk(0);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#131b2e]/60 p-4 sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pindah bidang SEP"
        onKeyDown={(e) => e.key === "Escape" && !sibuk && onClose()}
        className="flex max-h-[88vh] w-full max-w-lg flex-col rounded-2xl bg-white p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-bold text-[#0b1c30]">Pindah Bidang SEP</h2>
          <button
            onClick={onClose}
            disabled={!!sibuk}
            aria-label="Tutup"
            className="rounded-lg p-1.5 text-[#45464d] hover:bg-[#eff4ff]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative">
          <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-[#45464d]" />
          <input
            autoFocus
            aria-label="Nama siswa"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={!!sibuk}
            placeholder="Ketik nama siswa, minimal 3 huruf"
            className="w-full rounded-xl border border-[#c6c6cd] bg-[#f8f9ff] py-3 pl-10 pr-4 text-base text-[#0b1c30] focus:border-[#006c4a] focus:bg-white focus:outline-none sm:text-sm"
          />
        </div>

        {pesan && (
          <p
            role="status"
            className={`mt-3 flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${
              pesan.ok ? "bg-[#82f5c1]/40 text-[#005137]" : "bg-[#ffdad6] text-[#93000a]"
            }`}
          >
            {pesan.ok && <CheckCircle2 className="h-4 w-4 shrink-0" />}
            {pesan.text}
          </p>
        )}

        <div className="mt-3 overflow-y-auto">
          {query.trim().length < 3 ? null : hasil === null ? (
            <p className="flex items-center justify-center gap-2 py-8 text-sm text-[#45464d]">
              <Loader2 className="h-4 w-4 animate-spin" /> Mencari…
            </p>
          ) : hasil.length === 0 ? (
            !pesan && (
              <p className="py-8 text-center text-sm text-[#45464d]">Siswa tidak ditemukan.</p>
            )
          ) : (
            <ul className="divide-y divide-[#e5eeff]">
              {hasil.map((s) => (
                <li key={s.rowId} className="py-3">
                  <p className="text-sm font-bold text-[#0b1c30]">{s.nama}</p>
                  <p className="text-xs text-[#45464d]">
                    {s.kelas || "Tanpa kelas"} · {s.gender || "Gender belum diisi"} · Sekarang:{" "}
                    <b className="text-[#006c4a]">{s.bidang || "Belum ada"}</b>
                  </p>
                  {s.gender ? (
                    <div className="mt-2 flex gap-2">
                      <select
                        aria-label={`Bidang baru untuk ${s.nama}`}
                        value={pilihan[s.rowId] || ""}
                        disabled={!!sibuk}
                        onChange={(e) => setPilihan((p) => ({ ...p, [s.rowId]: e.target.value }))}
                        className="min-w-0 flex-1 rounded-lg border border-[#c6c6cd] bg-white px-3 py-2 text-base text-[#0b1c30] focus:border-[#006c4a] focus:outline-none sm:text-sm"
                      >
                        <option value="">Pindah ke…</option>
                        {opsi[s.gender]
                          .filter((o) => !sama(o, s.bidang))
                          .map((o) => (
                            <option key={o}>{o}</option>
                          ))}
                      </select>
                      <button
                        onClick={() => pindahkan(s)}
                        disabled={!pilihan[s.rowId] || !!sibuk}
                        className="flex shrink-0 items-center gap-1.5 rounded-lg bg-[#006c4a] px-4 py-2 text-sm font-bold text-white hover:bg-[#005137] disabled:opacity-40"
                      >
                        {sibuk === s.rowId ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <ArrowRight className="h-4 w-4" />
                        )}
                        Pindahkan
                      </button>
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-[#93000a]">
                      Isi gender siswa di spreadsheet dulu sebelum dipindah.
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
