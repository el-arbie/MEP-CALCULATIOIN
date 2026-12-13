import * as XLSX from "xlsx";
import type { CityRainfallPreset } from "./presets";
import type { HistoricalClimateData, HistoricalYearSummary } from "./types";
import { computeMononobeIntensity, summarizeSelectedHistoricalClimate } from "./weatherArchive";

function normalizeHeader(raw: unknown): string {
  return String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

function parseNumericCell(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) return null;
    // Kode khusus BMKG Data Online: 8888 = tidak terukur, 9999 = tidak ada data
    if (raw === 8888 || raw === 9999 || raw < 0) return null;
    return raw;
  }
  const str = String(raw).trim();
  if (!str || str === "-" || /^ttd$/i.test(str) || /^(?:8888|9999)(?:\.0+)?$/.test(str)) {
    return null;
  }
  const cleaned = str.replace(/\s+/g, "").replace(/,/g, ".");
  const val = Number(cleaned);
  if (!Number.isFinite(val) || val === 8888 || val === 9999 || val < 0) return null;
  return val;
}

function parseDateCell(raw: unknown): { year: number; dateLabel: string } | null {
  if (raw === null || raw === undefined || raw === "") return null;

  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const yr = raw.getFullYear();
    const mm = String(raw.getMonth() + 1).padStart(2, "0");
    const dd = String(raw.getDate()).padStart(2, "0");
    return { year: yr, dateLabel: `${yr}-${mm}-${dd}` };
  }

  if (typeof raw === "number" && Number.isFinite(raw)) {
    // Jika angka berupa tahun langsung (1970..2100)
    if (raw >= 1970 && raw <= 2100 && Number.isInteger(raw)) {
      return { year: raw, dateLabel: String(raw) };
    }
    // Excel serial date
    if (raw > 20000 && raw < 75000) {
      const parsed = XLSX.SSF.parse_date_code(raw);
      if (parsed && parsed.y >= 1970) {
        const mm = String(parsed.m).padStart(2, "0");
        const dd = String(parsed.d).padStart(2, "0");
        return { year: parsed.y, dateLabel: `${parsed.y}-${mm}-${dd}` };
      }
    }
  }

  const text = String(raw).trim();
  if (!text) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  let m = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) {
    const yr = Number(m[1]);
    return { year: yr, dateLabel: `${yr}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}` };
  }

  // DD-MM-YYYY or DD/MM/YYYY (format ekspor standar BMKG Data Online)
  m = text.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (m) {
    const yr = Number(m[3]);
    return { year: yr, dateLabel: `${yr}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` };
  }

  // Hanya tahun 4 digit
  m = text.match(/^((?:19|20)\d{2})$/);
  if (m) {
    const yr = Number(m[1]);
    return { year: yr, dateLabel: String(yr) };
  }

  return null;
}

