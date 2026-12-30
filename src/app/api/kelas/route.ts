import { NextRequest, NextResponse } from "next/server";
import {
  appendSheetValues,
  ensureSheet,
  getDaftarEkstra,
  getSheetValues,
  updateSheetValues,
} from "@/lib/sheets";
import {
  getNowTimestampJakarta,
  inferGenderFromKelas,
  normalisasiGender,
  normalisasiNamaEkstra,
} from "@/lib/utils";

const SISWA = "Data_Siswa";
const MASTER = "Master_Kelas_Santri";
// Sengaja bukan Riwayat_Perpindahan: tab itu dibaca rumus Hasil_Pilihan → Data_Siswa,
// jadi menulis ke sana bisa mengubah bidang siswa lain.
const RIWAYAT = "Riwayat_Walas";
const RIWAYAT_HEADER = ["Timestamp", "Kelas", "Nama Siswa", "SEP Lama", "SEP Baru", "Keterangan"];

type Gender = "Putra" | "Putri" | "";

const clean = (v: unknown) =>
  String(v ?? "")
    .replace(/\u00A0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const key = (v: unknown) => clean(v).toLowerCase();

function fail(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}
function failFrom(err: unknown) {
  return fail(err instanceof Error ? err.message : String(err), 500);
}

function toSiswa(row: string[], rowId: number) {
  const ekstra = clean(row[1]);
  const kelas = clean(row[2]);
  const g =
    normalisasiGender(row[3]) ||
    normalisasiGender(ekstra.match(/\((Putra|Putri)\)/i)?.[1]) ||
    inferGenderFromKelas(kelas);
  const gender: Gender = g === "l" ? "Putra" : g === "p" ? "Putri" : "";
  return { rowId, nama: clean(row[0]), ekstra, bidang: normalisasiNamaEkstra(ekstra), kelas, gender };
}

async function bacaSiswa() {
  const rows = await getSheetValues(`${SISWA}!A2:D3000`);
  return rows.map((r, i) => toSiswa(r, i + 2)).filter((s) => s.nama);
}

function daftarKelas(siswa: { kelas: string }[]) {
  return [...new Set(siswa.map((s) => s.kelas))]
    .filter((k) => k && k !== "Tidak Ditemukan")
    .sort((a, b) => a.localeCompare(b, "id", { numeric: true }));
}

async function opsiBidang() {
  const opsi: Record<"Putra" | "Putri", string[]> = { Putra: [], Putri: [] };
  for (const e of await getDaftarEkstra()) {
    if (e.gender === "Putra" || e.gender === "Putri") opsi[e.gender].push(e.nama);
  }
  opsi.Putra.sort();
  opsi.Putri.sort();
  return opsi;
}

async function catatRiwayat(
  kelas: string,
  nama: string,
  lama: string,
  baru: string,
  keterangan: string
) {
  await ensureSheet(RIWAYAT, RIWAYAT_HEADER);
  await appendSheetValues(`${RIWAYAT}!A1`, [
    [getNowTimestampJakarta(), kelas, nama, lama, baru, keterangan],
  ]);
}

// Samakan kelas di Master_Kelas_Santri (dipakai halaman pemesanan seragam).
async function samakanMaster(nama: string, kelas: string, gender: Gender) {
  const rows = await getSheetValues(`${MASTER}!A2:C3000`);
  const idx = rows.findIndex((r) => key(r[1]) === key(nama));
  const jk = gender === "Putri" ? "Perempuan" : "Laki-laki";
  if (idx === -1) {
    await appendSheetValues(`${MASTER}!A1`, [[kelas, nama, jk]]);
    return;
  }
  await updateSheetValues(`${MASTER}!A${idx + 2}`, [[kelas]]);
  if (!normalisasiGender(rows[idx][2]) || key(rows[idx][2]) === "tidak ditemukan") {
    await updateSheetValues(`${MASTER}!C${idx + 2}`, [[jk]]);
  }
}

// GET                → daftar kelas
// GET ?kelas=X4      → siswa di kelas itu + pilihan bidang Putra/Putri
// GET ?cari=nama     → cari siswa dari semua kelas + pilihan bidang (juga dipakai halaman admin)
export async function GET(req: NextRequest) {
  try {
    const kelas = clean(req.nextUrl.searchParams.get("kelas"));
    const cari = key(req.nextUrl.searchParams.get("cari"));

    if (cari) {
      if (cari.length < 3) return NextResponse.json({ success: true, hasil: [] });
      const [siswa, master, opsi] = await Promise.all([
        bacaSiswa(),
        getSheetValues(`${MASTER}!A2:C3000`),
        opsiBidang(),
      ]);
      const terms = cari.split(" ");
      const cocok = (nama: string) => terms.every((t) => key(nama).includes(t));
      const ada = new Set(siswa.map((s) => key(s.nama)));
      // Ada di master tapi belum punya baris di Data_Siswa: rowId 0 → ditambahkan sebagai siswa baru.
      const belumTerdaftar = master
        .filter((r) => clean(r[1]) && !ada.has(key(r[1])))
        .map((r) => ({ ...toSiswa([r[1], "", r[0], r[2]], 0) }));
      const hasil = [...siswa, ...belumTerdaftar].filter((s) => cocok(s.nama)).slice(0, 20);
      return NextResponse.json({ success: true, hasil, opsi });
    }

    if (!kelas) {
      return NextResponse.json({ success: true, kelas: daftarKelas(await bacaSiswa()) });
    }

    const [semua, opsi] = await Promise.all([bacaSiswa(), opsiBidang()]);
    const siswa = semua
      .filter((s) => s.kelas === kelas)
      .sort((a, b) => a.nama.localeCompare(b.nama, "id", { sensitivity: "base" }));
    return NextResponse.json({ success: true, siswa, opsi });
  } catch (err: unknown) {
    return failFrom(err);
  }
}

// Ganti bidang SEP satu siswa.
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const rowId = Number(body?.rowId);
    const walas = clean(body?.walas).slice(0, 80);
    if (!Number.isInteger(rowId) || rowId < 2) return fail("Baris siswa tidak valid.", 400);
    if (!walas) return fail("Nama wali kelas wajib diisi.", 400);

    const [rows, opsi] = await Promise.all([
      getSheetValues(`${SISWA}!A${rowId}:D${rowId}`),
      opsiBidang(),
    ]);
    const s = toSiswa(rows[0] || [], rowId);
    if (!s.nama || key(s.nama) !== key(body?.nama) || s.kelas !== clean(body?.kelas)) {
      return fail("Data di spreadsheet sudah berubah. Muat ulang halaman lalu coba lagi.", 409);
    }
    if (!s.gender) return fail(`Gender ${s.nama} belum diisi di spreadsheet.`, 400);
    const bidang = opsi[s.gender].find((o) => key(o) === key(body?.bidang));
    if (!bidang) return fail(`Bidang tersebut tidak tersedia untuk ${s.gender}.`, 400);

    if (key(s.bidang) !== key(bidang)) {
      await updateSheetValues(`${SISWA}!B${rowId}`, [[bidang]]);
      await catatRiwayat(s.kelas, s.nama, s.ekstra, bidang, walas === "Admin" ? "Oleh admin" : `Oleh walas: ${walas}`);
    }
    return NextResponse.json({
      success: true,
      bidang,
      message: `${s.nama} sekarang di ${bidang} (${s.gender}).`,
    });
  } catch (err: unknown) {
    return failFrom(err);
  }
}

