import { BUILDING_TYPOLOGIES, ROOM_LIGHTING_PRESETS } from "./presets";
import type {
  BuildingTypologyId,
  CadBimAnalysisConfig,
  CadBimExtractedMetrics,
  ImportedLightingRoom,
  RevitExtractedMetadata,
} from "./types";

const DWG_VERSION_MAP: Record<string, string> = {
  AC1015: "AutoCAD 2000/2000i/2002 (.dwg)",
  AC1018: "AutoCAD 2004/2005/2006 (.dwg)",
  AC1021: "AutoCAD 2007/2008/2009 (.dwg)",
  AC1024: "AutoCAD 2010/2011/2012 (.dwg)",
  AC1027: "AutoCAD 2013-2017 (.dwg)",
  AC1032: "AutoCAD 2018-2025 (.dwg)",
};

export function createDefaultCadBimAnalysis(
  typology: BuildingTypologyId,
  floorAreaM2?: number,
  floorCount?: number,
  roofAreaM2?: number
): CadBimAnalysisConfig {
  const preset = BUILDING_TYPOLOGIES[typology];
  const fCount = Math.max(1, floorCount ?? preset.defaultFloorCount);
  const fArea =
    floorAreaM2 !== undefined ? floorAreaM2 : preset.defaultAreaPerFloorM2 * fCount;
  const rArea = roofAreaM2 ?? preset.defaultRoofAreaM2;

  return {
    enabled: false,
    applyGeometryToMass: false,
    sourceFormat: "NONE",
    cadUnitScale: "mm",
    parseStatus: "IDLE",
    summaryNotes: [],
    metrics: {
      totalAreaM2: Math.max(20, Math.round(fArea)),
      roofAreaM2: Math.max(20, Math.round(rArea)),
      floorCount: fCount,
      ceilingHeightM: 2.8,
      buildingHeightM: fCount * 4,
      windowWallRatioPct: 25,
      maxFeederLengthM: Math.max(
        25,
        Math.round(Math.sqrt(Math.max(20, fArea) / fCount) * 1.4 + fCount * 4)
      ),
      detectedRoomCount: Math.max(1, Math.round(fArea / 80)),
      detectedLayers: [],
      fixtureCounts: {
        lights: 0,
        acUnits: 0,
        plumbingFixtures: 0,
        fireDetectors: 0,
        sprinklers: 0,
        cctvCameras: 0,
      },
    },
  };
}

function matchRoomFunctionId(label: string, fallbackId: string): string {
  const text = label.toLowerCase();
  if (text.includes("tamu") || text.includes("keluarga") || text.includes("living") || text.includes("family"))
    return "ruang_tamu_keluarga";
  if (text.includes("dapur") || text.includes("kitchen") || text.includes("makan") || text.includes("dining"))
    return "dapur_rumah";
  if (text.includes("garasi") || text.includes("carport") || text.includes("teras"))
    return "garasi_carport";
  if (text.includes("kamar tidur") || text.includes("tidur")) return "kamar_tidur_rumah";
  if (text.includes("lobby") || text.includes("resepsionis") || text.includes("lobi")) return "lobby";
  if (text.includes("meeting") || text.includes("rapat") || text.includes("sidang")) return "ruang_rapat";
  if (text.includes("server") || text.includes("panel") || text.includes("it")) return "ruang_panel";
  if (text.includes("toilet") || text.includes("wc") || text.includes("km") || text.includes("lav"))
    return "toilet";
  if (text.includes("koridor") || text.includes("hall") || text.includes("selasar") || text.includes("tangga"))
    return "koridor";
  if (text.includes("gudang") || text.includes("arsip") || text.includes("khasanah") || text.includes("storage"))
    return "gudang";
  if (text.includes("musholla") || text.includes("ibadah")) return "multifungsi";
  if (text.includes("icu") || text.includes("igd") || text.includes("operasi")) return "ruang_operasi";
  if (text.includes("rawat") || text.includes("ward")) return "rawat_inap";
  if (text.includes("kelas") || text.includes("kuliah") || text.includes("class")) return "ruang_kelas";
  if (text.includes("parkir") || text.includes("basement") || text.includes("parking")) return "garasi_carport";
  if (text.includes("kantor") || text.includes("office") || text.includes("kerja") || text.includes("staf"))
    return "ruang_kerja";
  return fallbackId;
}

function computePolygonArea(points: { x: number; y: number }[]): number {
  if (points.length < 3) return 0;
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    area += points[i].x * points[j].y - points[j].x * points[i].y;
  }
  return Math.abs(area) / 2;
}

function classifyFixtureToken(
  token: string,
  counts: CadBimExtractedMetrics["fixtureCounts"]
): string | null {
  const u = token.toUpperCase();
  if (
    u.includes("LAMP") ||
    u.includes("LIGHT") ||
    u.includes("DOWNLIGHT") ||
    u.includes("LUMIN") ||
    u.includes("LAMPU") ||
    u.includes("TL_") ||
    u.includes("TL-")
  ) {
    counts.lights += 1;
    return "Lighting Fixtures";
  }
  if (
    u.includes("AC_") ||
    u.includes("AC-") ||
    u.includes("FCU") ||
    u.includes("AHU") ||
    u.includes("CASSETTE") ||
    u.includes("SPLIT") ||
    u.includes("VRV") ||
    u.includes("VRF") ||
    u.includes("AIRTERMINAL") ||
    u.includes("DIFFUSER") ||
    u.includes("CHILLER") ||
    u.includes("HVAC")
  ) {
    counts.acUnits += 1;
    return "HVAC / Mechanical Equipment";
  }
  if (
    u.includes("CLOSET") ||
    u.includes("KLOSET") ||
    u.includes("WC") ||
    u.includes("WASTAFEL") ||
    u.includes("URINAL") ||
    u.includes("FLOOR DRAIN") ||
    u.includes("SANITARY") ||
    u.includes("PLUMB")
  ) {
    counts.plumbingFixtures += 1;
    return "Plumbing Fixtures";
  }
  if (
    u.includes("SMOKE") ||
    u.includes("HEAT DETECTOR") ||
    u.includes("DETECTOR") ||
    u.includes("FA_") ||
    u.includes("FIRE ALARM")
  ) {
    counts.fireDetectors += 1;
    return "Fire Alarm Devices";
  }
  if (u.includes("SPRINKLER") || u.includes("FIRESUPPRESSION") || u.includes("HYDRANT")) {
    counts.sprinklers += 1;
    return "Sprinklers / Fire Protection";
  }
  if (u.includes("CCTV") || u.includes("CAMERA")) {
    counts.cctvCameras += 1;
    return "Security / CCTV";
  }
  return null;
}

function uint8ToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

/**
 * Strip standard 10-byte gzip header (including optional FEXTRA/FNAME/FCOMMENT/FHCRC)
 * so Revit's truncated-gzip partition streams can inflate via deflate-raw cleanly.
 */
function stripGzipHeader(data: Uint8Array): Uint8Array | null {
  if (data.length < 11 || data[0] !== 0x1f || data[1] !== 0x8b || data[2] !== 0x08) {
    return null;
  }
  const flags = data[3];
  let pos = 10;
  if (flags & 0x04) {
    if (pos + 2 > data.length) return null;
    const xlen = data[pos] | (data[pos + 1] << 8);
    pos += 2 + xlen;
  }
  if (flags & 0x08) {
    while (pos < data.length && data[pos] !== 0) pos++;
    pos++;
  }
  if (flags & 0x10) {
    while (pos < data.length && data[pos] !== 0) pos++;
    pos++;
  }
  if (flags & 0x02) {
    pos += 2;
  }
  return pos < data.length ? data.subarray(pos) : null;
}

