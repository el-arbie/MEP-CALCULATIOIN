import {
  BUILDING_TYPOLOGIES,
  CABLE_AMPACITY_TABLE,
  INDONESIAN_CITIES,
  LAMP_SPECS,
  OTTV_MAX_LIMIT_WM2,
  OTTV_SOLAR_FACTORS,
  PIPE_MATERIALS,
  RAIN_DOWNSPOUT_CAPACITY,
  RAIN_HORIZONTAL_CAPACITY,
  SOIL_INFILTRATION_PRESETS,
  STANDARD_BREAKER_RATINGS_A,
  STANDARD_GENSET_KVA,
  STANDARD_MOTOR_KW,
  STANDARD_PIPE_DIAMETERS_MM,
  STANDARD_TRAFO_KVA,
} from "./presets";
import { computeReflectanceAdjustedCu, simulatePhotometricGrid } from "./photometricGrid";
import type {
  BuildingTypologyId,
  DrainageInput,
  DrainageResult,
  ElectricalInput,
  ElectricalResult,
  ElevatorInput,
  ElevatorResult,
  EquipmentScheduleItem,
  FireProtectionInput,
  FireProtectionResult,
  FormulaStep,
  GlobalProjectConfig,
  HvacAcSystemKind,
  HvacInput,
  HvacResult,
  HvacRoomResult,
  LightingInput,
  LightingResult,
  LightingRoomResult,
  LightningProtectionInput,
  LightningProtectionResult,
  LowCurrentResult,
  OttvFacadeResult,
  OttvInput,
  OttvResult,
  PumpInput,
  PumpResult,
  RoomReflectanceConfig,
  SanitationInput,
  SanitationResult,
  WaterSupplyInput,
  WaterSupplyResult,
} from "./types";
import { formatInt, formatNum } from "../utils";

// Helper pemilihan nilai standar terdekat ke atas
function pickStandardAtLeast(value: number, standards: number[]): number {
  for (const s of standards) {
    if (s >= value) return s;
  }
  return standards[standards.length - 1];
}

// ============================================================
// 1. ELEKTRIKAL: PENCAHAYAAN & LPD (SNI 6197:2020 & PUIL 2020)
// ============================================================
function computeDynamicCuFromRoomIndex(
  roomIndexK: number,
  baseCu = 0.6,
  reflectances?: RoomReflectanceConfig
): number {
  return computeReflectanceAdjustedCu(roomIndexK, baseCu, reflectances);
}

function shortLampLabel(label: string, watt: number): string {
  if (label.includes("Highbay")) return `Highbay ${watt}W`;
  if (label.includes("Cleanroom")) return `Cleanroom ${watt}W`;
  if (label.includes("Tube T8")) return `T8 ${watt}W`;
  if (label.includes("Panel")) return `Panel ${watt}W`;
  if (label.includes("Downlight")) return `Downlight ${watt}W`;
  return `LED ${watt}W`;
}

function selectOptimalLampByRoomSni(params: {
  lengthM: number;
  widthM: number;
  ceilingHeightM: number;
  workPlaneHeightM: number;
  targetLux: number;
  maxLpdLimit: number;
  roomFunctionId: string;
  llf: number;
  quantity: number;
  reflectances?: RoomReflectanceConfig;
}) {
  const areaM2 = params.lengthM * params.widthM;
  const mountingHeightM = Math.max(0.5, params.ceilingHeightM - params.workPlaneHeightM);
  const roomIndexK =
    areaM2 > 0 ? areaM2 / (mountingHeightM * (params.lengthM + params.widthM)) : 0;

  const isUtilityOrCorridor =
    params.roomFunctionId === "koridor" ||
    params.roomFunctionId === "gudang" ||
    params.roomFunctionId === "ruang_panel" ||
    params.roomFunctionId === "toilet" ||
    params.roomFunctionId === "taman_luar";

  const candidateSpecs = LAMP_SPECS.filter((spec) => {
    if (spec.id === "led_highbay_100") {
      return params.ceilingHeightM >= 5.5 || areaM2 >= 250;
    }
    if (spec.id === "led_cleanroom_45") {
      return params.roomFunctionId === "ruang_operasi" || params.roomFunctionId === "rawat_inap";
    }
    if (spec.id === "led_t8_18") {
      return isUtilityOrCorridor || areaM2 >= 30;
    }
    return true;
  });

  const minPracticalPoints = areaM2 >= 50 ? 4 : areaM2 >= 16 ? 2 : 1;
  const maxPracticalPoints = Math.max(4, Math.ceil(areaM2 / 2.2));

  let bestChoice: {
    spec: (typeof LAMP_SPECS)[number];
    cuUsed: number;
    calc: ReturnType<typeof computeSingleZoneLumen>;
    score: number;
  } | null = null;

  for (const spec of candidateSpecs) {
    const cuUsed = computeDynamicCuFromRoomIndex(roomIndexK, spec.defaultCu, params.reflectances);
    const calc = computeSingleZoneLumen({
      lengthM: params.lengthM,
      widthM: params.widthM,
      ceilingHeightM: params.ceilingHeightM,
      workPlaneHeightM: params.workPlaneHeightM,
      targetLux: params.targetLux,
      maxLpdLimit: params.maxLpdLimit,
      wattPerLamp: spec.watt,
      lumensPerLamp: spec.lumens,
      cu: cuUsed,
      llf: params.llf,
      quantity: params.quantity,
    });

    const passesLpd = calc.lpdWattPerM2 <= params.maxLpdLimit;
    const passesLux = calc.actualLux >= params.targetLux;

    let score = 0;
    if (!passesLpd) score += 10000 + (calc.lpdWattPerM2 - params.maxLpdLimit) * 100;
    if (!passesLux) score += 2000 + (params.targetLux - calc.actualLux);
    if (calc.lampCountPerRoom < minPracticalPoints) score += 450;
    if (calc.lampCountPerRoom > maxPracticalPoints) {
      score += 250 + (calc.lampCountPerRoom - maxPracticalPoints) * 12;
    }

    // Kesesuaian watt armatur terhadap luasan ruang SNI
    if (areaM2 < 8 && spec.watt > 18) score += 180;
    if (areaM2 >= 8 && areaM2 < 25 && (spec.watt < 9 || spec.watt > 24)) score += 60;
    if (areaM2 >= 45 && spec.watt < 24) score += 120;

    // Efisiensi LPD & keseimbangan iluminansi terhadap target SNI
    score += (calc.lpdWattPerM2 / Math.max(1, params.maxLpdLimit)) * 40;
    score += Math.abs(calc.actualLux / Math.max(1, params.targetLux) - 1.1) * 15;

    if (!bestChoice || score < bestChoice.score) {
      bestChoice = { spec, cuUsed, calc, score };
    }
  }

  const chosen = bestChoice!;
  return {
    lampId: chosen.spec.id,
    lampLabel: shortLampLabel(chosen.spec.label, chosen.spec.watt),
    lampFullLabel: chosen.spec.label,
    wattPerLamp: chosen.spec.watt,
    lumensPerLamp: chosen.spec.lumens,
    cuUsed: chosen.cuUsed,
    calc: chosen.calc,
  };
}

function computeSingleZoneLumen(params: {
  lengthM: number;
  widthM: number;
  ceilingHeightM: number;
  workPlaneHeightM: number;
  targetLux: number;
  maxLpdLimit: number;
  wattPerLamp: number;
  lumensPerLamp: number;
  cu: number;
  llf: number;
  quantity: number;
  reflectances?: RoomReflectanceConfig;
}) {
  const areaM2 = params.lengthM * params.widthM;
  const mountingHeightM = Math.max(0.5, params.ceilingHeightM - params.workPlaneHeightM);
  const roomIndexK =
    areaM2 > 0 ? areaM2 / (mountingHeightM * (params.lengthM + params.widthM)) : 0;

  const denominator = params.lumensPerLamp * params.cu * params.llf;
  const rawLampCount = denominator > 0 ? (params.targetLux * areaM2) / denominator : 0;
  const lampCountPerRoom = Math.max(1, Math.ceil(rawLampCount));
  const totalLampCount = lampCountPerRoom * params.quantity;

  const ratio = params.lengthM / Math.max(0.1, params.widthM);
  const cols = Math.max(1, Math.round(Math.sqrt(lampCountPerRoom / ratio)));
  const rows = Math.max(1, Math.ceil(lampCountPerRoom / cols));
  const gridSuggestion = `${rows} × ${cols} (${rows * cols} titik)`;

  const totalPowerPerRoomW = lampCountPerRoom * params.wattPerLamp;
  const totalPowerAllQtyW = totalPowerPerRoomW * params.quantity;
  const actualLux = areaM2 > 0 ? (lampCountPerRoom * denominator) / areaM2 : 0;
  const lpdWattPerM2 = areaM2 > 0 ? totalPowerPerRoomW / areaM2 : 0;
  const sniStatus: "PASS" | "WARNING" = lpdWattPerM2 <= params.maxLpdLimit ? "PASS" : "WARNING";

  return {
    areaM2,
    mountingHeightM,
    roomIndexK,
    rawLampCount,
    lampCountPerRoom,
    totalLampCount,
    gridSuggestion,
    totalPowerPerRoomW,
    totalPowerAllQtyW,
    actualLux,
    lpdWattPerM2,
    sniStatus,
  };
}

