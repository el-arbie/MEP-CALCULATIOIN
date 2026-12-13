import { formatInt, formatNum } from "../utils";
import type { BuildingTypologyId, FormulaStep } from "./types";

export const WATER_BALANCE_STORAGE_KEY = "mep-calc-sni-water-balance-v1";

export type WaterBalanceBuildingPresetId =
  | "office"
  | "school"
  | "hospital"
  | "hotel"
  | "retail"
  | "custom";

export interface WaterBalanceBuildingPreset {
  id: WaterBalanceBuildingPresetId;
  label: string;
  unitDemandLPerUnitDay: number;
  capacityUnitLabel: string;
  referenceNote: string;
}

export const WATER_BALANCE_PRESETS: WaterBalanceBuildingPreset[] = [
  {
    id: "office",
    label: "Gedung Kantor (50 L/orang/hari)",
    unitDemandLPerUnitDay: 50,
    capacityUnitLabel: "orang",
    referenceNote: "SNI 8153:2015 / SNI 03-7065-2005 — Perkantoran (50 L/org/hr)",
  },
  {
    id: "school",
    label: "Gedung Pendidikan / Kampus / Sekolah (40 L/orang/hari)",
    unitDemandLPerUnitDay: 40,
    capacityUnitLabel: "orang",
    referenceNote: "SNI 8153:2015 — Sekolah / Perguruan Tinggi (40 L/org/hr)",
  },
  {
    id: "hospital",
    label: "Rumah Sakit (350 L/tempat tidur/hari)",
    unitDemandLPerUnitDay: 350,
    capacityUnitLabel: "tempat tidur",
    referenceNote: "SNI 8153:2015 — Rumah Sakit Umum (350 L/bed/hr)",
  },
  {
    id: "hotel",
    label: "Hotel / Penginapan (250 L/tempat tidur/hari)",
    unitDemandLPerUnitDay: 250,
    capacityUnitLabel: "tempat tidur",
    referenceNote: "SNI 8153:2015 — Hotel / Apartemen (250 L/bed/hr)",
  },
  {
    id: "retail",
    label: "Pusat Perbelanjaan / Ritel (15 L/m²/hari)",
    unitDemandLPerUnitDay: 15,
    capacityUnitLabel: "m²",
    referenceNote: "SNI 8153:2015 — Pusat Perbelanjaan / Mall (15 L/m²/hr)",
  },
  {
    id: "custom",
    label: "Custom Input (Standar Pemakaian Manual)",
    unitDemandLPerUnitDay: 60,
    capacityUnitLabel: "unit",
    referenceNote: "Input kapasitas dan standar pemakaian khusus proyek",
  },
];

export interface WaterBalanceInput {
  projectName: string;
  location: string;
  buildingPresetId: WaterBalanceBuildingPresetId;
  capacityCount: number;
  unitDemandLPerUnitDay: number;
  flushingPct: number;
  nonFlushingPct: number;
  gardenAutoMode: boolean;
  gardenAreaM2: number;
  gardenRateLPerM2Day: number;
  gardenManualM3Day: number;
  coolingTowerM3Day: number;
  cleaningAutoMode: boolean;
  cleaningPctOfDomestic: number;
  cleaningManualM3Day: number;
  greywaterEnabled: boolean;
  greywaterCollectionPct: number;
  greywaterTreatmentEffPct: number;
  rainwaterEnabled: boolean;
  roofAreaM2: number;
  dailyRainfallMmDay: number;
  runoffCoeff: number;
  tankEfficiencyPct: number;
  updatedAtIso: string;
}

export interface WaterBalanceResult {
  totalDomesticM3Day: number;
  demandFlushingM3Day: number;
  demandNonFlushingM3Day: number;
  gardenM3Day: number;
  coolingTowerM3Day: number;
  cleaningM3Day: number;
  totalNonDomesticM3Day: number;
  totalDemandM3Day: number;

  collectedRawGreywaterM3Day: number;
  potentialGreywaterM3Day: number;
  greywaterTreatmentLossM3Day: number;
  potentialRainwaterM3Day: number;
  totalAlternativeSupplyM3Day: number;

  nonPotableTargetM3Day: number;
  alternativeUsedM3Day: number;
  alternativeSurplusM3Day: number;

