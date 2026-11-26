import { BUILDING_TYPOLOGIES, ROOM_LIGHTING_PRESETS } from "./presets";
import type {
  BuildingTypologyId,
  CadBimAnalysisConfig,
  CadBimExtractedMetrics,
  ImportedLightingRoom,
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
  const fCount = floorCount ?? preset.defaultFloorCount;
  const fArea = (floorAreaM2 ?? preset.defaultAreaPerFloorM2) * fCount;
  const rArea = roofAreaM2 ?? preset.defaultRoofAreaM2;

  return {
    enabled: false,
    applyGeometryToMass: false,
    sourceFormat: "NONE",
    cadUnitScale: "mm",
    parseStatus: "IDLE",
    summaryNotes: [],
    metrics: {
      totalAreaM2: fArea,
      roofAreaM2: rArea,
      floorCount: fCount,
      ceilingHeightM: 3.2,
      buildingHeightM: fCount * 4,
      windowWallRatioPct: 25,
      maxFeederLengthM: Math.max(25, Math.round(Math.sqrt(fArea / Math.max(1, fCount)) * 1.4 + fCount * 4)),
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
  if (text.includes("lobby") || text.includes("resepsionis") || text.includes("lobi")) return "lobby";
  if (text.includes("meeting") || text.includes("rapat") || text.includes("sidang")) return "ruang_rapat";
  if (text.includes("server") || text.includes("panel") || text.includes("it")) return "ruang_panel";
  if (text.includes("toilet") || text.includes("wc") || text.includes("km")) return "toilet";
  if (text.includes("koridor") || text.includes("hall") || text.includes("selasar") || text.includes("tangga"))
    return "koridor";
  if (text.includes("gudang") || text.includes("arsip") || text.includes("khasanah")) return "gudang";
  if (text.includes("musholla") || text.includes("ibadah")) return "lobby";
  if (text.includes("icu") || text.includes("igd") || text.includes("operasi")) return "ruang_operasi";
  if (text.includes("rawat")) return "kamar_rawat";
  if (text.includes("kelas") || text.includes("kuliah")) return "ruang_kelas";
  if (text.includes("parkir") || text.includes("basement")) return "parkir";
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
) {
  const u = token.toUpperCase();
  if (
    u.includes("LAMP") ||
    u.includes("LIGHT") ||
    u.includes("DOWNLIGHT") ||
    u.includes("LUMIN") ||
    u.includes("TL_") ||
    u.includes("TL-")
  ) {
    counts.lights += 1;
  } else if (
    u.includes("AC_") ||
    u.includes("AC-") ||
    u.includes("FCU") ||
    u.includes("AHU") ||
    u.includes("CASSETTE") ||
    u.includes("SPLIT") ||
    u.includes("VRV") ||
    u.includes("VRF") ||
    u.includes("AIRTERMINAL")
  ) {
    counts.acUnits += 1;
  } else if (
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
  } else if (
    u.includes("SMOKE") ||
    u.includes("HEAT") ||
    u.includes("DETECTOR") ||
    u.includes("FA_") ||
    u.includes("ALARM")
  ) {
    counts.fireDetectors += 1;
  } else if (u.includes("SPRINKLER") || u.includes("FIRESUPPRESSION")) {
    counts.sprinklers += 1;
  } else if (u.includes("CCTV") || u.includes("CAM")) {
    counts.cctvCameras += 1;
  }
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
    if (currentEntity === "LWPOLYLINE" && currentPoints.length >= 3) {
      const first = currentPoints[0];
      const last = currentPoints[currentPoints.length - 1];
      const looksClosed =
        isClosed ||
        (Math.abs(first.x - last.x) < 1e-3 && Math.abs(first.y - last.y) < 1e-3);
      if (looksClosed) {
        const areaM2 = computePolygonArea(currentPoints) * scaleToMeter2;
        if (areaM2 >= 2 && areaM2 <= 5000) {
          const cx = currentPoints.reduce((s, p) => s + p.x, 0) / currentPoints.length;
          const cy = currentPoints.reduce((s, p) => s + p.y, 0) / currentPoints.length;
          polys.push({ layer: currentLayer, areaM2, cx, cy });
        }
      }
    } else if ((currentEntity === "TEXT" || currentEntity === "MTEXT") && currentLabel.trim()) {
      const clean = currentLabel.replace(/\\[A-Za-z][^;]*;|[{}]/g, "").trim();
      if (clean.length >= 2 && clean.length <= 45) {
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
      flushEntity();
      currentEntity = val.toUpperCase();
      continue;
    }
    if (!currentEntity) continue;
    if (code === "8" && val) {
      currentLayer = val;
      if (layers.size < 40) layers.add(val);
    }
    if (currentEntity === "LWPOLYLINE") {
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
      if (code === "1") currentLabel += val;
      if (code === "10") labelX = Number(val) || 0;
      if (code === "20") labelY = Number(val) || 0;
    } else if (currentEntity === "INSERT") {
      if (code === "2") currentBlockName = val;
    }
  }
  flushEntity();

  // Extract unique closed room polygons paired with nearest text label
  const extractedRooms: ImportedLightingRoom[] = polys.slice(0, 150).map((poly, idx) => {
    let bestLabel = `Ruang CAD #${idx + 1}`;
    let bestDist = Infinity;
    for (const lbl of labels) {
      const dist = Math.hypot(lbl.x - poly.cx, lbl.y - poly.cy);
      if (dist < bestDist) {
        bestDist = dist;
        bestLabel = lbl.text;
      }
    }
    // Use label only if reasonably close relative to polygon radius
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
      ceilingHeightM: 3.2,
      targetLux: fnPreset.targetLux,
      maxLpdLimit: fnPreset.maxLpd,
      quantity: 1,
    };
  });

  const totalAreaM2 =
    extractedRooms.length > 0
      ? Number(extractedRooms.reduce((s, r) => s + r.areaM2, 0).toFixed(1))
      : preset.defaultAreaPerFloorM2 * preset.defaultFloorCount;

  const notes: string[] = [
    `File DXF terbaca: ${polys.length} poligon ruangan tertutup, ${labels.length} label teks, ${layers.size} layer.`,
  ];
  if (extractedRooms.length === 0) {
    notes.push(
      `Belum ditemukan LWPOLYLINE tertutup pada skala "${unitScale}". Ubah skala unit (mm/cm/m) atau isi ringkasan luas CAD manual di bawah.`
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
        roofAreaM2: Math.max(20, Math.round(totalAreaM2 / Math.max(1, preset.defaultFloorCount))),
        floorCount: preset.defaultFloorCount,
        ceilingHeightM: 3.2,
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
  const storeyMatches = Array.from(
    text.matchAll(/IFCBUILDINGSTOREY\s*\([^,]*,[^,]*,\s*'([^']*)'[^)]*,\s*([-+]?\d*\.?\d+)/gi)
  );
  const spaceMatches = Array.from(
    text.matchAll(/IFCSPACE\s*\([^,]*,[^,]*,\s*'([^']*)'[^;]*;/gi)
  );
  const areaQuantMatches = Array.from(
    text.matchAll(/IFCQUANTITYAREA\s*\(\s*'[^']*(?:FloorArea|Area)[^']*'\s*,[^,]*,[^,]*,\s*(\d+\.?\d*)/gi)
  );

  const lights = (text.match(/IFCLIGHTFIXTURE\b/gi) ?? []).length;
  const acUnits = (text.match(/IFCAIRTERMINAL\b|IFCUNITARYEQUIPMENT\b/gi) ?? []).length;
  const plumbingFixtures = (text.match(/IFCSANITARYTERMINAL\b/gi) ?? []).length;
  const fireDetectors = (text.match(/IFCALARM\b|IFCSENSOR\b/gi) ?? []).length;
  const sprinklers = (text.match(/IFCFIRESUPPRESSIONTERMINAL\b/gi) ?? []).length;
  const windows = (text.match(/IFCWINDOW\b/gi) ?? []).length;

  const floorCount = Math.max(1, storeyMatches.length || preset.defaultFloorCount);
  const elevations = storeyMatches
    .map((m) => Number(m[2]))
    .filter((n) => Number.isFinite(n));
  const maxElev = elevations.length > 0 ? Math.max(...elevations) : 0;
  const minElev = elevations.length > 0 ? Math.min(...elevations) : 0;
  const buildingHeightM =
    maxElev - minElev > 2 ? Number((maxElev - minElev + 3.5).toFixed(1)) : floorCount * 4;

  const extractedRooms: ImportedLightingRoom[] = spaceMatches.slice(0, 150).map((m, idx) => {
    const rawName = (m[1] || `Space IFC #${idx + 1}`).trim();
    const areaVal = areaQuantMatches[idx] ? Number(areaQuantMatches[idx][1]) : 24;
    const areaM2 = Number.isFinite(areaVal) && areaVal > 1 && areaVal < 5000 ? areaVal : 24;
    const fnId = matchRoomFunctionId(rawName, preset.defaultRoomFunctionId);
    const fnPreset =
      ROOM_LIGHTING_PRESETS.find((r) => r.id === fnId) ?? ROOM_LIGHTING_PRESETS[0];
    return {
      id: `ifc-room-${idx + 1}`,
      massName: "Model BIM / Revit",
      floorLabel: storeyMatches[idx % Math.max(1, storeyMatches.length)]?.[1] || "Lt. 1",
      roomName: rawName,
      roomFunctionId: fnPreset.id,
      areaM2: Number(areaM2.toFixed(2)),
      ceilingHeightM: 3.2,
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
      fileVersionInfo: "BIM IFC (Revit Export)",
      cadUnitScale: "m",
      parseStatus: extractedRooms.length > 0 || storeyMatches.length > 0 ? "PARSED_GEOMETRY" : "HEADER_MANUAL_VERIFY",
      summaryNotes: [
        `File IFC terbaca: ${storeyMatches.length} level lantai, ${extractedRooms.length} IFCSPACE ruangan, ${windows} bukaan jendela.`,
        `Elemen MEP terdeteksi: ${lights} luminer, ${acUnits} terminal AC, ${plumbingFixtures} sanitair, ${sprinklers} sprinkler.`,
      ],
      metrics: {
        totalAreaM2,
        roofAreaM2: Math.max(20, Math.round(totalAreaM2 / floorCount)),
        floorCount,
        ceilingHeightM: 3.2,
        buildingHeightM,
        windowWallRatioPct: wwr,
        maxFeederLengthM: Math.max(25, Math.round(buildingHeightM + Math.sqrt(totalAreaM2 / floorCount) * 1.4)),
        detectedRoomCount: extractedRooms.length,
        detectedLayers: storeyMatches.map((s) => s[1]).filter(Boolean).slice(0, 10),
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

  if (lower.endsWith(".dwg") || lower.endsWith(".rvt")) {
    const headBuf = await file.slice(0, 128).arrayBuffer();
    const bytes = new Uint8Array(headBuf);
    const ascii = Array.from(bytes)
      .map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : ""))
      .join("");
    const dwgTag = ascii.slice(0, 6);
    const isDwg = lower.endsWith(".dwg");
    const dwgVerLabel = DWG_VERSION_MAP[dwgTag] ?? (isDwg ? "Binary AutoCAD DWG" : "Autodesk Revit Project (.rvt)");
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);

    const fallback = createDefaultCadBimAnalysis(
      typology,
      currentFloorAreaM2 / Math.max(1, currentFloorCount),
      currentFloorCount,
      currentRoofAreaM2
    );

    return {
      extractedRooms: [],
      analysis: {
        ...fallback,
        enabled: true,
        applyGeometryToMass: false,
        sourceFormat: isDwg ? "DWG" : "REVIT_RVT",
        fileName: file.name,
        fileVersionInfo: `${dwgVerLabel} (${sizeMb} MB)`,
        cadUnitScale: unitScale,
        parseStatus: "HEADER_MANUAL_VERIFY",
        summaryNotes: [
          `File biner ${isDwg ? "DWG" : "Revit RVT"} teridentifikasi (${dwgVerLabel}, ${sizeMb} MB).`,
          `Catatan: Browser tidak dapat mendekode biner terkompresi ${isDwg ? ".dwg" : ".rvt"} secara penuh tanpa AutoCAD/Revit Engine. Silakan verifikasi/isi dimensi hasil pembacaan gambar pada kolom di bawah, atau unggah versi "Save As DXF" / "Export IFC" agar ruangan terbaca otomatis.`,
        ],
      },
    };
  }

  throw new Error(
    "Format file belum didukung. Unggah file AutoCAD (.dwg / .dxf) atau Revit (.rvt / .ifc)."
  );
}
