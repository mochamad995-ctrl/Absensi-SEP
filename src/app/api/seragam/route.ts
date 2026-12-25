import { NextRequest, NextResponse } from "next/server";
import {
  getSheetsClient,
  getSheetValues,
  appendSheetValues,
  updateSheetValues,
  SPREADSHEET_ID,
} from "@/lib/sheets";
import { getNowTimestampJakarta } from "@/lib/utils";
import { PEMESANAN_SERAGAM_DIBUKA } from "@/lib/seragam";

const SHEET = "Pesanan_Seragam";
const HEADER = [
  "Timestamp",
  "Nama Walas",
  "Nama Siswa",
  "Kelas",
  "Jenis",
  "Ukuran",
  "Harga",
  "Status Bayar",
];
const HARGA: Record<string, number> = { Putra: 145000, Putri: 155000 };
const UKURAN = ["S", "M", "L", "XL", "XXL", "XXXL"];

function responDitutup() {
  return NextResponse.json(
    { success: false, message: "Pemesanan kaos SEP sedang ditutup." },
    { status: 403 }
  );
}

async function ensureSheet() {
  const sheets = getSheetsClient();
  const meta = await sheets.spreadsheets.get({
    spreadsheetId: SPREADSHEET_ID,
    fields: "sheets.properties.title",
  });
  const exists = meta.data.sheets?.some((s) => s.properties?.title === SHEET);
  if (!exists) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: SPREADSHEET_ID,
      requestBody: { requests: [{ addSheet: { properties: { title: SHEET } } }] },
    });
    await appendSheetValues(`${SHEET}!A1`, [HEADER]);
  }
}

interface Item {
  nama: string;
  kelas: string;
  jenis: string;
  ukuran: string;
}

function jenisFromGender(g: string) {
  const s = g.toLowerCase();
  if (s.startsWith("p") || s.includes("perempuan") || s.includes("wanita"))
    return "Putri";
  return "Putra";
}

export async function GET(req: NextRequest) {
  if (!PEMESANAN_SERAGAM_DIBUKA) return responDitutup();
  try {
    const mode = req.nextUrl.searchParams.get("mode");
    if (mode === "siswa") {
      const rows = await getSheetValues("Master_Kelas_Santri!A2:C3000");
      const kelasFilter = (req.nextUrl.searchParams.get("kelas") || "").trim();
      const clean = (v: unknown) =>
        String(v ?? "")
          .replace(/\u00A0/g, " ")
          .trim();
      const all = rows
        .map((r) => ({
          kelas: clean(r[0]),
          nama: clean(r[1]),
          jenis: jenisFromGender(clean(r[2])),
        }))
        .filter((r) => r.kelas && r.nama);
      if (!kelasFilter) {
        const kelas = [...new Set(all.map((r) => r.kelas))].sort((a, b) =>
          a.localeCompare(b, "id", { numeric: true })
        );
        return NextResponse.json({ success: true, kelas });
      }
      const siswa = all
        .filter((r) => r.kelas === kelasFilter)
        .sort((a, b) =>
          a.nama.localeCompare(b.nama, "id", { sensitivity: "base" })
        );
      return NextResponse.json({ success: true, siswa });
    }

    await ensureSheet();
    const rows = await getSheetValues(`${SHEET}!A2:H2000`);
    const data = rows
      .map((r, idx) => ({ r, rowIndex: idx + 2 }))
      .filter(({ r }) => r[2])
      .map(({ r, rowIndex }) => ({
        rowIndex,
        waktu: r[0] || "",
        walas: r[1] || "",
        nama: r[2] || "",
        kelas: r[3] || "",
        jenis: r[4] || "",
        ukuran: r[5] || "",
        harga: Number(String(r[6] || "0").replace(/[^\d]/g, "")) || 0,
        status: r[7] || "Belum",
      }));
    return NextResponse.json({ success: true, data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!PEMESANAN_SERAGAM_DIBUKA) return responDitutup();
  try {
    const body = await req.json();
    const walas = String(body?.walas || "").trim();
    const items: Item[] = Array.isArray(body?.items) ? body.items : [];
    if (!walas) {
      return NextResponse.json(
        { success: false, message: "Nama wali kelas wajib diisi." },
        { status: 400 }
      );
    }
    const clean = items
      .map((it) => ({
        nama: String(it.nama || "").trim(),
        kelas: String(it.kelas || "").trim(),
        jenis: it.jenis === "Putri" ? "Putri" : "Putra",
        ukuran: UKURAN.includes(it.ukuran) ? it.ukuran : "",
      }))
      .filter((it) => it.nama);
    if (!clean.length) {
      return NextResponse.json(
        { success: false, message: "Isi minimal 1 nama siswa." },
        { status: 400 }
      );
    }
    const bad = clean.find((it) => !it.kelas || !it.ukuran);
    if (bad) {
      return NextResponse.json(
        {
          success: false,
          message: `Kelas dan ukuran untuk "${bad.nama}" belum lengkap.`,
        },
        { status: 400 }
      );
    }

    await ensureSheet();
    const ts = getNowTimestampJakarta();
    await appendSheetValues(
      `${SHEET}!A1`,
      clean.map((it) => [
        ts,
        walas,
        it.nama,
        it.kelas,
        it.jenis,
        it.ukuran,
        HARGA[it.jenis],
        "Belum",
      ])
    );
    const total = clean.reduce((s, it) => s + HARGA[it.jenis], 0);
    return NextResponse.json({
      success: true,
      message: `Berhasil mencatat ${clean.length} pesanan. Total Rp ${total.toLocaleString("id-ID")}.`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  if (!PEMESANAN_SERAGAM_DIBUKA) return responDitutup();
  try {
    const { rowIndex, status } = await req.json();
    const rIdx = parseInt(String(rowIndex), 10);
    if (isNaN(rIdx) || rIdx < 2) {
      return NextResponse.json(
        { success: false, message: "Baris tidak valid." },
        { status: 400 }
      );
    }
    const nextStatus = status === "Sudah Bayar" ? "Sudah Bayar" : "Belum";
    await updateSheetValues(`${SHEET}!H${rIdx}`, [[nextStatus]]);
    return NextResponse.json({
      success: true,
      status: nextStatus,
      message: `Status pembayaran diubah menjadi ${nextStatus}.`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