async function safeDecompress(
  raw: Uint8Array,
  format: "deflate" | "deflate-raw" | "gzip",
  maxOutputBytes = 4 * 1024 * 1024
): Promise<Uint8Array | null> {
  if (raw.length < 4) return null;
  if (typeof DecompressionStream !== "undefined") {
    try {
      const ds = new DecompressionStream(format);
      const writer = ds.writable.getWriter();
      const reader = ds.readable.getReader();

      const writePromise = (async () => {
        try {
          const copy = new Uint8Array(raw.byteLength);
          copy.set(raw);
          await writer.write(copy);
          await writer.close();
        } catch {
          // ignore write close error on truncated stream
        }
      })();

      const chunks: Uint8Array[] = [];
      let total = 0;
      try {
        while (total < maxOutputBytes) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value && value.byteLength > 0) {
            chunks.push(value);
            total += value.byteLength;
          }
        }
      } catch {
        // Truncated gzip trailers throw at stream end after yielding all valid chunks
      } finally {
        try {
          await writer.abort();
        } catch {
          // ignore
        }
      }
      await writePromise;
      if (total === 0) return null;
      const out = new Uint8Array(total);
      let offset = 0;
      for (const ch of chunks) {
        out.set(ch, offset);
        offset += ch.byteLength;
      }
      return out;
    } catch {
      return null;
    }
  }
  return null;
}

function decodeSmartText(bytes: Uint8Array): string {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes.subarray(2));
  }
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder("utf-8").decode(bytes.subarray(3));
  }
  // Heuristic: many null bytes on odd positions indicates UTF-16LE
  let zeroOdd = 0;
  const sample = Math.min(200, bytes.length);
  for (let i = 1; i < sample; i += 2) {
    if (bytes[i] === 0) zeroOdd++;
  }
  if (sample >= 20 && zeroOdd > sample * 0.25) {
    return new TextDecoder("utf-16le").decode(bytes);
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

async function extractZipXmlTexts(bytes: Uint8Array): Promise<string[]> {
  const texts: string[] = [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // Fast check if stream is directly XML without zip wrapper
  const headText = decodeSmartText(bytes.subarray(0, Math.min(256, bytes.length)));
  if (headText.includes("<?xml") || headText.includes("<feed") || headText.includes("<entry")) {
    texts.push(decodeSmartText(bytes));
    return texts;
  }

  // Scan PK\x03\x04 local file headers
  for (let i = 0; i + 30 <= bytes.length; i++) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x03 &&
      bytes[i + 3] === 0x04
    ) {
      const compressionMethod = view.getUint16(i + 8, true);
      const compSize = view.getUint32(i + 18, true);
      const nameLen = view.getUint16(i + 26, true);
      const extraLen = view.getUint16(i + 28, true);
      const dataStart = i + 30 + nameLen + extraLen;

      if (dataStart < bytes.length) {
        let sliceEnd = compSize > 0 ? dataStart + compSize : bytes.length;
        if (sliceEnd > bytes.length) sliceEnd = bytes.length;
        // If data descriptor mode (compSize === 0), slice until next PK header
        if (compSize === 0) {
          for (let j = dataStart; j + 4 <= bytes.length; j++) {
            if (bytes[j] === 0x50 && bytes[j + 1] === 0x4b && (bytes[j + 2] === 0x07 || bytes[j + 2] === 0x03 || bytes[j + 2] === 0x01)) {
              sliceEnd = j;
              break;
            }
          }
        }
        const payload = bytes.subarray(dataStart, sliceEnd);
        if (compressionMethod === 0) {
          texts.push(decodeSmartText(payload));
        } else if (compressionMethod === 8) {
          const decomp = await safeDecompress(payload, "deflate-raw", 2 * 1024 * 1024);
          if (decomp) {
            texts.push(decodeSmartText(decomp));
          }
        }
        i = Math.max(i, sliceEnd - 1);
      }
    }
  }
  return texts;
}

function extractXmlTagValue(xml: string, tags: string[]): string | undefined {
  for (const tag of tags) {
    const regex = new RegExp(`<(?:[A-Za-z0-9_]+:)?${tag}(?:\\s[^>]*)?>([^<]{1,160})</`, "i");
    const m = xml.match(regex);
    if (m && m[1]?.trim()) {
      return m[1]
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .trim();
    }
  }
  return undefined;
}

function collectReadableStringsFromBinary(bytes: Uint8Array, out: Set<string>, limit = 400) {
  if (out.size >= limit) return;
  // 1) UTF-16LE sequences
  let run = "";
  for (let i = 0; i + 1 < bytes.length && out.size < limit; i += 2) {
    const ch = bytes[i] | (bytes[i + 1] << 8);
    if (ch >= 32 && ch <= 126) {
      run += String.fromCharCode(ch);
    } else {
      if (run.length >= 4 && run.length <= 64 && /[A-Za-z]{2,}/.test(run)) {
        out.add(run.trim());
      }
      run = "";
    }
  }
  if (run.length >= 4 && run.length <= 64 && /[A-Za-z]{2,}/.test(run) && out.size < limit) {
    out.add(run.trim());
  }

  // 2) ASCII sequences
  let asc = "";
  for (let i = 0; i < bytes.length && out.size < limit; i++) {
    const b = bytes[i];
    if (b >= 32 && b <= 126) {
      asc += String.fromCharCode(b);
    } else {
      if (asc.length >= 5 && asc.length <= 64 && /[A-Za-z]{3,}/.test(asc)) {
        out.add(asc.trim());
      }
      asc = "";
    }
  }
}

async function tryDecompressRevitStream(streamBytes: Uint8Array): Promise<Uint8Array | null> {
  // Scan offsets 0..64 for gzip (1f 8b 08) or zlib (78 9c / 78 da / 78 01 / 78 5e)
  // Revit often wraps compressed streams with a 4-byte or 16-byte page header
  const scanMax = Math.min(128, Math.max(0, streamBytes.length - 12));
  for (let offset = 0; offset <= scanMax; offset++) {
    if (
      streamBytes[offset] === 0x1f &&
      streamBytes[offset + 1] === 0x8b &&
      streamBytes[offset + 2] === 0x08
    ) {
      const stripped = stripGzipHeader(streamBytes.subarray(offset));
      if (stripped) {
        const res = await safeDecompress(stripped, "deflate-raw", 3 * 1024 * 1024);
        if (res && res.length > 0) return res;
      }
    }
    if (
      streamBytes[offset] === 0x78 &&
      (streamBytes[offset + 1] === 0x9c ||
        streamBytes[offset + 1] === 0xda ||
        streamBytes[offset + 1] === 0x01 ||
        streamBytes[offset + 1] === 0x5e)
    ) {
      const res = await safeDecompress(streamBytes.subarray(offset), "deflate", 3 * 1024 * 1024);
      if (res && res.length > 0) return res;
    }
  }
  return null;
}

function isLikelyLevelName(token: string): boolean {
  const t = token.trim();
  if (t.length < 3 || t.length > 36) return false;
  if (
    /^(?:level|lantai|lt\.?|floor|fl\.?)\s*[-.:#]?\s*(?:b?\d+|ground|gf|ug|mezz|roof|atap|dak|basement)/i.test(
      t
    )
  ) {
    return true;
  }
  if (/^(?:ground\s*floor|basement(?:\s*\d+)?|rooftop|atap|dak\s*atap|lantai\s*dasar)$/i.test(t)) {
    return true;
  }
  return false;
}