export function calculateLighting(input: LightingInput): LightingResult {
  const autoMode = input.autoSelectLampBySni !== false;
  const importedRooms = input.importedRooms ?? [];
  if (importedRooms.length > 0) {
    const roomResults: LightingRoomResult[] = importedRooms.map((room) => {
      const lengthM =
        room.lengthM && room.lengthM > 0 ? room.lengthM : Math.sqrt(room.areaM2 * 1.25);
      const widthM =
        room.widthM && room.widthM > 0 ? room.widthM : room.areaM2 / Math.max(0.5, lengthM);

      if (autoMode) {
        const autoPick = selectOptimalLampByRoomSni({
          lengthM,
          widthM,
          ceilingHeightM: room.ceilingHeightM,
          workPlaneHeightM: input.workPlaneHeightM,
          targetLux: room.targetLux,
          maxLpdLimit: room.maxLpdLimit,
          roomFunctionId: room.roomFunctionId,
          llf: input.llf,
          quantity: room.quantity,
          reflectances: input.reflectances,
        });
        return {
          id: room.id,
          roomNumber: room.roomNumber,
          massName: room.massName,
          floorLabel: room.floorLabel,
          roomName: room.roomName,
          roomFunctionId: room.roomFunctionId,
          areaM2: room.areaM2,
          quantity: room.quantity,
          totalAreaM2: Number((room.areaM2 * room.quantity).toFixed(2)),
          ceilingHeightM: room.ceilingHeightM,
          targetLux: room.targetLux,
          maxLpdLimit: room.maxLpdLimit,
          lampLabel: autoPick.lampLabel,
          wattPerLamp: autoPick.wattPerLamp,
          lumensPerLamp: autoPick.lumensPerLamp,
          cuUsed: autoPick.cuUsed,
          lampCountPerRoom: autoPick.calc.lampCountPerRoom,
          totalLampCount: autoPick.calc.totalLampCount,
          gridSuggestion: autoPick.calc.gridSuggestion,
          totalPowerPerRoomW: autoPick.calc.totalPowerPerRoomW,
          totalPowerAllQtyW: autoPick.calc.totalPowerAllQtyW,
          actualLux: autoPick.calc.actualLux,
          lpdWattPerM2: autoPick.calc.lpdWattPerM2,
          sniStatus: autoPick.calc.sniStatus,
        };
      }

      const calc = computeSingleZoneLumen({
        lengthM,
        widthM,
        ceilingHeightM: room.ceilingHeightM,
        workPlaneHeightM: input.workPlaneHeightM,
        targetLux: room.targetLux,
        maxLpdLimit: room.maxLpdLimit,
        wattPerLamp: input.wattPerLamp,
        lumensPerLamp: input.lumensPerLamp,
        cu: input.cu,
        llf: input.llf,
        quantity: room.quantity,
      });

      return {
        id: room.id,
        roomNumber: room.roomNumber,
        massName: room.massName,
        floorLabel: room.floorLabel,
        roomName: room.roomName,
        roomFunctionId: room.roomFunctionId,
        areaM2: room.areaM2,
        quantity: room.quantity,
        totalAreaM2: Number((room.areaM2 * room.quantity).toFixed(2)),
        ceilingHeightM: room.ceilingHeightM,
        targetLux: room.targetLux,
        maxLpdLimit: room.maxLpdLimit,
        lampLabel: `${input.wattPerLamp}W`,
        wattPerLamp: input.wattPerLamp,
        lumensPerLamp: input.lumensPerLamp,
        cuUsed: input.cu,
        lampCountPerRoom: calc.lampCountPerRoom,
        totalLampCount: calc.totalLampCount,
        gridSuggestion: calc.gridSuggestion,
        totalPowerPerRoomW: calc.totalPowerPerRoomW,
        totalPowerAllQtyW: calc.totalPowerAllQtyW,
        actualLux: calc.actualLux,
        lpdWattPerM2: calc.lpdWattPerM2,
        sniStatus: calc.sniStatus,
      };
    });

    const totalAreaM2 = roomResults.reduce((sum, r) => sum + r.totalAreaM2, 0);
    const totalImportedRoomsQty = roomResults.reduce((sum, r) => sum + r.quantity, 0);
    const totalLampCount = roomResults.reduce((sum, r) => sum + r.totalLampCount, 0);
    const totalBuildingLightingW = roomResults.reduce((sum, r) => sum + r.totalPowerAllQtyW, 0);
    const totalBuildingLightingKw = totalBuildingLightingW / 1000;

    const weightedLuxNumerator = roomResults.reduce(
      (sum, r) => sum + r.actualLux * r.totalAreaM2,
      0
    );
    const weightedMaxLpdNumerator = roomResults.reduce(
      (sum, r) => sum + r.maxLpdLimit * r.totalAreaM2,
      0
    );
    const actualLux = totalAreaM2 > 0 ? weightedLuxNumerator / totalAreaM2 : 0;
    const maxLpdLimit =
      totalAreaM2 > 0 ? weightedMaxLpdNumerator / totalAreaM2 : input.maxLpdLimit;
    const lpdWattPerM2 = totalAreaM2 > 0 ? totalBuildingLightingW / totalAreaM2 : 0;
    const warningRooms = roomResults.filter((r) => r.sniStatus === "WARNING").length;
    const buildingLpdPass = lpdWattPerM2 <= maxLpdLimit;
    const sniStatus: "PASS" | "WARNING" = buildingLpdPass ? "PASS" : "WARNING";
    const lpdMarginPercent =
      maxLpdLimit > 0 ? ((maxLpdLimit - lpdWattPerM2) / maxLpdLimit) * 100 : 0;

    const avgPowerPerRoomW =
      totalImportedRoomsQty > 0 ? totalBuildingLightingW / totalImportedRoomsQty : 0;
    const avgLampPerRoom =
      totalImportedRoomsQty > 0 ? Math.round(totalLampCount / totalImportedRoomsQty) : 0;

    const distinctWatts = Array.from(
      new Set(roomResults.map((r) => r.wattPerLamp ?? input.wattPerLamp))
    ).sort((a, b) => a - b);
    const selectedLampSummary = autoMode
      ? `Auto SNI (${distinctWatts.map((w) => `${w}W`).join(", ")})`
      : input.photometric
      ? `${input.photometric.format}: ${input.photometric.luminaireName} (${input.wattPerLamp}W)`
      : `Manual ${input.wattPerLamp}W (${formatInt(input.lumensPerLamp)} lm)`;

    // Simulasi fotometrik point-by-point pada ruangan representatif (ruang kerja terbesar)
    const sampleRoomIdx = roomResults.reduce(
      (bestIdx, r, idx) => (r.areaM2 > roomResults[bestIdx].areaM2 ? idx : bestIdx),
      0
    );
    const repRoom = roomResults[sampleRoomIdx];
    const repSrc = importedRooms[sampleRoomIdx];
    const repLen =
      repSrc?.lengthM && repSrc.lengthM > 0 ? repSrc.lengthM : Math.sqrt(repRoom.areaM2 * 1.25);
    const repWid =
      repSrc?.widthM && repSrc.widthM > 0 ? repSrc.widthM : repRoom.areaM2 / Math.max(0.5, repLen);
    const repSim = simulatePhotometricGrid({
      lengthM: repLen,
      widthM: repWid,
      ceilingHeightM: repRoom.ceilingHeightM,
      workPlaneHeightM: input.workPlaneHeightM,
      lampCount: repRoom.lampCountPerRoom,
      lumensPerLamp: repRoom.lumensPerLamp ?? input.lumensPerLamp,
      wattPerLamp: repRoom.wattPerLamp ?? input.wattPerLamp,
      llf: input.llf,
      reflectances: input.reflectances,
      photometric: !autoMode ? input.photometric : undefined,
      lampLabel: repRoom.lampLabel,
    });
    const photometricSummary = {
      sourceLabel: `${repSim.sourceLabel} (Sampel: ${repRoom.roomName})`,
      gridCols: repSim.gridCols,
      gridRows: repSim.gridRows,
      spacingXM: repSim.spacingXM,
      spacingYM: repSim.spacingYM,
      shrRatio: repSim.shrRatio,
      eAvgLux: repSim.eAvgLux,
      eMinLux: repSim.eMinLux,
      eMaxLux: repSim.eMaxLux,
      uniformityU0: repSim.uniformityU0,
      uniformityStatus: repSim.uniformityStatus,
    };

    const steps: FormulaStep[] = [
      {
        label: "Rekapitulasi Data Ruangan dari Import Excel",
        formula: "A_total = Σ (A_ruang,i × Qty_i)",
        substitution: `${roomResults.length} tipe ruangan (${totalImportedRoomsQty} total ruang) dari file Excel`,
        result: `Total Luas = ${formatNum(totalAreaM2)} m²`,
        reference: "SNI 6197:2020 Tabel 1 & SNI 03-6575-2001",
      },
      {
        label: autoMode
          ? "Pemilihan Daya Lampu, Room Index (k) & CU Otomatis per Luasan"
          : "Total Kebutuhan Titik Lampu Seluruh Ruangan",
        formula: autoMode
          ? "k_i = A_i / [h(L_i+W_i)] → CU_i(k_i) ; N_i = ⌈(E_i × A_i) / (Φ_opt,i × CU_i × LLF)⌉"
          : "N_total = Σ [ ⌈(E_i × A_i) / (Φ × CU × LLF)⌉ × Qty_i ]",
        substitution: autoMode
          ? `Mode Auto SNI membaca luasan tiap ruang (LLF=${input.llf}) → rentang daya terpilih: ${distinctWatts.map((w) => `${w}W`).join(", ")}`
          : `Lampu ${input.wattPerLamp}W (${formatInt(input.lumensPerLamp)} lm), CU=${input.cu}, LLF=${input.llf}`,
        result: `Total ${formatInt(totalLampCount)} titik lampu (${formatNum(totalBuildingLightingKw)} kW)`,
        reference: "SNI 03-6575-2001 Tabel CU & Metode Lumen (Philips / DIALux Handbook)",
      },
      {
        label: "Audit Lighting Power Density (LPD) Rata-rata Tertimbang",
        formula: "LPD_gedung = P_total / A_total (SNI 6197:2020 Whole Building)",
        substitution: `LPD = ${formatInt(totalBuildingLightingW)} W / ${formatNum(totalAreaM2)} m²`,
        result: `${formatNum(lpdWattPerM2)} W/m² (Batas tertimbang ${formatNum(maxLpdLimit)} W/m² → ${sniStatus}${warningRooms > 0 ? ` · ${warningRooms} ruang kecil > LPD lokal` : ""})`,
        reference: "SNI 6197:2020 Tabel 1 LPD Maksimum & DIN 18599",
      },
      {
        label: "Simulasi Fotometrik Point-by-Point & Kemerataan (Uniformity U0)",
        formula: "E(x,y) = Σ[ I(γ,C)·cos(γ) / d² ]·LLF + E_pantulan ; U0 = Emin / Eavg ≥ 0.60",
        substitution: `Sampel "${repRoom.roomName}" grid ${repSim.gridCols}×${repSim.gridRows} (${repSim.spacingXM}m × ${repSim.spacingYM}m, SHR=${repSim.shrRatio})`,
        result: `Eavg=${repSim.eAvgLux} lx | Emin=${repSim.eMinLux} lx | Emax=${repSim.eMaxLux} lx | U0=${repSim.uniformityU0} (${repSim.uniformityStatus})`,
        reference: "SNI 03-6575-2001 Kemerataan (U0 ≥ 0.60) & Metode DIALux",
      },
    ];

    return {
      mode: "EXCEL_ROOMS",
      areaM2: totalAreaM2,
      mountingHeightM: Math.max(0.5, input.ceilingHeightM - input.workPlaneHeightM),
      roomIndexK: 0,
      rawLampCount: totalLampCount,
      lampCountPerRoom: avgLampPerRoom,
      totalLampCount,
      gridSuggestion: `${roomResults.length} zona terpetakan (${selectedLampSummary})`,
      totalPowerPerRoomW: avgPowerPerRoomW,
      totalBuildingLightingW,
      totalBuildingLightingKw,
      actualLux,
      lpdWattPerM2,
      maxLpdLimit: Number(maxLpdLimit.toFixed(2)),
      sniStatus,
      warningRoomsCount: warningRooms,
      lpdMarginPercent,
      totalRoomTypes: roomResults.length,
      totalImportedRoomsQty,
      selectedLampSummary,
      photometricSummary,
      roomResults,
      steps,
    };
  }

  let effectiveWatt = input.wattPerLamp;
  let effectiveLumens = input.lumensPerLamp;
  let effectiveCu = input.cu;
  let selectedLampSummary = input.photometric
    ? `${input.photometric.format}: ${input.photometric.luminaireName} (${input.wattPerLamp}W)`
    : `Manual ${input.wattPerLamp}W (${formatInt(input.lumensPerLamp)} lm)`;
  let single: ReturnType<typeof computeSingleZoneLumen>;

  if (autoMode) {
    const autoPick = selectOptimalLampByRoomSni({
      lengthM: input.lengthM,
      widthM: input.widthM,
      ceilingHeightM: input.ceilingHeightM,
      workPlaneHeightM: input.workPlaneHeightM,
      targetLux: input.targetLux,
      maxLpdLimit: input.maxLpdLimit,
      roomFunctionId: input.roomFunctionId,
      llf: input.llf,
      quantity: input.roomCount,
      reflectances: input.reflectances,
    });
    effectiveWatt = autoPick.wattPerLamp;
    effectiveLumens = autoPick.lumensPerLamp;
    effectiveCu = autoPick.cuUsed;
    selectedLampSummary = `Auto SNI: ${autoPick.lampFullLabel} (CU ${autoPick.cuUsed})`;
    single = autoPick.calc;
  } else {
    single = computeSingleZoneLumen({
      lengthM: input.lengthM,
      widthM: input.widthM,
      ceilingHeightM: input.ceilingHeightM,
      workPlaneHeightM: input.workPlaneHeightM,
      targetLux: input.targetLux,
      maxLpdLimit: input.maxLpdLimit,
      wattPerLamp: effectiveWatt,
      lumensPerLamp: effectiveLumens,
      cu: effectiveCu,
      llf: input.llf,
      quantity: input.roomCount,
    });
  }

  const sim = simulatePhotometricGrid({
    lengthM: input.lengthM,
    widthM: input.widthM,
    ceilingHeightM: input.ceilingHeightM,
    workPlaneHeightM: input.workPlaneHeightM,
    lampCount: single.lampCountPerRoom,
    lumensPerLamp: effectiveLumens,
    wattPerLamp: effectiveWatt,
    llf: input.llf,
    reflectances: input.reflectances,
    photometric: !autoMode ? input.photometric : undefined,
    manualGridCols: input.manualGridCols,
    manualGridRows: input.manualGridRows,
    lampLabel: selectedLampSummary,
  });

  const effectiveLampCountPerRoom =
    input.manualGridCols && input.manualGridRows
      ? sim.totalLuminaires
      : single.lampCountPerRoom;
  const effectiveTotalLampCount = effectiveLampCountPerRoom * input.roomCount;
  const effectivePowerPerRoomW = effectiveLampCountPerRoom * effectiveWatt;
  const effectiveTotalBuildingW = effectivePowerPerRoomW * input.roomCount;
  const effectiveActualLux =
    single.areaM2 > 0
      ? (effectiveLampCountPerRoom * effectiveLumens * effectiveCu * input.llf) / single.areaM2
      : single.actualLux;
  const effectiveLpd = single.areaM2 > 0 ? effectivePowerPerRoomW / single.areaM2 : single.lpdWattPerM2;
  const effectiveSniStatus: "PASS" | "WARNING" =
    effectiveLpd <= input.maxLpdLimit ? "PASS" : "WARNING";

  const gridSuggestion = `${sim.gridCols} × ${sim.gridRows} (${sim.totalLuminaires} titik simetris, jarak ${sim.spacingXM}m × ${sim.spacingYM}m)`;
  const lpdMarginPercent =
    input.maxLpdLimit > 0
      ? ((input.maxLpdLimit - effectiveLpd) / input.maxLpdLimit) * 100
      : 0;

  const photometricSummary = {
    sourceLabel: sim.sourceLabel,
    gridCols: sim.gridCols,
    gridRows: sim.gridRows,
    spacingXM: sim.spacingXM,
    spacingYM: sim.spacingYM,
    shrRatio: sim.shrRatio,
    eAvgLux: sim.eAvgLux,
    eMinLux: sim.eMinLux,
    eMaxLux: sim.eMaxLux,
    uniformityU0: sim.uniformityU0,
    uniformityStatus: sim.uniformityStatus,
  };

  const steps: FormulaStep[] = [
    {
      label: "Luas Ruangan (A) & Tinggi Gantung Efektif (h)",
      formula: "A = L × W ; h = H - hm",
      substitution: `A = ${input.lengthM} × ${input.widthM} m² ; h = ${input.ceilingHeightM} - ${input.workPlaneHeightM} m`,
      result: `A = ${formatNum(single.areaM2)} m² ; h = ${formatNum(single.mountingHeightM)} m`,
      reference: "SNI 6197:2020 Ps. 5 & SNI 03-6575-2001",
    },
    {
      label: "Indeks Ruang (k) & Faktor Utilisasi (CU)",
      formula: "k = (L × W) / [h × (L + W)]",
      substitution: `k = (${input.lengthM} × ${input.widthM}) / [${formatNum(single.mountingHeightM)} × (${input.lengthM} + ${input.widthM})]`,
      result: `k = ${formatNum(single.roomIndexK, 2)} → CU = ${effectiveCu} (${selectedLampSummary})`,
      reference: "SNI 03-6575-2001 & Philips Lighting Handbook (IESNA)",
    },
    {
      label: "Jumlah Titik Lampu (N)",
      formula: "N = (E × A) / (Φ × CU × LLF)",
      substitution: `N = (${input.targetLux} × ${formatNum(single.areaM2)}) / (${effectiveLumens} × ${effectiveCu} × ${input.llf}) = ${formatNum(single.rawLampCount, 2)}`,
      result: `${effectiveLampCountPerRoom} unit/ruang (Total ${effectiveTotalLampCount} unit untuk ${input.roomCount} ruang)`,
      reference: "SNI 03-6575-2001 Tabel 4.12 & Standard Handbook (DIALux)",
    },
    {
      label: "Iluminansi Aktual & Lighting Power Density (LPD)",
      formula: "LPD = (N × Wlampu) / A",
      substitution: `LPD = (${effectiveLampCountPerRoom} × ${effectiveWatt} W) / ${formatNum(single.areaM2)} m²`,
      result: `${formatNum(effectiveLpd)} W/m² (Batas Maks SNI: ${input.maxLpdLimit} W/m² → ${effectiveSniStatus})`,
      reference: "SNI 6197:2020 Tabel LPD Maksimum",
    },
    {
      label: "Simulasi Fotometrik Point-by-Point & Kemerataan (Uniformity U0)",
      formula: "E(x,y) = Σ[ I(γ,C)·cos(γ) / d² ]·LLF + E_pantulan ; U0 = Emin / Eavg ≥ 0.60",
      substitution: `Grid ${sim.gridCols}×${sim.gridRows} (jarak ${sim.spacingXM}m × ${sim.spacingYM}m, SHR=${sim.shrRatio} ${sim.shrStatus}) · ${sim.sourceLabel}`,
      result: `Eavg=${sim.eAvgLux} lx | Emin=${sim.eMinLux} lx | Emax=${sim.eMaxLux} lx | U0=${sim.uniformityU0} (${sim.uniformityStatus})`,
      reference: "SNI 03-6575-2001 Uniformity & Fotometrik IES/LDT",
    },
  ];

  return {
    mode: "SINGLE_TYPICAL",
    areaM2: single.areaM2,
    mountingHeightM: single.mountingHeightM,
    roomIndexK: single.roomIndexK,
    rawLampCount: single.rawLampCount,
    lampCountPerRoom: effectiveLampCountPerRoom,
    totalLampCount: effectiveTotalLampCount,
    gridSuggestion,
    totalPowerPerRoomW: effectivePowerPerRoomW,
    totalBuildingLightingW: effectiveTotalBuildingW,
    totalBuildingLightingKw: effectiveTotalBuildingW / 1000,
    actualLux: effectiveActualLux,
    lpdWattPerM2: effectiveLpd,
    maxLpdLimit: input.maxLpdLimit,
    sniStatus: effectiveSniStatus,
    warningRoomsCount: effectiveSniStatus === "PASS" ? 0 : 1,
    lpdMarginPercent,
    totalRoomTypes: 1,
    totalImportedRoomsQty: input.roomCount,
    selectedLampSummary,
    photometricSummary,
    roomResults: [],
    steps,
  };
}

// ============================================================
// 2. ELEKTRIKAL: BEBAN TOTAL, MCB/MCCB, KABEL, TRAFO & GENSET
// ============================================================
export function calculateElectrical(
  input: ElectricalInput,
  typology: BuildingTypologyId,
  maxFeederLengthM = 45
): ElectricalResult {
  const categories = [
    { name: "Pencahayaan", connectedKw: input.lightingLoadKw },
    { name: "Stop Kontak", connectedKw: input.socketLoadKw },
    { name: "HVAC / Tata Udara", connectedKw: input.hvacLoadKw },
    { name: "Pompa Plambing", connectedKw: input.pumpLoadKw },
    { name: "Lift / Transportasi", connectedKw: input.liftLoadKw },
    { name: "Utilitas Lainnya", connectedKw: input.otherLoadKw },
  ];

  const breakdown = categories.map((c) => ({
    name: c.name,
    connectedKw: Number(c.connectedKw.toFixed(2)),
    demandKw: Number((c.connectedKw * input.demandFactor).toFixed(2)),
  }));

  const totalConnectedKw = categories.reduce((acc, c) => acc + c.connectedKw, 0);
  const totalDemandKw = totalConnectedKw * input.demandFactor;
  const totalApparentKva = input.powerFactor > 0 ? totalDemandKw / input.powerFactor : 0;

  const nominalCurrentA =
    input.systemPhase === "3-PHASE"
      ? (totalApparentKva * 1000) / (Math.sqrt(3) * 380)
      : (totalApparentKva * 1000) / 220;

  const requiredBreakerA = nominalCurrentA * 1.25;
  const recommendedBreakerA = pickStandardAtLeast(requiredBreakerA, STANDARD_BREAKER_RATINGS_A);
  const breakerType =
    recommendedBreakerA <= 63 ? "MCB" : recommendedBreakerA <= 800 ? "MCCB" : "ACB";

  // Sizing kabel NYM (1-fasa / <= 16mm2) atau NYY (3-fasa feeder)
  const requiredAmpacity = recommendedBreakerA;
  const singleRun = CABLE_AMPACITY_TABLE.find((c) => c.ampacityAirA >= requiredAmpacity);
  const cablePrefix = input.systemPhase === "1-PHASE" && requiredAmpacity <= 63 ? "NYM 3×" : "NYY 4×";
  let recommendedCableMm2 = "";

  if (singleRun) {
    recommendedCableMm2 = `${cablePrefix}${singleRun.sizeMm2} mm²`;
  } else {
    // Paralel feeder untuk arus besar (misal 2x, 3x, 4x NYY 240mm2)
    const maxSingle = CABLE_AMPACITY_TABLE[CABLE_AMPACITY_TABLE.length - 2]; // 240 mm2 (415A)
    const parallelRuns = Math.ceil(requiredAmpacity / maxSingle.ampacityAirA);
    const perRunReq = requiredAmpacity / parallelRuns;
    const perRunCable =
      CABLE_AMPACITY_TABLE.find((c) => c.ampacityAirA >= perRunReq) ?? maxSingle;
    recommendedCableMm2 = `${parallelRuns} × (${cablePrefix}${perRunCable.sizeMm2} mm²)`;
  }

  // Rekomendasi Trafo (beban optimal maks 80% kapasitas trafo)
  const requiredTrafoKva = totalApparentKva / 0.8;
  const recommendedTrafoKva = pickStandardAtLeast(requiredTrafoKva, STANDARD_TRAFO_KVA);
  const trafoLoadingPercent = (totalApparentKva / recommendedTrafoKva) * 100;

  // Genset (Beban Esensial + 20% margin starting motor)
  const essentialKva = totalApparentKva * (input.essentialLoadPercent / 100);
  const requiredGensetKva = essentialKva * 1.2;
  const recommendedGensetKva = pickStandardAtLeast(requiredGensetKva, STANDARD_GENSET_KVA);
  const isHospitalEssentialNote = typology === "hospital";

  // Kapasitor Bank untuk perbaikan cos phi menuju 0.95 (Qc = P * (tan phi1 - tan phi2))
  const cosPhi1 = Math.min(0.94, Math.max(0.65, input.powerFactor));
  const cosPhi2 = 0.95;
  const tanPhi1 = Math.tan(Math.acos(cosPhi1));
  const tanPhi2 = Math.tan(Math.acos(cosPhi2));
  const rawCapKvar = totalDemandKw * Math.max(0, tanPhi1 - tanPhi2);
  const capacitorBankKvar = Math.max(5, Math.ceil(rawCapKvar / 5) * 5);

  // Verifikasi Jatuh Tegangan Feeder Utama (Drop Voltage <= 4% PUIL)
  const selectedSizeMm2 = singleRun ? singleRun.sizeMm2 : 240;
  const parallelRunsCount = singleRun
    ? 1
    : Math.max(
        1,
        Math.ceil(requiredAmpacity / CABLE_AMPACITY_TABLE[CABLE_AMPACITY_TABLE.length - 2].ampacityAirA)
      );
  const rPerKm = Math.max(0.08, 18.1 / Math.max(1.5, selectedSizeMm2));
  const xPerKm = 0.085;
  const zImpedance = Math.sqrt(rPerKm * rPerKm + xPerKm * xPerKm);
  const dropVolt =
    input.systemPhase === "3-PHASE"
      ? (Math.sqrt(3) * zImpedance * maxFeederLengthM * nominalCurrentA) / (parallelRunsCount * 1000)
      : (2 * zImpedance * maxFeederLengthM * nominalCurrentA) / (parallelRunsCount * 1000);
  const vBase = input.systemPhase === "3-PHASE" ? 380 : 220;
  const voltageDropPercent = (dropVolt / vBase) * 100;

  const steps: FormulaStep[] = [
    {
      label: "Total Daya Terpasang & Kebutuhan Maksimum (Demand)",
      formula: "Pdemand = ΣPi × DF",
      substitution: `Pdemand = ${formatNum(totalConnectedKw)} kW × ${input.demandFactor}`,
      result: `${formatNum(totalDemandKw)} kW (Daya Terpasang: ${formatNum(totalConnectedKw)} kW)`,
      reference: "PUIL 2011/2020 (SNI 0225) & UU 30/2009",
    },
    {
      label: "Daya Semu Total & Koreksi Kapasitor Bank (cos φ → 0.95)",
      formula: "S = Pdemand / cos φ ; Qc = P × (tan φ1 - tan φ2)",
      substitution: `S = ${formatNum(totalDemandKw)} / ${input.powerFactor} ; Qc = ${formatNum(totalDemandKw)} × (${formatNum(tanPhi1, 2)} - ${formatNum(tanPhi2, 2)})`,
      result: `S = ${formatNum(totalApparentKva)} kVA | Kapasitor Bank = ${capacitorBankKvar} kVAR`,
      reference: "PUIL 2020 Ps. 512 & SPLN / Brosur Kapasitor Daya",
    },
    {
      label: `Arus Nominal, KHA & Jatuh Tegangan (${input.systemPhase === "3-PHASE" ? "3-Fasa 380V" : "1-Fasa 220V"})`,
      formula:
        input.systemPhase === "3-PHASE"
          ? "In = (S×1000)/(√3×380) ; ΔV% = (√3·ZI·L·In)/(N·1000·380)×100%"
          : "In = (S×1000)/220 ; ΔV% = (2·ZI·L·In)/(N·1000·220)×100%",
      substitution: `In = ${formatNum(nominalCurrentA)} A ; L = ${maxFeederLengthM} m ; ZI = ${formatNum(zImpedance, 2)} Ω/km`,
      result: `${breakerType} ${recommendedBreakerA} A | ${recommendedCableMm2} (ΔV = ${formatNum(voltageDropPercent, 2)}% ${voltageDropPercent <= 4 ? "< 4% OK" : "> 4% WARNING"})`,
      reference: "PUIL 2011/2020 Tabel 7.3-5a s/d 7.3-36 KHA & SPLN 43-1 (Kabel Supreme)",
    },
    {
      label: "Kapasitas Trafo PLN & Genset Darurat (AMF/ATS)",
      formula: "STrafo ≥ S / 0.80 ; SGenset ≥ (%Esensial × S) × 1.20",
      substitution: `STrafo ≥ ${formatNum(requiredTrafoKva)} kVA ; SGenset ≥ ${formatNum(essentialKva)} × 1.20 = ${formatNum(requiredGensetKva)} kVA`,
      result: `Trafo ${recommendedTrafoKva} kVA (Load ${formatNum(trafoLoadingPercent, 1)}%) | Genset ${recommendedGensetKva} kVA`,
      reference: isHospitalEssentialNote
        ? "PUIL 2020 Bagian 710 (Lokasi Medis / SNI 04-7018-2004)"
        : "SNI 04-7018-2004 (Daya Darurat & Siaga) & PUIL 2020",
    },
  ];

  return {
    totalConnectedKw,
    totalDemandKw,
    totalApparentKva,
    nominalCurrentA,
    breakerType,
    recommendedBreakerA,
    cableType: input.systemPhase === "1-PHASE" && recommendedBreakerA <= 63 ? "NYM" : "NYY",
    recommendedCableMm2,
    recommendedTrafoKva,
    trafoLoadingPercent,
    essentialKva,
    recommendedGensetKva,
    isHospitalEssentialNote,
    maxFeederLengthM,
    voltageDropPercent,
    capacitorBankKvar,
    breakdown,
    steps,
  };
}

