import { formatInt, formatNum } from "../utils";
import type { FormulaStep } from "./types";

export const RTTV_STORAGE_KEY = "mep-calc-sni-rttv-v1";
export const RTTV_MAX_LIMIT_WM2 = 35;

export interface RttvPresetOption<T extends string = string> {
  id: T;
  label: string;
  value: number;
  note?: string;
}

export const RTTV_ABSORPTANCE_PRESETS: RttvPresetOption<
  "terang" | "sedang" | "gelap" | "custom"
>[] = [
  {
    id: "terang",
    label: "Warna Terang / Putih / Cool Roof Coating (α = 0.30)",
    value: 0.3,
  },
  {
    id: "sedang",
    label: "Warna Sedang / Abu-abu / Genteng Terakota (α = 0.55)",
    value: 0.55,
  },
  {
    id: "gelap",
    label: "Warna Gelap / Hitam / Aspal (α = 0.80)",
    value: 0.8,
  },
  {
    id: "custom",
    label: "Custom Input (α Manual)",
    value: 0.5,
  },
];

export const RTTV_ROOF_U_PRESETS: RttvPresetOption<
  | "dak_beton_uninsulated"
  | "dak_beton_glasswool"
  | "metal_uninsulated"
  | "metal_insulated"
  | "custom"
>[] = [
  {
    id: "dak_beton_uninsulated",
    label: "Dak Beton 12 cm + Plafon Gipsum tanpa insulasi (Ur = 2.10 W/m²K)",
    value: 2.1,
  },
  {
    id: "dak_beton_glasswool",
    label: "Dak Beton 12 cm + Insulasi Glasswool 50mm + Plafon (Ur = 0.58 W/m²K)",
    value: 0.58,
  },
  {
    id: "metal_uninsulated",
    label: "Atap Metal / Zincalume tanpa insulasi (Ur = 5.80 W/m²K)",
    value: 5.8,
  },
  {
    id: "metal_insulated",
    label: "Atap Metal + Aluminium Foil Bubble + Glasswool 50mm (Ur = 0.65 W/m²K)",
    value: 0.65,
  },
  {
    id: "custom",
    label: "Custom Input (Ur Manual)",
    value: 1.2,
  },
];

export const RTTV_TDEK_PRESETS: RttvPresetOption<
  "ringan" | "sedang" | "berat" | "custom"
>[] = [
  {
    id: "ringan",
    label: "Atap Ringan (< 50 kg/m², mis. atap metal/spandek) = 24 K",
    value: 24,
  },
  {
    id: "sedang",
    label: "Atap Sedang (50 – 230 kg/m²) = 20 K",
    value: 20,
  },
  {
    id: "berat",
    label: "Atap Berat (> 230 kg/m², mis. dak beton) = 16 K",
    value: 16,
  },
  {
    id: "custom",
    label: "Custom Input (TDEk Manual)",
    value: 18,
  },
];

export const RTTV_SKYLIGHT_U_PRESETS: RttvPresetOption<
  "kaca_tunggal" | "polycarbonate_twinwall" | "double_glazing" | "custom"
>[] = [
  {
    id: "kaca_tunggal",
    label: "Kaca Tunggal / Single Glazing (Us = 5.70 W/m²K)",
    value: 5.7,
  },
  {
    id: "polycarbonate_twinwall",
    label: "Polikarbonat Twinwall (Us = 3.50 W/m²K)",
    value: 3.5,
  },
  {
    id: "double_glazing",
    label: "Double Glazing IGU (Us = 2.80 W/m²K)",
    value: 2.8,
  },
  {
    id: "custom",
    label: "Custom Input (Us Manual)",
    value: 4.0,
  },
];

export const RTTV_SKYLIGHT_SC_PRESETS: RttvPresetOption<
  "kaca_bening" | "kaca_tinted" | "poly_opal" | "custom"