  altForFlushingM3Day: number;
  altForGardenM3Day: number;
  altForCoolingM3Day: number;

  primarySupplyM3Day: number;
  primaryForNonFlushingM3Day: number;
  primaryForFlushingM3Day: number;
  primaryForGardenM3Day: number;
  primaryForCoolingM3Day: number;
  primaryForCleaningM3Day: number;

  blackwaterToStpM3Day: number;
  uncollectedGreywaterToStpM3Day: number;
  totalStpInletM3Day: number;
  nonStpConsumptionM3Day: number;

  externalInflowM3Day: number;
  finalOutflowM3Day: number;
  massBalanceDiffM3Day: number;

  totalSupplyWithLoopM3Day: number;
  totalDistributionPlusSurplusM3Day: number;

  waterSavingsPct: number;
  bghSavingsBadge: "MEMENUHI_BGH" | "CUKUP" | "PERLU_OPTIMASI";
  bghSavingsLabel: string;
  recommendedGwtMinM3: number;
  recommendedStpMinM3: number;
  steps: FormulaStep[];
}

export function mapTypologyToWaterPreset(
  typology?: BuildingTypologyId
): WaterBalanceBuildingPresetId {
  if (typology === "school" || typology === "hospital" || typology === "hotel") {
    return typology;
  }
  if (typology === "mall") {
    return "retail";
  }
  return "office";
}

export function createDefaultWaterBalanceInput(overrides?: {
  projectName?: string;
  location?: string;
  typology?: BuildingTypologyId;
  populationCount?: number;
  totalFloorAreaM2?: number;
  roofAreaM2?: number;
  dailyRainfallMmDay?: number;
}): WaterBalanceInput {
  const presetId = mapTypologyToWaterPreset(overrides?.typology);
  const preset =
    WATER_BALANCE_PRESETS.find((p) => p.id === presetId) ?? WATER_BALANCE_PRESETS[0];
  const capacity =
    presetId === "retail"
      ? Math.max(100, overrides?.totalFloorAreaM2 ?? 4000)
      : Math.max(10, overrides?.populationCount ?? 400);

  return {
    projectName: overrides?.projectName ?? "Gedung Perkantoran Terpadu",
    location: overrides?.location ?? "Gorontalo",
    buildingPresetId: presetId,
    capacityCount: capacity,
    unitDemandLPerUnitDay: preset.unitDemandLPerUnitDay,
    flushingPct: 40,
    nonFlushingPct: 60,
    gardenAutoMode: true,
    gardenAreaM2: 350,
    gardenRateLPerM2Day: 3,
    gardenManualM3Day: 1.05,
    coolingTowerM3Day: 0,
    cleaningAutoMode: true,
    cleaningPctOfDomestic: 10,
    cleaningManualM3Day: 2.0,
    greywaterEnabled: true,
    greywaterCollectionPct: 85,
    greywaterTreatmentEffPct: 85,
    rainwaterEnabled: true,
    roofAreaM2: Math.max(50, overrides?.roofAreaM2 ?? 800),
    dailyRainfallMmDay: overrides?.dailyRainfallMmDay ?? 6.5,
    runoffCoeff: 0.85,
    tankEfficiencyPct: 70,
    updatedAtIso: new Date().toISOString(),
  };
}