// ============================================================
// 3. PLAMBING: AIR BERSIH & KAPASITAS TANGKI (SNI 8153:2015 / SNI 03-7065-2005)
// ============================================================
export function calculateWaterSupply(input: WaterSupplyInput): WaterSupplyResult {
  const netDailyDemandLiters = input.occupantsCount * input.unitConsumptionLiters;
  const totalDailyDemandQdLiters = netDailyDemandLiters * (1 + input.lossFactorPercent / 100);
  const totalDailyDemandQdM3 = totalDailyDemandQdLiters / 1000;

  const averageHourlyQhLiters = totalDailyDemandQdLiters / Math.max(1, input.operatingHoursPerDay);
  const averageHourlyQhM3 = averageHourlyQhLiters / 1000;

  const peakHourQhMaxLiters = averageHourlyQhLiters * input.c1PeakHour;
  const peakHourQhMaxM3 = peakHourQhMaxLiters / 1000;

  const peakMinuteQmMaxLpm = (averageHourlyQhLiters / 60) * input.c2PeakMinute;

  // Ground Water Tank: V_GWT = Qd - Qs (Qs = pasokan PDAM selama jam puncak/operasi)
  const pdamSupplyQsM3 = totalDailyDemandQdM3 * input.pdamSupplyRatio;
  const gwtDomesticM3 = Math.max(2, totalDailyDemandQdM3 - pdamSupplyQsM3);
  const gwtTotalWithFireM3 =
    gwtDomesticM3 + (input.includeFireReserveInGwt ? input.fireReserveM3 : 0);

  // Roof Tank: VE = (Qp - Qmax) * Tp + Qpu * Tpu
  // Qp = kebutuhan menit puncak (L/menit), Qmax = kebutuhan jam puncak rata-rata per menit (L/menit)
  // Qpu = kapasitas pompa pengisi / transfer (umumnya >= Qmax = Qh-max/60 L/menit)
  const qpLpm = peakMinuteQmMaxLpm;
  const qMaxLpm = peakHourQhMaxLiters / 60;
  const transferPumpFlowLpm = Math.max(25, Math.ceil(qMaxLpm / 5) * 5);
  const roofTankLiters =
    Math.max(0, qpLpm - qMaxLpm) * input.peakDurationTpMin +
    transferPumpFlowLpm * input.pumpCycleDurationTpuMin;
  const roofTankVeM3 = Math.max(1, roofTankLiters / 1000);

  // Profil 24 jam untuk grafik neraca air
  const hourlyProfile = Array.from({ length: 24 }, (_, hour) => {
    const hStr = `${String(hour).padStart(2, "0")}:00`;
    let factor = 0.15;
    if (input.operatingHoursPerDay >= 20) {
      // Bangunan 24 jam (RS / Hotel)
      if (hour >= 6 && hour <= 9) factor = input.c1PeakHour;
      else if (hour >= 10 && hour <= 17) factor = 1.05;
      else if (hour >= 18 && hour <= 21) factor = 1.35;
      else factor = 0.45;
    } else {
      // Bangunan jam kerja (Kantor / Sekolah / Mall)
      if (hour >= 8 && hour <= 17) {
        factor = hour === 9 || hour === 12 || hour === 13 ? input.c1PeakHour : 0.95;
      } else {
        factor = 0.08;
      }
    }
    const rawScale = averageHourlyQhM3 * factor;
    return {
      hour: hStr,
      demandM3: Number(rawScale.toFixed(2)),
      pdamM3: Number((pdamSupplyQsM3 / 24).toFixed(2)),
    };
  });

  const steps: FormulaStep[] = [
    {
      label: "Kebutuhan Air Harian Total (Qd)",
      formula: "Qd = (P × Qu) × (1 + %Kehilangan)",
      substitution: `Qd = (${formatInt(input.occupantsCount)} × ${input.unitConsumptionLiters} L) × (1 + ${input.lossFactorPercent / 100})`,
      result: `${formatInt(totalDailyDemandQdLiters)} L/hari (${formatNum(totalDailyDemandQdM3)} m³/hari)`,
      reference: "SNI 03-7065-2005 Tabel 1 hal. 4 & SNI 8153:2015",
    },
    {
      label: "Pemakaian Rata-rata (Qh), Jam Puncak (Qh-max) & Menit Puncak (Qm-max)",
      formula: "Qh = Qd/T ; Qh-max = c1 × Qh ; Qm-max = c2 × (Qh/60)",
      substitution: `Qh = ${formatNum(averageHourlyQhM3)} m³/jam ; Qh-max = ${input.c1PeakHour} × Qh ; Qm-max = ${input.c2PeakMinute} × (${formatNum(averageHourlyQhLiters / 60)} L/m)`,
      result: `Qh-max = ${formatNum(peakHourQhMaxM3)} m³/jam | Qm-max = ${formatNum(peakMinuteQmMaxLpm)} L/menit`,
      reference: "Soufyan & Morimura (1991, Perancangan Sistem Plambing) & SNI 03-7065-2005",
    },
    {
      label: "Volume Ground Water Tank (GWT)",
      formula: "VGWT = (Qd - Qs) + VFire_Reserve",
      substitution: `VGWT = (${formatNum(totalDailyDemandQdM3)} - ${formatNum(pdamSupplyQsM3)}) + ${input.includeFireReserveInGwt ? formatNum(input.fireReserveM3) : "0"} m³`,
      result: `Domestik ${formatNum(gwtDomesticM3)} m³ | Total GWT ${formatNum(gwtTotalWithFireM3)} m³`,
      reference: "SNI 8153:2015 & Soufyan & Morimura (1991)",
    },
    {
      label: "Volume Roof Tank (VE)",
      formula: "VE = (Qp - Qmax) × Tp + Qpu × Tpu",
      substitution: `VE = (${formatNum(qpLpm)} - ${formatNum(qMaxLpm)}) × ${input.peakDurationTpMin} + ${transferPumpFlowLpm} × ${input.pumpCycleDurationTpuMin}`,
      result: `${formatNum(roofTankVeM3)} m³ (Pompa Transfer Qpu = ${transferPumpFlowLpm} L/menit)`,
      reference: "SNI 03-7065-2005 & Tyler G. Hicks (Std. Handbook of Eng. Calc.)",
    },
  ];

  return {
    netDailyDemandLiters,
    totalDailyDemandQdLiters,
    totalDailyDemandQdM3,
    averageHourlyQhLiters,
    averageHourlyQhM3,
    peakHourQhMaxLiters,
    peakHourQhMaxM3,
    peakMinuteQmMaxLpm,
    pdamSupplyQsM3,
    gwtDomesticM3,
    gwtTotalWithFireM3,
    transferPumpFlowLpm,
    roofTankVeM3,
    hourlyProfile,
    steps,
  };
}

// ============================================================
// 4. PLAMBING: POMPA TRANSFER & BOOSTER (SNI 8153:2015)
// ============================================================
export function calculatePump(input: PumpInput): PumpResult {
  const flowRateM3Hr = (input.flowRateLpm * 60) / 1000;
  const flowRateM3Sec = input.flowRateLpm / 60000;
  const diamM = input.pipeDiameterMm / 1000;
  const areaM2 = Math.PI * Math.pow(diamM / 2, 2);
  const velocityMs = areaM2 > 0 ? flowRateM3Sec / areaM2 : 0;

  const velocityStatus: "OPTIMAL" | "LOW" | "HIGH" =
    velocityMs < 0.8 ? "LOW" : velocityMs > 2.5 ? "HIGH" : "OPTIMAL";

  const c = PIPE_MATERIALS[input.pipeMaterialId].hazenWilliamsC;

  // Hazen-Williams: Hf = 10.67 * L * Q^1.852 * C^-1.852 * D^-4.87
  const frictionLossM =
    diamM > 0 && flowRateM3Sec > 0
      ? 10.67 *
        input.pipeLengthM *
        Math.pow(flowRateM3Sec, 1.852) *
        Math.pow(c, -1.852) *
        Math.pow(diamM, -4.87)
      : 0;

  // Minor losses: Sum(n * K) * v^2 / (2g)
  const kSum =
    input.elbow90Count * 0.9 +
    input.gateValveCount * 0.2 +
    input.checkValveCount * 2.5 +
    input.teeCount * 1.2;
  const minorLossM = (kSum * Math.pow(velocityMs, 2)) / (2 * 9.81);

  const totalDynamicHeadM =
    input.staticHeadM + frictionLossM + minorLossM + input.residualHeadM;

  // P = rho * g * Q * TDH / (eta_p * eta_m)
  const rho = 1000;
  const g = 9.81;
  const hydraulicPowerKw = (rho * g * flowRateM3Sec * totalDynamicHeadM) / 1000;
  const shaftPowerKw =
    hydraulicPowerKw / Math.max(0.1, input.pumpEfficiency * input.motorEfficiency);
  const recommendedMotorKw = pickStandardAtLeast(shaftPowerKw * 1.15, STANDARD_MOTOR_KW);

  // Ukuran pipa suction 1 tingkat lebih besar dari discharge; header 1 tingkat lebih besar dari suction
  const dischargePipeMm = input.pipeDiameterMm;
  const dIdx = STANDARD_PIPE_DIAMETERS_MM.findIndex((d) => d >= dischargePipeMm);
  const suctionPipeMm =
    STANDARD_PIPE_DIAMETERS_MM[Math.min(STANDARD_PIPE_DIAMETERS_MM.length - 1, Math.max(0, dIdx) + 1)];
  const headerPipeMm =
    STANDARD_PIPE_DIAMETERS_MM[Math.min(STANDARD_PIPE_DIAMETERS_MM.length - 1, Math.max(0, dIdx) + 2)];

  const pumpConfigLabel = `2 Unit Pompa Sentrifugal (1 Duty + 1 Standby) @ ${formatNum(flowRateM3Hr)} m³/jam, Head ${formatNum(totalDynamicHeadM, 1)} m, Motor ${recommendedMotorKw} kW`;

  // L-05: Kapasitas Pompa Booster (untuk lantai atas yang tekanan gravitasinya < 1 bar)
  const boosterFlowLpm = Math.max(30, Math.ceil((input.flowRateLpm * 1.2) / 10) * 10);
  const boosterFlowM3Min = boosterFlowLpm / 1000;
  const boosterHeadM = Math.max(
    10,
    Number((input.boosterResidualBar * 10.2 + input.boosterUpperFloorsCount * 3.5).toFixed(1))
  );
  const boosterShaftKw =
    (0.1956 * boosterFlowM3Min * boosterHeadM) / Math.max(0.2, input.boosterEfficiency);
  const boosterMotorKw = pickStandardAtLeast(boosterShaftKw, STANDARD_MOTOR_KW);
  const boosterConfigLabel = `2 Unit Pompa Booster Parallel Alternated (1 Duty + 1 Standby) @ ${boosterFlowLpm} L/mnt, Head ${boosterHeadM} m, Motor ${boosterMotorKw} kW`;

  const boosterSteps: FormulaStep[] = [
    {
      label: "Kapasitas Pompa Booster (Qp)",
      formula: "Qp = 1.20 × Qtransfer (dibulatkan ke kelipatan 10 L/mnt)",
      substitution: `Qp = 1.20 × ${formatNum(input.flowRateLpm, 0)} L/mnt (melayani ${input.boosterUpperFloorsCount} lantai teratas)`,
      result: `${boosterFlowLpm} L/menit (${formatNum(boosterFlowM3Min, 3)} m³/menit)`,
      reference: "SNI 03-7065-2005 & SNI 8153:2015",
    },
    {
      label: "Head Kerja Booster (H)",
      formula: "H = (P_residual × 10.2) + (N_lantai_atas × 3.5 m)",
      substitution: `H = (${input.boosterResidualBar} bar × 10.2) + (${input.boosterUpperFloorsCount} × 3.5 m)`,
      result: `${boosterHeadM} m (≈ ${formatNum(boosterHeadM / 10.2, 2)} bar)`,
      reference: "Soufyan & Morimura (1991, hal. 50: Sisa Tekan Min 0.7 bar)",
    },
    {
      label: "Daya Motor Pompa Booster (Nm)",
      formula: "Nm = (0.1956 × Q × H) / η",
      substitution: `Nm = (0.1956 × ${formatNum(boosterFlowM3Min, 3)} × ${boosterHeadM}) / ${input.boosterEfficiency}`,
      result: `Poros ${formatNum(boosterShaftKw, 2)} kW → Motor ${boosterMotorKw} kW`,
      reference: "Sularso (Pompa dan Kompresor) & SNI 8153:2015",
    },
  ];

  const steps: FormulaStep[] = [
    {
      label: "Kecepatan Aliran dalam Pipa (v)",
      formula: "v = Q / (π × (D/2)²)",
      substitution: `v = ${formatNum(flowRateM3Sec, 5)} m³/s / [π × (${formatNum(diamM / 2, 4)})²]`,
      result: `${formatNum(velocityMs)} m/s (${velocityStatus === "OPTIMAL" ? "Ideal 0.9-2.5 m/s" : velocityStatus === "HIGH" ? "Terlalu cepat >2.5 m/s, perbesar pipa" : "Lambat <0.8 m/s"})`,
      reference: "Soufyan & Morimura (1991, hal. 51: Batas 0.9-2.0 m/dtk)",
    },
    {
      label: "Rugi Gesek Pipa Hazen-Williams (Hf)",
      formula: "Hf = 10.67 × L × Q^1.852 × C^-1.852 × D^-4.87",
      substitution: `Hf = 10.67 × ${input.pipeLengthM} × (${formatNum(flowRateM3Sec, 5)})^1.852 × ${c}^-1.852 × (${diamM})^(-4.87)`,
      result: `${formatNum(frictionLossM)} m (Minor losses fitting: ${formatNum(minorLossM)} m)`,
      reference: "Formula Hazen-Williams & SNI 8153:2015",
    },
    {
      label: "Total Dynamic Head (TDH)",
      formula: "TDH = Hs + Hf + Hm + Hresidual",
      substitution: `TDH = ${input.staticHeadM} + ${formatNum(frictionLossM)} + ${formatNum(minorLossM)} + ${input.residualHeadM}`,
      result: `${formatNum(totalDynamicHeadM)} m (${formatNum(totalDynamicHeadM / 10.2, 2)} bar)`,
      reference: "Sularso (Pompa dan Kompresor) & SNI 03-7065-2005",
    },
    {
      label: "Daya Motor Pompa (P)",
      formula: "P = (ρ × g × Q × TDH) / (1000 × ηp × ηm)",
      substitution: `P = (1000 × 9.81 × ${formatNum(flowRateM3Sec, 5)} × ${formatNum(totalDynamicHeadM)}) / (1000 × ${input.pumpEfficiency} × ${input.motorEfficiency})`,
      result: `Poros ${formatNum(shaftPowerKw)} kW → Rekomendasi Motor ${recommendedMotorKw} kW (1 Duty + 1 Standby)`,
      reference: "Sularso (Pompa dan Kompresor) & Standard Handbook (Tyler G. Hicks)",
    },
  ];

  return {
    flowRateM3Hr,
    flowRateM3Sec,
    hazenWilliamsC: c,
    velocityMs,
    velocityStatus,
    frictionLossM,
    minorLossM,
    totalDynamicHeadM,
    hydraulicPowerKw,
    shaftPowerKw,
    recommendedMotorKw,
    suctionPipeMm,
    dischargePipeMm,
    headerPipeMm,
    pumpConfigLabel,
    boosterFlowLpm,
    boosterHeadM,
    boosterMotorKw,
    boosterConfigLabel,
    boosterSteps,
    steps,
  };
}

