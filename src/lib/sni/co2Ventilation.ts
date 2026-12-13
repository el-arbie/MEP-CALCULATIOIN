import { formatInt, formatNum } from "../utils";
import type { ImportedLightingRoom } from "./types";

export const CO2_STORAGE_KEY = "mep-calc-sni-co2-v1";

export type Co2RoomFunctionPresetId =
  | "ruang_rapat"
  | "auditorium"
  | "ruang_kelas"
  | "kantin"
  | "ruang_tunggu"
  | "ballroom"
  | "kantor_standar"
  | "gudang"
  | "custom";

export type Co2HvacSystemType = "AHU_CENTRAL_DUCTING" | "SPLIT_VRV_STANDALONE";

export interface Co2RoomPresetSpec {
  id: Co2RoomFunctionPresetId;
  label: string;
  /** Kepadatan standar SNI 6390:2020 / ASHRAE 62.1 (orang per 100 m²) */
  defaultDensityPer100M2: number;
  /** Cakupan sensor default (m² per unit) */
  defaultCoverageM2: number;
  /** Laju udara segar per orang (L/detik/org) */
  freshAirLpsPerPerson: number;
  /** Laju udara segar per luas lantai (L/detik/m²) */
  freshAirLpsPerM2: number;
  referenceNote: string;
}

export const CO2_ROOM_PRESETS: Co2RoomPresetSpec[] = [
  {
    id: "ruang_rapat",
    label: "Ruang Rapat / Konferensi",
    defaultDensityPer100M2: 50,
    defaultCoverageM2: 250,
    freshAirLpsPerPerson: 2.5,
    freshAirLpsPerM2: 0.3,
    referenceNote: "SNI 6390:2020 / ASHRAE 62.1 (~50 org/100 m², 2,0 m²/org)",
  },
  {
    id: "auditorium",
    label: "Auditorium / Aula / Teater",
    defaultDensityPer100M2: 150,
    defaultCoverageM2: 250,
    freshAirLpsPerPerson: 2.5,
    freshAirLpsPerM2: 0.3,
    referenceNote: "SNI 6390:2020 / ASHRAE 62.1 (~150 org/100 m², 0,67 m²/org)",
  },
  {
    id: "ruang_kelas",
    label: "Ruang Kelas / Pelatihan",
    defaultDensityPer100M2: 35,
    defaultCoverageM2: 250,
    freshAirLpsPerPerson: 5.0,
    freshAirLpsPerM2: 0.6,
    referenceNote: "SNI 6390:2020 / ASHRAE 62.1 (~35 org/100 m², 2,86 m²/org)",
  },
  {
    id: "kantin",
    label: "Kantin / Kafetaria / Restoran",
    defaultDensityPer100M2: 70,
    defaultCoverageM2: 250,
    freshAirLpsPerPerson: 3.8,
    freshAirLpsPerM2: 0.9,
    referenceNote: "ASHRAE 62.1 Dining/Cafeteria (~70 org/100 m², 1,43 m²/org)",
  },
  {
    id: "ruang_tunggu",
    label: "Ruang Tunggu Publik / Lobby Padat",
    defaultDensityPer100M2: 65,
    defaultCoverageM2: 300,
    freshAirLpsPerPerson: 3.8,
    freshAirLpsPerM2: 0.3,
    referenceNote: "ASHRAE 62.1 Public Assembly/Waiting (~65 org/100 m²)",
  },
  {
    id: "ballroom",
    label: "Ballroom / Ruang Serbaguna",
    defaultDensityPer100M2: 100,
    defaultCoverageM2: 300,
    freshAirLpsPerPerson: 2.5,
    freshAirLpsPerM2: 0.3,
    referenceNote: "SNI 6390:2020 / ASHRAE 62.1 (~100 org/100 m², 1,0 m²/org)",
  },
  {
    id: "kantor_standar",
    label: "Ruang Kerja Kantor Standar",
    defaultDensityPer100M2: 10,
    defaultCoverageM2: 350,
    freshAirLpsPerPerson: 2.5,
    freshAirLpsPerM2: 0.3,
    referenceNote: "SNI 6390:2020 Office (~5–10 org/100 m², 10 m²/org — Rendah)",
  },
  {
    id: "gudang",
    label: "Gudang / Ruang Penyimpanan / Arsip",
    defaultDensityPer100M2: 2,
    defaultCoverageM2: 500,
    freshAirLpsPerPerson: 2.5,
    freshAirLpsPerM2: 0.3,
    referenceNote: "ASHRAE 62.1 Storage (~2 org/100 m² — Rendah)",
  },
  {
    id: "custom",
    label: "Custom (Input Penghuni Manual)",
    defaultDensityPer100M2: 30,
    defaultCoverageM2: 250,
    freshAirLpsPerPerson: 3.5,
    freshAirLpsPerM2: 0.3,
    referenceNote: "Input kepadatan kustom sesuai kondisi desain ruangan",
  },
];