export function calculateWaterBalance(input: WaterBalanceInput): WaterBalanceResult {
  const safeCap = Math.max(0, Number(input.capacityCount) || 0);
  const safeUnit = Math.max(0, Number(input.unitDemandLPerUnitDay) || 0);
  const safeFlushPct = Math.min(100, Math.max(0, Number(input.flushingPct) || 0));
  const safeNonFlushPct = Math.min(100, Math.max(0, Number(input.nonFlushingPct) || 0));
  const pctSum = safeFlushPct + safeNonFlushPct;
  const normFlush = pctSum > 0 ? safeFlushPct / pctSum : 0.4;
  const normNonFlush = pctSum > 0 ? safeNonFlushPct / pctSum : 0.6;

  // 1. Kebutuhan Domestik (m³/hari)
  const totalDomesticM3Day = (safeCap * safeUnit) / 1000;
  const demandFlushingM3Day = totalDomesticM3Day * normFlush;
  const demandNonFlushingM3Day = totalDomesticM3Day * normNonFlush;

  // 2. Kebutuhan Non-Domestik (m³/hari)
  const gardenM3Day = input.gardenAutoMode
    ? (Math.max(0, Number(input.gardenAreaM2) || 0) *
        Math.max(0, Number(input.gardenRateLPerM2Day) || 0)) /
      1000
    : Math.max(0, Number(input.gardenManualM3Day) || 0);
  const coolingTowerM3Day = Math.max(0, Number(input.coolingTowerM3Day) || 0);
  const cleaningM3Day = input.cleaningAutoMode
    ? totalDomesticM3Day * (Math.max(0, Number(input.cleaningPctOfDomestic) || 0) / 100)
    : Math.max(0, Number(input.cleaningManualM3Day) || 0);

  const totalNonDomesticM3Day = gardenM3Day + coolingTowerM3Day + cleaningM3Day;
  const totalDemandM3Day = totalDomesticM3Day + totalNonDomesticM3Day;

  // 3. Potensi Sumber Air Alternatif (Greywater & Rainwater)
  const collRatio = Math.min(1, Math.max(0, (Number(input.greywaterCollectionPct) || 0) / 100));
  const effRatio = Math.min(1, Math.max(0, (Number(input.greywaterTreatmentEffPct) || 0) / 100));

  const collectedRawGreywaterM3Day = input.greywaterEnabled
    ? demandNonFlushingM3Day * collRatio
    : 0;
  const potentialGreywaterM3Day = input.greywaterEnabled
    ? collectedRawGreywaterM3Day * effRatio
    : 0;
  const greywaterTreatmentLossM3Day = Math.max(
    0,
    collectedRawGreywaterM3Day - potentialGreywaterM3Day
  );

  const tankEffRatio = Math.min(1, Math.max(0, (Number(input.tankEfficiencyPct) || 0) / 100));
  const potentialRainwaterM3Day = input.rainwaterEnabled
    ? (Math.max(0, Number(input.roofAreaM2) || 0) *
        Math.max(0, Number(input.dailyRainfallMmDay) || 0) *
        Math.min(1, Math.max(0, Number(input.runoffCoeff) || 0)) *
        tankEffRatio) /
      1000
    : 0;

  const totalAlternativeSupplyM3Day = potentialGreywaterM3Day + potentialRainwaterM3Day;

  // 4. Alokasi Penggunaan Air Alternatif (Flushing + Taman + Cooling Tower)
  const nonPotableTargetM3Day = demandFlushingM3Day + gardenM3Day + coolingTowerM3Day;
  const alternativeUsedM3Day = Math.min(totalAlternativeSupplyM3Day, nonPotableTargetM3Day);
  const alternativeSurplusM3Day = Math.max(0, totalAlternativeSupplyM3Day - nonPotableTargetM3Day);

  let remAlt = alternativeUsedM3Day;
  const altForFlushingM3Day = Math.min(remAlt, demandFlushingM3Day);
  remAlt = Math.max(0, remAlt - altForFlushingM3Day);
  const altForGardenM3Day = Math.min(remAlt, gardenM3Day);
  remAlt = Math.max(0, remAlt - altForGardenM3Day);
  const altForCoolingM3Day = Math.min(remAlt, coolingTowerM3Day);

  // 5. Pasokan Air Primer PDAM / Deep Well
  const primarySupplyM3Day = Math.max(0, totalDemandM3Day - alternativeUsedM3Day);
  const primaryForNonFlushingM3Day = demandNonFlushingM3Day;
  const primaryForFlushingM3Day = Math.max(0, demandFlushingM3Day - altForFlushingM3Day);
  const primaryForGardenM3Day = Math.max(0, gardenM3Day - altForGardenM3Day);
  const primaryForCoolingM3Day = Math.max(0, coolingTowerM3Day - altForCoolingM3Day);
  const primaryForCleaningM3Day = cleaningM3Day;

  // 6. Timbulan Air Limbah ke STP
  const blackwaterToStpM3Day = demandFlushingM3Day;
  const treatedGreywaterRawUsed =
    input.greywaterEnabled && effRatio > 0 ? potentialGreywaterM3Day / effRatio : 0;
  const uncollectedGreywaterToStpM3Day = Math.max(
    0,
    demandNonFlushingM3Day - treatedGreywaterRawUsed
  );
  const totalStpInletM3Day = blackwaterToStpM3Day + uncollectedGreywaterToStpM3Day;
  const nonStpConsumptionM3Day = gardenM3Day + coolingTowerM3Day + cleaningM3Day;

  // 7. Verifikasi Kesetimbangan Massa (Inflow Eksternal == Outflow Akhir)
  // Eksternal masuk = Pasokan Primer + Air Hujan Terpanen
  // Outflow akhir = Total Inlet STP + Susut Olah Greywater + Konsumsi Utilitas (Taman/CT/Cleaning) + Surplus Resapan
  const externalInflowM3Day = primarySupplyM3Day + potentialRainwaterM3Day;
  const finalOutflowM3Day =
    totalStpInletM3Day +
    greywaterTreatmentLossM3Day +
    nonStpConsumptionM3Day +
    alternativeSurplusM3Day;
  const massBalanceDiffM3Day = Math.abs(externalInflowM3Day - finalOutflowM3Day);

  // Kesetimbangan Suplai Total (termasuk loop greywater) == Distribusi Pemakaian + Surplus
  const totalSupplyWithLoopM3Day =
    primarySupplyM3Day + potentialRainwaterM3Day + potentialGreywaterM3Day;
  const totalDistributionPlusSurplusM3Day = totalDemandM3Day + alternativeSurplusM3Day;

  // 8. Efisiensi Penghematan Air Primer
  const waterSavingsPct =
    totalDemandM3Day > 0 ? (alternativeUsedM3Day / totalDemandM3Day) * 100 : 0;

  let bghSavingsBadge: WaterBalanceResult["bghSavingsBadge"] = "PERLU_OPTIMASI";
  let bghSavingsLabel = "BELUM OPTIMAL (< 10%)";
  if (waterSavingsPct >= 20) {
    bghSavingsBadge = "MEMENUHI_BGH";
    bghSavingsLabel = "MEMENUHI TARGET BGH (≥ 20%)";
  } else if (waterSavingsPct >= 10) {
    bghSavingsBadge = "CUKUP";
    bghSavingsLabel = "CUKUP — OPTIMASI MENUJU ≥ 20%";
  }

  // Rekomendasi kapasitas dasar GWT & STP
  const recommendedGwtMinM3 = Number((primarySupplyM3Day * 1.25).toFixed(1));
  const recommendedStpMinM3 = Number((totalStpInletM3Day * 1.5).toFixed(1));

  const steps: FormulaStep[] = [
    {
      label: "1. Total Kebutuhan Air Harian Gedung (Domestik + Non-Domestik)",
      formula: "Total_Demand = [(Kapasitas × Standar)/1000] + Taman + CT + Cleaning",
      substitution: `Domestik = (${formatInt(safeCap)} × ${safeUnit})/1000 = ${formatNum(totalDomesticM3Day, 2)} m³/hr (Flush ${formatNum(demandFlushingM3Day, 2)} + Non-Flush ${formatNum(demandNonFlushingM3Day, 2)}); Non-Dom = ${formatNum(totalNonDomesticM3Day, 2)} m³/hr`,
      result: `Total Demand = ${formatNum(totalDemandM3Day, 2)} m³/hari (${formatNum(totalDemandM3Day * 30, 1)} m³/bulan)`,
      reference: "SNI 8153:2015 (Sistem Plambing pada Bangunan Gedung)",
    },
    {
      label: "2. Potensi Sumber Air Alternatif (Greywater + Rainwater)",
      formula: "Alt = (NonFlush × %Kumpul × %Eff) + (Atap × Hujan × C × %Tangki / 1000)",
      substitution: `Greywater = ${formatNum(potentialGreywaterM3Day, 2)} m³/hr · Air Hujan = ${formatNum(potentialRainwaterM3Day, 2)} m³/hr`,
      result: `Total Alternatif = ${formatNum(totalAlternativeSupplyM3Day, 2)} m³/hr (Terpakai ${formatNum(alternativeUsedM3Day, 2)} · Surplus ${formatNum(alternativeSurplusM3Day, 2)} m³/hr)`,
      reference: "Permen PUPR No. 21 Tahun 2021 (Konservasi Air BGH C19–C23)",
    },
    {
      label: "3. Pasokan Primer PDAM, Beban STP & Efisiensi Penghematan",
      formula: "Primer = Total_Demand - Alt_Terpakai ; %Hemat = (Alt_Terpakai / Total_Demand) × 100",
      substitution: `Primer = ${formatNum(totalDemandM3Day, 2)} - ${formatNum(alternativeUsedM3Day, 2)} · Inlet STP = ${formatNum(blackwaterToStpM3Day, 2)} (Black) + ${formatNum(uncollectedGreywaterToStpM3Day, 2)} (Sisa Grey)`,
      result: `PDAM = ${formatNum(primarySupplyM3Day, 2)} m³/hr · STP = ${formatNum(totalStpInletM3Day, 2)} m³/hr · Hemat = ${formatNum(waterSavingsPct, 1)}%`,
      reference: "Permen PUPR No. 21/2021 (Target Penghematan Air Primer BGH ≥ 20%)",
    },
  ];

  return {
    totalDomesticM3Day,
    demandFlushingM3Day,
    demandNonFlushingM3Day,
    gardenM3Day,
    coolingTowerM3Day,
    cleaningM3Day,
    totalNonDomesticM3Day,
    totalDemandM3Day,
    collectedRawGreywaterM3Day,
    potentialGreywaterM3Day,
    greywaterTreatmentLossM3Day,
    potentialRainwaterM3Day,
    totalAlternativeSupplyM3Day,
    nonPotableTargetM3Day,
    alternativeUsedM3Day,
    alternativeSurplusM3Day,
    altForFlushingM3Day,
    altForGardenM3Day,
    altForCoolingM3Day,
    primarySupplyM3Day,
    primaryForNonFlushingM3Day,
    primaryForFlushingM3Day,
    primaryForGardenM3Day,
    primaryForCoolingM3Day,
    primaryForCleaningM3Day,
    blackwaterToStpM3Day,
    uncollectedGreywaterToStpM3Day,
    totalStpInletM3Day,
    nonStpConsumptionM3Day,
    externalInflowM3Day,
    finalOutflowM3Day,
    massBalanceDiffM3Day,
    totalSupplyWithLoopM3Day,
    totalDistributionPlusSurplusM3Day,
    waterSavingsPct,
    bghSavingsBadge,
    bghSavingsLabel,
    recommendedGwtMinM3,
    recommendedStpMinM3,
    steps,
  };
}

