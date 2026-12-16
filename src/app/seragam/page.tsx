"use client";

import { useEffect, useMemo, useState } from "react";
import { Shirt, Plus, Trash2, Send, Loader2, CheckCircle2, AlertCircle, Search } from "lucide-react";

const HARGA: Record<string, number> = { Putra: 145000, Putri: 155000 };
const UKURAN = ["S", "M", "L", "XL", "XXL", "XXXL"];
const rp = (n: number) => "Rp " + n.toLocaleString("id-ID");

interface Row {
  nama: string;
  kelas: string;
  jenis: string;
  ukuran: string;
}
interface Pesanan extends Row {
  waktu: string;
  walas: string;
  harga: number;
  status: string;
}

const emptyRow = (kelas = "", jenis = "Putra"): Row => ({ nama: "", kelas, jenis, ukuran: "" });

export default function SeragamPage() {
  const [walas, setWalas] = useState("");
  const [rows, setRows] = useState<Row[]>([emptyRow()]);
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [list, setList] = useState<Pesanan[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [q, setQ] = useState("");

  const loadList = async () => {
    setLoadingList(true);
    try {
      const r = await fetch("/api/seragam");
      const j = await r.json();
      if (j.success) setList(j.data);
    } finally {
      setLoadingList(false);
    }
  };
  useEffect(() => {
    setWalas(localStorage.getItem("seragam_walas") || "");
    loadList();
  }, []);

  const filled = rows.filter((r) => r.nama.trim());
  const total = filled.reduce((s, r) => s + HARGA[r.jenis], 0);

  const update = (i: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  const addRow = () => {
    const last = rows[rows.length - 1];
    setRows([...rows, emptyRow(last?.kelas, last?.jenis)]);
  };

  const submit = async () => {
    setMsg(null);
    setSending(true);
    try {
      localStorage.setItem("seragam_walas", walas);
      const r = await fetch("/api/seragam", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walas, items: filled }),
      });
      const j = await r.json();
      setMsg({ ok: j.success, text: j.message });
      if (j.success) {
        setRows([emptyRow(rows[0]?.kelas)]);
        loadList();
      }
    } catch {
      setMsg({ ok: false, text: "Gagal mengirim. Periksa koneksi internet." });
    } finally {
      setSending(false);
    }
  };

  const shown = useMemo(() => {
    const s = q.toLowerCase();
    return list.filter((p) => !s || `${p.nama} ${p.kelas} ${p.walas}`.toLowerCase().includes(s));
  }, [list, q]);

  const rekap = useMemo(() => {
    const putra = list.filter((p) => p.jenis === "Putra").length;
    const putri = list.filter((p) => p.jenis === "Putri").length;
    return { putra, putri, total: list.reduce((s, p) => s + p.harga, 0) };
  }, [list]);

  const input =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#131b2e] focus:outline-none";

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <header className="mb-6 flex items-center gap-3">
        <div className="rounded-xl bg-[#131b2e] p-3 text-white">
          <Shirt size={24} />
        </div>
        <div>
          <h1 className="font-['Plus_Jakarta_Sans'] text-2xl font-extrabold">Pemesanan Kaos SEP</h1>
          <p className="text-sm text-slate-600">Ekstrakurikuler SMA Progresif Bumi Shalawat</p>
        </div>
      </header>

      <section className="mb-6 grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
          <p className="text-sm text-blue-800">Kaos Putra</p>
          <p className="text-xl font-bold text-blue-900">{rp(HARGA.Putra)}</p>
        </div>
        <div className="rounded-xl border border-pink-200 bg-pink-50 p-4">
          <p className="text-sm text-pink-800">Kaos Putri</p>
          <p className="text-xl font-bold text-pink-900">{rp(HARGA.Putri)}</p>
        </div>
      </section>

      <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <label className="mb-1 block text-sm font-semibold">Nama Wali Kelas</label>
        <input className={input + " mb-5"} value={walas} onChange={(e) => setWalas(e.target.value)} placeholder="Contoh: Bu Siti" />

        <h2 className="mb-2 text-sm font-semibold">Daftar Siswa yang Memesan</h2>
        <div className="space-y-3">
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-12 gap-2 rounded-xl bg-slate-50 p-3">
              <input className={input + " col-span-12 sm:col-span-4"} placeholder="Nama siswa" value={r.nama} onChange={(e) => update(i, { nama: e.target.value })} />
              <input className={input + " col-span-4 sm:col-span-2"} placeholder="Kelas" value={r.kelas} onChange={(e) => update(i, { kelas: e.target.value })} />
              <select className={input + " col-span-4 sm:col-span-2"} value={r.jenis} onChange={(e) => update(i, { jenis: e.target.value })}>
                <option>Putra</option>
                <option>Putri</option>
              </select>
              <select className={input + " col-span-4 sm:col-span-2"} value={r.ukuran} onChange={(e) => update(i, { ukuran: e.target.value })}>
                <option value="">Ukuran</option>
                {UKURAN.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
              <div className="col-span-12 flex items-center justify-between sm:col-span-2">
                <span className="text-sm font-semibold">{rp(HARGA[r.jenis])}</span>
                <button onClick={() => setRows(rows.length > 1 ? rows.filter((_, idx) => idx !== i) : [emptyRow()])} className="rounded-lg p-2 text-red-600 hover:bg-red-50" aria-label="Hapus baris">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>

        <button onClick={addRow} className="mt-3 flex items-center gap-1 text-sm font-semibold text-[#131b2e] hover:underline">
          <Plus size={16} /> Tambah siswa
        </button>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <p className="text-sm">
            {filled.length} siswa · Total <b className="text-lg">{rp(total)}</b>
          </p>
          <button
            onClick={submit}
            disabled={sending || !walas.trim() || !filled.length}
            className="flex items-center gap-2 rounded-xl bg-[#131b2e] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
          >
            {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Kirim Pesanan
          </button>
        </div>
        {msg && (
          <div className={`mt-4 flex items-center gap-2 rounded-lg p-3 text-sm ${msg.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>
            {msg.ok ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />} {msg.text}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Pesanan Masuk</h2>
          <p className="text-sm text-slate-600">
            Putra {rekap.putra} · Putri {rekap.putri} · <b>{rp(rekap.total)}</b>
          </p>
        </div>
        <div className="relative mb-3">
          <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
          <input className={input + " pl-9"} placeholder="Cari nama / kelas / walas" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {loadingList ? (
          <p className="py-6 text-center text-sm text-slate-500">Memuat…</p>
        ) : !shown.length ? (
          <p className="py-6 text-center text-sm text-slate-500">Belum ada pesanan.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-100 text-left">
                <tr>
                  <th className="p-2">No</th>
                  <th className="p-2">Nama</th>
                  <th className="p-2">Kelas</th>
                  <th className="p-2">Jenis</th>
                  <th className="p-2">Ukuran</th>
                  <th className="p-2 text-right">Harga</th>
                  <th className="p-2">Walas</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((p, i) => (
                  <tr key={i} className="border-b">
                    <td className="p-2">{i + 1}</td>
                    <td className="p-2">{p.nama}</td>
                    <td className="p-2">{p.kelas}</td>
                    <td className="p-2">{p.jenis}</td>
                    <td className="p-2">{p.ukuran}</td>
                    <td className="p-2 text-right">{rp(p.harga)}</td>
                    <td className="p-2">{p.walas}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
