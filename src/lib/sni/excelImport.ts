import * as XLSX from "xlsx";
import { BUILDING_TYPOLOGIES, ROOM_LIGHTING_PRESETS } from "./presets";
import type { BuildingTypologyId, ImportedLightingRoom } from "./types";

function normalizeHeader(key: string): string {
  return key
    .toLowerCase()
    .replace(/[²³()/_.-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseNumeric(val: unknown): number | null {
  if (typeof val === "number") {
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val === "string") {
    const cleaned = val
      .replace(/m2|m²|lux|lx|w|watt|lt|lantai|unit|org/gi, "")
      .trim();
    if (!cleaned) return null;
    let normalized = cleaned;
    if (cleaned.includes(",") && !cleaned.includes(".")) {
      normalized = cleaned.replace(",", ".");
    } else if (cleaned.includes(",") && cleaned.includes(".")) {
      normalized = cleaned.replace(/\./g, "").replace(",", ".");
    }
    const num = Number(normalized);
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

/**
 * Pemetaan otomatis nama/fungsi ruangan ke standar SNI 6197:2020 (Target Lux & Maks LPD W/m²).
 */
export function matchRoomFunctionPreset(
  rawFunction: string,
  rawRoomName: string,
  typology: BuildingTypologyId
) {
  const combined = `${rawFunction} ${rawRoomName}`.toLowerCase();
  const keywordMap: { keywords: string[]; presetId: string }[] = [
    { keywords: ["operasi", "bedah", "ok ", "icu", "tindakan"], presetId: "ruang_operasi" },
    { keywords: ["rawat", "bangsal", "pasien", "inap"], presetId: "rawat_inap" },
    { keywords: ["rapat", "meeting", "konferensi", "sidang", "klarifikasi"], presetId: "ruang_rapat" },
    { keywords: ["server", "noc", "data center", "komputer"], presetId: "ruang_server" },
    { keywords: ["kelas", "kuliah", "belajar", "lab"], presetId: "ruang_kelas" },
    { keywords: ["kamar tidur", "tidur utama", "tidur anak", "kamar utama"], presetId: "kamar_tidur_rumah" },
    { keywords: ["ruang tamu", "ruang keluarga", "living room", "family room"], presetId: "ruang_tamu_keluarga" },
    { keywords: ["dapur", "kitchen", "ruang makan", "dining"], presetId: "dapur_rumah" },
    { keywords: ["garasi", "carport", "teras", "porch"], presetId: "garasi_carport" },
    { keywords: ["kamar", "hotel", "apartemen", "tidur", "suite"], presetId: "kamar_hotel" },
    { keywords: ["retail", "toko", "mall", "komersial", "tenant", "supermarket"], presetId: "area_retail" },
    {
      keywords: [
        "toilet",
        "wc",
        "km",
        "lav",
        "wudhu",
        "kamar mandi",
        "jtr",
      ],
      presetId: "toilet",
    },
    {
      keywords: [
        "panel",
        "genset",
        "pompa",
        "utilitas",
        "mekanikal",
        "elektrikal",
      ],
      presetId: "ruang_panel",
    },
    { keywords: ["taman", "landscape", "halaman", "parkir terbuka"], presetId: "taman_luar" },
    {
      keywords: [
        "selasar",
        "koridor",
        "sirkulasi",
        "hallway",
        "tangga",
        "balkon",
        "transisi",
      ],
      presetId: "koridor",
    },
    { keywords: ["gudang", "arsip", "file", "khasanah", "storage"], presetId: "gudang" },
    {
      keywords: [
        "multifungsi",
        "serbaguna",
        "musholla",
        "istirahat",
        "laktasi",
        "lounge",
        "pantry",
      ],
      presetId: "multifungsi",
    },
    {
      keywords: [
        "lobby",
        "lobi",
        "resepsionis",
        "foyer",
        "atrium",
        "informasi",
        "tunggu",
        "satpol",
        "pos jaga",
      ],
      presetId: "lobby",
    },
    {
      keywords: [
        "kerja",
        "kantor",
        "office",
        "staff",
        "staf",
        "direksi",
        "manager",
        "admin",
        "kasubag",
        "kasubid",
        "kabid",
        "kabag",
        "kaban",
        "kadis",
        "sekretaris",
        "sekertaris",
        "bendahara",
        "pokja",
        "pelayanan",
        "jf",
      ],
      presetId: "ruang_kerja",
    },
  ];

  for (const entry of keywordMap) {
    if (entry.keywords.some((kw) => combined.includes(kw))) {
      const found = ROOM_LIGHTING_PRESETS.find((r) => r.id === entry.presetId);
      if (found) return found;
    }
  }

  const typologyPreset = BUILDING_TYPOLOGIES[typology];
  return (
    ROOM_LIGHTING_PRESETS.find((r) => r.id === typologyPreset.defaultRoomFunctionId) ??
    ROOM_LIGHTING_PRESETS[0]
  );
}

function findColumnIndex(
  headers: string[],
  aliases: string[],
  excludeIndices?: Set<number>
): number {
  const isAllowed = (idx: number) => !excludeIndices || !excludeIndices.has(idx);
  for (const alias of aliases) {
    const exactIdx = headers.findIndex((h, idx) => isAllowed(idx) && h === alias);
    if (exactIdx !== -1) return exactIdx;
  }
  for (const alias of aliases) {
    if (alias.length <= 2) continue;
    const partialIdx = headers.findIndex((h, idx) => isAllowed(idx) && h.includes(alias));
    if (partialIdx !== -1) return partialIdx;
  }
  return -1;
}

function buildColumnMap(normalizedCells: string[]) {
  const used = new Set<number>();

  // Tangkap dulu kolom spesifik agar judul gabungan atau kolom panjang tidak bentrok
  const occupants = findColumnIndex(
    normalizedCells,
    ["no of occupant", "occupant", "populasi", "penghuni", "orang", "person"],
    used
  );
  if (occupants !== -1) used.add(occupants);

  const area = findColumnIndex(
    normalizedCells,
    ["luas ruangan", "luas ruang", "luas m2", "luas", "area", "m2"],
    used
  );
  if (area !== -1) used.add(area);

  const roomName = findColumnIndex(
    normalizedCells,
    ["nama ruangan", "nama ruang", "ruangan", "ruang", "room name", "room", "zona", "zone"],
    used
  );
  if (roomName !== -1) used.add(roomName);

  const nomor = findColumnIndex(normalizedCells, ["nomor", "no", "number"], used);
  if (nomor !== -1) used.add(nomor);

  const mass = findColumnIndex(
    normalizedCells,
    ["massa", "mass", "gedung", "bangunan", "building", "tower", "blok"],
    used
  );
  if (mass !== -1) used.add(mass);

  const floor = findColumnIndex(normalizedCells, ["lantai", "floor", "lt", "level"], used);
  if (floor !== -1) used.add(floor);

  const roomFunc = findColumnIndex(
    normalizedCells,
    ["fungsi ruangan", "fungsi", "function", "kategori", "category", "tipe"],
    used
  );
  if (roomFunc !== -1) used.add(roomFunc);

  const length = findColumnIndex(normalizedCells, ["panjang", "length", "p m"], used);
  if (length !== -1) used.add(length);

  const width = findColumnIndex(normalizedCells, ["lebar", "width", "l m", "w m"], used);
  if (width !== -1) used.add(width);

  const ceiling = findColumnIndex(
    normalizedCells,
    ["tinggi plafon", "plafon", "tinggi", "ceiling", "height"],
    used
  );
  if (ceiling !== -1) used.add(ceiling);

  const lux = findColumnIndex(normalizedCells, ["target lux", "lux", "iluminansi"], used);
  if (lux !== -1) used.add(lux);

  const lpd = findColumnIndex(normalizedCells, ["maks lpd", "max lpd", "batas lpd", "lpd"], used);
  if (lpd !== -1) used.add(lpd);

  const qty = findColumnIndex(normalizedCells, ["jumlah ruang", "jumlah", "qty", "count"], used);
  if (qty !== -1) used.add(qty);

  const elevation = findColumnIndex(normalizedCells, ["elevasi", "elevation", "peil"], used);

  return {
    nomor,
    mass,
    floor,
    roomName,
    roomFunc,
    area,
    length,
    width,
    ceiling,
    lux,
    lpd,
    qty,
    occupants,
    elevation,
  };
}

export interface ExcelRoomImportResult {
  rooms: ImportedLightingRoom[];
  warnings: string[];
  totalAreaM2: number;
  totalQuantity: number;
}

/**
 * Mengurai file Excel/CSV baik format "DAFTAR RUANG & KAPASITAS" (seperti ekspor jadwal ruang
 * dengan header Lantai per seksi, NOMOR, NAMA RUANGAN, LUAS RUANGAN, subtotal lantai, dan grand total)
 * maupun tabel datar. Target Lux & Maks LPD disesuaikan otomatis ke SNI 6197:2020 yang berlaku.
 */
export async function parseRoomExcelFile(
  file: File,
  typology: BuildingTypologyId,
  options?: { massId?: string; massName?: string }
): Promise<ExcelRoomImportResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error("File Excel tidak memiliki sheet yang dapat dibaca.");
  }

  const sheet = workbook.Sheets[firstSheetName];
  const aoa = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "" });
  if (aoa.length === 0) {
    throw new Error("Sheet pertama pada file Excel kosong.");
  }

  // Cari baris header tabel yang valid (harus memiliki >= 2 sel terisi dan kolom Nama Ruang & Luas terpisah
  // agar baris judul 1 sel seperti "LUAS RUANGAN BANGUNAN UTAMA" tidak terbaca sebagai header tabel)
  let headerRowIndex = -1;
  let bestHeaderScore = -1;
  let colMap = buildColumnMap([]);

  for (let r = 0; r < Math.min(25, aoa.length); r++) {
    const rawRow = aoa[r] ?? [];
    const normalizedCells = rawRow.map((cell) => normalizeHeader(String(cell ?? "")));
    const nonEmptyCount = normalizedCells.filter((c) => c !== "").length;
    if (nonEmptyCount < 2) {
      continue;
    }

    const candidate = buildColumnMap(normalizedCells);
    const hasDimensionCols = candidate.length !== -1 && candidate.width !== -1;
    const hasDistinctRoomAndArea =
      candidate.roomName !== -1 &&
      (candidate.area !== -1 || hasDimensionCols) &&
      candidate.roomName !== candidate.area;

    if (!hasDistinctRoomAndArea) {
      continue;
    }

    let score = 10;
    if (candidate.nomor !== -1) score += 5;
    if (candidate.area !== -1) score += 4;
    if (candidate.floor !== -1) score += 2;
    if (candidate.roomFunc !== -1) score += 2;
    if (candidate.qty !== -1) score += 1;

    if (score > bestHeaderScore) {
      bestHeaderScore = score;
      headerRowIndex = r;
      colMap = candidate;
    }
  }

  if (headerRowIndex === -1 || colMap.roomName === -1) {
    throw new Error(
      "Header kolom tidak dikenali. Pastikan terdapat kolom 'NAMA RUANGAN' dan 'LUAS RUANGAN' pada baris header (atau gunakan Template Excel)."
    );
  }

  const rooms: ImportedLightingRoom[] = [];
  const warnings: string[] = [];
  let currentFloorLabel = "Lantai 1";
  let zeroAreaSkippedCount = 0;

  for (let r = headerRowIndex + 1; r < aoa.length; r++) {
    const row = aoa[r] ?? [];
    const excelRowNum = r + 1;
    const cellStrings = row.map((c) => String(c ?? "").trim());

    if (cellStrings.every((s) => s === "")) {
      continue;
    }

    const firstCell = cellStrings[0] ?? "";
    const nomorCell = colMap.nomor !== -1 ? (cellStrings[colMap.nomor] ?? "") : firstCell;
    const rawRoomName = (
      colMap.roomName !== -1 ? cellStrings[colMap.roomName] ?? "" : cellStrings[1] ?? ""
    )
      .replace(/\s+/g, " ")
      .trim();

    const rawAreaCell = colMap.area !== -1 ? row[colMap.area] : row[2];
    const parsedArea = parseNumeric(rawAreaCell);

    // Deteksi baris header seksi lantai (baik berada di kolom A seperti "Lantai 1,,," maupun di kolom Nama Ruangan bila kolom luas kosong)
    const floorSectionCandidate =
      !rawRoomName && parsedArea === null
        ? firstCell
        : rawRoomName && parsedArea === null && firstCell === ""
          ? rawRoomName
          : "";
    if (
      floorSectionCandidate &&
      /^(?:lantai|lt\.?|floor|level|basement|semi\s*basement|ground|gf|ug|mezzanine|rooftop|dak|atap)\s*[a-z0-9.\- ]*$/i.test(
        floorSectionCandidate
      )
    ) {
      currentFloorLabel = floorSectionCandidate;
      continue;
    }

    // Lewati baris sub-header satuan (mis. "(m²)" / "m²") atau baris subtotal / grand total
    const isUnitSubheader = /^(?:\(?m2\)?|\(?m²\)?|satuan|unit)$/i.test(rawRoomName);
    const isSubtotalMarker =
      /:\s*\d+/i.test(firstCell) ||
      /:\s*\d+/i.test(nomorCell) ||
      /^(?:lantai|lt\.?|floor|basement)\s*[a-z0-9.-]*\s*:\s*\d+/i.test(rawRoomName) ||
      /^(?:total|jumlah|grand\s+total|sub\s*total)\b/i.test(rawRoomName) ||
      /^(?:total|jumlah|grand\s+total|sub\s*total)\b/i.test(firstCell);

    if (isUnitSubheader || isSubtotalMarker || !rawRoomName) {
      continue;
    }

    const rawLength = colMap.length !== -1 ? parseNumeric(row[colMap.length]) : null;
    const rawWidth = colMap.width !== -1 ? parseNumeric(row[colMap.width]) : null;

    let areaM2 = parsedArea ?? 0;
    if ((!areaM2 || areaM2 <= 0) && rawLength && rawWidth && rawLength > 0 && rawWidth > 0) {
      areaM2 = Number((rawLength * rawWidth).toFixed(2));
    }

    if (!areaM2 || areaM2 <= 0) {
      zeroAreaSkippedCount += 1;
      continue;
    }

    const massName =
      options?.massName?.trim() ||
      (colMap.mass !== -1 ? cellStrings[colMap.mass] : "") ||
      "Massa 1";

    const explicitFloor = colMap.floor !== -1 ? cellStrings[colMap.floor] : "";
    const floorLabel = explicitFloor || currentFloorLabel;

    const rawFunction = colMap.roomFunc !== -1 ? cellStrings[colMap.roomFunc] : "";
    const matchedPreset = matchRoomFunctionPreset(rawFunction, rawRoomName, typology);

    const rawCeiling = colMap.ceiling !== -1 ? parseNumeric(row[colMap.ceiling]) : null;
    const rawLux = colMap.lux !== -1 ? parseNumeric(row[colMap.lux]) : null;
    const rawLpd = colMap.lpd !== -1 ? parseNumeric(row[colMap.lpd]) : null;
    const rawQty = colMap.qty !== -1 ? parseNumeric(row[colMap.qty]) : null;
    const rawOccupants = colMap.occupants !== -1 ? parseNumeric(row[colMap.occupants]) : null;
    const rawElevation = colMap.elevation !== -1 ? parseNumeric(row[colMap.elevation]) : null;

    const ceilingHeightM =
      rawCeiling && rawCeiling >= 2 && rawCeiling <= 25 ? Number(rawCeiling.toFixed(2)) : 3.2;
    // Gunakan standar SNI 6197:2020 otomatis bila file tidak menyediakan kolom Lux/LPD khusus
    const targetLux =
      rawLux && rawLux >= 10 && rawLux <= 3000 ? Math.round(rawLux) : matchedPreset.targetLux;
    const maxLpdLimit =
      rawLpd && rawLpd >= 1 && rawLpd <= 50 ? Number(rawLpd.toFixed(1)) : matchedPreset.maxLpd;
    const quantity = rawQty && rawQty >= 1 ? Math.round(rawQty) : 1;

    const idPrefix = options?.massId ? `${options.massId}-room` : "excel-room";
    rooms.push({
      id: `${idPrefix}-${excelRowNum}`,
      roomNumber: nomorCell || undefined,
      massName,
      floorLabel,
      roomName: rawRoomName,
      roomFunctionId: matchedPreset.id,
      areaM2: Number(areaM2.toFixed(2)),
      lengthM: rawLength && rawLength > 0 ? Number(rawLength.toFixed(2)) : undefined,
      widthM: rawWidth && rawWidth > 0 ? Number(rawWidth.toFixed(2)) : undefined,
      ceilingHeightM,
      targetLux,
      maxLpdLimit,
      quantity,
      occupants: rawOccupants !== null && rawOccupants >= 0 ? Math.round(rawOccupants) : undefined,
      elevationM: rawElevation !== null ? Number(rawElevation.toFixed(2)) : undefined,
    });
  }

  if (zeroAreaSkippedCount > 0) {
    warnings.push(
      `${zeroAreaSkippedCount} baris ruangan dengan luas 0 m² dilewati otomatis.`
    );
  }

  if (rooms.length === 0) {
    throw new Error(
      "Tidak ditemukan data ruangan yang valid. Pastikan terdapat kolom 'NAMA RUANGAN' dan 'LUAS RUANGAN'."
    );
  }

  const totalAreaM2 = rooms.reduce((sum, r) => sum + r.areaM2 * r.quantity, 0);
  const totalQuantity = rooms.reduce((sum, r) => sum + r.quantity, 0);

  return {
    rooms,
    warnings,
    totalAreaM2,
    totalQuantity,
  };
}

/**
 * Mengunduh template Excel (.xlsx) mengikuti format "DAFTAR RUANG & KAPASITAS"
 * (NOMOR, NAMA RUANGAN, LUAS RUANGAN, m² per seksi Lantai). Target Lux & LPD mengikuti SNI 6197:2020 secara otomatis.
 */
export function downloadRoomExcelTemplate(typology: BuildingTypologyId, targetMassName?: string) {
  const floor1Rooms: [number, string, number][] =
    typology === "hospital"
      ? [
          [1, "LOBBY UTAMA & PENDAFTARAN", 85],
          [2, "RG. IGD / TINDAKAN", 72],
          [3, "RG. POLIKLINIK UMUM", 36],
          [4, "SELASAR", 40],
          [5, "TOILET", 12],
          [6, "RG. PANEL", 8],
        ]
      : typology === "residential"
      ? [
          [1, "TERAS DEPAN & CARPORT", 24],
          [2, "RUANG TAMU", 18],
          [3, "RUANG KELUARGA & MAKAN", 32],
          [4, "DAPUR & PANTRY", 14],
          [5, "KAMAR TIDUR UTAMA", 20],
          [6, "KM / WC LANTAI 1", 6],
        ]
      : [
          [1, "SELASAR", 21],
          [2, "SATPOL", 2],
          [3, "LOBBY UTAMA", 41],
          [4, "INFORMASI", 2],
          [5, "RG. KERJA STAFF", 92],
          [6, "RG. KASUBAG", 10],
          [7, "RG. SEKRETARIS", 21],
          [8, "RG. RAPAT", 28],
          [9, "RG. KABAN / PIMPINAN", 20],
          [10, "TOILET", 4],
          [11, "RG. PANEL", 6],
        ];

  const floor2Rooms: [number, string, number][] =
    typology === "hospital"
      ? [
          [7, "RG. RAWAT INAP STANDAR", 36],
          [8, "RG. OPERASI MAYOR", 48],
          [9, "RG. JAGA PERAWAT", 24],
          [10, "SELASAR", 42],
          [11, "TOILET", 10],
        ]
      : typology === "residential"
      ? [
          [7, "KAMAR TIDUR ANAK 1", 16],
          [8, "KAMAR TIDUR ANAK 2", 16],
          [9, "RUANG DUDUK LANTAI 2", 20],
          [10, "KM / WC LANTAI 2", 6],
          [11, "AREA JEMUR & LAUNDRY", 10],
        ]
      : [
          [12, "SELASAR", 45],
          [13, "LOBBY LANTAI 2", 23],
          [14, "RG. KERJA STAFF", 113],
          [15, "RG. SERVER", 17],
          [16, "NOC", 12],
          [17, "RG. RAPAT", 29],
          [18, "MULTIFUNGSI", 15],
          [19, "TOILET", 4],
          [20, "RG. PANEL", 6],
        ];

  const f1Area = floor1Rooms.reduce((s, r) => s + r[2], 0);
  const f2Area = floor2Rooms.reduce((s, r) => s + r[2], 0);

  const aoa: (string | number)[][] = [
    ["DAFTAR RUANG & KAPASITAS", "", "", ""],
    ["NOMOR", "NAMA RUANGAN", "LUAS RUANGAN", ""],
    ["", "", "", ""],
    ["Lantai 1", "", "", ""],
    ...floor1Rooms.map(([no, name, area]) => [no, name, area, "m²"]),
    [`Lantai 1: ${floor1Rooms.length}`, "", f1Area, "m²"],
    ["", "", "", ""],
    ["Lantai 2", "", "", ""],
    ...floor2Rooms.map(([no, name, area]) => [no, name, area, "m²"]),
    [`Lantai 2: ${floor2Rooms.length}`, "", f2Area, "m²"],
    [floor1Rooms.length + floor2Rooms.length, "", f1Area + f2Area, "m²"],
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  worksheet["!cols"] = [
    { wch: 16 },
    { wch: 36 },
    { wch: 16 },
    { wch: 8 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Daftar_Ruang");
  const suffix = targetMassName
    ? `_${targetMassName.replace(/[^a-zA-Z0-9]+/g, "_")}`
    : `_${typology.toUpperCase()}`;
  XLSX.writeFile(workbook, `Template_Daftar_Ruang${suffix}.xlsx`);
}