export const CO2_HVAC_OPTIONS: {
  value: Co2HvacSystemType;
  label: string;
  shortLabel: string;
}[] = [
  {
    value: "AHU_CENTRAL_DUCTING",
    label: "AC Sentral / AHU dengan Fresh Air Ducting",
    shortLabel: "AHU / Fresh Air Ducting",
  },
  {
    value: "SPLIT_VRV_STANDALONE",
    label: "AC Split / VRV (+ Fresh Air Fan / ERV)",
    shortLabel: "AC Split / VRV",
  },
];

export interface Co2ZoneInput {
  id: string;
  roomName: string;
  functionPresetId: Co2RoomFunctionPresetId;
  areaM2: number;
  occupantsCount: number;
  hvacSystemType: Co2HvacSystemType;
  sensorCoverageM2: number;
  isEnclosedZone: boolean;
}

export interface Co2ProjectConfig {
  projectName: string;
  location: string;
  zones: Co2ZoneInput[];
  updatedAtIso: string;
}

export interface Co2ZoneEvaluation {
  zone: Co2ZoneInput;
  preset: Co2RoomPresetSpec;
  densityPer100M2: number;
  areaPerPersonM2: number;
  isMandatoryBgh: boolean;
  isLargeOpenLowDensityNote: boolean;
  requiredSensorUnits: number;
  statusLabel: "WAJIB SENSOR CO2 (BGH)" | "TIDAK WAJIB";
  statusNote: string;
  estimatedFreshAirCmh: number;
  installationRecommendation: string;
  dcvControlRecommendation: string;
}

export interface Co2AssessmentSummary {
  evaluations: Co2ZoneEvaluation[];
  totalAreaM2: number;
  totalOccupants: number;
  evaluatedZonesCount: number;
  mandatoryZonesCount: number;
  optionalZonesCount: number;
  totalRequiredSensors: number;
  totalEstimatedFreshAirCmh: number;
}

export function getCo2Preset(id: Co2RoomFunctionPresetId): Co2RoomPresetSpec {
  return CO2_ROOM_PRESETS.find((p) => p.id === id) ?? CO2_ROOM_PRESETS[0];
}

export function computeDefaultOccupantsForPreset(
  presetId: Co2RoomFunctionPresetId,
  areaM2: number
): number {
  const preset = getCo2Preset(presetId);
  return Math.max(1, Math.round((Math.max(1, areaM2) * preset.defaultDensityPer100M2) / 100));
}