interface RvtEntrySummary {
  path: string;
  name: string;
  type: number;
  size: number;
  [key: string]: unknown;
}

interface RvtContainerHandle {
  entries: () => RvtEntrySummary[];
  findPath: (path: string) => RvtEntrySummary | undefined;
  entryData: (entry: RvtEntrySummary) => Promise<Uint8Array>;
}

async function openRvtContainer(file: File): Promise<RvtContainerHandle> {
  const { openFile } = await import("@phi-ag/rvt");
  try {
    const nativeCfb = await openFile(file);
    return nativeCfb as unknown as RvtContainerHandle;
  } catch (err) {
    // Fallback to SheetJS CFB for CFBF v3 containers where directorySectorCount === 0
    if (file.size <= 150 * 1024 * 1024) {
      const XLSX = await import("xlsx");
      const buf = new Uint8Array(await file.arrayBuffer());
      const parsed = XLSX.CFB.read(buf, { type: "array" });
      const entries: RvtEntrySummary[] = (parsed.FullPaths ?? []).map(
        (fullPath: string, idx: number) => {
          const entry = parsed.FileIndex[idx];
          const cleanPath = fullPath.replace(/^Root Entry\/?/, "").replace(/\/$/, "");
          return {
            path: cleanPath,
            name: entry?.name ?? cleanPath,
            type: entry?.type ?? 2,
            size: entry?.size ?? 0,
          };
        }
      );
      return {
        entries: () => entries,
        findPath: (targetPath: string) =>
          entries.find((e) => e.path.toLowerCase() === targetPath.toLowerCase()),
        entryData: async (entry: RvtEntrySummary) => {
          const found = XLSX.CFB.find(parsed, `/${entry.path}`) ?? XLSX.CFB.find(parsed, entry.path);
          if (!found?.content) return new Uint8Array(0);
          return found.content instanceof Uint8Array
            ? found.content
            : new Uint8Array(found.content);
        },
      };
    }
    throw err;
  }
}

async function parseRvtFile(
  file: File,
  typology: BuildingTypologyId,
  currentFloorAreaM2: number,
  currentFloorCount: number,
  currentRoofAreaM2: number
): Promise<{ analysis: CadBimAnalysisConfig; extractedRooms: ImportedLightingRoom[] }> {
  const { tryBasicFileInfo, tryThumbnail } = await import("@phi-ag/rvt");

  const cfb = await openRvtContainer(file);
  const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
  const entries = cfb.entries().filter((e) => e.type === 2);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const basicRes = await tryBasicFileInfo(cfb as any);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const thumbRes = await tryThumbnail(cfb as any);

  let previewImageDataUrl: string | undefined;
  if (thumbRes.ok) {
    const thumbBytes = new Uint8Array(await thumbRes.data.arrayBuffer());
    if (thumbBytes.length > 32) {
      previewImageDataUrl = `data:image/png;base64,${uint8ToBase64(thumbBytes)}`;
    }
  }

  // Parse BasicFileInfo key-value pairs
  let worksharing: string | undefined;
  let centralModelPath: string | undefined;
  let bfiProjectName: string | undefined;
  let bfiUsername: string | undefined;

  if (basicRes.ok && basicRes.data.content) {
    const lines = basicRes.data.content
      .split(/\r?\n|\0+/)
      .map((l) => l.trim())
      .filter(Boolean);
    for (const line of lines) {
      const m = line.match(/^([^:]{2,40}):\s*(.+)$/);
      if (!m) continue;
      const key = m[1].trim().toLowerCase();
      const val = m[2].trim();
      if (!val || val === "N/A") continue;
      if (key.includes("worksharing")) worksharing = val;
      else if (key.includes("central model path")) centralModelPath = val;
      else if (key.includes("username")) bfiUsername = val;
      else if (key.includes("project name") || key === "nama proyek") bfiProjectName = val;
    }
  }

  // Inspect ProjectInformation XML (if present in CFB)
  let xmlProjectName: string | undefined;
  let xmlProjectNumber: string | undefined;
  let xmlBuildingName: string | undefined;
  let xmlClientName: string | undefined;
  let xmlAuthor: string | undefined;

  const projInfoEntry =
    cfb.findPath("ProjectInformation") ??
    entries.find((e) => e.path.toLowerCase().includes("projectinformation"));
  if (projInfoEntry && projInfoEntry.size > 0 && projInfoEntry.size < 8 * 1024 * 1024) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawProj = await cfb.entryData(projInfoEntry as any);
      const xmlList = await extractZipXmlTexts(rawProj);
      for (const xml of xmlList) {
        xmlProjectName = xmlProjectName ?? extractXmlTagValue(xml, ["ProjectName", "Name", "Title"]);
        xmlProjectNumber = xmlProjectNumber ?? extractXmlTagValue(xml, ["ProjectNumber", "Number"]);
        xmlBuildingName = xmlBuildingName ?? extractXmlTagValue(xml, ["BuildingName"]);
        xmlClientName = xmlClientName ?? extractXmlTagValue(xml, ["ClientName", "OrganizationName"]);
        xmlAuthor = xmlAuthor ?? extractXmlTagValue(xml, ["Author", "OrganizationDescription"]);
      }
    } catch {
      // ignore malformed XML
    }
  }

  // Inspect TransmissionData for linked CAD/Revit files
  const linkedFiles: string[] = [];
  const transEntry =
    cfb.findPath("TransmissionData") ??
    entries.find((e) => e.path.toLowerCase().includes("transmissiondata"));
  if (transEntry && transEntry.size > 0 && transEntry.size < 4 * 1024 * 1024) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawTrans = await cfb.entryData(transEntry as any);
      const transText = decodeSmartText(rawTrans);
      const pathMatches = transText.matchAll(
        /LastKnownPath="([^"]+)"|DesiredPath="([^"]+)"|>([^<]{2,120}\.(?:rvt|dwg|dxf|ifc))</gi
      );
      for (const m of pathMatches) {
        const candidate = (m[1] || m[2] || m[3] || "").trim();
        if (candidate) {
          const base = candidate.split(/[\\/]/).pop() ?? candidate;
          if (base && !linkedFiles.includes(base) && linkedFiles.length < 15) {
            linkedFiles.push(base);
          }
        }
      }
    } catch {
      // ignore
    }
  }

  // Gather CFBF Telemetry
  const partitionEntries = entries.filter((e) => e.path.startsWith("Partitions/"));
  const elemTableEntry =
    cfb.findPath("Global/ElemTable") ??
    entries.find((e) => e.path.toLowerCase().endsWith("elemtable"));
  const elemTableSizeKb = elemTableEntry ? Math.round(elemTableEntry.size / 1024) : 0;

  // Bounded safe decompression of Global/*, Formats/Latest, and small/first Partitions/*
  const fixtureCounts: CadBimExtractedMetrics["fixtureCounts"] = {
    lights: 0,
    acUnits: 0,
    plumbingFixtures: 0,
    fireDetectors: 0,
    sprinklers: 0,
    cctvCameras: 0,
  };
  const extractedTokens = new Set<string>();
  const detectedLevelsSet = new Set<string>();
  const detectedCategoriesSet = new Set<string>();

  const candidateStreams = [
    entries.find((e) => e.path === "Global/Latest"),
    entries.find((e) => e.path === "Global/PartitionTable"),
    entries.find((e) => e.path === "Formats/Latest"),
    entries.find((e) => e.path === "Contents"),
    ...partitionEntries.filter((e) => e.size > 0 && e.size <= 2 * 1024 * 1024).slice(0, 12),
  ].filter((e): e is NonNullable<typeof e> => Boolean(e && e.size > 0));

  let bytesBudgetRemaining = 10 * 1024 * 1024;
  for (const streamEntry of candidateStreams) {
    if (bytesBudgetRemaining <= 0) break;
    if (streamEntry.size > bytesBudgetRemaining) continue;
    bytesBudgetRemaining -= streamEntry.size;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw = await cfb.entryData(streamEntry as any);
      const decompressed = await tryDecompressRevitStream(raw);
      collectReadableStringsFromBinary(decompressed ?? raw, extractedTokens, 500);
    } catch {
      // skip unreadable chunk safely
    }
  }

  for (const token of extractedTokens) {
    if (isLikelyLevelName(token)) {
      detectedLevelsSet.add(token);
    }
    const cat = classifyFixtureToken(token, fixtureCounts);
    if (cat) {
      detectedCategoriesSet.add(cat);
    }
    if (/^(?:Rooms?|OST_Rooms|Space|MEPSpace|Architecture\.Room)$/i.test(token)) {
      detectedCategoriesSet.add("Rooms / Spatial");
    }
  }

  const detectedLevels = Array.from(detectedLevelsSet).slice(0, 20);
  const detectedCategories = Array.from(detectedCategoriesSet).slice(0, 12);

  const formatYear = basicRes.ok ? basicRes.data.version : undefined;
  const revitBuild = basicRes.ok ? basicRes.data.build : undefined;
  const revitMeta: RevitExtractedMetadata = {
    formatVersion: formatYear,
    build: revitBuild,
    appName: basicRes.ok ? basicRes.data.appName : "Autodesk Revit",
    locale: basicRes.ok ? basicRes.data.locale : undefined,
    worksharing,
    centralModelPath,
    projectName: xmlProjectName ?? bfiProjectName,
    projectNumber: xmlProjectNumber,
    buildingName: xmlBuildingName,
    clientName: xmlClientName,
    author: xmlAuthor ?? bfiUsername,
    linkedFiles,
    streamCount: entries.length,
    partitionCount: partitionEntries.length,
    elemTableSizeKb,
    detectedLevels,
    detectedCategories,
  };

  const effFloorCount = Math.max(
    1,
    detectedLevels.length >= 2 ? detectedLevels.length : currentFloorCount
  );
  const fallback = createDefaultCadBimAnalysis(
    typology,
    currentFloorAreaM2,
    effFloorCount,
    currentRoofAreaM2
  );

  const verText = formatYear
    ? `Autodesk Revit ${formatYear} (.rvt, Build ${revitBuild || "-"}, ${sizeMb} MB)`
    : `Autodesk Revit Project (.rvt, ${sizeMb} MB)`;

  const notes: string[] = [
    `Kontainer OLE2/CFBF Revit berhasil dibuka secara streaming: ${entries.length} stream internal, ${partitionEntries.length} partisi database, ElemTable ${elemTableSizeKb} KB.`,
  ];
  if (formatYear) {
    notes.push(
      `Versi Model: Revit ${formatYear} (${basicRes.ok ? basicRes.data.locale || "ENU" : ""}${worksharing ? ` · Worksharing: ${worksharing}` : ""})${revitMeta.projectName ? ` · Proyek: ${revitMeta.projectName}` : ""}.`
    );
  }
  if (previewImageDataUrl) {
    notes.push(`Thumbnail pratinjau model 3D/denah (RevitPreview4.0) berhasil diekstrak langsung dari file .rvt.`);
  }
  if (detectedLevels.length > 0) {
    notes.push(`Level lantai teridentifikasi dari stream database: ${detectedLevels.slice(0, 6).join(", ")}.`);
  }
  if (linkedFiles.length > 0) {
    notes.push(`Tautan file eksternal (TransmissionData): ${linkedFiles.slice(0, 5).join(", ")}.`);
  }
  notes.push(
    `Untuk membaca daftar ruangan + luas (m²) otomatis tiap ruangan ke Modul Pencahayaan & HVAC, Anda juga dapat mengunggah Room Schedule Revit (.csv / .txt / .xlsx) atau Export IFC (.ifc).`
  );

  return {
    extractedRooms: [],
    analysis: {
      ...fallback,
      enabled: true,
      applyGeometryToMass: false,
      sourceFormat: "REVIT_RVT",
      fileName: file.name,
      fileVersionInfo: verText,
      cadUnitScale: "m",
      parseStatus: "PARSED_METADATA",
      summaryNotes: notes,
      previewImageDataUrl,
      revitMetadata: revitMeta,
      metrics: {
        ...fallback.metrics,
        floorCount: effFloorCount,
        buildingHeightM: effFloorCount * 4,
        detectedLayers:
          detectedLevels.length > 0
            ? detectedLevels
            : detectedCategories.length > 0
            ? detectedCategories
            : [`Partisi RVT (${partitionEntries.length})`],
        fixtureCounts,
      },
    },
  };
}