// ============================================================
// 5. MEKANIKAL: HVAC COOLING LOAD (SNI 6390:2020)
// ============================================================
function pickRecommendedAcUnit(pkPerRoom: number): string {
  if (pkPerRoom <= 0.75) return "Split Wall 0.75 PK";
  if (pkPerRoom <= 1.0) return "Split Wall 1 PK";
  if (pkPerRoom <= 1.5) return "Split Wall 1.5 PK";
  if (pkPerRoom <= 2.0) return "Split Wall 2 PK";
  if (pkPerRoom <= 2.5) return "Split Wall / Cassette 2.5 PK";
  if (pkPerRoom <= 3.0) return "Ceiling Cassette 3 PK";
  if (pkPerRoom <= 4.0) return "Ceiling Cassette 4 PK";
  if (pkPerRoom <= 5.0) return "Ceiling Cassette 5 PK";
  const units5Pk = Math.ceil(pkPerRoom / 5);
  return `${units5Pk} × Cassette / FCU 5 PK`;
}

function computeSingleZoneCooling(params: {
  roomAreaM2: number;
  ceilingHeightM: number;
  outdoorTempC: number;
  indoorTempC: number;
  glassAreaM2: number;
  glassOrientation: "N" | "E" | "S" | "W";
  hasExposedRoof: boolean;
  occupantsCount: number;
  lightingPowerW: number;
  equipmentPowerW: number;
  freshAirCfmPerPerson: number;
}) {
  const deltaTC = Math.max(1, params.outdoorTempC - params.indoorTempC);
  const deltaTF = deltaTC * 1.8;

  const approxSideM = Math.sqrt(Math.max(1, params.roomAreaM2));
  const extWallAreaM2 = Math.max(0, 2 * approxSideM * params.ceilingHeightM - params.glassAreaM2);
  const uWallBtu = 0.35;
  const uGlassBtu = 1.02;
  const uRoofBtu = 0.25;

  const extWallAreaFt2 = extWallAreaM2 * 10.764;
  const glassAreaFt2 = params.glassAreaM2 * 10.764;
  const roofAreaFt2 = params.hasExposedRoof ? params.roomAreaM2 * 10.764 : 0;

  const cltdWallF = deltaTF + 8;
  const cltdRoofF = deltaTF + 18;
  const conductionBtuHr =
    extWallAreaFt2 * uWallBtu * cltdWallF +
    glassAreaFt2 * uGlassBtu * deltaTF +
    roofAreaFt2 * uRoofBtu * cltdRoofF;

  const shgfMap: Record<"N" | "E" | "S" | "W", number> = {
    N: 45,
    S: 48,
    E: 145,
    W: 165,
  };
  const shadingCoeff = 0.65;
  const solarRadiationBtuHr = glassAreaFt2 * shgfMap[params.glassOrientation] * shadingCoeff;

  const occupantsSensibleBtuHr = params.occupantsCount * 250;
  const occupantsLatentBtuHr = params.occupantsCount * 200;

  const lightingBtuHr = params.lightingPowerW * 3.412 * 1.05;
  const equipmentBtuHr = params.equipmentPowerW * 3.412;

  const areaFt2 = params.roomAreaM2 * 10.764;
  const totalFreshAirCfm = params.occupantsCount * params.freshAirCfmPerPerson + 0.06 * areaFt2;
  const totalFreshAirCmh = totalFreshAirCfm * 1.699;
  const exhaustAirCmh = totalFreshAirCmh * 0.9;

  const deltaGrains = 55;
  const ventilationSensibleBtuHr = 1.08 * totalFreshAirCfm * deltaTF;
  const ventilationLatentBtuHr = 0.68 * totalFreshAirCfm * deltaGrains;

  const subtotalBtuHr =
    conductionBtuHr +
    solarRadiationBtuHr +
    occupantsSensibleBtuHr +
    occupantsLatentBtuHr +
    lightingBtuHr +
    equipmentBtuHr +
    ventilationSensibleBtuHr +
    ventilationLatentBtuHr;

  const safetyFactorBtuHr = subtotalBtuHr * 0.1;
  const totalBtuHr = subtotalBtuHr + safetyFactorBtuHr;

  return {
    deltaTF,
    conductionBtuHr,
    solarRadiationBtuHr,
    occupantsSensibleBtuHr,
    occupantsLatentBtuHr,
    lightingBtuHr,
    equipmentBtuHr,
    ventilationSensibleBtuHr,
    ventilationLatentBtuHr,
    subtotalBtuHr,
    safetyFactorBtuHr,
    totalBtuHr,
    totalFreshAirCfm,
    totalFreshAirCmh,
    exhaustAirCmh,
  };
}

const HVAC_KW_PER_TR_CONST = 3.51685; // 12.000 BTU/h ÷ 3.41214 BTU/Wh

export const HVAC_COP_STANDARDS: Record<
  HvacAcSystemKind,
  {
    label: string;
    minCop: number;
    maxKwPerTr: number;
    recommendedDesignCop: number;
    sniNote: string;
  }
> = {
  SPLIT_INVERTER: {
    label: "AC Split / Cassette Inverter",
    minCop: 3.2,
    maxKwPerTr: 1.1,
    recommendedDesignCop: 3.4,
    sniNote: "SNI 6390:2020 min COP ≥ 3,20 (maks ≤ 1,10 kW/TR)",
  },
  VRV_VRF: {
    label: "Sistem VRV / VRF Inverter",
    minCop: 3.5,
    maxKwPerTr: 1.0,
    recommendedDesignCop: 3.8,
    sniNote: "SNI 6390:2020 min COP ≥ 3,50 (maks ≤ 1,00 kW/TR)",
  },
  CHILLER_AIR_COOLED: {
    label: "Air-Cooled Chiller + AHU/FCU",
    minCop: 2.9,
    maxKwPerTr: 1.21,
    recommendedDesignCop: 3.2,
    sniNote: "SNI 6390:2020 min COP ≥ 2,90 (maks ≤ 1,21 kW/TR)",
  },
  CHILLER_WATER_COOLED: {
    label: "Water-Cooled Chiller + AHU/FCU",
    minCop: 4.9,
    maxKwPerTr: 0.72,
    recommendedDesignCop: 5.2,
    sniNote: "SNI 6390:2020 min COP ≥ 4,90 (maks ≤ 0,72 kW/TR)",
  },
};

export function resolveHvacEfficiency(
  input: HvacInput,
  totalCoolingTr: number,
  totalCoolingKwThermal: number,
  totalCoolingPk: number
) {
  const autoSystemType: HvacAcSystemKind =
    totalCoolingTr < 5
      ? "SPLIT_INVERTER"
      : totalCoolingTr <= 35
        ? "VRV_VRF"
        : totalCoolingTr <= 150
          ? "CHILLER_AIR_COOLED"
          : "CHILLER_WATER_COOLED";

  const acSystemType: HvacAcSystemKind =
    input.acSystemType && input.acSystemType !== "AUTO"
      ? input.acSystemType
      : autoSystemType;
  const std = HVAC_COP_STANDARDS[acSystemType];

  const mode = input.efficiencyInputMode ?? "AUTO_SNI";
  let designCop = std.recommendedDesignCop;
  let kwPerTr = HVAC_KW_PER_TR_CONST / designCop;

  if (mode === "COP" && typeof input.manualCop === "number" && input.manualCop > 0) {
    designCop = input.manualCop;
    kwPerTr = HVAC_KW_PER_TR_CONST / designCop;
  } else if (
    mode === "KW_PER_TR" &&
    typeof input.manualKwPerTr === "number" &&
    input.manualKwPerTr > 0
  ) {
    kwPerTr = input.manualKwPerTr;
    designCop = HVAC_KW_PER_TR_CONST / kwPerTr;
  }

  const eer = designCop * 3.41214;
  const estimatedCompressorElecKw =
    designCop > 0 ? totalCoolingKwThermal / designCop : totalCoolingTr * kwPerTr;
  const copSniStatus: "PASS" | "WARNING" = designCop >= std.minCop ? "PASS" : "WARNING";

  const capacityTag =
    acSystemType === "SPLIT_INVERTER"
      ? `${Math.ceil(totalCoolingPk)} PK total`
      : acSystemType === "VRV_VRF"
        ? `${formatNum(totalCoolingTr, 1)} TR / ${Math.ceil(totalCoolingPk)} PK`
        : `${Math.ceil(totalCoolingTr)} TR`;

  const recommendedSystem = `${std.label} (${capacityTag})`;

  const efficiencyStep: FormulaStep = {
    label: "Evaluasi Efisiensi Mesin AC (COP, kW/TR & Daya Kompresor)",
    formula: "kW/TR = 3,517 / COP ; EER = 3,412 × COP ; P_listrik = Q_kWth / COP = TR × (kW/TR)",
    substitution: `${std.label} · COP = ${formatNum(designCop, 2)} (Min SNI ${formatNum(std.minCop, 2)}) · ${formatNum(totalCoolingTr, 1)} TR × ${formatNum(kwPerTr, 3)} kW/TR`,
    result: `COP ${formatNum(designCop, 2)} · ${formatNum(kwPerTr, 2)} kW/TR · EER ${formatNum(eer, 1)} → ${formatNum(estimatedCompressorElecKw, 2)} kW (${copSniStatus})`,
    reference: `SNI 6390:2020 & ASHRAE 90.1 (${std.sniNote})`,
  };

  return {
    acSystemType,
    acSystemLabel: std.label,
    designCop,
    kwPerTr,
    eer,
    sniMinCop: std.minCop,
    sniMaxKwPerTr: std.maxKwPerTr,
    copSniStatus,
    estimatedCompressorElecKw,
    recommendedSystem,
    efficiencyStep,
  };
}