export function createDefaultCo2Config(overrides?: {
  projectName?: string;
  location?: string;
}): Co2ProjectConfig {
  return {
    projectName: overrides?.projectName ?? "Gedung Perkantoran Terpadu",
    location: overrides?.location ?? "Gorontalo",
    zones: [
      {
        id: "co2-zone-1",
        roomName: "Lantai 1 - Ruang Rapat Utama",
        functionPresetId: "ruang_rapat",
        areaM2: 80,
        occupantsCount: 40,
        hvacSystemType: "AHU_CENTRAL_DUCTING",
        sensorCoverageM2: 250,
        isEnclosedZone: true,
      },
      {
        id: "co2-zone-2",
        roomName: "Lantai 2 - Auditorium / Aula",
        functionPresetId: "auditorium",
        areaM2: 420,
        occupantsCount: 350,
        hvacSystemType: "AHU_CENTRAL_DUCTING",
        sensorCoverageM2: 250,
        isEnclosedZone: true,
      },
      {
        id: "co2-zone-3",
        roomName: "Lantai 1 - Kantin / Kafetaria",
        functionPresetId: "kantin",
        areaM2: 140,
        occupantsCount: 95,
        hvacSystemType: "SPLIT_VRV_STANDALONE",
        sensorCoverageM2: 250,
        isEnclosedZone: true,
      },
      {
        id: "co2-zone-4",
        roomName: "Lantai 3 - Ruang Kerja Kantor Standar",
        functionPresetId: "kantor_standar",
        areaM2: 180,
        occupantsCount: 18,
        hvacSystemType: "SPLIT_VRV_STANDALONE",
        sensorCoverageM2: 350,
        isEnclosedZone: true,
      },
    ],
    updatedAtIso: new Date().toISOString(),
  };
}

export function mapImportedRoomsToCo2Zones(rooms: ImportedLightingRoom[]): Co2ZoneInput[] {
  return rooms.map((r, idx) => {
    const nameLower = r.roomName.toLowerCase();
    let presetId: Co2RoomFunctionPresetId = "custom";
    if (nameLower.includes("rapat") || nameLower.includes("meeting") || nameLower.includes("sidang")) {
      presetId = "ruang_rapat";
    } else if (nameLower.includes("aula") || nameLower.includes("auditorium")) {
      presetId = "auditorium";
    } else if (nameLower.includes("kelas") || nameLower.includes("kuliah") || nameLower.includes("training")) {
      presetId = "ruang_kelas";
    } else if (nameLower.includes("kantin") || nameLower.includes("kafe") || nameLower.includes("makan")) {
      presetId = "kantin";
    } else if (nameLower.includes("tunggu") || nameLower.includes("lobby") || nameLower.includes("lobi")) {
      presetId = "ruang_tunggu";
    } else if (nameLower.includes("ballroom") || nameLower.includes("serbaguna")) {
      presetId = "ballroom";
    } else if (nameLower.includes("gudang") || nameLower.includes("arsip") || nameLower.includes("storage")) {
      presetId = "gudang";
    } else if (nameLower.includes("kerja") || nameLower.includes("kantor") || nameLower.includes("staf")) {
      presetId = "kantor_standar";
    }

    const totalArea = Math.max(4, Number((r.areaM2 * Math.max(1, r.quantity || 1)).toFixed(1)));
    const preset = getCo2Preset(presetId);
    const occupants =
      r.occupants !== undefined && r.occupants > 0
        ? r.occupants * Math.max(1, r.quantity || 1)
        : computeDefaultOccupantsForPreset(presetId, totalArea);

    return {
      id: `co2-imp-${idx + 1}`,
      roomName: `${r.floorLabel ? `${r.floorLabel} - ` : ""}${r.roomName}${
        (r.quantity || 1) > 1 ? ` (${r.quantity} ruang)` : ""
      }`,
      functionPresetId: presetId,
      areaM2: totalArea,
      occupantsCount: occupants,
      hvacSystemType: totalArea >= 120 ? "AHU_CENTRAL_DUCTING" : "SPLIT_VRV_STANDALONE",
      sensorCoverageM2: preset.defaultCoverageM2,
      isEnclosedZone: true,
    };
  });
}