async function parseDwgBinary(
  file: File,
  typology: BuildingTypologyId,
  unitScale: "mm" | "cm" | "m",
  currentFloorAreaM2: number,
  currentFloorCount: number,
  currentRoofAreaM2: number
): Promise<{ analysis: CadBimAnalysisConfig; extractedRooms: ImportedLightingRoom[] }> {
  const headBuf = await file.slice(0, 128).arrayBuffer();
  const headBytes = new Uint8Array(headBuf);
  const ascii = Array.from(headBytes)
    .map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : ""))
    .join("");
  const dwgTag = ascii.slice(0, 6);
  const dwgVerLabel = DWG_VERSION_MAP[dwgTag] ?? "Binary AutoCAD DWG";
  const sizeMb = (file.size / (1024 * 1024)).toFixed(2);

  try {
    const { Dwg_File_Type, LibreDwg } = await import("@mlightcad/libredwg-web");
    const wasmBase = typeof window !== "undefined" ? "/wasm" : "./node_modules/@mlightcad/libredwg-web/wasm";
    const libredwg = await LibreDwg.create(wasmBase);
    const fullBuffer = await file.arrayBuffer();
    const dwgPtr = libredwg.dwg_read_data(fullBuffer, Dwg_File_Type.DWG);

    if (dwgPtr) {
      let db: ReturnType<typeof libredwg.convert> | null = null;
      let previewImageDataUrl: string | undefined;
      try {
        db = libredwg.convert(dwgPtr);
        try {
          const thumb = libredwg.dwg_bmp(dwgPtr);
          if (thumb && thumb.data && thumb.data.length > 32 && thumb.type === 6) {
            previewImageDataUrl = `data:image/png;base64,${uint8ToBase64(thumb.data)}`;
          }
        } catch {
          // optional thumbnail
        }
      } finally {
        libredwg.dwg_free(dwgPtr);
      }

      if (db) {
        const preset = BUILDING_TYPOLOGIES[typology];
        const scaleToMeter2 = unitScale === "mm" ? 1e-6 : unitScale === "cm" ? 1e-4 : 1;
        const layers = new Set<string>(
          (db.tables?.LAYER?.entries ?? []).map((l) => l.name).filter(Boolean)
        );
        const fixtureCounts: CadBimExtractedMetrics["fixtureCounts"] = {
          lights: 0,
          acUnits: 0,
          plumbingFixtures: 0,
          fireDetectors: 0,
          sprinklers: 0,
          cctvCameras: 0,
        };

        interface PolyCandidate {
          layer: string;
          areaM2: number;
          cx: number;
          cy: number;
        }
        interface LabelCandidate {
          text: string;
          x: number;
          y: number;
          layer: string;
        }

        const polys: PolyCandidate[] = [];
        const labels: LabelCandidate[] = [];

        for (const rawEnt of db.entities ?? []) {
          const ent = rawEnt as unknown as Record<string, unknown>;
          const type = String(ent.type ?? "").toUpperCase();
          const layer = String(ent.layer ?? "0");
          if (layer) layers.add(layer);

          if (type === "LWPOLYLINE" || type === "POLYLINE") {
            const verts = (ent.vertices ?? []) as { x?: number; y?: number }[];
            const pts = verts
              .filter((v) => Number.isFinite(v.x) && Number.isFinite(v.y))
              .map((v) => ({ x: Number(v.x), y: Number(v.y) }));
            const flag = Number(ent.flag ?? 0);
            const first = pts[0];
            const last = pts[pts.length - 1];
            const looksClosed =
              Boolean(ent.closed) ||
              (flag & 1) === 1 ||
              (pts.length >= 3 &&
                Math.abs(first.x - last.x) < 1e-2 &&
                Math.abs(first.y - last.y) < 1e-2);
            if (looksClosed && pts.length >= 3) {
              const areaM2 = computePolygonArea(pts) * scaleToMeter2;
              if (areaM2 >= 2 && areaM2 <= 8000) {
                const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
                const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
                polys.push({ layer, areaM2, cx, cy });
              }
            }
          } else if (type === "TEXT" || type === "MTEXT") {
            const rawText = String(ent.text ?? "");
            const clean = rawText
              .replace(/\\P/gi, " ")
              .replace(/\\[A-Za-z][^;]*;|[{}]/g, "")
              .trim();
            const pos = (ent.startPoint ?? ent.insertionPoint ?? {}) as { x?: number; y?: number };
            if (clean.length >= 2 && clean.length <= 50) {
              labels.push({
                text: clean,
                x: Number(pos.x ?? 0),
                y: Number(pos.y ?? 0),
                layer,
              });
            }
          } else if (type === "INSERT") {
            const blockName = String(ent.name ?? ent.blockName ?? "");
            classifyFixtureToken(`${blockName} ${layer}`, fixtureCounts);
          }
        }

        const extractedRooms: ImportedLightingRoom[] = polys.slice(0, 200).map((poly, idx) => {
          let bestLabel = `Ruang DWG #${idx + 1}`;
          let bestDist = Infinity;
          for (const lbl of labels) {
            const dist = Math.hypot(lbl.x - poly.cx, lbl.y - poly.cy);
            if (dist < bestDist) {
              bestDist = dist;
              bestLabel = lbl.text;
            }
          }
          const approxRadius = Math.sqrt(poly.areaM2 / scaleToMeter2) * 1.5;
          const roomName = bestDist <= approxRadius ? bestLabel : `Zona ${poly.layer} #${idx + 1}`;
          const fnId = matchRoomFunctionId(roomName, preset.defaultRoomFunctionId);
          const fnPreset =
            ROOM_LIGHTING_PRESETS.find((r) => r.id === fnId) ?? ROOM_LIGHTING_PRESETS[0];
          return {
            id: `dwg-room-${idx + 1}`,
            massName: "Massa CAD/DWG",
            floorLabel: poly.layer.match(/LT\.?\s*\d+|FL\.?\s*\d+|L\d+/i)?.[0] ?? "Lt. 1",
            roomName,
            roomFunctionId: fnPreset.id,
            areaM2: Number(poly.areaM2.toFixed(2)),
            ceilingHeightM: 2.8,
            targetLux: fnPreset.targetLux,
            maxLpdLimit: fnPreset.maxLpd,
            quantity: 1,
          };
        });

        const dwgFloorSet = new Set(extractedRooms.map((r) => r.floorLabel));
        const dwgFloorCount = Math.max(1, dwgFloorSet.size > 1 ? dwgFloorSet.size : currentFloorCount);
        const totalAreaM2 =
          extractedRooms.length > 0
            ? Number(extractedRooms.reduce((s, r) => s + r.areaM2, 0).toFixed(1))
            : currentFloorAreaM2;

        return {
          extractedRooms,
          analysis: {
            enabled: true,
            applyGeometryToMass: extractedRooms.length > 0,
            sourceFormat: "DWG",
            fileName: file.name,
            fileVersionInfo: `${dwgVerLabel} (${sizeMb} MB · WASM LibreDWG)`,
            cadUnitScale: unitScale,
            parseStatus: extractedRooms.length > 0 ? "PARSED_GEOMETRY" : "PARSED_METADATA",
            previewImageDataUrl,
            summaryNotes: [
              `File biner DWG didekode langsung via LibreDWG WASM: ${(db.entities ?? []).length} entitas, ${layers.size} layer, ${polys.length} poligon ruangan tertutup, ${labels.length} teks.`,
              extractedRooms.length === 0
                ? `Belum ditemukan LWPOLYLINE tertutup pada skala "${unitScale}". Coba ubah Unit CAD (mm/cm/m) bila poligon denah memakai skala berbeda.`
                : `${extractedRooms.length} ruangan berhasil dipasangkan ke label teks dan disinkronkan ke Modul Pencahayaan & HVAC.`,
            ],
            metrics: {
              totalAreaM2,
              roofAreaM2: Math.max(20, Math.round(totalAreaM2 / dwgFloorCount)),
              floorCount: dwgFloorCount,
              ceilingHeightM: 2.8,
              buildingHeightM: currentFloorCount * 4,
              windowWallRatioPct: 25,
              maxFeederLengthM: Math.max(25, Math.round(Math.sqrt(Math.max(20, totalAreaM2)) * 1.4)),
              detectedRoomCount: extractedRooms.length,
              detectedLayers: Array.from(layers).slice(0, 14),
              fixtureCounts,
            },
          },
        };
      }
    }
  } catch {
    // Graceful fallback if LibreDWG fails on newer/protected DWG binary variants
  }

  const fallback = createDefaultCadBimAnalysis(
    typology,
    currentFloorAreaM2,
    currentFloorCount,
    currentRoofAreaM2
  );

  return {
    extractedRooms: [],
    analysis: {
      ...fallback,
      enabled: true,
      applyGeometryToMass: false,
      sourceFormat: "DWG",
      fileName: file.name,
      fileVersionInfo: `${dwgVerLabel} (${sizeMb} MB)`,
      cadUnitScale: unitScale,
      parseStatus: "HEADER_MANUAL_VERIFY",
      summaryNotes: [
        `Header file DWG teridentifikasi (${dwgVerLabel}, ${sizeMb} MB).`,
        `Beberapa varian biner DWG berenkripsi/proxy memerlukan verifikasi manual pada dimensi di bawah atau konversi DXF ASCII.`,
      ],
    },
  };
}