export function calculateHvac(input: HvacInput): HvacResult {
  if (input.importedRooms && input.importedRooms.length > 0) {
    const densityM2 = Math.max(2, input.occupantDensityM2PerPerson ?? 10);
    const socketWPerM2 = Math.max(5, input.socketLoadWPerM2 ?? 12);
    const defaultGlassRatio = Math.min(
      0.45,
      Math.max(0.05, input.glassAreaM2 / Math.max(10, input.roomAreaM2))
    );

    let conductionBtuHr = 0;
    let solarRadiationBtuHr = 0;
    let occupantsSensibleBtuHr = 0;
    let occupantsLatentBtuHr = 0;
    let lightingBtuHr = 0;
    let equipmentBtuHr = 0;
    let ventilationSensibleBtuHr = 0;
    let ventilationLatentBtuHr = 0;
    let subtotalBtuHr = 0;
    let safetyFactorBtuHr = 0;
    let totalCoolingBtuHr = 0;
    let totalFreshAirCfm = 0;
    let totalFreshAirCmh = 0;
    let exhaustAirCmh = 0;
    let totalAreaM2 = 0;
    let totalRoomsQty = 0;
    let deltaTF = 16;

    const roomResults: HvacRoomResult[] = input.importedRooms.map((room) => {
      const matchedLight = input.roomLightingResults?.find((r) => r.id === room.id);
      const roomLightingW =
        matchedLight?.totalPowerPerRoomW ?? Math.round(room.areaM2 * (room.maxLpdLimit * 0.8));
      const roomCeilingM = room.ceilingHeightM || input.ceilingHeightM;
      const qty = Math.max(1, room.quantity);
      const lowerRoom = room.roomName.toLowerCase();

      // Ruang terbuka (taman/balkon) atau ruang basah/utilitas/sirkulasi terbuka (toilet/lav/jtr/panel/selasar)
      // tidak menggunakan pendingin AC (menggunakan ventilasi mekanis / udara alami sesuai SNI 03-6572-2001)
      const isOutdoorOpen =
        room.roomFunctionId === "taman_luar" ||
        lowerRoom.includes("taman") ||
        lowerRoom.includes("balkon");
      const isExhaustOnly =
        room.roomFunctionId === "toilet" ||
        room.roomFunctionId === "ruang_panel" ||
        lowerRoom.includes("toilet") ||
        lowerRoom.includes("lav") ||
        lowerRoom.includes("jtr") ||
        lowerRoom.includes("selasar");

      if (isOutdoorOpen) {
        totalAreaM2 += room.areaM2 * qty;
        totalRoomsQty += qty;
        return {
          id: room.id,
          roomNumber: room.roomNumber,
          massName: room.massName,
          floorLabel: room.floorLabel,
          roomName: room.roomName,
          areaM2: room.areaM2,
          ceilingHeightM: roomCeilingM,
          occupantsCount: 0,
          lightingPowerW: roomLightingW,
          freshAirCfm: 0,
          freshAirCmh: 0,
          coolingBtuHrPerRoom: 0,
          coolingBtuHrAllQty: 0,
          coolingTrAllQty: 0,
          coolingPkPerRoom: 0,
          coolingPkAllQty: 0,
          quantity: qty,
          recommendedAcUnit: "Area Terbuka (Non-AC)",
        };
      }

      if (isExhaustOnly) {
        const ach = room.roomFunctionId === "toilet" ? 12 : 10; // SNI 03-6572-2001 Tabel 4.4.1
        const ventCmh = room.areaM2 * roomCeilingM * ach;
        const ventCfm = ventCmh / 1.699;
        exhaustAirCmh += ventCmh * qty;
        totalAreaM2 += room.areaM2 * qty;
        totalRoomsQty += qty;
        return {
          id: room.id,
          roomNumber: room.roomNumber,
          massName: room.massName,
          floorLabel: room.floorLabel,
          roomName: room.roomName,
          areaM2: room.areaM2,
          ceilingHeightM: roomCeilingM,
          occupantsCount: 0,
          lightingPowerW: roomLightingW,
          freshAirCfm: ventCfm,
          freshAirCmh: ventCmh,
          coolingBtuHrPerRoom: 0,
          coolingBtuHrAllQty: 0,
          coolingTrAllQty: 0,
          coolingPkPerRoom: 0,
          coolingPkAllQty: 0,
          quantity: qty,
          recommendedAcUnit: `Exhaust / Sirkulasi (${ach} ACH)`,
        };
      }

      const roomOccupants =
        room.occupants !== undefined && room.occupants >= 0
          ? room.occupants
          : Math.max(1, Math.round(room.areaM2 / densityM2));
      const roomEquipmentW = Math.round(room.areaM2 * socketWPerM2 * 0.6);
      const roomGlassAreaM2 = Number((room.areaM2 * defaultGlassRatio).toFixed(1));

      const calc = computeSingleZoneCooling({
        roomAreaM2: room.areaM2,
        ceilingHeightM: roomCeilingM,
        outdoorTempC: input.outdoorTempC,
        indoorTempC: input.indoorTempC,
        glassAreaM2: roomGlassAreaM2,
        glassOrientation: input.glassOrientation,
        hasExposedRoof: input.hasExposedRoof,
        occupantsCount: roomOccupants,
        lightingPowerW: roomLightingW,
        equipmentPowerW: roomEquipmentW,
        freshAirCfmPerPerson: input.freshAirCfmPerPerson,
      });
      deltaTF = calc.deltaTF;

      conductionBtuHr += calc.conductionBtuHr * qty;
      solarRadiationBtuHr += calc.solarRadiationBtuHr * qty;
      occupantsSensibleBtuHr += calc.occupantsSensibleBtuHr * qty;
      occupantsLatentBtuHr += calc.occupantsLatentBtuHr * qty;
      lightingBtuHr += calc.lightingBtuHr * qty;
      equipmentBtuHr += calc.equipmentBtuHr * qty;
      ventilationSensibleBtuHr += calc.ventilationSensibleBtuHr * qty;
      ventilationLatentBtuHr += calc.ventilationLatentBtuHr * qty;
      subtotalBtuHr += calc.subtotalBtuHr * qty;
      safetyFactorBtuHr += calc.safetyFactorBtuHr * qty;
      totalCoolingBtuHr += calc.totalBtuHr * qty;
      totalFreshAirCfm += calc.totalFreshAirCfm * qty;
      totalFreshAirCmh += calc.totalFreshAirCmh * qty;
      exhaustAirCmh += calc.exhaustAirCmh * qty;
      totalAreaM2 += room.areaM2 * qty;
      totalRoomsQty += qty;

      const coolingPkPerRoom = calc.totalBtuHr / 9000;
      const coolingBtuHrAllQty = calc.totalBtuHr * qty;

      return {
        id: room.id,
        roomNumber: room.roomNumber,
        massName: room.massName,
        floorLabel: room.floorLabel,
        roomName: room.roomName,
        areaM2: room.areaM2,
        ceilingHeightM: roomCeilingM,
        occupantsCount: roomOccupants,
        lightingPowerW: roomLightingW,
        freshAirCfm: calc.totalFreshAirCfm,
        freshAirCmh: calc.totalFreshAirCmh,
        coolingBtuHrPerRoom: calc.totalBtuHr,
        coolingBtuHrAllQty,
        coolingTrAllQty: coolingBtuHrAllQty / 12000,
        coolingPkPerRoom,
        coolingPkAllQty: coolingBtuHrAllQty / 9000,
        quantity: qty,
        recommendedAcUnit: pickRecommendedAcUnit(coolingPkPerRoom),
      };
    });

    const totalCoolingKwThermal = totalCoolingBtuHr / 3412.14;
    const totalCoolingTr = totalCoolingBtuHr / 12000;
    const totalCoolingPk = totalCoolingBtuHr / 9000;
    const eff = resolveHvacEfficiency(
      input,
      totalCoolingTr,
      totalCoolingKwThermal,
      totalCoolingPk
    );
    const {
      estimatedCompressorElecKw,
      recommendedSystem,
      acSystemType,
      acSystemLabel,
      designCop,
      kwPerTr,
      eer,
      sniMinCop,
      sniMaxKwPerTr,
      copSniStatus,
      efficiencyStep,
    } = eff;

    const loadBreakdown = [
      {
        category: "Konduksi & Radiasi Kaca",
        btuHr: Math.round(conductionBtuHr + solarRadiationBtuHr),
        sharePct: totalCoolingBtuHr > 0 ? ((conductionBtuHr + solarRadiationBtuHr) / totalCoolingBtuHr) * 100 : 0,
      },
      {
        category: "Penghuni (Sensible+Latent)",
        btuHr: Math.round(occupantsSensibleBtuHr + occupantsLatentBtuHr),
        sharePct: totalCoolingBtuHr > 0 ? ((occupantsSensibleBtuHr + occupantsLatentBtuHr) / totalCoolingBtuHr) * 100 : 0,
      },
      {
        category: "Lampu & Peralatan",
        btuHr: Math.round(lightingBtuHr + equipmentBtuHr),
        sharePct: totalCoolingBtuHr > 0 ? ((lightingBtuHr + equipmentBtuHr) / totalCoolingBtuHr) * 100 : 0,
      },
      {
        category: "Ventilasi Fresh Air",
        btuHr: Math.round(ventilationSensibleBtuHr + ventilationLatentBtuHr),
        sharePct: totalCoolingBtuHr > 0 ? ((ventilationSensibleBtuHr + ventilationLatentBtuHr) / totalCoolingBtuHr) * 100 : 0,
      },
    ];

    const steps: FormulaStep[] = [
      {
        label: "Beban Eksternal Seluruh Ruangan Excel (Konduksi + Radiasi Kaca)",
        formula: "Qext = Σ [ U·A·CLTD + (Akaca · SHGF · SC) ] × Qty",
        substitution: `${roomResults.length} tipe ruang (${totalRoomsQty} ruang, Total ${formatNum(totalAreaM2)} m², Arah ${input.glassOrientation})`,
        result: `${formatInt(conductionBtuHr + solarRadiationBtuHr)} BTU/jam`,
        reference: "SNI 6390:2020 & Carrier Air Conditioning Handbook / U-Value Arsitektur",
      },
      {
        label: "Beban Internal Terintegrasi L-10 (Penghuni, Lampu Excel, Peralatan)",
        formula: "Qint = Σ [ (Nocc × 450) + (Plampu_L10 × 3.412 × 1.05) + (Pequip × 3.412) ] × Qty",
        substitution: `Penghuni: ${formatInt(occupantsSensibleBtuHr + occupantsLatentBtuHr)} + Lampu L-10: ${formatInt(lightingBtuHr)} + Alat: ${formatInt(equipmentBtuHr)}`,
        result: `${formatInt(occupantsSensibleBtuHr + occupantsLatentBtuHr + lightingBtuHr + equipmentBtuHr)} BTU/jam`,
        reference: "ASHRAE Handbook Fundamentals & William J. McGuinness Sect. 16.8",
      },
      {
        label: "Beban Ventilasi Fresh Air Seluruh Ruangan",
        formula: "CFM = Σ [(Nocc × CFM/org) + 0.06×Aft²] × Qty ; QFA = 1.08·CFM·ΔT + 0.68·CFM·ΔW",
        substitution: `Total Fresh Air = ${formatInt(totalFreshAirCfm)} CFM (${formatInt(totalFreshAirCmh)} CMH) ; ΔT = ${formatNum(deltaTF, 1)}°F`,
        result: `${formatInt(ventilationSensibleBtuHr + ventilationLatentBtuHr)} BTU/jam`,
        reference: "SNI 03-6572-2001 Tabel 4.4.1 & 4.4.2; ASHRAE Std. 62.1",
      },
      {
        label: "Total Cooling Load Ruangan Excel (+10% Safety Factor)",
        formula: "Qtotal = Σ [ 1.10 × (Qext,i + Qint,i + QFA,i) × Qty_i ]",
        substitution: `Qtotal = 1.10 × ${formatInt(subtotalBtuHr)} (${roomResults.length} tipe / ${totalRoomsQty} ruang)`,
        result: `${formatInt(totalCoolingBtuHr)} BTU/jam = ${formatNum(totalCoolingTr)} TR (${formatNum(totalCoolingPk, 1)} PK / ${formatNum(totalCoolingKwThermal)} kWth)`,
        reference: "SNI 6390:2020, SNI 03-6572-2001 & DK-BIM / SMACNA",
      },
      efficiencyStep,
    ];

    return {
      mode: "EXCEL_ROOMS",
      conductionBtuHr,
      solarRadiationBtuHr,
      occupantsSensibleBtuHr,
      occupantsLatentBtuHr,
      lightingBtuHr,
      equipmentBtuHr,
      ventilationSensibleBtuHr,
      ventilationLatentBtuHr,
      subtotalBtuHr,
      safetyFactorBtuHr,
      totalCoolingBtuHr,
      totalCoolingKwThermal,
      totalCoolingTr,
      totalCoolingPk,
      estimatedCompressorElecKw,
      acSystemType,
      acSystemLabel,
      designCop,
      kwPerTr,
      eer,
      sniMinCop,
      sniMaxKwPerTr,
      copSniStatus,
      totalFreshAirCfm,
      totalFreshAirCmh,
      exhaustAirCmh,
      recommendedSystem,
      loadBreakdown,
      roomResults,
      steps,
    };
  }

  const single = computeSingleZoneCooling({
    roomAreaM2: input.roomAreaM2,
    ceilingHeightM: input.ceilingHeightM,
    outdoorTempC: input.outdoorTempC,
    indoorTempC: input.indoorTempC,
    glassAreaM2: input.glassAreaM2,
    glassOrientation: input.glassOrientation,
    hasExposedRoof: input.hasExposedRoof,
    occupantsCount: input.occupantsCount,
    lightingPowerW: input.lightingPowerW,
    equipmentPowerW: input.equipmentPowerW,
    freshAirCfmPerPerson: input.freshAirCfmPerPerson,
  });

  const totalCoolingBtuHr = single.totalBtuHr * input.zoneCount;
  const totalCoolingKwThermal = totalCoolingBtuHr / 3412.14;
  const totalCoolingTr = totalCoolingBtuHr / 12000;
  const totalCoolingPk = totalCoolingBtuHr / 9000;
  const eff = resolveHvacEfficiency(
    input,
    totalCoolingTr,
    totalCoolingKwThermal,
    totalCoolingPk
  );
  const {
    estimatedCompressorElecKw,
    recommendedSystem,
    acSystemType,
    acSystemLabel,
    designCop,
    kwPerTr,
    eer,
    sniMinCop,
    sniMaxKwPerTr,
    copSniStatus,
    efficiencyStep,
  } = eff;

  const perZoneTotal = single.totalBtuHr;
  const loadBreakdown = [
    {
      category: "Konduksi & Radiasi Kaca",
      btuHr: Math.round(single.conductionBtuHr + single.solarRadiationBtuHr),
      sharePct:
        perZoneTotal > 0 ? ((single.conductionBtuHr + single.solarRadiationBtuHr) / perZoneTotal) * 100 : 0,
    },
    {
      category: "Penghuni (Sensible+Latent)",
      btuHr: Math.round(single.occupantsSensibleBtuHr + single.occupantsLatentBtuHr),
      sharePct:
        perZoneTotal > 0
          ? ((single.occupantsSensibleBtuHr + single.occupantsLatentBtuHr) / perZoneTotal) * 100
          : 0,
    },
    {
      category: "Lampu & Peralatan",
      btuHr: Math.round(single.lightingBtuHr + single.equipmentBtuHr),
      sharePct:
        perZoneTotal > 0 ? ((single.lightingBtuHr + single.equipmentBtuHr) / perZoneTotal) * 100 : 0,
    },
    {
      category: "Ventilasi Fresh Air",
      btuHr: Math.round(single.ventilationSensibleBtuHr + single.ventilationLatentBtuHr),
      sharePct:
        perZoneTotal > 0
          ? ((single.ventilationSensibleBtuHr + single.ventilationLatentBtuHr) / perZoneTotal) * 100
          : 0,
    },
  ];

  const steps: FormulaStep[] = [
    {
      label: "Beban Eksternal (Konduksi Dinding/Atap + Radiasi Kaca)",
      formula: "Qext = Σ(U·A·CLTD) + (Akaca · SHGF · SC)",
      substitution: `Qkonduksi = ${formatInt(single.conductionBtuHr)} BTU/h ; Qsolar = ${formatInt(single.solarRadiationBtuHr)} BTU/h (Arah ${input.glassOrientation})`,
      result: `${formatInt(single.conductionBtuHr + single.solarRadiationBtuHr)} BTU/jam per zona`,
      reference: "SNI 6390:2020 & Carrier Air Conditioning Handbook / U-Value Arsitektur",
    },
    {
      label: "Beban Internal (Penghuni, Lampu, Peralatan)",
      formula: "Qint = (Nocc × 450) + (Plampu × 3.412 × 1.05) + (Pequip × 3.412)",
      substitution: `Penghuni: ${formatInt(single.occupantsSensibleBtuHr + single.occupantsLatentBtuHr)} + Lampu: ${formatInt(single.lightingBtuHr)} + Alat: ${formatInt(single.equipmentBtuHr)}`,
      result: `${formatInt(single.occupantsSensibleBtuHr + single.occupantsLatentBtuHr + single.lightingBtuHr + single.equipmentBtuHr)} BTU/jam per zona`,
      reference: "ASHRAE Handbook Fundamentals & William J. McGuinness Sect. 16.8",
    },
    {
      label: "Beban Ventilasi Fresh Air (ASHRAE 62.1 / SNI)",
      formula: "CFM = (Nocc × CFM/org) + 0.06×Aft² ; QFA = 1.08·CFM·ΔT + 0.68·CFM·ΔW",
      substitution: `CFM = ${formatInt(single.totalFreshAirCfm)} CFM (${formatInt(single.totalFreshAirCmh)} CMH) ; ΔT = ${formatNum(single.deltaTF, 1)}°F`,
      result: `${formatInt(single.ventilationSensibleBtuHr + single.ventilationLatentBtuHr)} BTU/jam per zona`,
      reference: "SNI 03-6572-2001 Tabel 4.4.1 & 4.4.2; ASHRAE Std. 62.1",
    },
    {
      label: "Total Cooling Load (+10% Safety Factor × Jumlah Zona)",
      formula: "Qtotal = 1.10 × (Qext + Qint + QFA) × Nzona",
      substitution: `Qtotal = 1.10 × ${formatInt(single.subtotalBtuHr)} × ${input.zoneCount} zona`,
      result: `${formatInt(totalCoolingBtuHr)} BTU/jam = ${formatNum(totalCoolingTr)} TR (${formatNum(totalCoolingPk, 1)} PK / ${formatNum(totalCoolingKwThermal)} kWth)`,
      reference: "SNI 6390:2020, SNI 03-6572-2001 & SMACNA Duct Standard",
    },
    efficiencyStep,
  ];

  return {
    mode: "SINGLE_TYPICAL",
    conductionBtuHr: single.conductionBtuHr,
    solarRadiationBtuHr: single.solarRadiationBtuHr,
    occupantsSensibleBtuHr: single.occupantsSensibleBtuHr,
    occupantsLatentBtuHr: single.occupantsLatentBtuHr,
    lightingBtuHr: single.lightingBtuHr,
    equipmentBtuHr: single.equipmentBtuHr,
    ventilationSensibleBtuHr: single.ventilationSensibleBtuHr,
    ventilationLatentBtuHr: single.ventilationLatentBtuHr,
    subtotalBtuHr: single.subtotalBtuHr,
    safetyFactorBtuHr: single.safetyFactorBtuHr,
    totalCoolingBtuHr,
    totalCoolingKwThermal,
    totalCoolingTr,
    totalCoolingPk,
    estimatedCompressorElecKw,
    acSystemType,
    acSystemLabel,
    designCop,
    kwPerTr,
    eer,
    sniMinCop,
    sniMaxKwPerTr,
    copSniStatus,
    totalFreshAirCfm: single.totalFreshAirCfm * input.zoneCount,
    totalFreshAirCmh: single.totalFreshAirCmh * input.zoneCount,
    exhaustAirCmh: single.exhaustAirCmh * input.zoneCount,
    recommendedSystem,
    loadBreakdown,
    steps,
  };
}

// ============================================================
// 6. PLAMBING: SANITASI & TANGKI SEPTIK / STP (SNI 2398:2017)
// ============================================================
export function calculateSanitation(input: SanitationInput): SanitationResult {
  const wastewaterFlowLDays =
    input.occupantsCount * input.cleanWaterPerCapitaL * (input.wastewaterRatioPercent / 100);
  const wastewaterFlowM3Day = wastewaterFlowLDays / 1000;

  const detentionVolumeVaM3 = wastewaterFlowM3Day * input.detentionTimeDays;
  const sludgeVolumeVlM3 =
    (input.sludgeRateLPerPersonYear * input.occupantsCount * input.desludgingPeriodYears) / 1000;

  const wetVolumeM3 = detentionVolumeVaM3 + sludgeVolumeVlM3;
  const freeboardVolumeM3 = wetVolumeM3 * (input.freeboardPercent / 100);
  const totalTankVolumeM3 = wetVolumeM3 + freeboardVolumeM3;

  // Dimensi tangki rasio SNI 2398:2017 (P : L = 2:1 s/d 3:1, kedalaman efektif >= 1.5 m)
  const recDepthM = totalTankVolumeM3 <= 10 ? 1.8 : totalTankVolumeM3 <= 40 ? 2.5 : 3.0;
  const footprintM2 = totalTankVolumeM3 / recDepthM;
  const recWidthM = Math.max(1.0, Math.round(Math.sqrt(footprintM2 / 2.2) * 10) / 10);
  const recLengthM = Math.max(2.0, Math.round((footprintM2 / recWidthM) * 10) / 10);

  // Bidang resapan / sumur resapan limbah
  const soil = SOIL_INFILTRATION_PRESETS[input.soilType];
  const reqAbsorptionAreaM2 = wastewaterFlowLDays / soil.percolationLPerM2Day;
  // Parit resapan lebar 0.5m, 2 sisi efektif (tinggi 0.6m) -> 1.2 m2/m panjang
  const absorptionFieldLengthM = Math.max(4, Math.ceil(reqAbsorptionAreaM2 / 1.2));
  const infiltrationWellUnits = Math.max(1, Math.ceil(reqAbsorptionAreaM2 / 6.0));

  const steps: FormulaStep[] = [
    {
      label: "Debit Air Limbah Domestik (Qlimbah)",
      formula: "Qlimbah = (%Limbah) × P × Qu",
      substitution: `Qlimbah = ${input.wastewaterRatioPercent}% × ${formatInt(input.occupantsCount)} × ${input.cleanWaterPerCapitaL} L/hari`,
      result: `${formatInt(wastewaterFlowLDays)} L/hari (${formatNum(wastewaterFlowM3Day)} m³/hari)`,
      reference: "SNI 03-7065-2005 (80% Air Bersih) & SNI 2398:2017",
    },
    {
      label: "Volume Ruang Air (VA) & Volume Lumpur (VL)",
      formula: "VA = Qlimbah × Td ; VL = QL × P × T",
      substitution: `VA = ${formatNum(wastewaterFlowM3Day)} × ${input.detentionTimeDays} hari ; VL = (${input.sludgeRateLPerPersonYear} × ${formatInt(input.occupantsCount)} × ${input.desludgingPeriodYears}) / 1000`,
      result: `VA = ${formatNum(detentionVolumeVaM3)} m³ ; VL = ${formatNum(sludgeVolumeVlM3)} m³`,
      reference: "SNI 2398:2017 & Soufyan & Morimura (1991, hal. 174)",
    },
    {
      label: "Volume Total Tangki Septik / STP (+ Freeboard)",
      formula: "Vtotal = (VA + VL) × (1 + %Freeboard)",
      substitution: `Vtotal = (${formatNum(detentionVolumeVaM3)} + ${formatNum(sludgeVolumeVlM3)}) × (1 + ${input.freeboardPercent / 100})`,
      result: `${formatNum(totalTankVolumeM3)} m³ → Dimensi ${recLengthM}m × ${recWidthM}m × ${recDepthM}m`,
      reference: "SNI 2398:2017 & Permen LHK P.68/2016",
    },
  ];

  return {
    wastewaterFlowLDays,
    wastewaterFlowM3Day,
    detentionVolumeVaM3,
    sludgeVolumeVlM3,
    wetVolumeM3,
    freeboardVolumeM3,
    totalTankVolumeM3,
    recLengthM,
    recWidthM,
    recDepthM,
    absorptionFieldLengthM,
    infiltrationWellUnits,
    steps,
  };
}