export function evaluateCo2Ventilation(zones: Co2ZoneInput[]): Co2AssessmentSummary {
  const evaluations: Co2ZoneEvaluation[] = zones.map((zone) => {
    const preset = getCo2Preset(zone.functionPresetId);
    const safeArea = Math.max(0.1, Number(zone.areaM2) || 0.1);
    const safeOccupants = Math.max(0, Number(zone.occupantsCount) || 0);
    const safeCoverage = Math.min(500, Math.max(50, Number(zone.sensorCoverageM2) || 250));

    // Rumus Inti:
    // Kepadatan Penghuni = (Jumlah Penghuni / Luas Lantai) * 100 [org/100m²]
    // Rasio Area per Orang = Luas Lantai / Jumlah Penghuni [m²/org]
    const densityPer100M2 = (safeOccupants / safeArea) * 100;
    const areaPerPersonM2 = safeOccupants > 0 ? safeArea / safeOccupants : Infinity;

    // Wajib BGH jika (Kepadatan > 25 org/100m²) atau (Rasio Area < 4 m²/org)
    const isMandatoryBgh =
      densityPer100M2 > 25 || (safeOccupants > 0 && areaPerPersonM2 < 4);

    const isLargeOpenLowDensityNote =
      !isMandatoryBgh && !zone.isEnclosedZone && safeArea > safeCoverage;

    // Jumlah Minimal Sensor:
    // Jika Status Wajib = FALSE -> 0 unit
    // Jika Status Wajib = TRUE -> Math.ceil(Luas Lantai / Maks_Luas_Cakupan_Sensor), min 1 unit
    const requiredSensorUnits = isMandatoryBgh
      ? Math.max(1, Math.ceil(safeArea / safeCoverage))
      : 0;

    // Estimasi Fresh Air DCV sesuai SNI 6390:2020 / ASHRAE 62.1:
    // Vbz (L/s) = Rp * Pz + Ra * Az -> konversi CMH (* 3.6)
    const vbzLps =
      preset.freshAirLpsPerPerson * safeOccupants + preset.freshAirLpsPerM2 * safeArea;
    const estimatedFreshAirCmh = Math.round(vbzLps * 3.6);

    const statusLabel: Co2ZoneEvaluation["statusLabel"] = isMandatoryBgh
      ? "WAJIB SENSOR CO2 (BGH)"
      : "TIDAK WAJIB";

    const statusNote = isMandatoryBgh
      ? `Wajib BGH: Kepadatan ${formatNum(densityPer100M2, 1)} org/100 m² (> 25) · ${formatNum(areaPerPersonM2, 2)} m²/org (< 4 m²/org).`
      : isLargeOpenLowDensityNote
      ? `Tidak wajib BGH (≤ 25 org/100 m²), namun area terbuka sangat luas (> ${safeCoverage} m²): disarankan pertimbangkan pemantauan zona.`
      : "Tidak wajib menurut kriteria BGH (kepadatan ≤ 25 org/100 m² & rasio ≥ 4 m²/org).";

    const installationRecommendation = isMandatoryBgh
      ? `Pasang ${requiredSensorUnits} unit sensor dinding (ketinggian 1,1 – 1,8 m dari lantai, jauh dari diffuser supply udara & pintu ≥ 1,5 m; cakupan ≤ ${safeCoverage} m²/sensor). Set point alarm/aktuator pada 1.000 ppm.`
      : isLargeOpenLowDensityNote
      ? "Opsional: Bila zona terbuka luas dioperasikan multi-shift padat, pertimbangkan sensor dinding per 350–500 m²."
      : "Tidak wajib sensor CO2 menurut Permen PUPR No. 21/2021; pastikan laju fresh air konstan sesuai SNI 03-6572-2001.";

    const dcvControlRecommendation = isMandatoryBgh
      ? zone.hvacSystemType === "AHU_CENTRAL_DUCTING"
        ? `Integrasi DCV (0–10 V / BACnet) ke Motorized Fresh Air Damper AHU & BAS: modulasi bukaan fresh air proporsional (target ${formatInt(estimatedFreshAirCmh)} CMH maks) dan aktifkan alarm BAS bila CO2 > 1.000 ppm.`
        : `Integrasi relai/0–10 V sensor ke Fresh Air Fan / Exhaust Fan / ERV (kapasitas ${formatInt(estimatedFreshAirCmh)} CMH) agar beroperasi otomatis beserta alarm lokal bila CO2 > 1.000 ppm.`
      : "Kontrol ventilasi cukup melalui saklar jadwal / interlock unit AC.";

    return {
      zone,
      preset,
      densityPer100M2,
      areaPerPersonM2,
      isMandatoryBgh,
      isLargeOpenLowDensityNote,
      requiredSensorUnits,
      statusLabel,
      statusNote,
      estimatedFreshAirCmh,
      installationRecommendation,
      dcvControlRecommendation,
    };
  });

  const totalAreaM2 = evaluations.reduce((s, e) => s + (Number(e.zone.areaM2) || 0), 0);
  const totalOccupants = evaluations.reduce((s, e) => s + (Number(e.zone.occupantsCount) || 0), 0);
  const mandatoryZonesCount = evaluations.filter((e) => e.isMandatoryBgh).length;
  const optionalZonesCount = evaluations.length - mandatoryZonesCount;
  const totalRequiredSensors = evaluations.reduce((s, e) => s + e.requiredSensorUnits, 0);
  const totalEstimatedFreshAirCmh = evaluations.reduce((s, e) => s + e.estimatedFreshAirCmh, 0);

  return {
    evaluations,
    totalAreaM2,
    totalOccupants,
    evaluatedZonesCount: evaluations.length,
    mandatoryZonesCount,
    optionalZonesCount,
    totalRequiredSensors,
    totalEstimatedFreshAirCmh,
  };
}