export function exportWaterBalanceToCsv(
  input: WaterBalanceInput,
  result: WaterBalanceResult
) {
  const esc = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const presetLabel =
    WATER_BALANCE_PRESETS.find((p) => p.id === input.buildingPresetId)?.label ?? input.buildingPresetId;

  const rows: (string | number)[][] = [
    ["KATEGORI / PARAMETER NERACA AIR", "DEBIT (m3/hari)", "VOLUME BULANAN (m3/bln, x30)", "KETERANGAN"],
    ["1. INFLOW EKSTERNAL: Pasokan Air Bersih Primer (PDAM/Sumur)", formatNum(result.primarySupplyM3Day, 2), formatNum(result.primarySupplyM3Day * 30, 1), "Sumber utama air bersih potable"],
    ["2. INFLOW EKSTERNAL: Pemanenan Air Hujan (Rainwater Harvesting)", formatNum(result.potentialRainwaterM3Day, 2), formatNum(result.potentialRainwaterM3Day * 30, 1), input.rainwaterEnabled ? `Atap ${input.roofAreaM2} m2 @ ${input.dailyRainfallMmDay} mm/hr` : "Nonaktif"],
    ["TOTAL INFLOW EKSTERNAL", formatNum(result.externalInflowM3Day, 2), formatNum(result.externalInflowM3Day * 30, 1), "Pasokan Primer + Air Hujan"],
    ["LOOP INTERNAL: Daur Ulang Greywater Terolah", formatNum(result.potentialGreywaterM3Day, 2), formatNum(result.potentialGreywaterM3Day * 30, 1), input.greywaterEnabled ? `${input.greywaterCollectionPct}% kumpul · ${input.greywaterTreatmentEffPct}% eff` : "Nonaktif"],
    [],
    ["DISTRIBUSI: Domestik Non-Flushing (Wastafel, Shower, Wudu, Pantri)", formatNum(result.demandNonFlushingM3Day, 2), formatNum(result.demandNonFlushingM3Day * 30, 1), `${input.nonFlushingPct}% domestik (PDAM)`],
    ["DISTRIBUSI: Domestik Flushing Kloset & Urinal", formatNum(result.demandFlushingM3Day, 2), formatNum(result.demandFlushingM3Day * 30, 1), `${input.flushingPct}% domestik (Alt ${formatNum(result.altForFlushingM3Day, 2)} + PDAM ${formatNum(result.primaryForFlushingM3Day, 2)})`],
    ["DISTRIBUSI: Penyiraman Taman / Lanskap", formatNum(result.gardenM3Day, 2), formatNum(result.gardenM3Day * 30, 1), `Alt ${formatNum(result.altForGardenM3Day, 2)} + PDAM ${formatNum(result.primaryForGardenM3Day, 2)}`],
    ["DISTRIBUSI: Make-up Water Cooling Tower", formatNum(result.coolingTowerM3Day, 2), formatNum(result.coolingTowerM3Day * 30, 1), `Alt ${formatNum(result.altForCoolingM3Day, 2)} + PDAM ${formatNum(result.primaryForCoolingM3Day, 2)}`],
    ["DISTRIBUSI: Pencucian Area / Cleaning & Cadangan", formatNum(result.cleaningM3Day, 2), formatNum(result.cleaningM3Day * 30, 1), "Utilitas & kebersihan gedung"],
    ["TOTAL KEBUTUHAN AIR GEDUNG (TOTAL DEMAND)", formatNum(result.totalDemandM3Day, 2), formatNum(result.totalDemandM3Day * 30, 1), "Domestik + Non-Domestik"],
    [],
    ["OUTFLOW AKHIR: Total Beban Inlet STP (Blackwater + Sisa Greywater)", formatNum(result.totalStpInletM3Day, 2), formatNum(result.totalStpInletM3Day * 30, 1), `Black ${formatNum(result.blackwaterToStpM3Day, 2)} + Sisa Grey ${formatNum(result.uncollectedGreywaterToStpM3Day, 2)}`],
    ["OUTFLOW AKHIR: Susut / Reject Pengolahan Greywater", formatNum(result.greywaterTreatmentLossM3Day, 2), formatNum(result.greywaterTreatmentLossM3Day * 30, 1), "Lumpur / backwash WTP daur ulang"],
    ["OUTFLOW AKHIR: Pemakaian Evaporatif & Drainase (Taman/CT/Cleaning)", formatNum(result.nonStpConsumptionM3Day, 2), formatNum(result.nonStpConsumptionM3Day * 30, 1), "Tidak masuk STP"],
    ["OUTFLOW AKHIR: Surplus Air Alternatif ke Resapan / Drainase", formatNum(result.alternativeSurplusM3Day, 2), formatNum(result.alternativeSurplusM3Day * 30, 1), "Kelebihan air daur ulang/hujan"],
    ["TOTAL OUTFLOW AKHIR (HARUS = TOTAL INFLOW)", formatNum(result.finalOutflowM3Day, 2), formatNum(result.finalOutflowM3Day * 30, 1), `Selisih neraca = ${formatNum(result.massBalanceDiffM3Day, 4)} m3/hr`],
  ];

  const csvContent =
    "\uFEFF" +
    [
      `Proyek,${esc(input.projectName)},Lokasi,${esc(input.location)},Fungsi,${esc(presetLabel)},Kapasitas,${input.capacityCount}`,
      `Efisiensi Penghematan Air Primer,${formatNum(result.waterSavingsPct, 1)}%,Status BGH,${esc(result.bghSavingsLabel)},Rekomendasi GWT,${result.recommendedGwtMinM3} m3,Rekomendasi STP (1.5 hari),${result.recommendedStpMinM3} m3`,
      "",
      ...rows.map((r) => r.map(esc).join(",")),
    ].join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Neraca-Air-BGH-${input.projectName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