function parseDxfText(
  text: string,
  fileName: string,
  typology: BuildingTypologyId,
  unitScale: "mm" | "cm" | "m"
): { analysis: CadBimAnalysisConfig; extractedRooms: ImportedLightingRoom[] } {
  const preset = BUILDING_TYPOLOGIES[typology];
  const scaleToMeter2 = unitScale === "mm" ? 1e-6 : unitScale === "cm" ? 1e-4 : 1;

  const lines = text.split(/\r?\n/);
  const layers = new Set<string>();
  const fixtureCounts: CadBimExtractedMetrics["fixtureCounts"] = {
    lights: 0,
    acUnits: 0,
    plumbingFixtures: 0,
    fireDetectors: 0,
    sprinklers: 0,
    cctvCameras: 0,
  };

  interface PolyCandidate {
    layer: string;
    areaM2: number;
    cx: number;
    cy: number;
  }
  interface LabelCandidate {
    text: string;
    x: number;
    y: number;
    layer: string;
  }

  const polys: PolyCandidate[] = [];
  const labels: LabelCandidate[] = [];

  let currentEntity = "";
  let currentLayer = "0";
  let currentPoints: { x: number; y: number }[] = [];
  let pendingX: number | null = null;
  let currentLabel = "";
  let labelX = 0;
  let labelY = 0;
  let currentBlockName = "";
  let isClosed = false;

  const flushEntity = () => {
    if ((currentEntity === "LWPOLYLINE" || currentEntity === "POLYLINE") && currentPoints.length >= 3) {
      const first = currentPoints[0];
      const last = currentPoints[currentPoints.length - 1];
      const looksClosed =
        isClosed ||
        (Math.abs(first.x - last.x) < 1e-2 && Math.abs(first.y - last.y) < 1e-2);
      if (looksClosed) {
        const areaM2 = computePolygonArea(currentPoints) * scaleToMeter2;
        if (areaM2 >= 2 && areaM2 <= 8000) {
          const cx = currentPoints.reduce((s, p) => s + p.x, 0) / currentPoints.length;
          const cy = currentPoints.reduce((s, p) => s + p.y, 0) / currentPoints.length;
          polys.push({ layer: currentLayer, areaM2, cx, cy });
        }
      }
    } else if ((currentEntity === "TEXT" || currentEntity === "MTEXT") && currentLabel.trim()) {
      const clean = currentLabel
        .replace(/\\P/gi, " ")
        .replace(/\\[A-Za-z][^;]*;|[{}]/g, "")
        .trim();
      if (clean.length >= 2 && clean.length <= 50) {
        labels.push({ text: clean, x: labelX, y: labelY, layer: currentLayer });
      }
    } else if (currentEntity === "INSERT" && currentBlockName) {
      classifyFixtureToken(`${currentBlockName} ${currentLayer}`, fixtureCounts);
    }

    currentEntity = "";
    currentLayer = "0";
    currentPoints = [];
    pendingX = null;
    currentLabel = "";
    labelX = 0;
    labelY = 0;
    currentBlockName = "";
    isClosed = false;
  };

  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = lines[i].trim();
    const val = lines[i + 1].trim();
    if (code === "0") {
      const upperVal = val.toUpperCase();
      if (upperVal === "VERTEX" && currentEntity === "POLYLINE") {
        continue;
      }
      if (upperVal === "SEQEND" && currentEntity === "POLYLINE") {
        flushEntity();
        continue;
      }
      flushEntity();
      currentEntity = upperVal;
      continue;
    }
    if (!currentEntity) continue;
    if (code === "8" && val) {
      currentLayer = val;
      if (layers.size < 40) layers.add(val);
    }
    if (currentEntity === "LWPOLYLINE" || currentEntity === "POLYLINE") {
      if (code === "70") {
        isClosed = (Number(val) & 1) === 1;
      } else if (code === "10") {
        pendingX = Number(val);
      } else if (code === "20" && pendingX !== null && Number.isFinite(pendingX)) {
        const y = Number(val);
        if (Number.isFinite(y)) currentPoints.push({ x: pendingX, y });
        pendingX = null;
      }
    } else if (currentEntity === "TEXT" || currentEntity === "MTEXT") {
      if (code === "1" || code === "3") currentLabel += val;
      if (code === "10") labelX = Number(val) || 0;
      if (code === "20") labelY = Number(val) || 0;
    } else if (currentEntity === "INSERT") {
      if (code === "2") currentBlockName = val;
    }
  }
  flushEntity();

  const extractedRooms: ImportedLightingRoom[] = polys.slice(0, 200).map((poly, idx) => {
    let bestLabel = `Ruang CAD #${idx + 1}`;
    let bestDist = Infinity;
    for (const lbl of labels) {
      const dist = Math.hypot(lbl.x - poly.cx, lbl.y - poly.cy);
      if (dist < bestDist) {
        bestDist = dist;
        bestLabel = lbl.text;
      }
    }
    const approxRadius = Math.sqrt(poly.areaM2 / scaleToMeter2) * 1.5;
    const roomName = bestDist <= approxRadius ? bestLabel : `Zona ${poly.layer} #${idx + 1}`;
    const fnId = matchRoomFunctionId(roomName, preset.defaultRoomFunctionId);
    const fnPreset =
      ROOM_LIGHTING_PRESETS.find((r) => r.id === fnId) ?? ROOM_LIGHTING_PRESETS[0];
    return {
      id: `cad-room-${idx + 1}`,
      massName: "Massa CAD/DXF",
      floorLabel: poly.layer.match(/LT\.?\s*\d+|FL\.?\s*\d+|L\d+/i)?.[0] ?? "Lt. 1",
      roomName,
      roomFunctionId: fnPreset.id,
      areaM2: Number(poly.areaM2.toFixed(2)),
      ceilingHeightM: 2.8,
      targetLux: fnPreset.targetLux,
      maxLpdLimit: fnPreset.maxLpd,
      quantity: 1,
    };
  });

  const dxfFloorSet = new Set(extractedRooms.map((r) => r.floorLabel));
  const dxfFloorCount = Math.max(1, dxfFloorSet.size > 1 ? dxfFloorSet.size : preset.defaultFloorCount);
  const totalAreaM2 =
    extractedRooms.length > 0
      ? Number(extractedRooms.reduce((s, r) => s + r.areaM2, 0).toFixed(1))
      : preset.defaultAreaPerFloorM2 * preset.defaultFloorCount;

  const notes: string[] = [
    `File DXF terbaca: ${polys.length} poligon ruangan tertutup, ${labels.length} label teks, ${layers.size} layer.`,
  ];
  if (extractedRooms.length === 0) {
    notes.push(
      `Belum ditemukan LWPOLYLINE/POLYLINE tertutup pada skala "${unitScale}". Ubah skala unit (mm/cm/m) atau isi ringkasan luas CAD manual di bawah.`
    );
  }

  return {
    extractedRooms,
    analysis: {
      enabled: true,
      applyGeometryToMass: extractedRooms.length > 0,
      sourceFormat: "DXF",
      fileName,
      fileVersionInfo: "AutoCAD ASCII DXF",
      cadUnitScale: unitScale,
      parseStatus: extractedRooms.length > 0 ? "PARSED_GEOMETRY" : "HEADER_MANUAL_VERIFY",
      summaryNotes: notes,
      metrics: {
        totalAreaM2,
        roofAreaM2: Math.max(20, Math.round(totalAreaM2 / dxfFloorCount)),
        floorCount: dxfFloorCount,
        ceilingHeightM: 2.8,
        buildingHeightM: preset.defaultFloorCount * 4,
        windowWallRatioPct: 25,
        maxFeederLengthM: Math.max(25, Math.round(Math.sqrt(totalAreaM2) * 1.4)),
        detectedRoomCount: extractedRooms.length,
        detectedLayers: Array.from(layers).slice(0, 12),
        fixtureCounts,
      },
    },
  };
}