// ============================================================
// 7. PLAMBING: DRAINASE AIR HUJAN & SRAH (SNI 8153:2015 & SNI 03-2453-2002)
// ============================================================
export function calculateDrainage(input: DrainageInput): DrainageResult {
  // Q = 0.00278 * C * I * A (Liter/detik)
  const totalRunoffLps = 0.00278 * input.runoffCoeffC * input.rainfallIntensityMmHr * input.catchmentAreaM2;
  const totalRunoffM3Hr = (totalRunoffLps * 3600) / 1000;
  const flowPerDownspoutLps = totalRunoffLps / Math.max(1, input.downspoutCount);

  const recommendedDownspoutMm =
    RAIN_DOWNSPOUT_CAPACITY.find((r) => r.maxFlowLps >= flowPerDownspoutLps)?.dnMm ?? 200;

  // Pipa horizontal utama menampung minimal 50% hingga 100% total aliran (asumsi 2 jalur kolektor utama jika multi-downspout, atau seluruh beban untuk pipa kolektor)
  const collectorFlowLps = input.downspoutCount >= 4 ? totalRunoffLps / 2 : totalRunoffLps;
  const recommendedHorizontalPipeMm =
    RAIN_HORIZONTAL_CAPACITY.find((r) =>
      input.gutterSlopePercent === 1
        ? r.slope1PctLps >= collectorFlowLps
        : r.slope2PctLps >= collectorFlowLps
    )?.dnMm ?? 250;

  // SNI 03-2453-2002: Volume andil banjir V_ab = 0.855 * C * A * R (m3)
  // dengan R = (I/1000) * t_hujan (meter)
  const rainfallDepthM = (input.rainfallIntensityMmHr / 1000) * input.rainDurationHr;
  const srahFloodVolumeM3 = 0.855 * input.runoffCoeffC * input.catchmentAreaM2 * rainfallDepthM;

  // Kapasitas 1 unit SRAH (storage + resapan selama durasi hujan)
  const radius = input.srahDiameterM / 2;
  const baseAreaM2 = Math.PI * radius * radius;
  const wallAreaM2 = Math.PI * input.srahDiameterM * input.srahDepthM;
  const srahSingleUnitVolumeM3 = baseAreaM2 * input.srahDepthM;
  const srahSingleUnitInfiltrationM3 =
    input.soilPermeabilityMPerHr * (baseAreaM2 + wallAreaM2 * 0.5) * input.rainDurationHr;

  const effectiveSingleCapacity = srahSingleUnitVolumeM3 + srahSingleUnitInfiltrationM3;
  const srahRequiredUnits = Math.max(1, Math.ceil(srahFloodVolumeM3 / Math.max(0.5, effectiveSingleCapacity)));

  const steps: FormulaStep[] = [
    {
      label: "Debit Limpasan Air Hujan Metode Rasional (Q)",
      formula: "Q = 0.00278 × C × I × A",
      substitution: `Q = 0.00278 × ${input.runoffCoeffC} × ${input.rainfallIntensityMmHr} mm/jam × ${formatInt(input.catchmentAreaM2)} m²`,
      result: `${formatNum(totalRunoffLps)} L/detik (${formatNum(totalRunoffM3Hr)} m³/jam)`,
      reference: "Metode Rasional (Uniform Plumbing Code / SNI 8153:2015)",
    },
    {
      label: "Ukuran Pipa Tegak (Downspout) & Saluran Horizontal",
      formula: "Qpipa = Q / Ndownspout ; Cek Tabel Kapasitas SNI 8153:2015",
      substitution: `Qpipa = ${formatNum(totalRunoffLps)} / ${input.downspoutCount} = ${formatNum(flowPerDownspoutLps)} L/detik (Slope ${input.gutterSlopePercent}%)`,
      result: `Pipa Tegak DN ${recommendedDownspoutMm} mm | Kolektor Horizontal DN ${recommendedHorizontalPipeMm} mm`,
      reference: "SNI 03-6481-2000 Tabel 7.33.5 hal. 105 & SNI 8153:2015",
    },
    {
      label: "Kebutuhan Sumur Resapan Air Hujan (SRAH)",
      formula: "Vab = 0.855 × C × A × R ; N_SRAH = Vab / (Vunit + Vresap)",
      substitution: `Vab = 0.855 × ${input.runoffCoeffC} × ${formatInt(input.catchmentAreaM2)} × ${formatNum(rainfallDepthM, 3)} m = ${formatNum(srahFloodVolumeM3)} m³`,
      result: `${srahRequiredUnits} Unit SRAH (Ø${input.srahDiameterM}m × H ${input.srahDepthM}m)`,
      reference: "SNI 03-2453-2002 (Metode Sunjoto) & Pergub Drainase",
    },
  ];

  return {
    totalRunoffLps,
    totalRunoffM3Hr,
    flowPerDownspoutLps,
    recommendedDownspoutMm,
    recommendedHorizontalPipeMm,
    srahFloodVolumeM3,
    srahSingleUnitVolumeM3,
    srahSingleUnitInfiltrationM3,
    srahRequiredUnits,
    steps,
  };
}

// ============================================================
// 8. PROTEKSI KEBAKARAN (SNI 03-1745-2000 & SNI 03-3989-2000)
// ============================================================
export function calculateFireProtection(input: FireProtectionInput): FireProtectionResult {
  const masses =
    input.syncFromGlobal && input.buildingMasses && input.buildingMasses.length > 0
      ? input.buildingMasses
      : [
          {
            id: "single",
            name: "Gedung Utama",
            floorAreaM2: input.areaPerFloorM2,
            floorCount: input.floorCount,
            roofAreaM2: input.areaPerFloorM2,
            populationCount: 0,
          },
        ];

  const totalAreaM2 = masses.reduce((sum, m) => sum + m.floorAreaM2 * m.floorCount, 0);
  const totalFloors = masses.reduce((sum, m) => sum + m.floorCount, 0);

  // APAR: Jarak tempuh maks 15m -> cakupan efektif ~200 m2/unit untuk ringan, 150 m2/unit untuk sedang; min 2 per lantai
  const aparCoverageM2 = input.hazardClass === "RINGAN" ? 200 : 150;
  const totalAparUnits = masses.reduce(
    (sum, m) => sum + Math.max(2, Math.ceil(m.floorAreaM2 / aparCoverageM2)) * m.floorCount,
    0
  );
  const aparPerFloor = Math.max(2, Math.round(totalAparUnits / Math.max(1, totalFloors)));
  const aparSpec =
    input.hazardClass === "RINGAN"
      ? "ABC Dry Chemical Powder 3.5 kg / CO2 (Panel Listrik)"
      : "ABC Dry Chemical Powder 6 kg / Foam";

  // Indoor Hydrant Box (IHB): 1 unit tiap 800-1000 m2 (panjang selang 30m + pancaran 5m)
  const ihbCoverageM2 = input.hazardClass === "RINGAN" ? 900 : 750;
  const totalIhbUnits = masses.reduce(
    (sum, m) => sum + Math.max(1, Math.ceil(m.floorAreaM2 / ihbCoverageM2)) * m.floorCount,
    0
  );
  const ihbPerFloor = Math.max(1, Math.round(totalIhbUnits / Math.max(1, totalFloors)));

  // Outdoor Pillar Hydrant: estimasi keliling tiap massa bangunan dibagi jarak antar pilar
  const pillarHydrantUnits = masses.reduce((sum, m) => {
    const approxPerimeterM = 4 * Math.sqrt(m.floorAreaM2 * 1.3);
    return sum + Math.max(2, Math.ceil(approxPerimeterM / input.pillarHydrantSpacingM));
  }, 0);

  // Debit Hydrant SNI 03-1745-2000: Kelas Ringan min 500 GPM, Kelas Sedang min 750 GPM
  const hydrantFlowGpm = input.hazardClass === "RINGAN" ? 500 : 750;
  const hydrantFlowLpm = hydrantFlowGpm * 3.78541;

  // Sprinkler Otomatis SNI 03-3989-2000
  const sprinklerCoveragePerHeadM2 = input.hazardClass === "RINGAN" ? 20 : 12;
  const totalSprinklerHeads = masses.reduce(
    (sum, m) => sum + Math.ceil(m.floorAreaM2 / sprinklerCoveragePerHeadM2) * m.floorCount,
    0
  );
  const sprinklerHeadsPerFloor = Math.max(
    1,
    Math.round(totalSprinklerHeads / Math.max(1, totalFloors))
  );

  // Debit Sprinkler rencana: Ringan (2.25 mm/min x 84 m2 ~ 50-150 GPM; praktik desain SNI min 250-500 GPM), Sedang (5.0 mm/min x 144 m2 ~ 200-500 GPM)
  const sprinklerFlowGpm = input.hazardClass === "RINGAN" ? 250 : 500;
  const sprinklerFlowLpm = sprinklerFlowGpm * 3.78541;

  const fireReserveHydrantM3 = (hydrantFlowLpm * input.hydrantDurationMin) / 1000;
  const fireReserveSprinklerM3 = (sprinklerFlowLpm * input.sprinklerDurationMin) / 1000;
  const totalFireReserveM3 = fireReserveHydrantM3 + fireReserveSprinklerM3;

  const totalPumpGpm = hydrantFlowGpm + (input.buildingHeightM >= 14 ? 0 : 0);
  const firePumpSpec = `Paket Pompa Kebakaran UL/FM: 1 Electric Main + 1 Diesel Standby @ ${hydrantFlowGpm} GPM (${formatInt(hydrantFlowLpm)} L/m) + 1 Jockey Pump 25 GPM`;

  const steps: FormulaStep[] = [
    {
      label: "Kebutuhan APAR & Indoor Hydrant Box (IHB)",
      formula: "NAPAR = Σ ⌈Alantai,m / Acakup⌉ × Lantai,m ; NIHB = Σ ⌈Alantai,m / AIHB⌉ × Lantai,m",
      substitution:
        masses.length > 1
          ? `${masses.length} massa bangunan (${masses.map((m) => `${m.name}: ${m.floorAreaM2}m²×${m.floorCount}lt`).join("; ")})`
          : `APAR: ⌈${masses[0].floorAreaM2}/${aparCoverageM2}⌉ = ${aparPerFloor}/lt ; IHB: ⌈${masses[0].floorAreaM2}/${ihbCoverageM2}⌉ = ${ihbPerFloor}/lt`,
      result: `${totalAparUnits} Unit APAR | ${totalIhbUnits} Unit IHB | ${pillarHydrantUnits} Pilar Hydrant`,
      reference: "SNI 03-1745-2000, NFPA 10/14 & Permenaker 04/1980",
    },
    {
      label: "Kebutuhan Kepala Sprinkler Otomatis",
      formula: "Nsprinkler = Σ (⌈Alantai,m / Acakup_head⌉ × Nlantai,m)",
      substitution:
        masses.length > 1
          ? `Total ${formatInt(totalAreaM2)} m² di ${masses.length} massa (Cakupan ${sprinklerCoveragePerHeadM2} m²/head)`
          : `Nsprinkler = ⌈${masses[0].floorAreaM2} / ${sprinklerCoveragePerHeadM2} m²⌉ × ${masses[0].floorCount} lantai`,
      result: `~${sprinklerHeadsPerFloor} head/lantai (Total ${formatInt(totalSprinklerHeads)} head; Debit ${sprinklerFlowGpm} GPM)`,
      reference: "SNI 03-3989-2000 & NFPA 13 (Automatic Sprinkler)",
    },
    {
      label: "Volume Tangki Cadangan Air Kebakaran (Fire Reserve GWT)",
      formula: "Vfire = (Qhydrant × Thydrant + Qsprinkler × Tsprinkler) / 1000",
      substitution: `Vfire = (${formatInt(hydrantFlowLpm)} × ${input.hydrantDurationMin} + ${formatInt(sprinklerFlowLpm)} × ${input.sprinklerDurationMin}) / 1000`,
      result: `${formatNum(totalFireReserveM3)} m³ (Hydrant ${formatNum(fireReserveHydrantM3)} m³ + Sprinkler ${formatNum(fireReserveSprinklerM3)} m³)`,
      reference: "PermenPU No. 26/PRT/M/2008 & NFPA 20 (Fire Pumps)",
    },
  ];

  return {
    totalAreaM2,
    aparPerFloor,
    totalAparUnits,
    aparSpec,
    ihbPerFloor,
    totalIhbUnits,
    pillarHydrantUnits,
    hydrantFlowGpm,
    hydrantFlowLpm,
    sprinklerCoveragePerHeadM2,
    sprinklerHeadsPerFloor,
    totalSprinklerHeads,
    sprinklerFlowGpm,
    sprinklerFlowLpm,
    fireReserveHydrantM3,
    fireReserveSprinklerM3,
    totalFireReserveM3,
    firePumpSpec,
    steps,
  };
}

// ============================================================
// 11. PENANGKAL PETIR (SNI 03-7015-2004 / IEC 62305)
// ============================================================
const STANDARD_BC_CABLE_MM2 = [10, 16, 25, 35, 50, 70, 95, 120, 150];

export function calculateLightningProtection(
  input: LightningProtectionInput
): LightningProtectionResult {
  const a = input.buildingLengthM;
  const b = input.buildingWidthM;
  const h = input.buildingHeightM;

  // Area cakupan ekivalen: Ae = a*b + 6*h*(a + b) + 9*pi*h^2
  const equivalentAreaAeM2 = a * b + 6 * h * (a + b) + 9 * Math.PI * h * h;

  // Densitas sambaran petir ke tanah: Ng = 0.04 * Td^1.25 (sambaran/km2/tahun)
  const groundFlashDensityNg = 0.04 * Math.pow(input.thunderstormDaysTd, 1.25);

  // Frekuensi rata-rata sambaran petir langsung ke bangunan: Nd = Ng * Ae * 10^-6
  const annualStrikeFrequencyNd = groundFlashDensityNg * equivalentAreaAeM2 * 1e-6;
  const needsLightningProtection = annualStrikeFrequencyNd > input.allowableFrequencyNc;

  const protectionLevelLabel =
    input.protectionRadiusR <= 20
      ? "Level I (Sangat Tinggi, R = 20 m)"
      : input.protectionRadiusR <= 30
      ? "Level II (Tinggi, R = 30 m)"
      : input.protectionRadiusR <= 45
      ? "Level III (Standar Gedung, R = 45 m)"
      : "Level IV (Umum, R = 60 m)";

  // R = I^0.75 => I = R^(1/0.75) (kA)
  const maxLightningCurrentKa = Math.pow(input.protectionRadiusR, 1 / 0.75);
  // Jarak sambar petir: Rs = 10 * I^0.65
  const strikingDistanceRsM = 10 * Math.pow(maxLightningCurrentKa, 0.65);

  // Luas penampang penghantar turun (down conductor) minimum berdasarkan arus & durasi gangguan
  const requiredConductorAreaMm2 = Math.max(
    16,
    maxLightningCurrentKa * 1000 * Math.sqrt(input.faultDurationSec / 54000)
  );
  const recommendedBcCableMm2 = pickStandardAtLeast(
    Math.max(25, requiredConductorAreaMm2),
    STANDARD_BC_CABLE_MM2
  );

  // Estimasi jumlah air terminal (splitzen / ESE) berdasarkan radius proteksi & luas atap
  const airTerminalCount = Math.max(
    1,
    Math.ceil((a * b) / (Math.PI * Math.pow(Math.min(30, input.protectionRadiusR * 0.5), 2)))
  );

  const steps: FormulaStep[] = [
    {
      label: "Area Cakupan Ekivalen Bangunan (Ae)",
      formula: "Ae = (a × b) + 6h(a + b) + 9πh²",
      substitution: `Ae = (${a} × ${b}) + 6(${h})(${a} + ${b}) + 9 × 3.1416 × ${h}²`,
      result: `${formatNum(equivalentAreaAeM2, 1)} m²`,
      reference: "SNI 03-7015-2004 Ps. 3 & IEC 62305-2",
    },
    {
      label: "Densitas (Ng) & Frekuensi Sambaran Petir (Nd)",
      formula: "Ng = 0.04 × Td^1.25 ; Nd = Ng × Ae × 10⁻⁶",
      substitution: `Ng = 0.04 × ${input.thunderstormDaysTd}^1.25 = ${formatNum(groundFlashDensityNg, 2)} /km²·th ; Nd = ${formatNum(groundFlashDensityNg, 2)} × ${formatNum(equivalentAreaAeM2, 1)} × 10⁻⁶`,
      result: `Nd = ${formatNum(annualStrikeFrequencyNd, 4)} /tahun (${needsLightningProtection ? `> Nc (${input.allowableFrequencyNc}) → WAJIB Proteksi` : `≤ Nc (${input.allowableFrequencyNc}) → Opsional`})`,
      reference: "SNI 03-7015-2004 Tabel Kebutuhan Proteksi",
    },
    {
      label: "Arus Petir Maksimum (I) & Jarak Sambar (Rs)",
      formula: "I = R^(1/0.75) ; Rs = 10 × I^0.65",
      substitution: `R = ${input.protectionRadiusR} m → I = ${formatNum(maxLightningCurrentKa, 1)} kA ; Rs = 10 × (${formatNum(maxLightningCurrentKa, 1)})^0.65`,
      result: `I = ${formatNum(maxLightningCurrentKa, 1)} kA | Rs = ${formatNum(strikingDistanceRsM, 1)} m`,
      reference: "IEC 62305 Rolling Sphere Method & PUIPP Indonesia",
    },
    {
      label: "Penentuan Kabel Penghantar Turun (Down Conductor)",
      formula: "A ≥ √(I² × t / K) ; Minimum SNI Tembaga (BC)",
      substitution: `Luas penampang hitung = ${formatNum(requiredConductorAreaMm2, 2)} mm²`,
      result: `Kabel Bare Copper (BC) ${recommendedBcCableMm2} mm² (${airTerminalCount} Air Terminal)`,
      reference: "SNI 03-7015-2004 & PUIL 2020 (Pentanahan ≤ 1 Ohm terpisah 20 m)",
    },
  ];

  return {
    equivalentAreaAeM2,
    groundFlashDensityNg,
    annualStrikeFrequencyNd,
    needsLightningProtection,
    protectionLevelLabel,
    maxLightningCurrentKa,
    strikingDistanceRsM,
    requiredConductorAreaMm2,
    recommendedBcCableMm2,
    airTerminalCount,
    steps,
  };
}

