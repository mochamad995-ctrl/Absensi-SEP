"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogOut,
  Search,
  UserPlus,
  Users,
  X,
} from "lucide-react";

type Gender = "Putra" | "Putri";
interface Siswa {
  rowId: number;
  nama: string;
  ekstra: string;
  bidang: string;
  kelas: string;
  gender: Gender | "";
}
type Opsi = Record<Gender, string[]>;

const input =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base focus:border-[#131b2e] focus:outline-none sm:text-sm";
const primary =
  "flex items-center justify-center gap-2 rounded-xl bg-[#131b2e] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40";
const badge = (g: string) =>
  g === "Putri" ? "bg-pink-100 text-pink-800" : g === "Putra" ? "bg-blue-100 text-blue-800" : "bg-slate-200";
const sama = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

async function api(url: string, method = "GET", body?: unknown) {
  // Membaca data aman diulang; menyimpan tidak diulang supaya tidak tercatat dua kali.
  const maksimal = method === "GET" ? 2 : 1;
  for (let ke = 1; ke <= maksimal; ke++) {
    try {
      const r = await fetch(url, {
        method,
        cache: "no-store",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(method === "GET" ? 8000 : 30000),
      });
      return await r.json();
    } catch {
      // coba lagi, atau jatuh ke pesan gagal di bawah
    }
  }
  return {
    success: false,
    message:
      method === "GET"
        ? "Gagal memuat data. Periksa koneksi internet lalu muat ulang halaman."
        : "Koneksi terputus. Muat ulang halaman untuk memastikan perubahan tersimpan.",
  };
}

export default function WalasPage() {
  const [kelasList, setKelasList] = useState<string[]>([]);
  const [kelas, setKelas] = useState("");
  const [walas, setWalas] = useState("");
  const [masuk, setMasuk] = useState(false);
  const [booting, setBooting] = useState(true);
  const [loading, setLoading] = useState(false);
  const [siswa, setSiswa] = useState<Siswa[]>([]);
  const [opsi, setOpsi] = useState<Opsi>({ Putra: [], Putri: [] });
  const [saving, setSaving] = useState<number[]>([]);
  const [q, setQ] = useState("");
  const [tambah, setTambah] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const k = localStorage.getItem("walas_kelas") || "";
    const w = localStorage.getItem("walas_nama") || "";
    setKelas(k);
    setWalas(w);
    if (k && w) setMasuk(true);
    api("/api/kelas").then((j) => {
      if (j.success) setKelasList(j.kelas);
      else setMsg({ ok: false, text: j.message });
      setBooting(false);
    });
  }, []);

  useEffect(() => {
    if (!msg?.ok) return;
    const t = setTimeout(() => setMsg(null), 4000);
    return () => clearTimeout(t);
  }, [msg]);

  const muat = useCallback(async (k: string) => {
    setLoading(true);
    const j = await api(`/api/kelas?kelas=${encodeURIComponent(k)}`);
    if (j.success) {
      setSiswa(j.siswa);
      setOpsi(j.opsi);
    } else setMsg({ ok: false, text: j.message });
    setLoading(false);
  }, []);

  useEffect(() => {
    if (masuk && kelas) muat(kelas);
  }, [masuk, kelas, muat]);

  const login = () => {
    localStorage.setItem("walas_kelas", kelas);
    localStorage.setItem("walas_nama", walas.trim());
    setMsg(null);
    setMasuk(true);
  };
  const keluar = () => {
    localStorage.removeItem("walas_kelas");
    setMasuk(false);
    setSiswa([]);
    setQ("");
    setMsg(null);
  };

  const ganti = async (s: Siswa, bidang: string) => {
    setSaving((x) => [...x, s.rowId]);
    const j = await api("/api/kelas", "PATCH", {
      rowId: s.rowId,
      nama: s.nama,
      kelas: s.kelas,
      bidang,
      walas,
    });
    if (j.success) {
      setSiswa((xs) =>
        xs.map((x) => (x.rowId === s.rowId ? { ...x, bidang: j.bidang, ekstra: j.bidang } : x))
      );
    }
    setMsg({ ok: j.success, text: j.message });
    setSaving((x) => x.filter((id) => id !== s.rowId));
  };

  const pesan = msg && (
    <div
      role="status"
      className={`fixed inset-x-4 bottom-4 z-[60] mx-auto flex max-w-md items-center gap-2 rounded-xl p-3 text-sm shadow-lg ${
        msg.ok ? "bg-green-700 text-white" : "bg-red-700 text-white"
      }`}
    >
      {msg.ok ? <CheckCircle2 size={18} className="shrink-0" /> : <AlertCircle size={18} className="shrink-0" />}
      <span className="flex-1">{msg.text}</span>
      <button onClick={() => setMsg(null)} aria-label="Tutup pesan">
        <X size={16} />
      </button>
    </div>
  );

  const header = (
    <header className="mb-6 flex items-center gap-3">
      <div className="rounded-xl bg-[#131b2e] p-3 text-white">
        <Users size={24} />
      </div>
      <div className="min-w-0 flex-1">
        <h1 className="font-['Plus_Jakarta_Sans'] text-xl font-extrabold sm:text-2xl">Bidang SEP per Kelas</h1>
        <p className="text-sm text-slate-600">
          {masuk ? (
            <>
              Kelas <b>{kelas}</b> · {walas}
            </>
          ) : (
            "Khusus wali kelas"
          )}
        </p>
      </div>
      {masuk && (
        <button onClick={keluar} className="flex shrink-0 items-center gap-1 rounded-lg border bg-white px-3 py-2 text-sm">
          <LogOut size={16} /> Ganti kelas
        </button>
      )}
    </header>
  );

  if (!masuk) {
    return (
      <main className="mx-auto max-w-md px-4 py-10">
        {header}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <label htmlFor="kelas" className="mb-1 block text-sm font-semibold">Kelas</label>
          <select id="kelas" className={input + " mb-4"} value={kelas} onChange={(e) => setKelas(e.target.value)} disabled={booting}>
            <option value="">{booting ? "Memuat kelas…" : "Pilih kelas"}</option>
            {kelasList.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <label htmlFor="walas" className="mb-1 block text-sm font-semibold">Nama Wali Kelas</label>
          <input id="walas" className={input + " mb-5"} value={walas} onChange={(e) => setWalas(e.target.value)} placeholder="Contoh: Bu Siti" />
          <button onClick={login} disabled={!kelas || !walas.trim()} className={primary + " w-full"}>
            Masuk
          </button>
        </section>
        {pesan}
      </main>
    );
  }

  const tampil = siswa.filter((s) => `${s.nama} ${s.bidang}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 pb-24">
      {header}
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-3.5 text-slate-400" />
          <input className={input + " pl-9"} placeholder="Cari nama atau bidang" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button onClick={() => setTambah(true)} disabled={loading} className={primary}>
          <UserPlus size={16} /> Tambah siswa
        </button>
      </div>
      <p className="mb-4 text-xs text-slate-600">Perubahan bidang langsung tersimpan ke spreadsheet.</p>

      {loading ? (
        <p className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
          <Loader2 size={16} className="animate-spin" /> Memuat siswa…
        </p>
      ) : (
        (["Putra", "Putri", ""] as const).map((g) => {
          const isi = tampil.filter((s) => s.gender === g);
          if (!isi.length) return null;
          return (
            <section key={g} className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-2 flex items-center gap-2 font-semibold">
                <span className={`rounded px-2 py-0.5 text-sm ${badge(g)}`}>{g || "Gender belum diisi"}</span>
                <span className="text-sm font-normal text-slate-600">{isi.length} siswa</span>
              </h2>
              <ul className="divide-y divide-slate-200">
                {isi.map((s, i) => {
                  const daftar = g ? opsi[g] : [];
                  const cocok = daftar.find((o) => sama(o, s.bidang));
                  const sibuk = saving.includes(s.rowId);
                  const ganda = siswa.filter((x) => sama(x.nama, s.nama)).length > 1;
                  return (
                    <li key={s.rowId} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1 text-sm">
                        <span className="mr-2 text-slate-400">{i + 1}.</span>
                        <span className="font-medium">{s.nama}</span>
                        {ganda && (
                          <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900">
                            tercatat ganda (baris {s.rowId})
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 sm:w-60">
                        <select
                          aria-label={`Bidang SEP ${s.nama}`}
                          className={input}
                          value={cocok ?? ""}
                          disabled={sibuk || !g}
                          onChange={(e) => ganti(s, e.target.value)}
                        >
                          {!cocok && (
                            <option value="" disabled>
                              {s.bidang || "Belum ada bidang"}
                            </option>
                          )}
                          {daftar.map((o) => (
                            <option key={o}>{o}</option>
                          ))}
                        </select>
                        <span className="w-4 shrink-0">{sibuk && <Loader2 size={16} className="animate-spin" />}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })
      )}
      {!loading && !tampil.length && (
        <p className="py-12 text-center text-sm text-slate-500">Tidak ada siswa yang cocok.</p>
      )}

      {tambah && (
        <TambahSiswa
          kelas={kelas}
          walas={walas}
          opsi={opsi}
          genderAwal={siswa.filter((s) => s.gender === "Putri").length > siswa.length / 2 ? "Putri" : "Putra"}
          onClose={() => setTambah(false)}
          onSukses={(text) => {
            setTambah(false);
            setMsg({ ok: true, text });
            muat(kelas);
          }}
        />
      )}
      {pesan}
    </main>
  );
}

function TambahSiswa({
  kelas,
  walas,
  opsi,
  genderAwal,
  onClose,
  onSukses,
}: {
  kelas: string;
  walas: string;
  opsi: Opsi;
  genderAwal: Gender;
  onClose: () => void;
  onSukses: (text: string) => void;
}) {
  const [nama, setNama] = useState("");
  const [hasil, setHasil] = useState<Siswa[] | null>(null);
  const [baru, setBaru] = useState(false);
  const [gender, setGender] = useState<Gender>(genderAwal);
  const [bidang, setBidang] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setHasil(null);
    if (baru || nama.trim().length < 3) return;
    let batal = false;
    const t = setTimeout(async () => {
      const j = await api(`/api/kelas?cari=${encodeURIComponent(nama.trim())}`);
      if (batal) return;
      if (j.success) setHasil(j.hasil);
      else setError(j.message);
    }, 400);
    return () => {
      batal = true;
      clearTimeout(t);
    };
  }, [nama, baru]);

  const kirim = async (body: Record<string, unknown>) => {
    setError("");
    setSibuk(true);
    const j = await api("/api/kelas", "POST", { kelas, walas, ...body });
    setSibuk(false);
    if (j.success) onSukses(j.message);
    else setError(j.message);
  };

  const pilih = (s: Siswa) => {
    if (!s.rowId) {
      setNama(s.nama);
      if (s.gender) setGender(s.gender);
      setBaru(true);
      return;
    }
    const asal = s.kelas ? `dari kelas ${s.kelas} ` : "";
    if (confirm(`Pindahkan ${s.nama} ${asal}ke kelas ${kelas}?`)) kirim({ rowId: s.rowId, nama: s.nama });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#131b2e]/60 p-4">
      <div role="dialog" aria-modal="true" aria-label="Tambah siswa" className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold">Tambah siswa ke {kelas}</h2>
          <button onClick={onClose} aria-label="Tutup" className="rounded-lg p-1.5 hover:bg-slate-100">
            <X size={20} />
          </button>
        </div>

        <label htmlFor="nama" className="mb-1 block text-sm font-semibold">Nama siswa</label>
        <input id="nama" autoFocus className={input} value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Ketik minimal 3 huruf" />

        {!baru && nama.trim().length >= 3 && (
          <div className="mt-3">
            {hasil === null ? (
              !error && <p className="py-4 text-center text-sm text-slate-500">Mencari…</p>
            ) : (
              <>
                <ul className="divide-y divide-slate-200">
                  {hasil.map((s, i) => (
                    <li key={`${s.rowId}-${i}`} className="flex items-center gap-3 py-2 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{s.nama}</p>
                        <p className="text-xs text-slate-600">
                          {s.kelas || "Tanpa kelas"} · {s.rowId ? s.bidang || "Belum ada bidang" : "Belum punya bidang SEP"}
                          {s.gender && ` · ${s.gender}`}
                        </p>
                      </div>
                      {s.rowId && s.kelas === kelas ? (
                        <span className="text-xs text-green-700">Sudah di sini</span>
                      ) : (
                        <button onClick={() => pilih(s)} disabled={sibuk} className="shrink-0 rounded-lg border border-[#131b2e] px-3 py-1.5 text-xs font-semibold disabled:opacity-40">
                          {s.rowId ? "Pindahkan" : "Pilih"}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-sm text-slate-600">
                  {hasil.length ? "Bukan yang di atas?" : "Nama ini belum terdaftar."}{" "}
                  <button onClick={() => setBaru(true)} className="font-semibold text-[#131b2e] underline">
                    Tambah sebagai siswa baru
                  </button>
                </p>
              </>
            )}
          </div>
        )}

        {baru && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {(["Putra", "Putri"] as const).map((g) => (
                <button
                  key={g}
                  aria-pressed={gender === g}
                  onClick={() => {
                    setGender(g);
                    setBidang("");
                  }}
                  className={`rounded-lg border py-2 text-sm font-semibold ${gender === g ? badge(g) + " border-current" : "border-slate-300"}`}
                >
                  {g}
                </button>
              ))}
            </div>
            <select aria-label="Bidang SEP" className={input} value={bidang} onChange={(e) => setBidang(e.target.value)}>
              <option value="">Pilih bidang SEP {gender}</option>
              {opsi[gender].map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
            <div className="flex gap-2">
              <button onClick={() => setBaru(false)} className="rounded-xl border px-4 py-2.5 text-sm">
                Kembali
              </button>
              <button onClick={() => kirim({ nama, gender, bidang })} disabled={sibuk || nama.trim().length < 2 || !bidang} className={primary + " flex-1"}>
                {sibuk && <Loader2 size={16} className="animate-spin" />} Tambahkan
              </button>
            </div>
          </div>
        )}
        {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      </div>
    </div>
  );
}