export function exportCo2ToCsv(
  config: Co2ProjectConfig,
  summary: Co2AssessmentSummary
) {
  const esc = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const headers = [
    "No",
    "Nama Zona / Ruangan",
    "Fungsi Ruangan",
    "Luas (m2)",
    "Penghuni (Org)",
    "Kepadatan (Org/100m2)",
    "Rasio (m2/Org)",
    "Sistem Tata Udara",
    "Cakupan Sensor (m2)",
    "Status BGH",
    "Jumlah Sensor (Unit)",
    "Estimasi Fresh Air (CMH)",
    "Rekomendasi Pemasangan & Kontrol DCV",
  ];

  const rows = summary.evaluations.map((ev, idx) => [
    idx + 1,
    ev.zone.roomName,
    ev.preset.label,
    ev.zone.areaM2,
    ev.zone.occupantsCount,
    formatNum(ev.densityPer100M2, 1),
    Number.isFinite(ev.areaPerPersonM2) ? formatNum(ev.areaPerPersonM2, 2) : "-",
    CO2_HVAC_OPTIONS.find((o) => o.value === ev.zone.hvacSystemType)?.shortLabel ??
      ev.zone.hvacSystemType,
    ev.zone.sensorCoverageM2,
    ev.statusLabel,
    ev.requiredSensorUnits,
    ev.estimatedFreshAirCmh,
    `${ev.installationRecommendation} ${ev.dcvControlRecommendation}`,
  ]);

  const csvContent =
    "\uFEFF" +
    [
      `Proyek,${esc(config.projectName)},Lokasi,${esc(config.location)},Total Luas (m2),${summary.totalAreaM2},Zona Wajib,${summary.mandatoryZonesCount}/${summary.evaluatedZonesCount},Total Sensor CO2,${summary.totalRequiredSensors} unit`,
      `Regulasi Acuan,"Permen PUPR No. 21 Tahun 2021 (BGH) & SNI 6390:2020 / ASHRAE 62.1"`,
      "",
      headers.map(esc).join(","),
      ...rows.map((r) => r.map(esc).join(",")),
    ].join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Kebutuhan-Sensor-CO2-BGH-${config.projectName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