// ============================================================
// 12. ARUS LEMAH / LAL (FIRE ALARM, SOUND SYSTEM, PABX, CCTV)
// ============================================================
export function calculateLowCurrent(params: {
  totalAreaM2: number;
  floorCount: number;
  populationCount: number;
  ceilingHeightM?: number;
  cadBimDetectorOverride?: number;
  cadBimCctvOverride?: number;
}): LowCurrentResult {
  const area = Math.max(40, params.totalAreaM2);
  const floors = Math.max(1, params.floorCount);
  const ceilingH = Math.max(2.4, params.ceilingHeightM ?? 3.2);

  // SNI 03-3985-2000 Tabel 3 hal. 12 faktor pengali ketinggian langit-langit
  const heightMultiplierPct =
    ceilingH <= 3.0 ? 100 : ceilingH <= 3.6 ? 91 : ceilingH <= 4.2 ? 84 : ceilingH <= 4.8 ? 77 : 71;

  // Smoke detector efektif ~92 m2 x faktor tinggi; Heat detector untuk area utilitas/pantry/genset ~15% area
  const effSmokeCov = 92 * (heightMultiplierPct / 100);
  const estSmoke = Math.max(floors * 2, Math.ceil((area * 0.88) / effSmokeCov));
  const estHeat = Math.max(1, Math.ceil((area * 0.12) / 46));
  const rawDetectors =
    params.cadBimDetectorOverride && params.cadBimDetectorOverride > 0
      ? params.cadBimDetectorOverride
      : estSmoke + estHeat;
  const smokeDetectors =
    params.cadBimDetectorOverride && params.cadBimDetectorOverride > 0
      ? Math.max(1, Math.round(rawDetectors * 0.85))
      : estSmoke;
  const heatDetectors = Math.max(1, rawDetectors - smokeDetectors);
  const totalDetectorsWithSpare = Math.ceil(rawDetectors * 1.2); // +20% cadangan/margin
  const manualCallPoints = Math.max(floors, Math.ceil(area / 900));
  const alarmBells = manualCallPoints;
  const mcfaZones = Math.max(floors, Math.ceil(totalDetectorsWithSpare / 20));
  const fireAlarmUpsKva = 2;

  // Tata Suara / EVAC (SNI 03-3985-2000 Ps. 12.2.8.3)
  const ceilingSpeakers = Math.max(floors * 2, Math.ceil(area / 50));
  const boxSpeakers = Math.max(1, floors);
  const hornSpeakers = Math.max(2, Math.min(8, Math.ceil(Math.sqrt(area) / 12)));
  const soundTotalWatt = ceilingSpeakers * 3 + boxSpeakers * 6 + hornSpeakers * 15;
  const ampReqW = soundTotalWatt * 1.2;
  const recommendedAmplifierW = pickStandardAtLeast(ampReqW, [120, 240, 360, 480, 600, 1000, 1500, 2000]);
  // SPL check: SPLO 91 dB, P=3W (tapping), jarak dengar R=3m -> (91 + 10 log 3) - 20 log 3
  const splAt3mDb = Number((91 + 10 * Math.log10(3) - 20 * Math.log10(3)).toFixed(2));
  const soundUpsKva = 1;

  // Telepon & PABX (UU 32/1999 & Erlang-B: E = n x h / T)
  const telephoneExtensions = Math.max(4, Math.round(params.populationCount * 0.25));
  const telephoneWithSpare = Math.ceil(telephoneExtensions * 1.2);
  // 3 panggilan/jam/ext x durasi 3 menit pada 4 jam sibuk (240 mnt) -> E = (3*3*ext)/240
  const erlangTrafficE = Number(((3 * 3 * telephoneWithSpare) / (4 * 60)).toFixed(3));
  const recommendedTrunkLines = Math.max(2, Math.ceil(erlangTrafficE * 1.8) + 2);
  const extCap = pickStandardAtLeast(telephoneWithSpare, [16, 24, 32, 48, 64, 96, 128, 256, 512]);
  const pabxSpec = `PABX ${recommendedTrunkLines} Line / ${extCap} Ext + UPS 1 kVA`;

  // CCTV & NVR (PUIL 2020 & Perkap 01/2005)
  const indoorCameras =
    params.cadBimCctvOverride && params.cadBimCctvOverride > 0
      ? params.cadBimCctvOverride
      : Math.max(floors * 2, Math.ceil(area / 140));
  const outdoorCameras = Math.max(2, Math.min(12, Math.ceil(floors * 1.2)));
  const totalCamerasWithSpare = Math.ceil((indoorCameras + outdoorCameras) * 1.2);
  const nvr16ChUnits = Math.max(1, Math.ceil(totalCamerasWithSpare / 16));

  const steps: FormulaStep[] = [
    {
      label: "Penginderaan Kebakaran (Fire Alarm & MCFA)",
      formula: "Nsmoke = ⌈(0.88·A) / (92 × Fk_tinggi)⌉ ; Nheat = ⌈(0.12·A) / 46⌉ ; +20% Spare",
      substitution: `Luas ${formatInt(area)} m², Plafon ${formatNum(ceilingH, 1)} m (Fk = ${heightMultiplierPct}%), ${smokeDetectors} Smoke + ${heatDetectors} Heat`,
      result: `${totalDetectorsWithSpare} Detektor (dgn Spare 20%), ${manualCallPoints} TPM/Bell, MCFA ${mcfaZones} Zona`,
      reference: "SNI 03-3985-2000 Bab 5 & 11 (Tabel 3 hal. 12) & NFPA 72",
    },
    {
      label: "Sistem Tata Suara & Evakuasi Darurat (EVAC SPL)",
      formula: "P_amp ≥ 1.20 × ΣW_speaker ; SPL = (SPL0 + 10 log P) - 20 log R",
      substitution: `Total Speaker = ${formatInt(soundTotalWatt)} W ; SPL = (91 + 10 log 3) - 20 log 3 (R=3m)`,
      result: `Amplifier ${recommendedAmplifierW} W (SPL ${splAt3mDb} dB > Noise 70 dB) + UPS ${soundUpsKva} kVA`,
      reference: "SNI 03-3985-2000 Ps. 12.2.8.3 & NEC/2011",
    },
    {
      label: "Instalasi Telepon & Kapasitas PABX (Erlang-B)",
      formula: "E = (n × h) / T ; N_ext = Ext_aktif × 1.20",
      substitution: `Ext = ${telephoneExtensions} (+20% = ${telephoneWithSpare}) ; E = (3 × 3 × ${telephoneWithSpare}) / 240`,
      result: `Trafik E = ${erlangTrafficE} Erlang → ${pabxSpec}`,
      reference: "Tabel Trafik Erlang-B, UU No. 32/1999 & PUIL 2020",
    },
    {
      label: "Sistem Pengawasan CCTV & NVR",
      formula: "N_cam = (Cam_indoor + Cam_siteplan) × 1.20 ; NVR = ⌈N_cam / 16⌉",
      substitution: `Indoor ${indoorCameras} + Outdoor ${outdoorCameras} (+20% = ${totalCamerasWithSpare} Kamera IP)`,
      result: `${totalCamerasWithSpare} Kamera IP & ${nvr16ChUnits} Unit NVR 16-Channel`,
      reference: "PUIL 2020 (SNI 0225) & Perkap Metro Jaya No. 01/2005",
    },
  ];

  return {
    totalAreaM2: area,
    floorCount: floors,
    ceilingHeightM: ceilingH,
    heightMultiplierPct,
    smokeDetectors,
    heatDetectors,
    totalDetectorsWithSpare,
    manualCallPoints,
    alarmBells,
    mcfaZones,
    fireAlarmUpsKva,
    ceilingSpeakers,
    boxSpeakers,
    hornSpeakers,
    soundTotalWatt,
    recommendedAmplifierW,
    splAt3mDb,
    soundUpsKva,
    telephoneExtensions,
    telephoneWithSpare,
    erlangTrafficE,
    recommendedTrunkLines,
    pabxSpec,
    indoorCameras,
    outdoorCameras,
    totalCamerasWithSpare,
    nvr16ChUnits,
    steps,
  };
}

// ============================================================
// 13. TRANSPORTASI VERTIKAL / LIFT (SNI 03-6573-2001 & PUIL 2020)
// ============================================================
export function calculateElevator(input: ElevatorInput): ElevatorResult {
  const population = Math.max(1, input.populationCount);
  const nf = Math.max(1, Math.round(input.servedUpperFloors));
  const floorHeightM = Math.max(2.4, input.floorToFloorHeightM);
  const travelHeightM = Number((nf * floorHeightM).toFixed(1));
  const speed = Math.max(0.3, input.ratedSpeedMps);
  const capacityKg = Math.max(250, input.carCapacityKg);

  // SNI 03-6573-2001: rata-rata berat penumpang = 68 kg/orang; muatan efektif jam sibuk = 80%
  const nominalPersonsPerCar = Math.max(1, Math.floor(capacityKg / 68));
  const effectivePersonsPerCar = Number(Math.max(1, nominalPersonsPerCar * 0.8).toFixed(1));

  // Probable stops S & Highest reversal floor H_rev
  const probableStopsS = Number(
    (nf * (1 - Math.pow(1 - 1 / nf, effectivePersonsPerCar))).toFixed(2)
  );
  let sumPow = 0;
  for (let j = 1; j < nf; j++) {
    sumPow += Math.pow(j / nf, effectivePersonsPerCar);
  }
  const highestReversalFloorHrev = Number(Math.max(1, nf - sumPow).toFixed(2));

  // Round Trip Time (RTT)
  const travelTimeSec = (2 * highestReversalFloorHrev * floorHeightM) / speed;
  const stopDelaySec = speed / 0.8 + 4.2; // akselerasi/deselerasi + buka/tutup pintu
  const passengerTransferSec = 2.2 * effectivePersonsPerCar;
  const rawRttSec = 1.1 * (travelTimeSec + (probableStopsS + 1) * stopDelaySec + passengerTransferSec);
  const roundTripTimeSec = Number(Math.max(15, rawRttSec).toFixed(1));

  // 5-Minute Handling Capacity
  const unitHandlingCapacity5Min = Number(
    ((300 * effectivePersonsPerCar) / roundTripTimeSec).toFixed(1)
  );
  const requiredHc5Persons = Number(
    ((population * input.hc5TargetPercent) / 100).toFixed(1)
  );

  const unitsByCapacity = Math.max(1, Math.ceil(requiredHc5Persons / unitHandlingCapacity5Min));
  const unitsByWaitingTime = Math.max(
    1,
    Math.ceil(roundTripTimeSec / Math.max(15, input.maxWaitingTimeSec))
  );
  const recommendedUnitCount = Math.max(1, unitsByCapacity, unitsByWaitingTime);

  const finalUnitCount = input.manualUnitMode
    ? Math.max(0, Math.round(input.manualUnitCount))
    : recommendedUnitCount;

  const actualGhcPersons = Number((finalUnitCount * unitHandlingCapacity5Min).toFixed(1));
  const actualHc5Percent =
    population > 0 ? Number(((actualGhcPersons / population) * 100).toFixed(1)) : 0;
  const waitingIntervalSec =
    finalUnitCount > 0 ? Number((roundTripTimeSec / finalUnitCount).toFixed(1)) : 0;

  const sniStatus: "PASS" | "WARNING" =
    finalUnitCount > 0 &&
    actualGhcPersons >= requiredHc5Persons &&
    waitingIntervalSec <= input.maxWaitingTimeSec
      ? "PASS"
      : "WARNING";

  // Daya Mekanis & Listrik Lift (Traksi dengan Counterweight + PUIL 2020 Diversity)
  const cwRatio =
    input.driveType === "HYDRAULIC" ? 0 : Math.min(0.6, Math.max(0, input.counterweightBalanceRatio));
  const driveEff =
    input.driveType === "GEARLESS_VVVF"
      ? 0.85
      : input.driveType === "GEARED_VVVF"
      ? 0.72
      : 0.55;
  const unbalancedKg = capacityKg * (1 - cwRatio);
  const unitMechanicalKw = Number(((unbalancedKg * 9.81 * speed) / 1000).toFixed(2));
  const unitMotorKw = Number((unitMechanicalKw / driveEff + 1.0).toFixed(2)); // +1.0 kW kontrol & penerangan kabin
  const unitRatedKw = pickStandardAtLeast(unitMotorKw, STANDARD_MOTOR_KW);

  const totalInstalledKw = Number((finalUnitCount * unitRatedKw).toFixed(2));
  const diversityFactor =
    finalUnitCount <= 1
      ? 1.0
      : finalUnitCount === 2
      ? 0.9
      : finalUnitCount === 3
      ? 0.85
      : finalUnitCount <= 5
      ? 0.78
      : 0.72;
  const totalDemandKw = Number((totalInstalledKw * diversityFactor).toFixed(2));
  const powerFactor = 0.85;
  const totalApparentKva = Number((totalDemandKw / powerFactor).toFixed(2));
  const exactCurrentA =
    totalApparentKva > 0
      ? Number(((totalApparentKva * 1000) / (Math.sqrt(3) * 380)).toFixed(1))
      : 0;
  const recommendedBreakerA =
    finalUnitCount > 0 ? pickStandardAtLeast(Math.max(16, exactCurrentA * 1.25), STANDARD_BREAKER_RATINGS_A) : 0;

  const steps: FormulaStep[] = [
    {
      label: "1. Kapasitas Penumpang Kabin & Muatan Efektif 80%",
      formula: "P_nom = floor(C / 68 kg),  P_eff = 0.80 x P_nom",
      substitution: `floor(${formatInt(capacityKg)} / 68) = ${nominalPersonsPerCar} org -> P_eff = 0.80 x ${nominalPersonsPerCar}`,
      result: `${nominalPersonsPerCar} org nominal (${effectivePersonsPerCar} org efektif/trip)`,
      reference: "SNI 03-6573-2001",
    },
    {
      label: "2. Perkiraan Berhenti (S) & Lantai Pembalikan (H_rev)",
      formula: "S = Nf x [1 - (1 - 1/Nf)^P_eff],  H_rev = Nf - Sum((j/Nf)^P_eff)",
      substitution: `Nf = ${nf} lt atas lobi, tinggi/lt = ${floorHeightM} m (Travel ${travelHeightM} m)`,
      result: `S = ${probableStopsS} stops, H_rev = ${highestReversalFloorHrev}`,
      reference: "SNI 03-6573-2001",
    },
    {
      label: "3. Waktu Perjalanan Bolak-Balik (Round Trip Time / RTT)",
      formula: "RTT = 1.10 x [ (2 x H_rev x h)/v + (S + 1) x t_stop + 2.2 x P_eff ]",
      substitution: `v = ${speed} m/s -> 1.10 x [${travelTimeSec.toFixed(1)} + ${(probableStopsS + 1).toFixed(2)} x ${stopDelaySec.toFixed(1)} + ${passengerTransferSec.toFixed(1)}]`,
      result: `${roundTripTimeSec} detik / siklus`,
      reference: "SNI 03-6573-2001",
    },
    {
      label: "4. Kebutuhan Jumlah Lift (HC5 & Waktu Tunggu) vs Pilihan Unit",
      formula: "HC5_req = PB x (%HC5/100); UHC = (300 x P_eff)/RTT; N_auto = max(ceil(HC5_req/UHC), ceil(RTT/W_max))",
      substitution: `HC5_req = ${requiredHc5Persons} org/5m, UHC = ${unitHandlingCapacity5Min} org/5m | N_cap=${unitsByCapacity}, N_wait=${unitsByWaitingTime}`,
      result: input.manualUnitMode
        ? `Manual: ${finalUnitCount} unit (Rek. SNI: ${recommendedUnitCount} unit) | Tunggu = ${waitingIntervalSec} dtk`
        : `Otomatis SNI: ${finalUnitCount} unit | GHC = ${actualGhcPersons} org/5m (${actualHc5Percent}%), Tunggu = ${waitingIntervalSec} dtk`,
      reference: "SNI 03-6573-2001",
    },
    {
      label: "5. Daya Motor Traksi per Unit Lift",
      formula: "P_motor = [ C x (1 - cwRatio) x 9.81 x v / (1000 x eta) ] + 1.0 kW aux",
      substitution: `[${capacityKg} x (1 - ${cwRatio}) x 9.81 x ${speed} / (1000 x ${driveEff})] + 1.0 = ${unitMotorKw} kW`,
      result: `Motor Standar ${unitRatedKw} kW / unit`,
      reference: "SNI 03-6573-2001 & PUIL 2020",
    },
    {
      label: "6. Total Daya Terpasang, Faktor Keserempakan & Arus MDP",
      formula: "P_demand = N x P_unit x DF_lift; S = P_demand / 0.85; In = S x 1000 / (sqrt(3) x 380)",
      substitution: `${finalUnitCount} x ${unitRatedKw} kW x DF ${diversityFactor} = ${totalDemandKw} kW -> S = ${totalApparentKva} kVA`,
      result: `Demand ${totalDemandKw} kW (${totalApparentKva} kVA) | In = ${exactCurrentA} A -> MCCB ${recommendedBreakerA} A`,
      reference: "PUIL 2020 / SNI 0225:2020",
    },
  ];

  return {
    nominalPersonsPerCar,
    effectivePersonsPerCar,
    travelHeightM,
    probableStopsS,
    highestReversalFloorHrev,
    roundTripTimeSec,
    unitHandlingCapacity5Min,
    requiredHc5Persons,
    unitsByCapacity,
    unitsByWaitingTime,
    recommendedUnitCount,
    finalUnitCount,
    isManualCount: input.manualUnitMode,
    actualGhcPersons,
    actualHc5Percent,
    waitingIntervalSec,
    sniStatus,
    unitMechanicalKw,
    unitMotorKw,
    unitRatedKw,
    totalInstalledKw,
    diversityFactor,
    totalDemandKw,
    totalApparentKva,
    nominalCurrentA: exactCurrentA,
    recommendedBreakerA,
    steps,
  };
}

