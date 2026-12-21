"use client";

import { useEffect, useMemo, useState } from "react";
import { Shirt, Send, Loader2, CheckCircle2, AlertCircle, Search, LogOut } from "lucide-react";

const HARGA: Record<string, number> = { Putra: 145000, Putri: 155000 };
const UKURAN = ["S", "M", "L", "XL", "XXL", "XXXL"];
const rp = (n: number) => "Rp " + n.toLocaleString("id-ID");

interface Siswa {
  nama: string;
  kelas: string;
  jenis: string;
}
interface Pesanan extends Siswa {
  rowIndex: number;
  waktu: string;
  walas: string;
  ukuran: string;
  harga: number;
  status: string;
}

const input =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#131b2e] focus:outline-none";

export default function SeragamPage() {
  const [kelasList, setKelasList] = useState<string[]>([]);
  const [kelas, setKelas] = useState("");
  const [walas, setWalas] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);
  const [booting, setBooting] = useState(true);

  const [siswa, setSiswa] = useState<Siswa[]>([]);
  const [pilih, setPilih] = useState<Record<string, string>>({}); // nama -> ukuran
  const [pesanan, setPesanan] = useState<Pesanan[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    const k = localStorage.getItem("seragam_kelas") || "";
    const w = localStorage.getItem("seragam_walas") || "";
    setKelas(k);
    setWalas(w);
    if (k && w) setLoggedIn(true);
    fetch("/api/seragam?mode=siswa")
      .then((r) => r.json())
      .then((j) => j.success && setKelasList(j.kelas))
      .finally(() => setBooting(false));
  }, []);

  const loadKelas = async (k: string) => {
    setLoading(true);
    try {
      const [s, p] = await Promise.all([
        fetch(`/api/seragam?mode=siswa&kelas=${encodeURIComponent(k)}`).then((r) => r.json()),
        fetch("/api/seragam").then((r) => r.json()),
      ]);
      if (s.success) setSiswa(s.siswa);
      if (p.success) setPesanan(p.data.filter((x: Pesanan) => x.kelas === k));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (loggedIn && kelas) loadKelas(kelas);
  }, [loggedIn, kelas]);

  const login = () => {
    localStorage.setItem("seragam_kelas", kelas);
    localStorage.setItem("seragam_walas", walas.trim());
    setLoggedIn(true);
  };
  const logout = () => {
    localStorage.removeItem("seragam_kelas");
    setLoggedIn(false);
    setSiswa([]);
    setPilih({});
    setPesanan([]);
    setMsg(null);
  };

  const sudahPesan = useMemo(() => new Set(pesanan.map((p) => p.nama.toLowerCase())), [pesanan]);
  const dipilih = siswa.filter((s) => pilih[s.nama] !== undefined);
  const kurangUkuran = dipilih.filter((s) => !pilih[s.nama]).length;
  const total = dipilih.reduce((t, s) => t + HARGA[s.jenis], 0);
  const shown = siswa.filter((s) => !q || s.nama.toLowerCase().includes(q.toLowerCase()));

  const toggle = (nama: string) =>
    setPilih((p) => {
      const n = { ...p };
      if (n[nama] !== undefined) delete n[nama];
      else n[nama] = "";
      return n;
    });

  const submit = async () => {
    setMsg(null);
    setSending(true);
    try {
      const r = await fetch("/api/seragam", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          walas,
          items: dipilih.map((s) => ({ nama: s.nama, kelas: s.kelas, jenis: s.jenis, ukuran: pilih[s.nama] })),
        }),
      });
      const j = await r.json();
      setMsg({ ok: j.success, text: j.message });
      if (j.success) {
        setPilih({});
        loadKelas(kelas);
      }
    } catch {
      setMsg({ ok: false, text: "Gagal mengirim. Periksa koneksi internet." });
    } finally {
      setSending(false);
    }
  };

  const header = (
    <header className="mb-6 flex items-center gap-3">
      <div className="rounded-xl bg-[#131b2e] p-3 text-white">
        <Shirt size={24} />
      </div>
      <div className="flex-1">
        <h1 className="font-['Plus_Jakarta_Sans'] text-2xl font-extrabold">Pemesanan Kaos SEP</h1>
        <p className="text-sm text-slate-600">
          Putra {rp(HARGA.Putra)} · Putri {rp(HARGA.Putri)}
        </p>
      </div>
      {loggedIn && (
        <button onClick={logout} className="flex items-center gap-1 rounded-lg border px-3 py-2 text-sm hover:bg-slate-50">
          <LogOut size={16} /> Ganti kelas
        </button>
      )}
    </header>
  );

  if (!loggedIn) {
    const toggleBayar = async (p: Pesanan) => {
    const nextStatus = p.status === "Sudah Bayar" ? "Belum" : "Sudah Bayar";
    try {
      const res = await fetch("/api/seragam", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rowIndex: p.rowIndex, status: nextStatus }),
      });
      const data = await res.json();
      if (data.success) {
        setPesanan((prev) =>
          prev.map((item) =>
            item.rowIndex === p.rowIndex ? { ...item, status: nextStatus } : item
          )
        );
      }
    } catch {
      // ignore
    }
  };

  return (
      <main className="mx-auto max-w-md px-4 py-10">
        {header}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 font-semibold">Masuk sebagai Wali Kelas</h2>
          <label className="mb-1 block text-sm font-semibold">Kelas</label>
          <select className={input + " mb-4"} value={kelas} onChange={(e) => setKelas(e.target.value)} disabled={booting}>
            <option value="">{booting ? "Memuat kelas…" : "Pilih kelas"}</option>
            {kelasList.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <label className="mb-1 block text-sm font-semibold">Nama Wali Kelas</label>
          <input className={input + " mb-5"} value={walas} onChange={(e) => setWalas(e.target.value)} placeholder="Contoh: Bu Siti" />
          <button
            onClick={login}
            disabled={!kelas || !walas.trim()}
            className="w-full rounded-xl bg-[#131b2e] py-2.5 text-sm font-semibold text-white disabled:opacity-40"
          >
            Masuk
          </button>
        </section>
      </main>
    );
  }

  const toggleBayar = async (p: Pesanan) => {
    const nextStatus = p.status === "Sudah Bayar" ? "Belum" : "Sudah Bayar";
    try {
      const res = await fetch("/api/seragam", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rowIndex: p.rowIndex, status: nextStatus }),
      });
      const data = await res.json();
      if (data.success) {
        setPesanan((prev) =>
          prev.map((item) =>
            item.rowIndex === p.rowIndex ? { ...item, status: nextStatus } : item
          )
        );
      }
    } catch {
      // ignore
    }
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 pb-32">
      {header}
      <p className="mb-4 text-sm">
        Kelas <b>{kelas}</b> · Wali kelas <b>{walas}</b>
      </p>

      {msg && (
        <div className={`mb-4 flex items-center gap-2 rounded-lg p-3 text-sm ${msg.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>
          {msg.ok ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />} {msg.text}
        </div>
      )}

      <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-1 font-semibold">Centang siswa yang memesan, lalu pilih ukuran</h2>
        <p className="mb-3 text-xs text-slate-500">Siswa yang sudah memesan ditandai dan tidak bisa dipilih lagi.</p>
        <div className="relative mb-3">
          <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
          <input className={input + " pl-9"} placeholder="Cari nama siswa" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {loading ? (
          <p className="py-6 text-center text-sm text-slate-500">Memuat siswa…</p>
        ) : !siswa.length ? (
          <p className="py-6 text-center text-sm text-slate-500">Tidak ada siswa di kelas ini.</p>
        ) : (
          <ul className="divide-y">
            {shown.map((s) => {
              const done = sudahPesan.has(s.nama.toLowerCase());
              const on = pilih[s.nama] !== undefined;
              const toggleBayar = async (p: Pesanan) => {
    const nextStatus = p.status === "Sudah Bayar" ? "Belum" : "Sudah Bayar";
    try {
      const res = await fetch("/api/seragam", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rowIndex: p.rowIndex, status: nextStatus }),
      });
      const data = await res.json();
      if (data.success) {
        setPesanan((prev) =>
          prev.map((item) =>
            item.rowIndex === p.rowIndex ? { ...item, status: nextStatus } : item
          )
        );
      }
    } catch {
      // ignore
    }
  };

  return (
                <li key={s.nama} className={`flex items-center gap-3 py-2 ${done ? "opacity-50" : ""}`}>
                  <input type="checkbox" className="h-5 w-5" checked={on} disabled={done} onChange={() => toggle(s.nama)} />
                  <button className="flex-1 text-left text-sm" disabled={done} onClick={() => toggle(s.nama)}>
                    {s.nama}
                    <span className={`ml-2 rounded px-1.5 py-0.5 text-xs ${s.jenis === "Putri" ? "bg-pink-100 text-pink-800" : "bg-blue-100 text-blue-800"}`}>
                      {s.jenis}
                    </span>
                    {done && <span className="ml-2 text-xs text-green-700">✓ sudah pesan</span>}
                  </button>
                  {on && (
                    <select
                      className={`rounded-lg border px-2 py-1.5 text-sm ${pilih[s.nama] ? "border-slate-300" : "border-red-400"}`}
                      value={pilih[s.nama]}
                      onChange={(e) => setPilih({ ...pilih, [s.nama]: e.target.value })}
                    >
                      <option value="">Ukuran</option>
                      {UKURAN.map((u) => (
                        <option key={u}>{u}</option>
                      ))}
                    </select>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Pesanan kelas {kelas}</h2>
          <p className="text-sm">
            {pesanan.length} siswa · <b>{rp(pesanan.reduce((t, p) => t + p.harga, 0))}</b>
          </p>
        </div>

        {pesanan.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs">
            <span className="font-semibold text-amber-900">
              Notif Pesanan: {pesanan.filter((p) => p.status === "Sudah Bayar").length} Sudah Bayar ·{" "}
              <span className="text-red-700">
                {pesanan.filter((p) => p.status !== "Sudah Bayar").length} Belum Bayar
              </span>
            </span>
            <span className="font-bold text-red-700">
              Sisa Tagihan: {rp(pesanan.filter((p) => p.status !== "Sudah Bayar").reduce((t, p) => t + p.harga, 0))}
            </span>
          </div>
        )}

        {!pesanan.length ? (
          <p className="py-4 text-center text-sm text-slate-500">Belum ada pesanan.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-100 text-left">
                <tr>
                  <th className="p-2">No</th>
                  <th className="p-2">Nama</th>
                  <th className="p-2">Jenis</th>
                  <th className="p-2">Ukuran</th>
                  <th className="p-2 text-right">Harga</th>
                  <th className="p-2 text-center">Pembayaran</th>
                </tr>
              </thead>
              <tbody>
                {pesanan.map((p, i) => {
                  const lunas = p.status === "Sudah Bayar";
                  return (
                    <tr key={p.rowIndex || i} className="border-b">
                      <td className="p-2">{i + 1}</td>
                      <td className="p-2">{p.nama}</td>
                      <td className="p-2">{p.jenis}</td>
                      <td className="p-2">{p.ukuran}</td>
                      <td className="p-2 text-right">{rp(p.harga)}</td>
                      <td className="p-2 text-center">
                        <button
                          onClick={() => toggleBayar(p)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                            lunas
                              ? "bg-emerald-600 text-white hover:bg-emerald-700"
                              : "bg-amber-100 text-amber-900 hover:bg-amber-200"
                          }`}
                        >
                          {lunas ? "✓ Sudah Bayar" : "Tandai Sudah Bayar"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {dipilih.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 border-t bg-white p-4 shadow-lg">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
            <p className="text-sm">
              {dipilih.length} dipilih · <b className="text-lg">{rp(total)}</b>
              {kurangUkuran > 0 && <span className="block text-xs text-red-600">{kurangUkuran} siswa belum dipilih ukurannya</span>}
            </p>
            <button
              onClick={submit}
              disabled={sending || kurangUkuran > 0}
              className="flex items-center gap-2 rounded-xl bg-[#131b2e] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
            >
              {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Kirim Pesanan
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