export async function parseBmkgRainfallFile(
  file: File,
  city: CityRainfallPreset
): Promise<HistoricalClimateData> {
  const buf = await file.arrayBuffer();
  const workbook = XLSX.read(buf, { type: "array", cellDates: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error("File CSV/Excel BMKG kosong atau tidak memiliki worksheet.");
  }

  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "" });
  if (!rows || rows.length < 2) {
    throw new Error("File CSV/Excel tidak berisi baris data curah hujan yang valid.");
  }

  // Deteksi metadata stasiun BMKG di baris atas & baris header kolom
  let stationName: string | undefined;
  let headerRowIdx = -1;
  let dateCol = -1;
  let yearCol = -1;
  let rainCol = -1;
  let r24Col = -1;
  let tempCol = -1;
  let intensityCol = -1;

  for (let r = 0; r < Math.min(rows.length, 30); r++) {
    const row = rows[r] ?? [];
    const joined = row.map((c) => String(c ?? "").trim()).filter(Boolean).join(" ");
    if (!stationName && /stasiun|station|pos\s*hujan|bmkg/i.test(joined) && row.length <= 4) {
      stationName = joined.replace(/^(?:nama\s*)?(?:stasiun|pos)\s*:?\s*/i, "").trim();
    }

    const norms = row.map(normalizeHeader);
    const foundDate = norms.findIndex((h) => /^(?:tanggal|tgl|date|waktu|time)$/.test(h) || h.includes("tanggal"));
    const foundYear = norms.findIndex((h) => /^(?:tahun|year|thn)$/.test(h));
    const foundRain = norms.findIndex(
      (h) =>
        h === "rr" ||
        h === "ch" ||
        h.includes("curah hujan") ||
        h.includes("hujan harian") ||
        h.includes("hujan tahunan") ||
        h.includes("precipitation") ||
        h.includes("rainfall") ||
        /^hujan(?:\s*\(mm\))?$/.test(h)
    );
    const foundR24 = norms.findIndex(
      (h) => h.includes("r24") || h.includes("maks harian") || h.includes("max daily")
    );
    const foundTemp = norms.findIndex(
      (h) =>
        h === "tx" ||
        h === "tmax" ||
        h.includes("suhu maks") ||
        h.includes("temp max") ||
        h.includes("temperatur maks")
    );
    const foundIntensity = norms.findIndex(
      (h) => h.includes("intensitas") || h.includes("mm/jam") || h.includes("mm/hr")
    );

    if ((foundDate !== -1 || foundYear !== -1) && (foundRain !== -1 || foundR24 !== -1)) {
      headerRowIdx = r;
      dateCol = foundDate;
      yearCol = foundYear;
      rainCol = foundRain;
      r24Col = foundR24;
      tempCol = foundTemp;
      intensityCol = foundIntensity;
      break;
    }
  }

  if (headerRowIdx === -1) {
    throw new Error(
      "Kolom tanggal/tahun dan curah hujan (TANGGAL & RR / Curah Hujan / R24) tidak ditemukan. Gunakan format ekspor BMKG Data Online atau unduh Template BMKG."
    );
  }

  const byYear = new Map<
    number,
    {
      daysAnalyzed: number;
      annualRainfallMm: number;
      maxDailyRainfallMm: number;
      maxDailyDate?: string;
      explicitIntensityMmHr: number;
      maxOutdoorTempC: number;
      hasTemp: boolean;
      maxTempDate?: string;
    }
  >();

  let hasAnyTemperature = false;

  const ensureYear = (yr: number) => {
    let bucket = byYear.get(yr);
    if (!bucket) {
      bucket = {
        daysAnalyzed: 0,
        annualRainfallMm: 0,
        maxDailyRainfallMm: 0,
        explicitIntensityMmHr: 0,
        maxOutdoorTempC: city.outdoorDesignTempC,
        hasTemp: false,
      };
      byYear.set(yr, bucket);
    }
    return bucket;
  };

  for (let r = headerRowIdx + 1; r < rows.length; r++) {
    const row = rows[r] ?? [];
    if (!row || row.length === 0) continue;

    // Stop jika sudah masuk blok keterangan BMKG di bawah tabel
    const firstCellText = String(row[0] ?? "").trim();
    if (/^keterangan\b/i.test(firstCellText)) break;

    let yr: number | null = null;
    let dateLabel: string | undefined;

    if (dateCol !== -1) {
      const parsedDate = parseDateCell(row[dateCol]);
      if (parsedDate) {
        yr = parsedDate.year;
        dateLabel = parsedDate.dateLabel;
      }
    }
    if (!yr && yearCol !== -1) {
      const rawYr = Number(String(row[yearCol] ?? "").trim());
      if (Number.isInteger(rawYr) && rawYr >= 1950 && rawYr <= 2100) {
        yr = rawYr;
        dateLabel = String(rawYr);
      }
    }
    if (!yr) continue;

    const rainVal = rainCol !== -1 ? parseNumericCell(row[rainCol]) : null;
    const r24Val = r24Col !== -1 ? parseNumericCell(row[r24Col]) : null;
    const tempVal = tempCol !== -1 ? parseNumericCell(row[tempCol]) : null;
    const intenVal = intensityCol !== -1 ? parseNumericCell(row[intensityCol]) : null;

    if (rainVal === null && r24Val === null && intenVal === null) continue;

    const bucket = ensureYear(yr);
    if (rainVal !== null) {
      bucket.daysAnalyzed++;
      bucket.annualRainfallMm += rainVal;
      if (r24Val === null && rainVal > bucket.maxDailyRainfallMm) {
        bucket.maxDailyRainfallMm = rainVal;
        bucket.maxDailyDate = dateLabel;
      }
    }
    if (r24Val !== null && r24Val > bucket.maxDailyRainfallMm) {
      bucket.maxDailyRainfallMm = r24Val;
      bucket.maxDailyDate = dateLabel;
    }
    if (intenVal !== null && intenVal > bucket.explicitIntensityMmHr) {
      bucket.explicitIntensityMmHr = intenVal;
    }
    if (tempVal !== null && tempVal >= 10 && tempVal <= 55) {
      hasAnyTemperature = true;
      if (!bucket.hasTemp || tempVal > bucket.maxOutdoorTempC) {
        bucket.hasTemp = true;
        bucket.maxOutdoorTempC = tempVal;
        bucket.maxTempDate = dateLabel;
      }
    }
  }

  const sortedYears = Array.from(byYear.entries()).sort(([a], [b]) => a - b);
  if (sortedYears.length === 0) {
    throw new Error(
      "Tidak ada baris curah hujan valid yang terbaca dari file ini (pastikan data bukan hanya kode 8888/9999)."
    );
  }

  // Batasi maksimal 10 tahun terakhir jika file BMKG berisi >10 tahun
  const recentYears = sortedYears.slice(-10);

  const breakdown: HistoricalYearSummary[] = recentYears.map(([year, b]) => {
    const annual = Number(b.annualRainfallMm.toFixed(1));
    // Jika file hanya berisi 1 baris total tahunan tanpa kolom R24, estimasi R24 konservatif 6.5% hujan tahunan (atau 120 mm)
    const maxDailyRaw =
      b.daysAnalyzed <= 12 && r24Col === -1 && b.annualRainfallMm > 300
        ? Math.max(40, Number((annual * 0.065).toFixed(1)))
        : b.maxDailyRainfallMm;
    const maxDaily = Number(maxDailyRaw.toFixed(1));

    const mono5 =
      b.explicitIntensityMmHr > 0
        ? Number(b.explicitIntensityMmHr.toFixed(1))
        : computeMononobeIntensity(maxDaily, 5 / 60);

    return {
      year,
      daysAnalyzed: b.daysAnalyzed,
      annualRainfallMm: annual,
      maxDailyRainfallMm: maxDaily,
      maxDailyDate: b.maxDailyDate,
      maxHourlyRainfallMmHr:
        b.explicitIntensityMmHr > 0
          ? Number(b.explicitIntensityMmHr.toFixed(1))
          : computeMononobeIntensity(maxDaily, 1),
      mononobe5MinMmHr: mono5,
      mononobe15MinMmHr: computeMononobeIntensity(maxDaily, 15 / 60),
      mononobe60MinMmHr: computeMononobeIntensity(maxDaily, 1),
      maxOutdoorTempC: Number(b.maxOutdoorTempC.toFixed(1)),
      maxTempDate: b.maxTempDate,
    };
  });

  const allYears = breakdown.map((y) => y.year);
  const base: HistoricalClimateData = {
    source: `Input Manual File BMKG (${file.name})`,
    sourceKind: "BMKG_FILE",
    uploadedFileName: file.name,
    stationName,
    cityId: city.id,
    cityName: city.name,
    year: breakdown[breakdown.length - 1].year,
    startYear: breakdown[0].year,
    endYear: breakdown[breakdown.length - 1].year,
    latitude: city.latitude,
    longitude: city.longitude,
    daysAnalyzed: 0,
    annualRainfallMm: 0,
    maxDailyRainfallMm: 0,
    maxHourlyRainfallMmHr: 0,
    mononobe5MinMmHr: 0,
    mononobe15MinMmHr: 0,
    mononobe60MinMmHr: 0,
    maxOutdoorTempC: city.outdoorDesignTempC,
    fetchedAtIso: new Date().toISOString(),
    yearlyBreakdown: breakdown,
    selectedYears: allYears,
    statBasis: "EXTREME_MAX",
    rainfallMode: "MONONOBE_5MIN",
    useRainfallData: true,
    useTemperatureData: hasAnyTemperature,
  };

  return summarizeSelectedHistoricalClimate(base, city.outdoorDesignTempC);
}

/**
 * Mengunduh template Excel BMKG (.xlsx) agar pengguna mudah menginput data curah hujan BMKG manual.
 */
export function downloadBmkgRainfallTemplate(cityName: string) {
  const wb = XLSX.utils.book_new();
  const sampleRows: (string | number)[][] = [
    [`STASIUN METEOROLOGI BMKG - ${cityName.toUpperCase()}`],
    ["Catatan: Anda dapat menempelkan langsung hasil unduhan Excel/CSV dari dataonline.bmkg.go.id (kode 8888/9999 otomatis diabaikan)."],
    [],
    ["TANGGAL", "RR", "TX"],
    ["01-01-2021", 45.2, 32.8],
    ["15-01-2021", 112.6, 31.4],
    ["12-02-2022", 128.4, 33.1],
    ["20-01-2023", 96.5, 33.5],
    ["08-03-2024", 134.0, 34.0],
    ["16-01-2025", 108.5, 33.8],
  ];
  const ws = XLSX.utils.aoa_to_sheet(sampleRows);
  ws["!cols"] = [{ wch: 16 }, { wch: 14 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, ws, "Data_Hujan_BMKG");
  XLSX.writeFile(wb, "Template-Curah-Hujan-BMKG.xlsx");
}