>[] = [
  {
    id: "kaca_bening",
    label: "Kaca Bening Clear (SC = 0.95)",
    value: 0.95,
  },
  {
    id: "kaca_tinted",
    label: "Kaca Tinted / Reflective (SC = 0.55)",
    value: 0.55,
  },
  {
    id: "poly_opal",
    label: "Polikarbonat Opal / Low-SHGC (SC = 0.45)",
    value: 0.45,
  },
  {
    id: "custom",
    label: "Custom Input (SC Manual)",
    value: 0.6,
  },
];

export const RTTV_SOLAR_FACTOR_PRESETS: RttvPresetOption<
  "datar" | "miring" | "custom"
>[] = [
  {
    id: "datar",
    label: "Atap Datar / Horizontal 0°–15° (SF = 323 W/m²)",
    value: 323,
  },
  {
    id: "miring",
    label: "Atap Miring > 15° (SF = 290 W/m²)",
    value: 290,
  },
  {
    id: "custom",
    label: "Custom Input (SF Manual)",
    value: 300,
  },
];

export interface RttvZoneInput {
  id: string;
  zoneName: string;
  totalRoofAreaAoM2: number;
  skylightAreaAsM2: number;
  absorptancePresetId: string;
  alpha: number;
  roofUPresetId: string;
  roofUrWm2K: number;
  tdekPresetId: string;
  tdEkK: number;
  skylightUPresetId: string;
  skylightUsWm2K: number;
  skylightScPresetId: string;
  skylightSc: number;
  deltaTK: number;
  solarFactorPresetId: string;
  solarFactorSfWm2: number;
}

export interface RttvProjectConfig {
  projectName: string;
  location: string;
  zones: RttvZoneInput[];
  updatedAtIso: string;
}

export interface RttvZoneResult {
  zone: RttvZoneInput;
  totalAoM2: number;
  skylightAsM2: number;
  opaqueArM2: number;
  skylightRatioPct: number;
  qrWatt: number;
  qsKondWatt: number;
  qsRadWatt: number;
  totalHeatGainWatt: number;
  qrWm2: number;
  qsKondWm2: number;
  qsRadWm2: number;
  rttvWm2: number;
  sniStatus: "PASS" | "WARNING";
  recommendation: string;
}

export interface RttvAssessmentResult {
  zones: RttvZoneResult[];
  totalAoM2: number;
  totalAsM2: number;
  totalArM2: number;
  overallSkylightRatioPct: number;
  totalQrWatt: number;
  totalQsKondWatt: number;
  totalQsRadWatt: number;
  totalHeatGainWatt: number;
  weightedQrWm2: number;
  weightedQsKondWm2: number;
  weightedQsRadWm2: number;
  overallRttvWm2: number;
  maxLimitWm2: number;
  passedZonesCount: number;
  sniStatus: "PASS" | "WARNING";
  steps: FormulaStep[];
}