// ============================================================
// EQUIPMENT SCHEDULE GENERATOR FOR EXECUTIVE SUMMARY & PDF
// ============================================================
export function buildEquipmentSchedule(params: {
  global: GlobalProjectConfig;
  lighting: LightingResult;
  electrical: ElectricalResult;
  water: WaterSupplyResult;
  pump: PumpResult;
  hvac: HvacResult;
  sanitation: SanitationResult;
  drainage: DrainageResult;
  fire: FireProtectionResult;
  lightningProtection?: LightningProtectionResult;
  lowCurrent?: LowCurrentResult;
  elevator?: ElevatorResult;
}): EquipmentScheduleItem[] {
  const {
    lighting,
    electrical,
    water,
    pump,
    hvac,
    sanitation,
    drainage,
    fire,
    lightningProtection,
    lowCurrent,
    elevator,
  } = params;
  const items: EquipmentScheduleItem[] = [
    {
      system: "Plambing - Tangki Air (L-03)",
      tag: "GWT / RT",
      description: "Ground Water Tank & Roof Tank",
      qty: "1 + 1 unit",
      capacity: `GWT ${formatNum(water.gwtTotalWithFireM3)} m³ | Roof Tank ${formatNum(water.roofTankVeM3)} m³`,
      standardRef: "SNI 8153:2015",
    },
    {
      system: "Plambing - Pompa Transfer (L-04/L-06)",
      tag: "PMP-TR",
      description: "Pompa Transfer Air Bersih (1 Duty + 1 Standby)",
      qty: "2 unit",
      capacity: `${formatNum(pump.flowRateM3Hr)} m³/jam, H=${formatNum(pump.totalDynamicHeadM, 1)} m, ${pump.recommendedMotorKw} kW`,
      standardRef: "SNI 8153:2015",
    },
    {
      system: "Plambing - Pompa Booster (L-05)",
      tag: "PMP-BST",
      description: "Pompa Booster Parallel Alternated (1 Duty + 1 Standby)",
      qty: "2 unit",
      capacity: `${pump.boosterFlowLpm} L/mnt, H=${pump.boosterHeadM} m, ${pump.boosterMotorKw} kW`,
      standardRef: "SNI 8153:2015",
    },
    {
      system: "Plambing - Air Limbah (L-07)",
      tag: "STP-01",
      description: "Instalasi Pengolahan Air Limbah / Tangki Septik",
      qty: "1 unit",
      capacity: `Vol. ${formatNum(sanitation.totalTankVolumeM3)} m³ (${sanitation.recLengthM}×${sanitation.recWidthM}×${sanitation.recDepthM} m)`,
      standardRef: "SNI 2398:2017",
    },
    {
      system: "Plambing - Air Hujan (L-08)",
      tag: "SRAH",
      description: `Pipa Tegak DN${drainage.recommendedDownspoutMm} & Sumur Resapan Air Hujan`,
      qty: `${drainage.srahRequiredUnits} unit SRAH`,
      capacity: `Runoff ${formatNum(drainage.totalRunoffLps)} L/det`,
      standardRef: "SNI 03-2453-2002",
    },
    {
      system: "Mekanikal - HVAC (L-09)",
      tag: "AC-SYS",
      description: hvac.recommendedSystem,
      qty: "1 sistem",
      capacity: `${formatNum(hvac.totalCoolingTr)} TR (${formatInt(hvac.totalCoolingBtuHr)} BTU/h) | FA ${formatInt(hvac.totalFreshAirCmh)} CMH`,
      standardRef: "SNI 6390:2020",
    },
    {
      system: "Elektrikal - Penerangan (L-10)",
      tag: "LMP-01",
      description: "Armatur Lampu Gedung Utama",
      qty: `${formatInt(lighting.totalLampCount)} unit`,
      capacity: `${formatNum(lighting.totalBuildingLightingKw)} kW (LPD ${formatNum(lighting.lpdWattPerM2)} W/m²)`,
      standardRef: "SNI 6197:2020",
    },
    ...(lightningProtection
      ? [
          {
            system: "Proteksi Petir (L-11)",
            tag: "LGT-01",
            description: "Air Terminal & Down Conductor Penangkal Petir",
            qty: `${lightningProtection.airTerminalCount} titik`,
            capacity: `Kabel BC ${lightningProtection.recommendedBcCableMm2} mm² (I = ${formatNum(lightningProtection.maxLightningCurrentKa, 1)} kA, R=${lightningProtection.strikingDistanceRsM.toFixed(0)}m)`,
            standardRef: "SNI 03-7015-2004",
          },
        ]
      : []),
    {
      system: "Elektrikal - MDP & Trafo",
      tag: "TRF-01",
      description: `Transformator & Panel Utama (${electrical.breakerType} ${electrical.recommendedBreakerA} A)`,
      qty: "1 set",
      capacity: `Trafo ${electrical.recommendedTrafoKva} kVA / Kabel ${electrical.recommendedCableMm2}`,
      standardRef: "PUIL 2020 / SNI 0225",
    },
    {
      system: "Elektrikal - Genset",
      tag: "GEN-01",
      description: electrical.isHospitalEssentialNote
        ? "Diesel Generator Set (Hospital Essential Grade)"
        : "Diesel Generator Set Standby (AMF/ATS)",
      qty: "1 unit",
      capacity: `${electrical.recommendedGensetKva} kVA`,
      standardRef: "PUIL 2020",
    },
    {
      system: "Proteksi Kebakaran",
      tag: "FP-SYS",
      description: "Pompa Kebakaran, Hydrant, Sprinkler & APAR",
      qty: `${fire.totalIhbUnits} IHB / ${fire.totalAparUnits} APAR`,
      capacity: `Fire Tank ${formatNum(fire.totalFireReserveM3)} m³ | ${formatInt(fire.totalSprinklerHeads)} Head`,
      standardRef: "SNI 03-1745 & 3989",
    },
    ...(lowCurrent
      ? [
          {
            system: "Arus Lemah - Fire Alarm",
            tag: "MCFA-01",
            description: "Panel Kontrol Kebakaran, Smoke/Heat Detector, TPM & UPS",
            qty: `${lowCurrent.totalDetectorsWithSpare} detektor`,
            capacity: `${lowCurrent.mcfaZones} Zona, ${lowCurrent.manualCallPoints} TPM, UPS ${lowCurrent.fireAlarmUpsKva} kVA`,
            standardRef: "SNI 03-3985-2000 & NFPA 72",
          },
          {
            system: "Arus Lemah - Tata Suara & CCTV/PABX",
            tag: "LAL-SYS",
            description: "Power Amplifier EVAC, PABX Telepon & NVR CCTV",
            qty: `${lowCurrent.totalCamerasWithSpare} CCTV / ${lowCurrent.nvr16ChUnits} NVR`,
            capacity: `Amp ${lowCurrent.recommendedAmplifierW} W | ${lowCurrent.pabxSpec}`,
            standardRef: "SNI 03-3985 & Erlang-B / PUIL",
          },
        ]
      : []),
    ...(elevator && elevator.finalUnitCount > 0
      ? [
          {
            system: "Transportasi Vertikal - Lift (L-15)",
            tag: "LFT-01",
            description: `Passenger Elevator (${elevator.isManualCount ? "Input Manual" : "Otomatis SNI"})`,
            qty: `${elevator.finalUnitCount} unit`,
            capacity: `${elevator.nominalPersonsPerCar} org | ${elevator.unitRatedKw} kW/unit (Demand ${elevator.totalDemandKw} kW, Tunggu ${elevator.waitingIntervalSec}s)`,
            standardRef: "SNI 03-6573-2001 & PUIL 2020",
          },
        ]
      : []),
  ];
  return items;
}

export function getCityById(cityId: string) {
  return INDONESIAN_CITIES.find((c) => c.id === cityId) ?? INDONESIAN_CITIES[0];
}

export function getTypologyPreset(typology: BuildingTypologyId) {
  return BUILDING_TYPOLOGIES[typology];
}

// ============================================================
// 14. OTTV SELUBUNG BANGUNAN (SNI 6389:2020)
// ============================================================
export function calculateOttv(input: OttvInput): OttvResult {
  const safeFacades = input.facades && input.facades.length > 0 ? input.facades : [];
  const facadeResults: OttvFacadeResult[] = safeFacades.map((f) => {
    const grossWallAreaM2 = Math.max(0.1, Number(f.grossWallAreaM2 || 0));
    const windowAreaM2 = Math.min(grossWallAreaM2, Math.max(0, Number(f.windowAreaM2 || 0)));
    const opaqueWallAreaM2 = Math.max(0, grossWallAreaM2 - windowAreaM2);
    const wwr = windowAreaM2 / grossWallAreaM2;
    const sfInfo = OTTV_SOLAR_FACTORS[f.orientation] ?? OTTV_SOLAR_FACTORS.U;

    const alpha = Math.max(0.05, Number(f.wallAbsorptanceAlpha || input.wallAbsorptanceAlpha || 0.3));
    const uw = Math.max(0.1, Number(f.wallUValueWm2K || input.wallUValueWm2K || 2.76));
    const tdEk = Math.max(1, Number(f.tdEkK || input.tdEkK || 12));
    const uf = Math.max(0.1, Number(f.windowUValueWm2K || input.windowUValueWm2K || 3.8));
    const deltaT = Math.max(1, Number(f.deltaTK || input.deltaTK || 5));
    const sc = Math.max(0.05, Number(f.shadingCoeffSc || input.shadingCoeffSc || 0.42));
    const shf = Math.min(1, Math.max(0.1, Number(f.externalShadingFactor || input.externalShadingFactor || 1)));

    const wallConductionWm2 = alpha * uw * (1 - wwr) * tdEk;
    const fenConductionWm2 = uf * wwr * deltaT;
    const solarRadiationWm2 = sc * shf * wwr * sfInfo.sfWm2;
    const ottvWm2 = wallConductionWm2 + fenConductionWm2 + solarRadiationWm2;
    const heatGainW = grossWallAreaM2 * ottvWm2;

    return {
      id: f.id,
      orientation: f.orientation,
      orientationLabel: sfInfo.label,
      solarFactorSf: sfInfo.sfWm2,
      grossWallAreaM2: Number(grossWallAreaM2.toFixed(2)),
      windowAreaM2: Number(windowAreaM2.toFixed(2)),
      opaqueWallAreaM2: Number(opaqueWallAreaM2.toFixed(2)),
      wwr: Number(wwr.toFixed(4)),
      wallConductionWm2: Number(wallConductionWm2.toFixed(2)),
      fenConductionWm2: Number(fenConductionWm2.toFixed(2)),
      solarRadiationWm2: Number(solarRadiationWm2.toFixed(2)),
      ottvWm2: Number(ottvWm2.toFixed(2)),
      heatGainW: Number(heatGainW.toFixed(1)),
    };
  });

  const totalFacadeAreaM2 = facadeResults.reduce((s, r) => s + r.grossWallAreaM2, 0);
  const totalOpaqueWallAreaM2 = facadeResults.reduce((s, r) => s + r.opaqueWallAreaM2, 0);
  const totalWindowAreaM2 = facadeResults.reduce((s, r) => s + r.windowAreaM2, 0);
  const averageWwrPercent =
    totalFacadeAreaM2 > 0 ? (totalWindowAreaM2 / totalFacadeAreaM2) * 100 : 0;

  const weightedWallConductionWm2 =
    totalFacadeAreaM2 > 0
      ? facadeResults.reduce((s, r) => s + r.wallConductionWm2 * r.grossWallAreaM2, 0) /
        totalFacadeAreaM2
      : 0;
  const weightedFenConductionWm2 =
    totalFacadeAreaM2 > 0
      ? facadeResults.reduce((s, r) => s + r.fenConductionWm2 * r.grossWallAreaM2, 0) /
        totalFacadeAreaM2
      : 0;
  const weightedSolarRadiationWm2 =
    totalFacadeAreaM2 > 0
      ? facadeResults.reduce((s, r) => s + r.solarRadiationWm2 * r.grossWallAreaM2, 0) /
        totalFacadeAreaM2
      : 0;

  const overallOttvWm2 =
    weightedWallConductionWm2 + weightedFenConductionWm2 + weightedSolarRadiationWm2;
  const totalEnvelopeHeatGainKw = (overallOttvWm2 * totalFacadeAreaM2) / 1000;
  const maxLimitWm2 = OTTV_MAX_LIMIT_WM2;
  const marginWm2 = maxLimitWm2 - overallOttvWm2;
  const sniStatus: "PASS" | "WARNING" = overallOttvWm2 <= maxLimitWm2 ? "PASS" : "WARNING";

  const dominantComponent: OttvResult["dominantComponent"] =
    weightedSolarRadiationWm2 >= weightedWallConductionWm2 &&
    weightedSolarRadiationWm2 >= weightedFenConductionWm2
      ? "Radiasi Matahari"
      : weightedWallConductionWm2 >= weightedFenConductionWm2
      ? "Konduksi Dinding"
      : "Konduksi Kaca";

  const worstFacade = facadeResults.reduce<OttvFacadeResult | null>(
    (max, cur) => (!max || cur.ottvWm2 > max.ottvWm2 ? cur : max),
    null
  );

  const steps: FormulaStep[] = [
    {
      label: "1. Konduksi Panas Melalui Dinding Masif (Tak Tembus Cahaya)",
      formula: "Qw = α × Uw × (1 - WWR) × TDEk",
      substitution: `Rerata tertimbang ${facadeResults.length} sisi | α=${formatNum(input.wallAbsorptanceAlpha, 2)}, Uw=${formatNum(input.wallUValueWm2K, 2)} W/m²K, TDEk=${formatNum(input.tdEkK, 1)} K, WWR=${formatNum(averageWwrPercent, 1)}%`,
      result: `${formatNum(weightedWallConductionWm2, 2)} W/m²`,
      reference: "SNI 6389:2020 (Konservasi Energi Selubung Bangunan)",
    },
    {
      label: "2. Konduksi Panas Melalui Sistem Fenestrasi (Kaca & Kusen)",
      formula: "Qf = Uf × WWR × ΔT",
      substitution: `Uf=${formatNum(input.windowUValueWm2K, 2)} W/m²K × WWR=${formatNum(averageWwrPercent / 100, 3)} × ΔT=${formatNum(input.deltaTK, 1)} K`,
      result: `${formatNum(weightedFenConductionWm2, 2)} W/m²`,
      reference: "SNI 6389:2020 (ΔT desain selubung standar = 5 K)",
    },
    {
      label: "3. Perolehan Panas Radiasi Matahari Melalui Kaca",
      formula: "Qs = (SC × SHF) × WWR × SF_orientasi",
      substitution: `SC=${formatNum(input.shadingCoeffSc, 2)} × SHF=${formatNum(input.externalShadingFactor, 2)} | Total Luas Kaca ${formatInt(totalWindowAreaM2)} m² dari ${formatInt(totalFacadeAreaM2)} m²`,
      result: `${formatNum(weightedSolarRadiationWm2, 2)} W/m²`,
      reference: "SNI 6389:2020 Tabel Faktor Radiasi Matahari (SF)",
    },
    {
      label: "4. Nilai OTTV Total Selubung Bangunan (Rata-rata Tertimbang)",
      formula: "OTTV_total = Σ(A_oi × OTTV_i) / ΣA_oi ≤ 35,0 W/m²",
      substitution: `(${formatNum(weightedWallConductionWm2, 2)} + ${formatNum(weightedFenConductionWm2, 2)} + ${formatNum(weightedSolarRadiationWm2, 2)}) W/m²${worstFacade ? ` | Sisi tertinggi: ${worstFacade.orientationLabel} (${formatNum(worstFacade.ottvWm2, 2)} W/m²)` : ""}`,
      result: `${formatNum(overallOttvWm2, 2)} W/m² (${sniStatus === "PASS" ? `MEMENUHI ≤ 35 W/m²` : `MELEBIHI +${formatNum(Math.abs(marginWm2), 2)} W/m²`})`,
      reference: "SNI 6389:2020 Pasal Persyaratan Maksimum OTTV ≤ 35 W/m²",
    },
  ];

  return {
    totalFacadeAreaM2: Number(totalFacadeAreaM2.toFixed(1)),
    totalOpaqueWallAreaM2: Number(totalOpaqueWallAreaM2.toFixed(1)),
    totalWindowAreaM2: Number(totalWindowAreaM2.toFixed(1)),
    averageWwrPercent: Number(averageWwrPercent.toFixed(1)),
    weightedWallConductionWm2: Number(weightedWallConductionWm2.toFixed(2)),
    weightedFenConductionWm2: Number(weightedFenConductionWm2.toFixed(2)),
    weightedSolarRadiationWm2: Number(weightedSolarRadiationWm2.toFixed(2)),
    overallOttvWm2: Number(overallOttvWm2.toFixed(2)),
    totalEnvelopeHeatGainKw: Number(totalEnvelopeHeatGainKw.toFixed(2)),
    maxLimitWm2,
    marginWm2: Number(marginWm2.toFixed(2)),
    sniStatus,
    dominantComponent,
    facades: facadeResults,
    steps,
  };
}