// Tambah siswa ke kelas: pindahkan dari kelas lain (rowId) atau daftarkan siswa baru.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const kelas = clean(body?.kelas);
    const nama = clean(body?.nama);
    const walas = clean(body?.walas).slice(0, 80);
    const rowId = Number(body?.rowId) || 0;
    if (!walas) return fail("Nama wali kelas wajib diisi.", 400);
    // Harus diawali huruf, supaya tidak pernah terbaca sebagai rumus oleh Sheets.
    if (!/^\p{L}[\p{L}\p{M}\s.,'’`-]{1,99}$/u.test(nama)) {
      return fail("Nama siswa hanya boleh berisi huruf, spasi, titik, koma, petik, dan strip.", 400);
    }

    const semua = await bacaSiswa();
    if (!daftarKelas(semua).includes(kelas)) return fail("Kelas tidak dikenal.", 400);

    if (rowId) {
      const s = semua.find((x) => x.rowId === rowId);
      if (!s || key(s.nama) !== key(nama)) {
        return fail("Data di spreadsheet sudah berubah. Cari lagi namanya.", 409);
      }
      if (s.kelas === kelas) return fail(`${s.nama} sudah ada di kelas ${kelas}.`, 409);
      // Nama yang tercatat ganda di kelas asal ikut pindah semua barisnya.
      const baris = semua.filter((x) => key(x.nama) === key(s.nama) && x.kelas === s.kelas);
      for (const b of baris) {
        await updateSheetValues(`${SISWA}!C${b.rowId}`, [[kelas]]);
      }
      await samakanMaster(s.nama, kelas, s.gender);
      await catatRiwayat(
        kelas,
        s.nama,
        s.ekstra,
        s.ekstra,
        `Pindah kelas dari ${s.kelas || "(kosong)"}, oleh walas: ${walas}`
      );
      return NextResponse.json({ success: true, message: `${s.nama} masuk ke kelas ${kelas}.` });
    }

    const kembar = semua.find((x) => key(x.nama) === key(nama));
    if (kembar) {
      return fail(
        `${kembar.nama} sudah terdaftar di kelas ${kembar.kelas || "(kosong)"}. Pilih namanya dari hasil pencarian.`,
        409
      );
    }
    const gender = body?.gender;
    if (gender !== "Putra" && gender !== "Putri") return fail("Pilih Putra atau Putri.", 400);
    const bidang = (await opsiBidang())[gender as "Putra" | "Putri"].find(
      (o) => key(o) === key(body?.bidang)
    );
    if (!bidang) return fail(`Pilih bidang SEP ${gender}.`, 400);

    await appendSheetValues(`${SISWA}!A1`, [[nama, bidang, kelas, gender]]);
    await samakanMaster(nama, kelas, gender);
    await catatRiwayat(kelas, nama, "-", bidang, `Siswa ditambahkan oleh walas: ${walas}`);
    return NextResponse.json({
      success: true,
      message: `${nama} ditambahkan ke kelas ${kelas}, bidang ${bidang}.`,
    });
  } catch (err: unknown) {
    return failFrom(err);
  }
}