export function createDefaultRttvZone(
  kind: "dak_beton" | "metal_insulated" | "skylight_atrium" = "dak_beton",
  areaAoM2 = 400
): RttvZoneInput {
  const id = `rttv-zone-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  if (kind === "metal_insulated") {
    return {
      id,
      zoneName: "Atap Auditorium (Metal + Insulasi)",
      totalRoofAreaAoM2: areaAoM2,
      skylightAreaAsM2: 0,
      absorptancePresetId: "terang",
      alpha: 0.3,
      roofUPresetId: "metal_insulated",
      roofUrWm2K: 0.65,
      tdekPresetId: "ringan",
      tdEkK: 24,
      skylightUPresetId: "polycarbonate_twinwall",
      skylightUsWm2K: 3.5,
      skylightScPresetId: "kaca_tinted",
      skylightSc: 0.55,
      deltaTK: 5,
      solarFactorPresetId: "miring",
      solarFactorSfWm2: 290,
    };
  }
  if (kind === "skylight_atrium") {
    return {
      id,
      zoneName: "Atap Selasar / Atrium Skylight",
      totalRoofAreaAoM2: areaAoM2,
      skylightAreaAsM2: Number((areaAoM2 * 0.1).toFixed(1)),
      absorptancePresetId: "terang",
      alpha: 0.3,
      roofUPresetId: "dak_beton_glasswool",
      roofUrWm2K: 0.58,
      tdekPresetId: "berat",
      tdEkK: 16,
      skylightUPresetId: "polycarbonate_twinwall",
      skylightUsWm2K: 3.5,
      skylightScPresetId: "kaca_tinted",
      skylightSc: 0.55,
      deltaTK: 5,
      solarFactorPresetId: "datar",
      solarFactorSfWm2: 323,
    };
  }
  return {
    id,
    zoneName: "Atap Utama Dak Beton",
    totalRoofAreaAoM2: areaAoM2,
    skylightAreaAsM2: 0,
    absorptancePresetId: "terang",
    alpha: 0.3,
    roofUPresetId: "dak_beton_glasswool",
    roofUrWm2K: 0.58,
    tdekPresetId: "berat",
    tdEkK: 16,
    skylightUPresetId: "kaca_tunggal",
    skylightUsWm2K: 5.7,
    skylightScPresetId: "kaca_tinted",
    skylightSc: 0.55,
    deltaTK: 5,
    solarFactorPresetId: "datar",
    solarFactorSfWm2: 323,
  };
}

export function createDefaultRttvConfig(overrides?: {
  projectName?: string;
  location?: string;
  totalRoofAreaM2?: number;
}): RttvProjectConfig {
  const baseArea = Math.max(50, overrides?.totalRoofAreaM2 ?? 800);
  const dakArea = Math.round(baseArea * 0.65);
  const metalArea = Math.round(baseArea * 0.25);
  const skylightArea = Math.max(40, baseArea - dakArea - metalArea);

  return {
    projectName: overrides?.projectName ?? "Gedung Perkantoran Terpadu",
    location: overrides?.location ?? "Gorontalo",
    zones: [
      {
        ...createDefaultRttvZone("dak_beton", dakArea),
        id: "rttv-zone-1",
        zoneName: "Atap Utama Dak Beton + Insulasi",
      },
      {
        ...createDefaultRttvZone("metal_insulated", metalArea),
        id: "rttv-zone-2",
        zoneName: "Atap Aula / Auditorium (Metal Insulasi)",
      },
      {
        ...createDefaultRttvZone("skylight_atrium", skylightArea),
        id: "rttv-zone-3",
        zoneName: "Atap Selasar & Lobby Skylight",
      },
    ],
    updatedAtIso: new Date().toISOString(),
  };
}

export function calculateRttv(zonesInput: RttvZoneInput[]): RttvAssessmentResult {
  const zones: RttvZoneResult[] = zonesInput.map((zone) => {
    const totalAoM2 = Math.max(0.1, Number(zone.totalRoofAreaAoM2) || 0.1);
    const skylightAsM2 = Math.min(totalAoM2, Math.max(0, Number(zone.skylightAreaAsM2) || 0));
    const opaqueArM2 = Math.max(0, totalAoM2 - skylightAsM2);
    const skylightRatioPct = (skylightAsM2 / totalAoM2) * 100;

    // Rumus SNI 6389:2011 / SNI 6389:2020:
    // Qr = Ar * α * Ur * TDEk [Watt]
    // Qs_kond = As * Us * ΔT [Watt]
    // Qs_rad = As * SC * SF [Watt]
    // RTTV Zona = (Qr + Qs_kond + Qs_rad) / Ao [W/m²]
    const qrWatt = opaqueArM2 * zone.alpha * zone.roofUrWm2K * zone.tdEkK;
    const qsKondWatt = skylightAsM2 > 0 ? skylightAsM2 * zone.skylightUsWm2K * zone.deltaTK : 0;
    const qsRadWatt =
      skylightAsM2 > 0 ? skylightAsM2 * zone.skylightSc * zone.solarFactorSfWm2 : 0;
    const totalHeatGainWatt = qrWatt + qsKondWatt + qsRadWatt;

    const qrWm2 = qrWatt / totalAoM2;
    const qsKondWm2 = qsKondWatt / totalAoM2;
    const qsRadWm2 = qsRadWatt / totalAoM2;
    const rttvWm2 = totalHeatGainWatt / totalAoM2;
    const sniStatus: "PASS" | "WARNING" = rttvWm2 <= RTTV_MAX_LIMIT_WM2 ? "PASS" : "WARNING";

    let recommendation = "Memenuhi batas SNI 6389:2020 & BGH (≤ 35 W/m²). Pertahankan spesifikasi material atap.";
    if (sniStatus === "WARNING") {
      if (skylightAsM2 > 0 && qsRadWm2 > qrWm2) {
        recommendation =
          "Perbesar reduksi radiasi skylight: turunkan Shading Coefficient (SC ≤ 0.45–0.55), perkecil rasio skylight (SR), atau tambahkan kisi/louver peneduh eksternal.";
      } else if (zone.roofUrWm2K > 1.0) {
        recommendation =
          "Tambahkan lapisan insulasi termal atap (glasswool/rockwool 50mm atau aluminium foil bubble) agar Ur turun ≤ 0.65 W/m²K.";
      } else {
        recommendation =
          "Gunakan finishing warna terang / cool roof coating (α ≤ 0.30) atau tambah insulasi atap untuk menurunkan RTTV ≤ 35 W/m².";
      }
    }

    return {
      zone,
      totalAoM2,
      skylightAsM2,
      opaqueArM2,
      skylightRatioPct,
      qrWatt,
      qsKondWatt,
      qsRadWatt,
      totalHeatGainWatt,
      qrWm2,
      qsKondWm2,
      qsRadWm2,
      rttvWm2,
      sniStatus,
      recommendation,
    };
  });

  const totalAoM2 = zones.reduce((s, z) => s + z.totalAoM2, 0);
  const totalAsM2 = zones.reduce((s, z) => s + z.skylightAsM2, 0);
  const totalArM2 = zones.reduce((s, z) => s + z.opaqueArM2, 0);
  const overallSkylightRatioPct = totalAoM2 > 0 ? (totalAsM2 / totalAoM2) * 100 : 0;

  const totalQrWatt = zones.reduce((s, z) => s + z.qrWatt, 0);
  const totalQsKondWatt = zones.reduce((s, z) => s + z.qsKondWatt, 0);
  const totalQsRadWatt = zones.reduce((s, z) => s + z.qsRadWatt, 0);
  const totalHeatGainWatt = totalQrWatt + totalQsKondWatt + totalQsRadWatt;

  const safeDiv = totalAoM2 > 0 ? totalAoM2 : 1;
  const weightedQrWm2 = totalQrWatt / safeDiv;
  const weightedQsKondWm2 = totalQsKondWatt / safeDiv;
  const weightedQsRadWm2 = totalQsRadWatt / safeDiv;
  const overallRttvWm2 = totalHeatGainWatt / safeDiv;
  const passedZonesCount = zones.filter((z) => z.sniStatus === "PASS").length;
  const sniStatus: "PASS" | "WARNING" =
    zones.length > 0 && overallRttvWm2 <= RTTV_MAX_LIMIT_WM2 ? "PASS" : "WARNING";

  const steps: FormulaStep[] = [
    {
      label: "1. Perolehan Kalor Konduksi Atap Masif (Qr)",
      formula: "Qr = Σ (Ar × α × Ur × TDEk) [Watt]",
      substitution: `Σ Ar = ${formatNum(totalArM2, 1)} m² dari total Σ Ao = ${formatNum(totalAoM2, 1)} m²`,
      result: `Qr Total = ${formatInt(totalQrWatt)} W (${formatNum(weightedQrWm2, 2)} W/m²)`,
      reference: "SNI 6389:2011 / SNI 6389:2020 (Konservasi Energi Selubung Bangunan)",
    },
    {
      label: "2. Perolehan Kalor Konduksi & Radiasi Skylight (Qs_kond + Qs_rad)",
      formula: "Qs_kond = As × Us × ΔT ; Qs_rad = As × SC × SF [Watt]",
      substitution: `Σ As = ${formatNum(totalAsM2, 1)} m² (Skylight Ratio SR = ${formatNum(overallSkylightRatioPct, 2)}%)`,
      result: `Qs_kond = ${formatInt(totalQsKondWatt)} W (${formatNum(weightedQsKondWm2, 2)} W/m²) · Qs_rad = ${formatInt(totalQsRadWatt)} W (${formatNum(weightedQsRadWm2, 2)} W/m²)`,
      reference: "SNI 6389:2020 (Konstanta ΔT = 5 K, SF Datar = 323 / Miring = 290 W/m²)",
    },
    {
      label: "3. Nilai Perpindahan Termal Atap Tertimbang (RTTV Total)",
      formula: "RTTV = (ΣQr + ΣQs_kond + ΣQs_rad) / ΣAo [W/m²]",
      substitution: `(${formatInt(totalQrWatt)} + ${formatInt(totalQsKondWatt)} + ${formatInt(totalQsRadWatt)}) / ${formatNum(totalAoM2, 1)} m²`,
      result: `RTTV = ${formatNum(overallRttvWm2, 2)} W/m² (${sniStatus === "PASS" ? "MEMENUHI ≤ 35 W/m²" : "MELEBIHI > 35 W/m²"})`,
      reference: "SNI 6389:2020 & Permen PUPR No. 21 Tahun 2021 (Batas Maks ≤ 35 W/m²)",
    },
  ];

  return {
    zones,
    totalAoM2,
    totalAsM2,
    totalArM2,
    overallSkylightRatioPct,
    totalQrWatt,
    totalQsKondWatt,
    totalQsRadWatt,
    totalHeatGainWatt,
    weightedQrWm2,
    weightedQsKondWm2,
    weightedQsRadWm2,
    overallRttvWm2,
    maxLimitWm2: RTTV_MAX_LIMIT_WM2,
    passedZonesCount,
    sniStatus,
    steps,
  };
}

export function exportRttvToCsv(
  config: RttvProjectConfig,
  result: RttvAssessmentResult
) {
  const esc = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const headers = [
    "No",
    "Nama Zona Atap",
    "Luas Total Ao (m2)",
    "Skylight As (m2)",
    "Atap Masif Ar (m2)",
    "Skylight Ratio (%)",
    "Alpha",
    "Ur (W/m2K)",
    "TDEk (K)",
    "Us (W/m2K)",
    "SC",
    "Delta T (K)",
    "SF (W/m2)",
    "Qr (W)",
    "Qs_kond (W)",
    "Qs_rad (W)",
    "RTTV Zona (W/m2)",
    "Status SNI (<=35)",
    "Rekomendasi",
  ];

  const rows = result.zones.map((z, idx) => [
    idx + 1,
    z.zone.zoneName,
    formatNum(z.totalAoM2, 1),
    formatNum(z.skylightAsM2, 1),
    formatNum(z.opaqueArM2, 1),
    formatNum(z.skylightRatioPct, 2),
    z.zone.alpha,
    z.zone.roofUrWm2K,
    z.zone.tdEkK,
    z.skylightAsM2 > 0 ? z.zone.skylightUsWm2K : "-",
    z.skylightAsM2 > 0 ? z.zone.skylightSc : "-",
    z.skylightAsM2 > 0 ? z.zone.deltaTK : "-",
    z.skylightAsM2 > 0 ? z.zone.solarFactorSfWm2 : "-",
    formatInt(z.qrWatt),
    formatInt(z.qsKondWatt),
    formatInt(z.qsRadWatt),
    formatNum(z.rttvWm2, 2),
    z.sniStatus,
    z.recommendation,
  ]);

  const csvContent =
    "\uFEFF" +
    [
      `Proyek,${esc(config.projectName)},Lokasi,${esc(config.location)},Total Ao (m2),${formatNum(result.totalAoM2, 1)},RTTV Total (W/m2),${formatNum(result.overallRttvWm2, 2)},Status,${result.sniStatus}`,
      `Standar Acuan,"SNI 6389:2011 / SNI 6389:2020 & Permen PUPR No. 21 Tahun 2021 (Batas Maks <= 35 W/m2)"`,
      "",
      headers.map(esc).join(","),
      ...rows.map((r) => r.map(esc).join(",")),
    ].join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Perhitungan-RTTV-${config.projectName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