function parseIfcText(
  text: string,
  fileName: string,
  typology: BuildingTypologyId
): { analysis: CadBimAnalysisConfig; extractedRooms: ImportedLightingRoom[] } {
  const preset = BUILDING_TYPOLOGIES[typology];

  // Build entity lookup tables by IFC #ID for accurate space -> quantity & storey mapping
  const storeys = new Map<string, { name: string; elev: number }>();
  for (const m of text.matchAll(
    /#(\d+)\s*=\s*IFCBUILDINGSTOREY\s*\([^,]*,[^,]*,\s*'([^']*)'[^)]*,\s*([-+]?\d*\.?\d+)/gi
  )) {
    storeys.set(m[1], { name: m[2] || `Lantai`, elev: Number(m[3]) || 0 });
  }

  const quantityAreas = new Map<string, { kind: string; val: number }>();
  for (const m of text.matchAll(
    /#(\d+)\s*=\s*IFCQUANTITYAREA\s*\(\s*'([^']*)'\s*,[^,]*,[^,]*,\s*(\d+\.?\d*)/gi
  )) {
    const val = Number(m[3]);
    if (Number.isFinite(val) && val > 0) {
      quantityAreas.set(m[1], { kind: m[2], val });
    }
  }

  const elementQtyToArea = new Map<string, number>();
  for (const m of text.matchAll(
    /#(\d+)\s*=\s*IFCELEMENTQUANTITY\s*\([^)]*\(([^)]+)\)\s*\)/gi
  )) {
    const refs = Array.from(m[2].matchAll(/#(\d+)/g)).map((r) => r[1]);
    let chosenArea: number | undefined;
    for (const refId of refs) {
      const qa = quantityAreas.get(refId);
      if (!qa) continue;
      if (qa.kind.toLowerCase().includes("net")) {
        chosenArea = qa.val;
        break;
      }
      if (qa.kind.toLowerCase().includes("area") && chosenArea === undefined) {
        chosenArea = qa.val;
      }
    }
    if (chosenArea !== undefined) {
      elementQtyToArea.set(m[1], chosenArea);
    }
  }

  const spaceAreaById = new Map<string, number>();
  for (const m of text.matchAll(
    /IFCRELDEFINESBYPROPERTIES\s*\([^)]*\(([^)]+)\)\s*,\s*#(\d+)\s*\)/gi
  )) {
    const areaVal = elementQtyToArea.get(m[2]);
    if (areaVal === undefined) continue;
    for (const spaceRef of m[1].matchAll(/#(\d+)/g)) {
      if (!spaceAreaById.has(spaceRef[1])) {
        spaceAreaById.set(spaceRef[1], areaVal);
      }
    }
  }

  const spaceFloorById = new Map<string, string>();
  for (const m of text.matchAll(
    /IFCRELAGGREGATES\s*\([^,]*,[^,]*,[^,]*,[^,]*,\s*#(\d+)\s*,\s*\(([^)]+)\)\s*\)/gi
  )) {
    const storey = storeys.get(m[1]);
    if (!storey) continue;
    for (const childRef of m[2].matchAll(/#(\d+)/g)) {
      spaceFloorById.set(childRef[1], storey.name);
    }
  }

  const spaceMatches = Array.from(
    text.matchAll(/#(\d+)\s*=\s*IFCSPACE\s*\([^,]*,[^,]*,\s*'([^']*)'[^;]*;/gi)
  );
  const fallbackAreas = Array.from(quantityAreas.values()).map((q) => q.val);
  const storeyList = Array.from(storeys.values());

  const lights = (text.match(/IFCLIGHTFIXTURE\b/gi) ?? []).length;
  const acUnits = (text.match(/IFCAIRTERMINAL\b|IFCUNITARYEQUIPMENT\b/gi) ?? []).length;
  const plumbingFixtures = (text.match(/IFCSANITARYTERMINAL\b/gi) ?? []).length;
  const fireDetectors = (text.match(/IFCALARM\b|IFCSENSOR\b/gi) ?? []).length;
  const sprinklers = (text.match(/IFCFIRESUPPRESSIONTERMINAL\b/gi) ?? []).length;
  const windows = (text.match(/IFCWINDOW\b/gi) ?? []).length;

  const floorCount = Math.max(1, storeyList.length || preset.defaultFloorCount);
  const elevations = storeyList.map((s) => s.elev).filter((n) => Number.isFinite(n));
  const maxElev = elevations.length > 0 ? Math.max(...elevations) : 0;
  const minElev = elevations.length > 0 ? Math.min(...elevations) : 0;
  const buildingHeightM =
    maxElev - minElev > 2 ? Number((maxElev - minElev + 3.5).toFixed(1)) : floorCount * 4;

  const extractedRooms: ImportedLightingRoom[] = spaceMatches.slice(0, 300).map((m, idx) => {
    const spaceId = m[1];
    const rawName = (m[2] || `Space IFC #${idx + 1}`).trim();
    const mappedArea = spaceAreaById.get(spaceId) ?? fallbackAreas[idx] ?? 24;
    const areaM2 =
      Number.isFinite(mappedArea) && mappedArea > 1 && mappedArea < 8000 ? mappedArea : 24;
    const fnId = matchRoomFunctionId(rawName, preset.defaultRoomFunctionId);
    const fnPreset =
      ROOM_LIGHTING_PRESETS.find((r) => r.id === fnId) ?? ROOM_LIGHTING_PRESETS[0];
    return {
      id: `ifc-room-${idx + 1}`,
      massName: "Model BIM / Revit",
      floorLabel:
        spaceFloorById.get(spaceId) ??
        storeyList[idx % Math.max(1, storeyList.length)]?.name ??
        "Lt. 1",
      roomName: rawName,
      roomFunctionId: fnPreset.id,
      areaM2: Number(areaM2.toFixed(2)),
      ceilingHeightM: 2.8,
      targetLux: fnPreset.targetLux,
      maxLpdLimit: fnPreset.maxLpd,
      quantity: 1,
    };
  });

  const totalAreaM2 =
    extractedRooms.length > 0
      ? Number(extractedRooms.reduce((s, r) => s + r.areaM2, 0).toFixed(1))
      : preset.defaultAreaPerFloorM2 * floorCount;

  const wwr = Math.min(60, Math.max(15, windows > 0 ? Math.round(15 + Math.min(40, windows * 0.8)) : 25));

  return {
    extractedRooms,
    analysis: {
      enabled: true,
      applyGeometryToMass: extractedRooms.length > 0,
      sourceFormat: "REVIT_IFC",
      fileName,
      fileVersionInfo: "OpenBIM IFC (Revit / ArchiCAD Export)",
      cadUnitScale: "m",
      parseStatus: extractedRooms.length > 0 || storeyList.length > 0 ? "PARSED_GEOMETRY" : "HEADER_MANUAL_VERIFY",
      summaryNotes: [
        `File IFC terbaca: ${storeyList.length} level lantai, ${extractedRooms.length} IFCSPACE ruangan (${spaceAreaById.size} terhubung langsung ke IFCQUANTITYAREA), ${windows} jendela.`,
        `Elemen MEP terdeteksi: ${lights} luminer, ${acUnits} terminal AC, ${plumbingFixtures} sanitair, ${sprinklers} sprinkler.`,
      ],
      metrics: {
        totalAreaM2,
        roofAreaM2: Math.max(20, Math.round(totalAreaM2 / floorCount)),
        floorCount,
        ceilingHeightM: 2.8,
        buildingHeightM,
        windowWallRatioPct: wwr,
        maxFeederLengthM: Math.max(25, Math.round(buildingHeightM + Math.sqrt(totalAreaM2 / floorCount) * 1.4)),
        detectedRoomCount: extractedRooms.length,
        detectedLayers: storeyList.map((s) => s.name).filter(Boolean).slice(0, 12),
        fixtureCounts: {
          lights,
          acUnits,
          plumbingFixtures,
          fireDetectors,
          sprinklers,
          cctvCameras: 0,
        },
      },
    },
  };
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function parseRevitNumber(raw: string): number {
  const cleaned = raw.replace(/m²|m2|mm|cm|m\b|\s+/gi, "").replace(",", ".");
  const val = Number(cleaned);
  return Number.isFinite(val) ? val : NaN;
}

function parseRevitScheduleCsv(
  text: string,
  fileName: string,
  typology: BuildingTypologyId
): { analysis: CadBimAnalysisConfig; extractedRooms: ImportedLightingRoom[] } {
  const preset = BUILDING_TYPOLOGIES[typology];
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error("File CSV/TXT Revit Schedule kosong atau hanya berisi header.");
  }

  // Detect delimiter (tab, semicolon, or comma)
  const sample = lines.slice(0, 5).join("\n");
  const delimiter =
    (sample.match(/\t/g)?.length ?? 0) >= 2
      ? "\t"
      : (sample.match(/;/g)?.length ?? 0) >= (sample.match(/,/g)?.length ?? 0)
      ? ";"
      : ",";

  // Locate header row containing room & area labels
  let headerIdx = 0;
  let headers: string[] = [];
  let colName = -1;
  let colArea = -1;
  let colLevel = -1;
  let colNumber = -1;
  let colHeight = -1;

  for (let i = 0; i < Math.min(8, lines.length); i++) {
    const cols = splitDelimitedLine(lines[i], delimiter);
    const lowerCols = cols.map((c) => c.toLowerCase());
    const idxName = lowerCols.findIndex((c) =>
      c.includes("name") || c.includes("nama ruang") || c.includes("ruangan") || c === "room"
    );
    const idxArea = lowerCols.findIndex((c) =>
      c.includes("area") || c.includes("luas")
    );
    if (idxName !== -1 && idxArea !== -1) {
      headerIdx = i;
      headers = cols;
      colName = idxName;
      colArea = idxArea;
      colLevel = lowerCols.findIndex(
        (c) => c.includes("level") || c.includes("lantai") || c.includes("floor")
      );
      colNumber = lowerCols.findIndex(
        (c) => c.includes("number") || c.includes("nomor") || c === "no"
      );
      colHeight = lowerCols.findIndex(
        (c) => c.includes("height") || c.includes("tinggi") || c.includes("plafon")
      );
      break;
    }
  }

  if (colName === -1 || colArea === -1) {
    throw new Error(
      "Kolom 'Name / Nama Ruang' dan 'Area / Luas' belum ditemukan pada file CSV/TXT."
    );
  }

  const floorSet = new Set<string>();
  const extractedRooms: ImportedLightingRoom[] = [];
  for (let i = headerIdx + 1; i < lines.length; i++) {
    const cols = splitDelimitedLine(lines[i], delimiter);
    const roomName = (cols[colName] || "").trim();
    const areaRaw = parseRevitNumber(cols[colArea] || "");
    if (!roomName || !Number.isFinite(areaRaw) || areaRaw <= 0) continue;
    if (/^(total|grand\s*total|jumlah)$/i.test(roomName)) continue;

    const floorLabel = (colLevel >= 0 ? cols[colLevel] : "")?.trim() || "Lt. 1";
    floorSet.add(floorLabel);
    const heightRaw = colHeight >= 0 ? parseRevitNumber(cols[colHeight] || "") : NaN;
    const ceilingHeightM =
      Number.isFinite(heightRaw) && heightRaw >= 2 && heightRaw <= 15
        ? heightRaw
        : 2.8;

    const fnId = matchRoomFunctionId(roomName, preset.defaultRoomFunctionId);
    const fnPreset =
      ROOM_LIGHTING_PRESETS.find((r) => r.id === fnId) ?? ROOM_LIGHTING_PRESETS[0];

    extractedRooms.push({
      id: `rvt-csv-${extractedRooms.length + 1}`,
      roomNumber: colNumber >= 0 ? cols[colNumber] : undefined,
      massName: "Revit Room Schedule",
      floorLabel,
      roomName,
      roomFunctionId: fnPreset.id,
      areaM2: Number(areaRaw.toFixed(2)),
      ceilingHeightM,
      targetLux: fnPreset.targetLux,
      maxLpdLimit: fnPreset.maxLpd,
      quantity: 1,
    });
  }

  if (extractedRooms.length === 0) {
    throw new Error("Tidak ada baris ruangan valid yang terbaca dari Revit Room Schedule.");
  }

  const totalAreaM2 = Number(extractedRooms.reduce((s, r) => s + r.areaM2, 0).toFixed(1));
  const floorCount = Math.max(1, floorSet.size || preset.defaultFloorCount);

  return {
    extractedRooms,
    analysis: {
      enabled: true,
      applyGeometryToMass: true,
      sourceFormat: "REVIT_CSV",
      fileName,
      fileVersionInfo: `Revit Room Schedule (${headers.length} kolom)`,
      cadUnitScale: "m",
      parseStatus: "PARSED_GEOMETRY",
      summaryNotes: [
        `Revit Room Schedule terbaca otomatis: ${extractedRooms.length} ruangan pada ${floorCount} lantai, total luas ${totalAreaM2} m².`,
        `Seluruh data ruang otomatis terhubung ke perhitungan pencahayaan (SNI 6197:2020) & HVAC (SNI 6390:2020).`,
      ],
      metrics: {
        totalAreaM2,
        roofAreaM2: Math.max(20, Math.round(totalAreaM2 / floorCount)),
        floorCount,
        ceilingHeightM: 2.8,
        buildingHeightM: floorCount * 4,
        windowWallRatioPct: 25,
        maxFeederLengthM: Math.max(25, Math.round(Math.sqrt(totalAreaM2 / floorCount) * 1.4 + floorCount * 4)),
        detectedRoomCount: extractedRooms.length,
        detectedLayers: Array.from(floorSet).slice(0, 14),
        fixtureCounts: {
          lights: 0,
          acUnits: 0,
          plumbingFixtures: 0,
          fireDetectors: 0,
          sprinklers: 0,
          cctvCameras: 0,
        },
      },
    },
  };
}

export async function parseCadBimFile(
  file: File,
  typology: BuildingTypologyId,
  unitScale: "mm" | "cm" | "m",
  currentFloorAreaM2: number,
  currentFloorCount: number,
  currentRoofAreaM2: number
): Promise<{ analysis: CadBimAnalysisConfig; extractedRooms: ImportedLightingRoom[] }> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith(".dxf")) {
    const text = await file.text();
    return parseDxfText(text, file.name, typology, unitScale);
  }

  if (lower.endsWith(".ifc")) {
    const text = await file.text();
    return parseIfcText(text, file.name, typology);
  }

  if (lower.endsWith(".csv") || lower.endsWith(".txt") || lower.endsWith(".tsv")) {
    const buf = await file.arrayBuffer();
    const text = decodeSmartText(new Uint8Array(buf));
    return parseRevitScheduleCsv(text, file.name, typology);
  }

  if (lower.endsWith(".rvt")) {
    return parseRvtFile(file, typology, currentFloorAreaM2, currentFloorCount, currentRoofAreaM2);
  }

  if (lower.endsWith(".dwg")) {
    return parseDwgBinary(
      file,
      typology,
      unitScale,
      currentFloorAreaM2,
      currentFloorCount,
      currentRoofAreaM2
    );
  }

  throw new Error(
    "Format file belum didukung. Unggah file AutoCAD (.dwg / .dxf), Revit (.rvt / .ifc), atau Revit Room Schedule (.csv / .txt)."
  );
}
