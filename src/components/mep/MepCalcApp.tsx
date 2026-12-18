"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import {
  Activity,
  ArrowUpDown,
  Building2,
  CheckCircle2,
  CloudLightning,
  CloudRain,
  Compass,
  Container,
  Droplets,
  Flame,
  Gauge,
  History,
  Layers,
  LayoutDashboard,
  Leaf,
  Lightbulb,
  Play,
  Printer,
  Radio,
  Snowflake,
  Sun,
  Waves,
  Wind,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  buildEquipmentSchedule,
  calculateDrainage,
  calculateElectrical,
  calculateElevator,
  calculateFireProtection,
  calculateHvac,
  calculateLighting,
  calculateLightningProtection,
  calculateLowCurrent,
  calculateOttv,
  calculatePump,
  calculateSanitation,
  calculateWaterSupply,
} from "@/lib/sni/calculations";
import {
  buildDefaultOttvInput,
  buildDefaultsForTypology,
  deriveMassGeometryFromRooms,
  PATENTED_MEP_CONSULTANT,
  summarizeBuildingMasses,
  type AllModuleInputs,
} from "@/lib/sni/defaults";
import {
  loadEffectiveBghReportData,
  type AcSystemKind,
  type BghMepSyncSnapshot,
} from "@/lib/sni/bgh";
import {
  CO2_STORAGE_KEY,
  createDefaultCo2Config,
  evaluateCo2Ventilation,
  type Co2ProjectConfig,
} from "@/lib/sni/co2Ventilation";
import { exportEngineeringReportPdf, type PdfExportPayload } from "@/lib/sni/exportPdf";
import { exportEngineeringReportWord } from "@/lib/sni/exportWord";
import {
  calculateRttv,
  createDefaultRttvConfig,
  RTTV_STORAGE_KEY,
  type RttvProjectConfig,
} from "@/lib/sni/rttv";
import {
  calculateWaterBalance,
  createDefaultWaterBalanceInput,
  WATER_BALANCE_STORAGE_KEY,
  type WaterBalanceInput,
} from "@/lib/sni/waterBalance";
import {
  clearAllHistoryEntries,
  deleteHistoryEntry,
  loadActiveSession,
  loadHistoryEntries,
  saveActiveSession,
  saveHistoryEntry,
  type CalculationHistoryEntry,
} from "@/lib/sni/historyStorage";
import {
  BUILDING_TYPOLOGIES,
  ELEVATOR_SNI_DEFAULTS_BY_TYPOLOGY,
  INDONESIAN_CITIES,
} from "@/lib/sni/presets";
import type {
  BuildingTypologyId,
  DrainageInput,
  ElevatorInput,
  GlobalProjectConfig,
  ImportedLightingRoom,
  OttvInput,
} from "@/lib/sni/types";
import { cn, formatNum } from "@/lib/utils";
import { ExecutiveSummary } from "./ExecutiveSummary";
import { ExportMenuButton } from "./ExportMenuButton";
import { GlobalProjectPanel } from "./GlobalProjectPanel";
import { HistoryPanel } from "./HistoryPanel";
import { Module1Lighting } from "./Module1Lighting";
import { Module2Electrical } from "./Module2Electrical";
import { Module3WaterSupply } from "./Module3WaterSupply";
import { Module4Pump } from "./Module4Pump";
import { Module5Hvac } from "./Module5Hvac";
import { Module6Sanitation } from "./Module6Sanitation";
import { Module7Drainage } from "./Module7Drainage";
import { Module8Fire } from "./Module8Fire";
import { ModuleL01BuildingData } from "./ModuleL01BuildingData";
import { ModuleL11LightningProtection } from "./ModuleL11LightningProtection";
import { ModuleL14LowCurrent } from "./ModuleL14LowCurrent";
import { ModuleL15Elevator } from "./ModuleL15Elevator";
import { ModuleL16Ottv } from "./ModuleL16Ottv";
import { ModuleL17Bgh } from "./ModuleL17Bgh";
import { ModuleL18Co2Sensor } from "./ModuleL18Co2Sensor";
import { ModuleRttv } from "./ModuleRttv";
import { ModuleWaterBalance } from "./ModuleWaterBalance";
import { PrintableReportSheet } from "./PrintableReportSheet";

type ModuleTabId =
  | "summary"
  | "building"
  | "water"
  | "tank"
  | "pump"
  | "booster"
  | "pump_head"
  | "sanitation"
  | "drainage"
  | "hvac"
  | "lighting"
  | "lightning"
  | "electrical"
  | "fire"
  | "low_current"
  | "elevator"
  | "ottv"
  | "rttv"
  | "water_balance"
  | "bgh"
  | "co2_ventilation"
  | "history";

const NAV_ITEMS: {
  id: ModuleTabId;
  code: string;
  label: string;
  sni: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: "summary", code: "00", label: "Ringkasan & Pengesahan", sni: "Daftar L-01..L-17", icon: LayoutDashboard },
  { id: "history", code: "HS", label: "Histori Perhitungan", sni: "Auto-Save Lokal", icon: History },
  { id: "building", code: "L-01", label: "Data Bangunan", sni: "Massa, Excel & CAD", icon: Building2 },
  { id: "water", code: "L-02", label: "Air Bersih", sni: "SNI 03-7065-2005", icon: Droplets },
  { id: "tank", code: "L-03", label: "GWT & Roof Tank", sni: "SNI 8153:2015", icon: Container },
  { id: "pump", code: "L-04", label: "Daya Pompa", sni: "Pompa Transfer", icon: Gauge },
  { id: "booster", code: "L-05", label: "Pompa Booster", sni: "Parallel Alternated", icon: Activity },
  { id: "pump_head", code: "L-06", label: "Head Pump & Power", sni: "Hazen-Williams", icon: Gauge },
  { id: "sanitation", code: "L-07", label: "Air Limbah (STP)", sni: "SNI 2398:2017", icon: Waves },
  { id: "drainage", code: "L-08", label: "Air Hujan & Resapan", sni: "SNI 8153 / 03-2453", icon: CloudRain },
  { id: "hvac", code: "L-09", label: "Beban Pendinginan", sni: "SNI 6390:2020", icon: Snowflake },
  { id: "lighting", code: "L-10", label: "Beban Penerangan", sni: "SNI 6197:2020", icon: Lightbulb },
  { id: "lightning", code: "L-11", label: "Penangkal Petir", sni: "SNI 03-7015-2004", icon: CloudLightning },
  { id: "electrical", code: "L-12", label: "Skedul Beban Listrik", sni: "PUIL 2020", icon: Zap },
  { id: "fire", code: "L-13", label: "Proteksi Kebakaran", sni: "SNI 03-1745", icon: Flame },
  { id: "low_current", code: "L-14", label: "Arus Lemah (LAL)", sni: "SNI 03-3985 & CCTV", icon: Radio },
  { id: "elevator", code: "L-15", label: "Kebutuhan Lift", sni: "SNI 03-6573-2001", icon: ArrowUpDown },
  { id: "co2_ventilation", code: "CO₂", label: "Sensor CO2 & DCV", sni: "Permen PUPR 21/2021 · SNI 6390", icon: Wind },
  { id: "ottv", code: "L-16", label: "OTTV Selubung", sni: "SNI 6389:2020", icon: Sun },
  { id: "rttv", code: "RTTV", label: "RTTV Atap", sni: "SNI 6389:2020", icon: Layers },
  { id: "water_balance", code: "W-BAL", label: "Neraca Air BGH", sni: "SNI 8153 · PUPR 21/2021", icon: Droplets },
  { id: "bgh", code: "L-17", label: "Audit BGH (31 Item)", sni: "Permen PUPR 21/2021", icon: Leaf },
];

function resolveDrainageSyncInput(
  base: DrainageInput,
  syncedRoofAreaM2: number,
  syncedRainfallMmHr: number
): DrainageInput {
  const autoArea = base.syncCatchmentArea ?? base.syncFromGlobal;
  const autoRain = base.syncRainfallIntensity ?? base.syncFromGlobal;
  return {
    ...base,
    catchmentAreaM2: autoArea ? syncedRoofAreaM2 : base.catchmentAreaM2,
    rainfallIntensityMmHr: autoRain ? syncedRainfallMmHr : base.rainfallIntensityMmHr,
  };
}

function synchronizeInputsForRun(
  draft: AllModuleInputs,
  prevGlobal?: GlobalProjectConfig
): AllModuleInputs {
  const cad = draft.global.cadBimAnalysis;
  const preset = BUILDING_TYPOLOGIES[draft.global.typology];

  let nextGlobal: GlobalProjectConfig = {
    ...draft.global,
    engineerName: PATENTED_MEP_CONSULTANT,
  };

  if (cad?.enabled && cad.applyGeometryToMass && cad.metrics.totalAreaM2 > 0) {
    const firstMass = nextGlobal.buildingMasses[0] ?? {
      id: "mass-1",
      name: "Massa 1 (Gedung CAD/BIM)",
      floorAreaM2: 800,
      floorCount: 1,
      roofAreaM2: 800,
      populationCount: 80,
    };
    const floors = Math.max(1, cad.metrics.floorCount || firstMass.floorCount);
    const floorArea = Math.max(20, Math.round(cad.metrics.totalAreaM2 / floors));
    const pop = nextGlobal.autoPopulation
      ? Math.max(1, Math.round((floorArea * floors) / preset.occupantDensityM2PerPerson))
      : firstMass.populationCount;
    const updatedMasses = [
      {
        ...firstMass,
        floorAreaM2: floorArea,
        floorCount: floors,
        roofAreaM2: Math.max(20, cad.metrics.roofAreaM2 || floorArea),
        populationCount: pop,
      },
      ...nextGlobal.buildingMasses.slice(1),
    ];
    const nextStats = summarizeBuildingMasses(updatedMasses);
    nextGlobal = {
      ...nextGlobal,
      buildingMasses: updatedMasses,
      floorAreaM2: updatedMasses.length === 1 ? floorArea : nextStats.avgFloorAreaM2,
      floorCount: nextStats.maxFloorCount,
      roofAreaM2: nextStats.totalRoofAreaM2,
      populationCount: nextStats.totalPopulation,
    };
  }

  const stats = summarizeBuildingMasses(nextGlobal.buildingMasses);
  const prevStats = prevGlobal ? summarizeBuildingMasses(prevGlobal.buildingMasses) : stats;

  const geometryChanged =
    !prevGlobal ||
    stats.totalBuildingAreaM2 !== prevStats.totalBuildingAreaM2 ||
    stats.maxFloorCount !== prevStats.maxFloorCount ||
    stats.totalRoofAreaM2 !== prevStats.totalRoofAreaM2 ||
    stats.massCount !== prevStats.massCount ||
    cad?.enabled !== prevGlobal.cadBimAnalysis?.enabled;
  const cityChanged = !prevGlobal || nextGlobal.cityId !== prevGlobal.cityId;
  const climateUpdated =
    nextGlobal.historicalClimate?.fetchedAtIso !== prevGlobal?.historicalClimate?.fetchedAtIso ||
    nextGlobal.historicalClimate?.useTemperatureData !==
      prevGlobal?.historicalClimate?.useTemperatureData ||
    nextGlobal.historicalClimate?.maxOutdoorTempC !== prevGlobal?.historicalClimate?.maxOutdoorTempC;
  const roomsChanged =
    !prevGlobal ||
    JSON.stringify(nextGlobal.importedRooms) !== JSON.stringify(prevGlobal.importedRooms);

  const city =
    INDONESIAN_CITIES.find((c) => c.id === nextGlobal.cityId) ?? INDONESIAN_CITIES[0];
  const activeOutdoorTempC =
    nextGlobal.historicalClimate?.cityId === nextGlobal.cityId &&
    nextGlobal.historicalClimate.useTemperatureData !== false
      ? nextGlobal.historicalClimate.maxOutdoorTempC
      : city.outdoorDesignTempC;

  const lighting = {
    ...draft.lighting,
    importedRooms: nextGlobal.importedRooms,
    ceilingHeightM: cad?.enabled ? cad.metrics.ceilingHeightM : draft.lighting.ceilingHeightM,
    roomCount:
      nextGlobal.importedRooms.length === 0 && geometryChanged
        ? Math.max(
            1,
            Math.round(
              stats.totalBuildingAreaM2 /
                Math.max(1, draft.lighting.lengthM * draft.lighting.widthM)
            )
          )
        : draft.lighting.roomCount,
  };
  const lightingRes = calculateLighting(lighting);

  const effBuildingHeightM = cad?.enabled ? cad.metrics.buildingHeightM : stats.maxFloorCount * 4;

  const fire = draft.fire.syncFromGlobal
    ? {
        ...draft.fire,
        buildingMasses: nextGlobal.buildingMasses,
        areaPerFloorM2: stats.avgFloorAreaM2,
        floorCount: stats.maxFloorCount,
        buildingHeightM: effBuildingHeightM,
      }
    : draft.fire;
  const fireRes = calculateFireProtection(fire);

  const water = {
    ...draft.water,
    occupantsCount: draft.water.syncPopulationFromGlobal
      ? nextGlobal.populationCount
      : draft.water.occupantsCount,
    fireReserveM3: Number(fireRes.totalFireReserveM3.toFixed(1)),
  };
  const waterRes = calculateWaterSupply(water);

  const pumpBase = geometryChanged
    ? {
        ...draft.pump,
        staticHeadM: effBuildingHeightM + 6,
        pipeLengthM: effBuildingHeightM + 35,
        boosterUpperFloorsCount: Math.min(3, stats.maxFloorCount),
      }
    : draft.pump;
  const pump = pumpBase.syncFlowFromMod3
    ? { ...pumpBase, flowRateLpm: waterRes.transferPumpFlowLpm }
    : pumpBase;
  const pumpRes = calculatePump(pump);

  let hvacBase = {
    ...draft.hvac,
    outdoorTempC: cityChanged || climateUpdated ? activeOutdoorTempC : draft.hvac.outdoorTempC,
    ceilingHeightM: cad?.enabled ? cad.metrics.ceilingHeightM : draft.hvac.ceilingHeightM,
  };
  if (roomsChanged || geometryChanged) {
    if (nextGlobal.importedRooms.length > 0) {
      const totalQty = Math.max(
        1,
        nextGlobal.importedRooms.reduce((sum, r) => sum + r.quantity, 0)
      );
      const totalImportedArea = nextGlobal.importedRooms.reduce(
        (sum, r) => sum + r.areaM2 * r.quantity,
        0
      );
      const avgZoneArea = Number(Math.max(4, totalImportedArea / totalQty).toFixed(1));
      const estZoneWallM = 4 * Math.sqrt(avgZoneArea);
      const glassAreaM2 = cad?.enabled
        ? Number(((estZoneWallM * hvacBase.ceilingHeightM * cad.metrics.windowWallRatioPct) / 100 * 0.45).toFixed(1))
        : hvacBase.glassAreaM2;
      hvacBase = {
        ...hvacBase,
        zoneCount: totalQty,
        roomAreaM2: avgZoneArea,
        glassAreaM2: Math.max(1, glassAreaM2),
        occupantsCount: Math.max(1, Math.round(nextGlobal.populationCount / totalQty)),
        equipmentPowerW: Math.round(avgZoneArea * preset.socketLoadWPerM2 * 0.6),
      };
    } else if (geometryChanged) {
      const estZoneWallM = 4 * Math.sqrt(Math.max(4, hvacBase.roomAreaM2));
      const glassAreaM2 = cad?.enabled
        ? Number(((estZoneWallM * hvacBase.ceilingHeightM * cad.metrics.windowWallRatioPct) / 100 * 0.45).toFixed(1))
        : hvacBase.glassAreaM2;
      hvacBase = {
        ...hvacBase,
        glassAreaM2: Math.max(1, glassAreaM2),
        zoneCount: Math.max(
          1,
          Math.round(stats.totalBuildingAreaM2 / Math.max(4, hvacBase.roomAreaM2))
        ),
      };
    }
  }
  const lightingPerHvacZoneW = Math.round(
    lightingRes.totalBuildingLightingW / Math.max(1, hvacBase.zoneCount)
  );
  const hvac = {
    ...(hvacBase.syncLightingFromMod1
      ? { ...hvacBase, lightingPowerW: lightingPerHvacZoneW }
      : hvacBase),
    importedRooms: nextGlobal.importedRooms,
    roomLightingResults: lightingRes.roomResults,
    occupantDensityM2PerPerson: preset.occupantDensityM2PerPerson,
    socketLoadWPerM2: preset.socketLoadWPerM2,
  };
  const hvacRes = calculateHvac(hvac);

  const elevPreset = ELEVATOR_SNI_DEFAULTS_BY_TYPOLOGY[nextGlobal.typology];
  const baseElevator: ElevatorInput = draft.elevator ?? {
    syncFromGlobal: true,
    populationCount: nextGlobal.populationCount,
    floorCount: stats.maxFloorCount,
    servedUpperFloors: Math.max(1, stats.maxFloorCount - 1),
    floorToFloorHeightM: 4,
    carCapacityKg: elevPreset.defaultCarCapacityKg,
    ratedSpeedMps: elevPreset.defaultSpeedMps,
    driveType: "GEARLESS_VVVF",
    counterweightBalanceRatio: 0.45,
    hc5TargetPercent: elevPreset.hc5TargetPercent,
    maxWaitingTimeSec: elevPreset.maxWaitingTimeSec,
    manualUnitMode: nextGlobal.typology === "residential" && stats.maxFloorCount <= 2,
    manualUnitCount: nextGlobal.typology === "residential" && stats.maxFloorCount <= 2 ? 0 : 2,
  };
  const elevator: ElevatorInput = baseElevator.syncFromGlobal
    ? {
        ...baseElevator,
        populationCount: nextGlobal.populationCount,
        floorCount: stats.maxFloorCount,
        servedUpperFloors: Math.max(1, stats.maxFloorCount - 1),
      }
    : baseElevator;
  const elevatorRes = calculateElevator(elevator);

  const electricalBase = geometryChanged
    ? {
        ...draft.electrical,
        socketLoadKw: Number(
          ((stats.totalBuildingAreaM2 * preset.socketLoadWPerM2) / 1000).toFixed(1)
        ),
        liftLoadKw: elevatorRes.totalDemandKw,
        otherLoadKw: Number((stats.totalBuildingAreaM2 * 0.005).toFixed(1)),
      }
    : draft.electrical;

  const electrical = {
    ...electricalBase,
    lightingLoadKw: electricalBase.syncLightingFromMod1
      ? Number(lightingRes.totalBuildingLightingKw.toFixed(2))
      : electricalBase.lightingLoadKw,
    hvacLoadKw: electricalBase.syncHvacFromMod5
      ? Number(hvacRes.estimatedCompressorElecKw.toFixed(2))
      : electricalBase.hvacLoadKw,
    pumpLoadKw: electricalBase.syncPumpFromMod4
      ? Number(pumpRes.recommendedMotorKw.toFixed(2))
      : electricalBase.pumpLoadKw,
    liftLoadKw:
      electricalBase.syncLiftFromMod15 !== false
        ? elevatorRes.totalDemandKw
        : electricalBase.liftLoadKw,
  };

  const sanitation = draft.sanitation.syncFromWaterMod
    ? {
        ...draft.sanitation,
        occupantsCount: water.occupantsCount,
        cleanWaterPerCapitaL: water.unitConsumptionLiters,
      }
    : draft.sanitation;

  const drainage = resolveDrainageSyncInput(
    draft.drainage,
    stats.totalRoofAreaM2,
    nextGlobal.rainfallIntensityMmHr
  );

  const primaryArea = nextGlobal.buildingMasses[0]?.floorAreaM2 ?? stats.avgFloorAreaM2;
  const approxLengthM = Math.max(10, Math.round(Math.sqrt(primaryArea * 1.6)));
  const approxWidthM = Math.max(8, Math.round(primaryArea / approxLengthM));
  const lightningProtection = draft.lightningProtection.syncFromGlobal
    ? {
        ...draft.lightningProtection,
        buildingLengthM: approxLengthM,
        buildingWidthM: approxWidthM,
        buildingHeightM: effBuildingHeightM,
      }
    : draft.lightningProtection;

  const effWwrPct = cad?.enabled ? cad.metrics.windowWallRatioPct : 30;
  const baseOttv =
    draft.ottv ??
    buildDefaultOttvInput(
      stats.avgFloorAreaM2,
      stats.maxFloorCount,
      effWwrPct,
      effBuildingHeightM
    );
  const ottv: OttvInput =
    baseOttv.syncFromGlobal && (geometryChanged || !draft.ottv)
      ? buildDefaultOttvInput(
          stats.avgFloorAreaM2,
          stats.maxFloorCount,
          cad?.enabled
            ? cad.metrics.windowWallRatioPct
            : baseOttv.facades.length > 0
            ? (baseOttv.facades.reduce((s, f) => s + f.windowAreaM2, 0) /
                Math.max(1, baseOttv.facades.reduce((s, f) => s + f.grossWallAreaM2, 0))) *
              100
            : 30,
          effBuildingHeightM,
          baseOttv
        )
      : baseOttv;

  return {
    ...draft,
    global: nextGlobal,
    lighting,
    electrical,
    water,
    pump,
    hvac,
    sanitation,
    drainage,
    fire,
    lightningProtection,
    elevator,
    ottv,
  };
}

function computeAllModulesFromInputs(committedInputs: AllModuleInputs) {
  const stats = summarizeBuildingMasses(committedInputs.global.buildingMasses);
  const lightingResult = calculateLighting(committedInputs.lighting);

  const fireInput = committedInputs.fire.syncFromGlobal
    ? {
        ...committedInputs.fire,
        buildingMasses: committedInputs.global.buildingMasses,
        areaPerFloorM2: stats.avgFloorAreaM2,
        floorCount: stats.maxFloorCount,
      }
    : committedInputs.fire;
  const fireResult = calculateFireProtection(fireInput);

  const waterInput = {
    ...committedInputs.water,
    occupantsCount: committedInputs.water.syncPopulationFromGlobal
      ? committedInputs.global.populationCount
      : committedInputs.water.occupantsCount,
    fireReserveM3: fireResult.totalFireReserveM3,
  };
  const waterResult = calculateWaterSupply(waterInput);

  const pumpInput = committedInputs.pump.syncFlowFromMod3
    ? {
        ...committedInputs.pump,
        flowRateLpm: waterResult.transferPumpFlowLpm,
      }
    : committedInputs.pump;
  const pumpResult = calculatePump(pumpInput);

  const lightingPerHvacZoneW = Math.round(
    lightingResult.totalBuildingLightingW / Math.max(1, committedInputs.hvac.zoneCount)
  );
  const activePreset = BUILDING_TYPOLOGIES[committedInputs.global.typology];
  const hvacInput = {
    ...(committedInputs.hvac.syncLightingFromMod1
      ? {
          ...committedInputs.hvac,
          lightingPowerW: lightingPerHvacZoneW,
        }
      : committedInputs.hvac),
    importedRooms: committedInputs.global.importedRooms,
    roomLightingResults: lightingResult.roomResults,
    occupantDensityM2PerPerson: activePreset.occupantDensityM2PerPerson,
    socketLoadWPerM2: activePreset.socketLoadWPerM2,
  };
  const hvacResult = calculateHvac(hvacInput);

  const elevPreset = ELEVATOR_SNI_DEFAULTS_BY_TYPOLOGY[committedInputs.global.typology];
  const baseElevatorInput: ElevatorInput = committedInputs.elevator ?? {
    syncFromGlobal: true,
    populationCount: committedInputs.global.populationCount,
    floorCount: stats.maxFloorCount,
    servedUpperFloors: Math.max(1, stats.maxFloorCount - 1),
    floorToFloorHeightM: 4,
    carCapacityKg: elevPreset.defaultCarCapacityKg,
    ratedSpeedMps: elevPreset.defaultSpeedMps,
    driveType: "GEARLESS_VVVF",
    counterweightBalanceRatio: 0.45,
    hc5TargetPercent: elevPreset.hc5TargetPercent,
    maxWaitingTimeSec: elevPreset.maxWaitingTimeSec,
    manualUnitMode: committedInputs.global.typology === "residential" && stats.maxFloorCount <= 2,
    manualUnitCount:
      committedInputs.global.typology === "residential" && stats.maxFloorCount <= 2 ? 0 : 2,
  };
  const elevatorInput: ElevatorInput = baseElevatorInput.syncFromGlobal
    ? {
        ...baseElevatorInput,
        populationCount: committedInputs.global.populationCount,
        floorCount: stats.maxFloorCount,
        servedUpperFloors: Math.max(1, stats.maxFloorCount - 1),
      }
    : baseElevatorInput;
  const elevatorResult = calculateElevator(elevatorInput);

  const electricalInput = {
    ...committedInputs.electrical,
    lightingLoadKw: committedInputs.electrical.syncLightingFromMod1
      ? Number(lightingResult.totalBuildingLightingKw.toFixed(2))
      : committedInputs.electrical.lightingLoadKw,
    hvacLoadKw: committedInputs.electrical.syncHvacFromMod5
      ? Number(hvacResult.estimatedCompressorElecKw.toFixed(2))
      : committedInputs.electrical.hvacLoadKw,
    pumpLoadKw: committedInputs.electrical.syncPumpFromMod4
      ? Number(pumpResult.recommendedMotorKw.toFixed(2))
      : committedInputs.electrical.pumpLoadKw,
    liftLoadKw:
      committedInputs.electrical.syncLiftFromMod15 !== false
        ? elevatorResult.totalDemandKw
        : committedInputs.electrical.liftLoadKw,
  };
  const cadBim = committedInputs.global.cadBimAnalysis;
  const electricalResult = calculateElectrical(
    electricalInput,
    committedInputs.global.typology,
    cadBim?.enabled ? cadBim.metrics.maxFeederLengthM : 45
  );

  const sanitationInput = committedInputs.sanitation.syncFromWaterMod
    ? {
        ...committedInputs.sanitation,
        occupantsCount: waterInput.occupantsCount,
        cleanWaterPerCapitaL: waterInput.unitConsumptionLiters,
      }
    : committedInputs.sanitation;
  const sanitationResult = calculateSanitation(sanitationInput);

  const drainageInput = resolveDrainageSyncInput(
    committedInputs.drainage,
    stats.totalRoofAreaM2,
    committedInputs.global.rainfallIntensityMmHr
  );
  const drainageResult = calculateDrainage(drainageInput);

  const primaryArea =
    committedInputs.global.buildingMasses[0]?.floorAreaM2 ?? stats.avgFloorAreaM2;
  const approxLengthM = Math.max(10, Math.round(Math.sqrt(primaryArea * 1.6)));
  const approxWidthM = Math.max(8, Math.round(primaryArea / approxLengthM));
  const lightningInput = committedInputs.lightningProtection.syncFromGlobal
    ? {
        ...committedInputs.lightningProtection,
        buildingLengthM: approxLengthM,
        buildingWidthM: approxWidthM,
        buildingHeightM: cadBim?.enabled ? cadBim.metrics.buildingHeightM : stats.maxFloorCount * 4,
      }
    : committedInputs.lightningProtection;
  const lightningResult = calculateLightningProtection(lightningInput);

  const lowCurrentResult = calculateLowCurrent({
    totalAreaM2: stats.totalBuildingAreaM2,
    floorCount: stats.maxFloorCount,
    populationCount: committedInputs.global.populationCount,
    ceilingHeightM: cadBim?.enabled
      ? cadBim.metrics.ceilingHeightM
      : committedInputs.lighting.ceilingHeightM,
    cadBimDetectorOverride: cadBim?.enabled ? cadBim.metrics.fixtureCounts.fireDetectors : undefined,
    cadBimCctvOverride: cadBim?.enabled ? cadBim.metrics.fixtureCounts.cctvCameras : undefined,
  });

  const schedule = buildEquipmentSchedule({
    global: committedInputs.global,
    lighting: lightingResult,
    electrical: electricalResult,
    water: waterResult,
    pump: pumpResult,
    hvac: hvacResult,
    sanitation: sanitationResult,
    drainage: drainageResult,
    fire: fireResult,
    lightningProtection: lightningResult,
    lowCurrent: lowCurrentResult,
    elevator: elevatorResult,
  });

  const ottvInput: OttvInput =
    committedInputs.ottv ??
    buildDefaultOttvInput(
      stats.avgFloorAreaM2,
      stats.maxFloorCount,
      cadBim?.enabled ? cadBim.metrics.windowWallRatioPct : 30,
      cadBim?.enabled ? cadBim.metrics.buildingHeightM : stats.maxFloorCount * 4
    );
  const ottvResult = calculateOttv(ottvInput);

  return {
    stats,
    approxLengthM,
    approxWidthM,
    lightingPerHvacZoneW,
    lightingInput: committedInputs.lighting,
    lightingResult,
    electricalInput,
    electricalResult,
    waterInput,
    waterResult,
    pumpInput,
    pumpResult,
    hvacInput,
    hvacResult,
    sanitationInput,
    sanitationResult,
    drainageInput,
    drainageResult,
    fireInput,
    fireResult,
    lightningInput,
    lightningResult,
    lowCurrentResult,
    elevatorInput,
    elevatorResult,
    ottvInput,
    ottvResult,
    schedule,
  };
}

function buildHistoryEntryFromInputs(inputs: AllModuleInputs): CalculationHistoryEntry {
  const res = computeAllModulesFromInputs(inputs);
  const g = inputs.global;
  const importedQty = g.importedRooms.reduce((sum, r) => sum + (r.quantity || 1), 0);

  return {
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    savedAtIso: new Date().toISOString(),
    projectName: g.projectName,
    projectCode: g.projectCode,
    projectLocation: g.projectLocation,
    typology: g.typology,
    buildingTypeLabel: g.buildingTypeLabel,
    massCount: res.stats.massCount,
    totalAreaM2: res.stats.totalBuildingAreaM2,
    populationCount: g.populationCount,
    importedRoomCount: importedQty,
    importedFileLabel: g.importedExcelFileName,
    cadFileName: g.cadBimAnalysis?.fileName,
    kpis: {
      lightingKw: Number(res.lightingResult.totalBuildingLightingKw.toFixed(2)),
      electricalKva: Number(res.electricalResult.totalApparentKva.toFixed(1)),
      trafoKva: res.electricalResult.recommendedTrafoKva,
      gensetKva: res.electricalResult.recommendedGensetKva,
      gwtM3: Number(res.waterResult.gwtTotalWithFireM3.toFixed(1)),
      roofTankM3: Number(res.waterResult.roofTankVeM3.toFixed(1)),
      hvacTr: Number(res.hvacResult.totalCoolingTr.toFixed(1)),
      stpM3: Number(res.sanitationResult.totalTankVolumeM3.toFixed(1)),
      hydrantPumpLpm: res.fireResult.hydrantFlowLpm,
    },
    inputs,
  };
}

export function MepCalcApp() {
  const [activeTab, setActiveTab] = useState<ModuleTabId>("summary");
  const [initialSynced] = useState<AllModuleInputs>(() =>
    synchronizeInputsForRun(buildDefaultsForTypology("office", "gorontalo"))
  );
  const [draftInputs, setDraftInputs] = useState<AllModuleInputs>(initialSynced);
  const [committedInputs, setCommittedInputs] = useState<AllModuleInputs>(initialSynced);
  const [historyEntries, setHistoryEntries] = useState<CalculationHistoryEntry[]>([]);
  const hasHydratedStorageRef = useRef(false);
  const [statusBanner, setStatusBanner] = useState<{
    text: string;
    tone: "info" | "success";
  } | null>(null);

  // Restore saved session & history list from IndexedDB / localStorage on mount
  useEffect(() => {
    let active = true;
    (async () => {
      const [loadedHistory, loadedSession] = await Promise.all([
        loadHistoryEntries(),
        loadActiveSession(),
      ]);
      if (!active) return;

      setHistoryEntries(loadedHistory);

      if (loadedSession) {
        const restoredDraft: AllModuleInputs = {
          ...loadedSession.draftInputs,
          global: {
            ...loadedSession.draftInputs.global,
            engineerName: PATENTED_MEP_CONSULTANT,
          },
        };
        const restoredCommitted: AllModuleInputs = {
          ...loadedSession.committedInputs,
          global: {
            ...loadedSession.committedInputs.global,
            engineerName: PATENTED_MEP_CONSULTANT,
          },
        };
        setDraftInputs(restoredDraft);
        setCommittedInputs(restoredCommitted);

        if (
          loadedSession.activeTab &&
          NAV_ITEMS.some((item) => item.id === loadedSession.activeTab)
        ) {
          setActiveTab(loadedSession.activeTab as ModuleTabId);
        }

        const roomQty = restoredCommitted.global.importedRooms.reduce(
          (s, r) => s + (r.quantity || 1),
          0
        );
        const cadName = restoredCommitted.global.cadBimAnalysis?.fileName;
        if (roomQty > 0 || cadName || loadedHistory.length > 0) {
          setStatusBanner({
            text: `Sesi kerja terakhir "${restoredCommitted.global.projectName}" dipulihkan otomatis${
              roomQty > 0 ? ` (${roomQty.toLocaleString("id-ID")} ruang tersimpan)` : ""
            }${cadName ? ` · CAD/BIM: ${cadName}` : ""}.`,
            tone: "info",
          });
        }
      }

      hasHydratedStorageRef.current = true;
    })();
    return () => {
      active = false;
    };
  }, []);

  // Auto-save active workspace session whenever inputs or active tab change
  useEffect(() => {
    if (!hasHydratedStorageRef.current) return;
    const timer = window.setTimeout(() => {
      void saveActiveSession({
        updatedAtIso: new Date().toISOString(),
        activeTab,
        draftInputs,
        committedInputs,
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [activeTab, draftInputs, committedInputs]);

  const hasPendingChanges = useMemo(
    () => JSON.stringify(draftInputs) !== JSON.stringify(committedInputs),
    [draftInputs, committedInputs]
  );

  const printRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `MEP-Calc-SNI_${committedInputs.global.projectCode}`,
  });

  const handleGlobalChange = useCallback((nextGlobal: GlobalProjectConfig) => {
    setDraftInputs((prev) => {
      const climateSelectionChanged =
        nextGlobal.historicalClimate?.fetchedAtIso !== prev.global.historicalClimate?.fetchedAtIso ||
        nextGlobal.historicalClimate?.useTemperatureData !==
          prev.global.historicalClimate?.useTemperatureData ||
        nextGlobal.historicalClimate?.maxOutdoorTempC !==
          prev.global.historicalClimate?.maxOutdoorTempC;
      const nextCity =
        INDONESIAN_CITIES.find((c) => c.id === nextGlobal.cityId) ?? INDONESIAN_CITIES[0];
      const nextOutdoorTemp =
        nextGlobal.historicalClimate?.cityId === nextGlobal.cityId &&
        nextGlobal.historicalClimate.useTemperatureData !== false
          ? nextGlobal.historicalClimate.maxOutdoorTempC
          : nextCity.outdoorDesignTempC;

      return {
        ...prev,
        global: {
          ...nextGlobal,
          engineerName: PATENTED_MEP_CONSULTANT,
        },
        lighting: {
          ...prev.lighting,
          importedRooms: nextGlobal.importedRooms,
        },
        hvac:
          climateSelectionChanged || nextGlobal.cityId !== prev.global.cityId
            ? { ...prev.hvac, outdoorTempC: nextOutdoorTemp }
            : prev.hvac,
      };
    });
  }, []);

  const handleImportRoomsFromModule = useCallback(
    (rooms: ImportedLightingRoom[], fileName?: string) => {
      setDraftInputs((prev) => {
        const derived = deriveMassGeometryFromRooms(rooms);
        const updatedMasses = prev.global.buildingMasses.map((m, idx) =>
          idx === 0
            ? {
                ...m,
                ...(derived
                  ? {
                      floorAreaM2: derived.floorAreaM2,
                      floorCount: derived.floorCount,
                      roofAreaM2: derived.roofAreaM2,
                    }
                  : {}),
                importedRooms: rooms.map((r, rIdx) => ({
                  ...r,
                  id: `${m.id}-room-${rIdx + 1}`,
                  massName: m.name,
                })),
                importedExcelFileName: fileName,
              }
            : m
        );
        const nextStats = summarizeBuildingMasses(updatedMasses);
        const allRooms = updatedMasses.flatMap((m) => m.importedRooms ?? []);
        return {
          ...prev,
          global: {
            ...prev.global,
            buildingMasses: updatedMasses,
            floorAreaM2:
              updatedMasses.length === 1
                ? updatedMasses[0].floorAreaM2
                : nextStats.avgFloorAreaM2,
            floorCount: nextStats.maxFloorCount,
            roofAreaM2: nextStats.totalRoofAreaM2,
            importedRooms: allRooms,
            importedExcelFileName: fileName,
          },
          lighting: {
            ...prev.lighting,
            importedRooms: allRooms,
          },
        };
      });
    },
    []
  );

  const handleApplyTypologyPreset = useCallback(
    (typology: BuildingTypologyId, cityId: string) => {
      setDraftInputs((prev) =>
        buildDefaultsForTypology(typology, cityId, {
          projectName: prev.global.projectName,
          projectCode: prev.global.projectCode,
          engineerName: prev.global.engineerName,
        })
      );
      setStatusBanner({
        text: `Preset SNI untuk tipologi "${typology.toUpperCase()}" dimuat ke form input. Klik tombol Running untuk menjalankan perhitungan.`,
        tone: "info",
      });
    },
    []
  );

  const handleRunCalculation = useCallback(() => {
    const syncedInputs = synchronizeInputsForRun(draftInputs, committedInputs.global);
    const stats = summarizeBuildingMasses(syncedInputs.global.buildingMasses);

    setDraftInputs(syncedInputs);
    setCommittedInputs(syncedInputs);

    const entry = buildHistoryEntryFromInputs(syncedInputs);
    void saveHistoryEntry(entry).then((nextList) => setHistoryEntries(nextList));

    const nowTime = new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    setStatusBanner({
      text: `Running selesai pada ${nowTime} & tersimpan otomatis ke Histori — Seluruh lampiran L-01 s/d L-17 & ringkasan eksekutif telah diperbarui (${stats.massCount} massa, ${stats.totalBuildingAreaM2.toLocaleString("id-ID")} m², ${syncedInputs.global.populationCount.toLocaleString("id-ID")} populasi).`,
      tone: "success",
    });
  }, [draftInputs, committedInputs]);

  const handleSaveHistorySnapshot = useCallback(() => {
    const syncedInputs = synchronizeInputsForRun(draftInputs, committedInputs.global);
    setDraftInputs(syncedInputs);
    setCommittedInputs(syncedInputs);
    const entry = buildHistoryEntryFromInputs(syncedInputs);
    void saveHistoryEntry(entry).then((nextList) => setHistoryEntries(nextList));
    setStatusBanner({
      text: `Snapshot "${entry.projectName}" (${entry.totalAreaM2.toLocaleString("id-ID")} m²) disimpan ke Histori Lokal.`,
      tone: "success",
    });
  }, [draftInputs, committedInputs]);

  const handleLoadHistoryEntry = useCallback((entry: CalculationHistoryEntry) => {
    const restored: AllModuleInputs = {
      ...entry.inputs,
      global: {
        ...entry.inputs.global,
        engineerName: PATENTED_MEP_CONSULTANT,
      },
    };
    setDraftInputs(restored);
    setCommittedInputs(restored);
    setActiveTab("summary");
    setStatusBanner({
      text: `Histori "${entry.projectName}" dimuat penuh (${entry.totalAreaM2.toLocaleString("id-ID")} m²${
        entry.importedRoomCount > 0 ? `, ${entry.importedRoomCount} ruang` : ""
      }) tanpa perlu upload ulang file.`,
      tone: "success",
    });
  }, []);

  const buildBghSyncSnapshot = useCallback(
    (
      globalConfig: GlobalProjectConfig,
      res: ReturnType<typeof computeAllModulesFromInputs>
    ): BghMepSyncSnapshot => {
      const ottvVal = Number(res.ottvResult.overallOttvWm2.toFixed(2));
      const wwrVal = Number(
        (globalConfig.cadBimAnalysis?.enabled
          ? globalConfig.cadBimAnalysis.metrics.windowWallRatioPct
          : res.ottvResult.averageWwrPercent
        ).toFixed(1)
      );

      // 1. Hitung sistem AC & COP terukur dari L-09
      const totalTr = res.hvacResult.totalCoolingTr;
      const compKw = res.hvacResult.estimatedCompressorElecKw;
      const acRecommendedType: AcSystemKind =
        res.hvacResult.acSystemType ??
        (totalTr < 5
          ? "SPLIT_INVERTER"
          : totalTr <= 35
            ? "VRV_VRF"
            : totalTr <= 150
              ? "CHILLER_AIR_COOLED"
              : "CHILLER_WATER_COOLED");
      const acDerivedCop = Number(
        (
          res.hvacResult.designCop ??
          (compKw > 0 && totalTr > 0 ? (totalTr * 3.51685) / compKw : 3.4)
        ).toFixed(2)
      );

      // 2. Hitung ruang < 30 m² & zonasi pencahayaan dari L-10
      const roomList = res.lightingResult.roomResults ?? [];
      const lightingTotalRoomsCount =
        roomList.length > 0
          ? res.lightingResult.totalImportedRoomsQty
          : Math.max(1, res.lightingResult.totalImportedRoomsQty);
      const lightingSmallRoomsCount =
        roomList.length > 0
          ? roomList.reduce((acc, r) => (r.areaM2 < 30 ? acc + r.quantity : acc), 0)
          : res.lightingResult.areaM2 < 30
            ? res.lightingResult.totalImportedRoomsQty
            : 0;

      // 3. Hitung estimasi penghematan energi listrik berbobot dari L-09, L-10, L-12, L-15, L-16
      const totalConnKw = Math.max(1, res.electricalResult.totalConnectedKw);
      const lightingShare = res.lightingResult.totalBuildingLightingKw / totalConnKw;
      const hvacShare = compKw / totalConnKw;
      const liftShare = res.elevatorResult.totalDemandKw / totalConnKw;

      const lpdMax = res.lightingResult.maxLpdLimit;
      const lpdActual = res.lightingResult.lpdWattPerM2;
      const lpdSavRatio = lpdMax > 0 && lpdActual < lpdMax ? (lpdMax - lpdActual) / lpdMax : 0;

      const tempDeltaAbove23 = Math.max(0, res.hvacInput.indoorTempC - 23);
      const acSetpointSavRatio = Math.min(0.18, tempDeltaAbove23 * 0.045);
      const ottvEnvelopeSavRatio =
        ottvVal < 35 ? Math.min(0.12, ((35 - ottvVal) / 35) * 0.25) : 0;
      const vvvfActive = res.elevatorInput.driveType !== "HYDRAULIC";
      const liftSavRatio = vvvfActive && res.elevatorResult.finalUnitCount > 0 ? 0.25 : 0;

      const weightedElecSavingsPct = Number(
        Math.min(
          60,
          Math.max(
            0,
            (lightingShare * lpdSavRatio +
              hvacShare * (acSetpointSavRatio + ottvEnvelopeSavRatio) +
              liftShare * liftSavRatio) *
              100
          )
        ).toFixed(1)
      );

      // 4. Hitung rekomendasi kapasitas PLTS Atap dari luas atap L-01 & daya L-12
      const roofArea = Math.max(0, res.stats.totalRoofAreaM2);
      const roofCapKwp = roofArea * 0.35 * 0.16; // 35% luas atap efektif × 160 Wp/m²
      const targetGridKwp = Math.max(2, res.electricalResult.totalApparentKva * 0.8 * 0.1);
      const recommendedSolarKwp =
        roofArea >= 25 ? Number(Math.min(roofCapKwp, targetGridKwp).toFixed(1)) : 0;

      // 5. Hitung baseline Neraca Air, RTTV, & Sensor CO2 yang tersinkronisasi dgn proyek
      const defaultWbInput = createDefaultWaterBalanceInput({
        projectName: globalConfig.projectName,
        location: globalConfig.projectLocation,
        typology: globalConfig.typology,
        populationCount: res.waterInput.occupantsCount,
        totalFloorAreaM2: res.stats.totalBuildingAreaM2,
        roofAreaM2: res.stats.totalRoofAreaM2,
        dailyRainfallMmDay: Math.max(3, Number((globalConfig.rainfallIntensityMmHr / 18).toFixed(1))),
      });
      const defaultWbRes = calculateWaterBalance(defaultWbInput);
      const defaultRecycleFuncs: string[] = [];
      if (defaultWbRes.demandFlushingM3Day > 0) defaultRecycleFuncs.push("flushing_toilet");
      if (defaultWbRes.gardenM3Day > 0) defaultRecycleFuncs.push("irigasi_lanskap");
      if (defaultWbRes.coolingTowerM3Day > 0) defaultRecycleFuncs.push("cooling_tower");
      if (defaultWbRes.cleaningM3Day > 0) defaultRecycleFuncs.push("cuci_kendaraan_jalan");

      const defaultRttvRes = calculateRttv(
        createDefaultRttvConfig({
          projectName: globalConfig.projectName,
          location: globalConfig.projectLocation,
          totalRoofAreaM2: res.stats.totalRoofAreaM2,
        }).zones
      );

      const defaultCo2Summary = evaluateCo2Ventilation(
        createDefaultCo2Config({
          projectName: globalConfig.projectName,
          location: globalConfig.projectLocation,
        }).zones
      );

      // 6. Hitung estimasi jumlah water fixture dari populasi L-02 & lantai
      const occupants = Math.max(1, res.waterInput.occupantsCount);
      const totalFixturesEstimated = Math.max(
        res.stats.maxFloorCount * 4,
        Math.ceil(occupants / 8)
      );
      const efficientFixturesEstimated = Math.ceil(totalFixturesEstimated * 0.8);

      return {
        projectName: globalConfig.projectName,
        location: globalConfig.projectLocation,
        buildingTypology: globalConfig.typology,
        totalFloorAreaM2: res.stats.totalBuildingAreaM2,
        floorCount: res.stats.maxFloorCount,
        roofAreaM2: res.stats.totalRoofAreaM2,
        occupantsCount: occupants,
        mainElectricalKva: res.electricalResult.totalApparentKva,
        ottvWm2: ottvVal,
        wwrPercent: wwrVal,
        rttvWm2: Number(defaultRttvRes.overallRttvWm2.toFixed(2)),
        rainCatchmentM2: res.drainageInput.catchmentAreaM2,
        rainRetentionM3: Number(res.drainageResult.srahFloodVolumeM3.toFixed(2)),
        rainDurationHr: res.drainageInput.rainDurationHr,
        srahRequiredUnits: res.drainageResult.srahRequiredUnits,
        hasPassiveVentilationRooms:
          res.hvacResult.roomResults?.some(
            (r) => r.recommendedAcUnit.includes("Exhaust") || r.recommendedAcUnit.includes("Terbuka")
          ) || res.hvacResult.exhaustAirCmh > 0
            ? true
            : undefined,
        acTempC: res.hvacInput.indoorTempC,
        hvacIndoorRhPercent: 60,
        hvacExhaustCmh: res.hvacResult.exhaustAirCmh,
        acRecommendedType,
        acDerivedCop,
        hasFreshAirSupply:
          res.hvacResult.totalFreshAirCfm > 0 && res.hvacInput.freshAirCfmPerPerson > 0,
        lightingPass: res.lightingResult.sniStatus === "PASS",
        lightingLpdWm2: res.lightingResult.lpdWattPerM2,
        lightingMaxLpdWm2: res.lightingResult.maxLpdLimit,
        lightingAreaM2: res.lightingResult.areaM2,
        lightingTotalKw: res.lightingResult.totalBuildingLightingKw,
        lightingTotalRoomsCount,
        lightingSmallRoomsCount,
        lightingDaylightZones:
          wwrVal > 0 && res.lightingResult.totalBuildingLightingKw > 0,
        hvacCompressorKw: res.hvacResult.estimatedCompressorElecKw,
        hvacTotalTr: res.hvacResult.totalCoolingTr,
        hasElevatorAnalysis: res.elevatorResult.finalUnitCount >= 0,
        elevatorVvvf: vvvfActive,
        electricalBreakdownCount: res.electricalResult.breakdown.length,
        estimatedEnergySavingsPct: weightedElecSavingsPct,
        recommendedSolarKwp,
        pdamActive: res.waterInput.pdamSupplyRatio > 0 && res.waterResult.pdamSupplyQsM3 > 0,
        waterDemandM3Day: defaultWbRes.totalDemandM3Day,
        waterPrimaryM3Day: defaultWbRes.primarySupplyM3Day,
        waterSavingsPct: Number(defaultWbRes.waterSavingsPct.toFixed(1)),
        waterRainHarvestActive: defaultWbInput.rainwaterEnabled,
        waterGreyWaterActive: defaultWbInput.greywaterEnabled,
        waterRecycleFunctions: defaultRecycleFuncs,
        totalFixturesEstimated,
        efficientFixturesEstimated,
        co2MandatoryZonesCount: defaultCo2Summary.mandatoryZonesCount,
        co2RequiredSensorsCount: defaultCo2Summary.totalRequiredSensors,
        hasClosedParkingArea:
          res.stats.totalBuildingAreaM2 >= 800 || res.stats.maxFloorCount >= 2,
        stpVolumeM3: res.sanitationResult.totalTankVolumeM3,
        hasBioStp: res.sanitationInput.systemType === "BIO_STP",
      };
    },
    []
  );

  const toExportPayload = useCallback(
    (
      globalConfig: GlobalProjectConfig,
      res: ReturnType<typeof computeAllModulesFromInputs>
    ): PdfExportPayload => {
      const bghSnapshot = buildBghSyncSnapshot(globalConfig, res);
      if (typeof window !== "undefined") {
        try {
          const wbRaw = window.localStorage.getItem(WATER_BALANCE_STORAGE_KEY);
          if (wbRaw) {
            const wbParsed = JSON.parse(wbRaw) as WaterBalanceInput;
            if (wbParsed && typeof wbParsed.capacityCount === "number") {
              const wbRes = calculateWaterBalance(wbParsed);
              const funcs: string[] = [];
              if (wbRes.demandFlushingM3Day > 0) funcs.push("flushing_toilet");
              if (wbRes.gardenM3Day > 0) funcs.push("irigasi_lanskap");
              if (wbRes.coolingTowerM3Day > 0) funcs.push("cooling_tower");
              if (wbRes.cleaningM3Day > 0) funcs.push("cuci_kendaraan_jalan");
              bghSnapshot.waterDemandM3Day = wbRes.totalDemandM3Day;
              bghSnapshot.waterPrimaryM3Day = wbRes.primarySupplyM3Day;
              bghSnapshot.waterSavingsPct = Number(wbRes.waterSavingsPct.toFixed(1));
              bghSnapshot.waterRainHarvestActive = wbParsed.rainwaterEnabled;
              bghSnapshot.waterGreyWaterActive = wbParsed.greywaterEnabled;
              if (funcs.length > 0) bghSnapshot.waterRecycleFunctions = funcs;
            }
          }
        } catch {
          // Abaikan localStorage error
        }
        try {
          const co2Raw = window.localStorage.getItem(CO2_STORAGE_KEY);
          if (co2Raw) {
            const co2Parsed = JSON.parse(co2Raw) as Co2ProjectConfig;
            if (co2Parsed && Array.isArray(co2Parsed.zones) && co2Parsed.zones.length > 0) {
              const co2Summary = evaluateCo2Ventilation(co2Parsed.zones);
              bghSnapshot.co2MandatoryZonesCount = co2Summary.mandatoryZonesCount;
              bghSnapshot.co2RequiredSensorsCount = co2Summary.totalRequiredSensors;
            }
          }
        } catch {
          // Abaikan localStorage error
        }
        try {
          const rttvRaw = window.localStorage.getItem(RTTV_STORAGE_KEY);
          if (rttvRaw) {
            const rttvParsed = JSON.parse(rttvRaw) as RttvProjectConfig;
            if (rttvParsed && Array.isArray(rttvParsed.zones) && rttvParsed.zones.length > 0) {
              const rttvRes = calculateRttv(rttvParsed.zones);
              bghSnapshot.rttvWm2 = Number(rttvRes.overallRttvWm2.toFixed(2));
            }
          }
        } catch {
          // Abaikan localStorage error
        }
      }
      const bghReport = loadEffectiveBghReportData(bghSnapshot);
      return {
        global: globalConfig,
        lighting: res.lightingResult,
        electrical: res.electricalResult,
        water: res.waterResult,
        pump: res.pumpResult,
        hvac: res.hvacResult,
        sanitation: res.sanitationResult,
        drainage: res.drainageResult,
        fire: res.fireResult,
        lightningProtection: res.lightningResult,
        lowCurrent: res.lowCurrentResult,
        elevator: res.elevatorResult,
        ottv: res.ottvResult,
        schedule: res.schedule,
        lightingInput: res.lightingInput,
        electricalInput: res.electricalInput,
        waterInput: res.waterInput,
        pumpInput: res.pumpInput,
        hvacInput: res.hvacInput,
        sanitationInput: res.sanitationInput,
        drainageInput: res.drainageInput,
        fireInput: res.fireInput,
        lightningInput: res.lightningInput,
        elevatorInput: res.elevatorInput,
        ottvInput: res.ottvInput,
        bghState: bghReport.state,
        bghAssessment: bghReport.assessment,
        bghRksNarrative: bghReport.rksNarrative,
      };
    },
    [buildBghSyncSnapshot]
  );

  const handleExportHistoryPdf = useCallback(
    (entry: CalculationHistoryEntry) => {
      const res = computeAllModulesFromInputs(entry.inputs);
      exportEngineeringReportPdf(
        toExportPayload(
          { ...entry.inputs.global, engineerName: PATENTED_MEP_CONSULTANT },
          res
        )
      );
    },
    [toExportPayload]
  );

  const handleExportHistoryWord = useCallback(
    async (entry: CalculationHistoryEntry) => {
      const res = computeAllModulesFromInputs(entry.inputs);
      await exportEngineeringReportWord(
        toExportPayload(
          { ...entry.inputs.global, engineerName: PATENTED_MEP_CONSULTANT },
          res
        )
      );
    },
    [toExportPayload]
  );

  const handleDeleteHistoryEntry = useCallback((id: string) => {
    void deleteHistoryEntry(id).then((nextList) => setHistoryEntries(nextList));
  }, []);

  const handleClearAllHistory = useCallback(() => {
    void clearAllHistoryEntries().then((nextList) => setHistoryEntries(nextList));
  }, []);

  // Derived cross-module calculations in strict DAG order (ONLY recalculated from committedInputs)
  const computed = useMemo(
    () => computeAllModulesFromInputs(committedInputs),
    [committedInputs]
  );

  const activeBghSyncSnapshot = useMemo(
    () => buildBghSyncSnapshot(committedInputs.global, computed),
    [committedInputs.global, computed, buildBghSyncSnapshot]
  );

  const activeBghReport = useMemo(
    () => loadEffectiveBghReportData(activeBghSyncSnapshot),
    [activeBghSyncSnapshot]
  );

  const ensureLatestSyncedComputation = useCallback(() => {
    if (!hasPendingChanges) {
      return { globalConfig: committedInputs.global, res: computed };
    }
    const syncedInputs = synchronizeInputsForRun(draftInputs, committedInputs.global);
    const nextComputed = computeAllModulesFromInputs(syncedInputs);
    setDraftInputs(syncedInputs);
    setCommittedInputs(syncedInputs);
    return { globalConfig: syncedInputs.global, res: nextComputed };
  }, [hasPendingChanges, draftInputs, committedInputs.global, computed]);

  const buildExportPayload = useCallback((): PdfExportPayload => {
    const { globalConfig, res } = ensureLatestSyncedComputation();
    return toExportPayload(globalConfig, res);
  }, [ensureLatestSyncedComputation, toExportPayload]);

  const handleExportPdf = () => {
    exportEngineeringReportPdf(buildExportPayload());
  };

  const handleExportWord = async () => {
    await exportEngineeringReportWord(buildExportPayload());
  };

  const triggerPrintReport = () => {
    if (hasPendingChanges) {
      ensureLatestSyncedComputation();
      window.setTimeout(() => handlePrint(), 80);
    } else {
      handlePrint();
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Blueprint Navigation Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/95 text-white backdrop-blur no-print">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md border border-sky-400/40 bg-sky-500/15 text-sky-400">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-white">MEP-Calc SNI</h1>
                <Badge className="bg-sky-500/20 text-sky-300 border-sky-400/30 text-[10px] font-mono">
                  v1.0 SNI Suite
                </Badge>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                Kalkulator Rekayasa Dasar Mekanikal, Elektrikal & Plambing Gedung Indonesia
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden xl:flex items-center gap-3 mr-2 rounded-md border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-[11px] font-mono">
              <span className="text-slate-400">
                Listrik:{" "}
                <strong className="text-sky-300">
                  {formatNum(computed.electricalResult.totalApparentKva, 1)} kVA
                </strong>
              </span>
              <span className="text-slate-700">|</span>
              <span className="text-slate-400">
                GWT:{" "}
                <strong className="text-cyan-300">
                  {formatNum(computed.waterResult.gwtTotalWithFireM3, 1)} m³
                </strong>
              </span>
              <span className="text-slate-700">|</span>
              <span className="text-slate-400">
                HVAC:{" "}
                <strong className="text-sky-300">
                  {formatNum(computed.hvacResult.totalCoolingTr, 1)} TR
                </strong>
              </span>
            </div>

            <Button
              type="button"
              size="sm"
              onClick={handleRunCalculation}
              className={
                hasPendingChanges
                  ? "h-8 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs shadow-sm"
                  : "h-8 bg-emerald-700/80 hover:bg-emerald-600 text-white text-xs"
              }
            >
              {hasPendingChanges ? (
                <Play className="h-3.5 w-3.5 fill-current" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              <span>Running</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setActiveTab("history")}
              className={cn(
                "h-8 border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 hover:text-white text-xs",
                activeTab === "history" && "border-sky-500 bg-sky-900/60 text-white"
              )}
              title="Buka daftar histori hasil perhitungan tersimpan"
            >
              <History className="h-3.5 w-3.5 text-sky-400" />
              <span className="hidden sm:inline">Histori ({historyEntries.length})</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={triggerPrintReport}
              className="h-8 border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 hover:text-white text-xs"
            >
              <Printer className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Cetak</span>
            </Button>
            <ExportMenuButton
              label="Export Laporan"
              onExportPdf={handleExportPdf}
              onExportWord={handleExportWord}
            />
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-4 space-y-4 no-print">
        {/* STEP 0: Global Project Configuration */}
        <GlobalProjectPanel
          config={draftInputs.global}
          hasPendingChanges={hasPendingChanges}
          onChangeConfig={handleGlobalChange}
          onApplyTypologyPreset={handleApplyTypologyPreset}
          onRunCalculation={handleRunCalculation}
        />

        {hasPendingChanges && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs text-amber-950 shadow-xs">
            <span>
              Ada perubahan parameter input yang belum dihitung. Klik tombol{" "}
              <strong>Running</strong> untuk memperbarui seluruh hasil perhitungan MEP.
            </span>
            <Button
              type="button"
              size="sm"
              onClick={handleRunCalculation}
              className="h-7 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
            >
              <Play className="h-3 w-3 fill-current" />
              <span>Running Sekarang</span>
            </Button>
          </div>
        )}

        {statusBanner && (
          <div
            className={cn(
              "rounded-md border px-3.5 py-2 text-xs font-medium shadow-xs",
              statusBanner.tone === "success"
                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                : "border-sky-300 bg-sky-50 text-sky-900"
            )}
          >
            {statusBanner.text}
          </div>
        )}

        {/* Mobile / Tablet Horizontal Module Navigation */}
        <div className="lg:hidden overflow-x-auto pb-1">
          <div className="flex gap-1.5 min-w-max">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap",
                    active
                      ? "border-sky-600 bg-sky-600 text-white shadow-sm"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="font-mono text-[10px] opacity-80">{item.code}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Workspace Grid: Desktop Sidebar + Active Module */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
          {/* Desktop Sidebar Navigation */}
          <aside className="hidden lg:block lg:col-span-3 xl:col-span-2 sticky top-16">
            <div className="rounded-lg border border-slate-200 bg-white p-2 shadow-sm space-y-1">
              <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Daftar Perhitungan MEP
              </div>
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={cn(
                      "w-full flex items-start gap-2.5 rounded-md px-2.5 py-1.5 text-left transition-colors",
                      active
                        ? "bg-slate-900 text-white shadow-xs"
                        : "text-slate-700 hover:bg-sky-50/70 hover:text-sky-900"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0 mt-0.5",
                        active ? "text-sky-400" : "text-slate-400"
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold truncate">{item.label}</span>
                      </div>
                      <div
                        className={cn(
                          "text-[10px] font-mono",
                          active ? "text-sky-300" : "text-slate-400"
                        )}
                      >
                        {item.code} · {item.sni}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Active Module Content */}
          <section className="lg:col-span-9 xl:col-span-10 min-w-0">
            {activeTab === "summary" && (
              <ExecutiveSummary
                global={committedInputs.global}
                lighting={computed.lightingResult}
                electrical={computed.electricalResult}
                water={computed.waterResult}
                pump={computed.pumpResult}
                hvac={computed.hvacResult}
                sanitation={computed.sanitationResult}
                drainage={computed.drainageResult}
                fire={computed.fireResult}
                lightningProtection={computed.lightningResult}
                lowCurrent={computed.lowCurrentResult}
                elevator={computed.elevatorResult}
                ottv={computed.ottvResult}
                bghAssessment={activeBghReport.assessment}
                schedule={computed.schedule}
                onExportPdf={handleExportPdf}
                onExportWord={handleExportWord}
                onPrintReport={triggerPrintReport}
                onNavigateModule={(id) => setActiveTab(id as ModuleTabId)}
              />
            )}

            {activeTab === "building" && (
              <ModuleL01BuildingData
                config={draftInputs.global}
                committedConfig={committedInputs.global}
                onChangeConfig={handleGlobalChange}
              />
            )}

            {(activeTab === "water" || activeTab === "tank") && (
              <Module3WaterSupply
                value={draftInputs.water}
                result={computed.waterResult}
                typology={draftInputs.global.typology}
                syncedPopulationCount={draftInputs.global.populationCount}
                syncedFireReserveM3={computed.fireResult.totalFireReserveM3}
                sectionMode={activeTab === "water" ? "demand" : "tank"}
                onChange={(water) => setDraftInputs((prev) => ({ ...prev, water }))}
              />
            )}

            {(activeTab === "pump" || activeTab === "booster" || activeTab === "pump_head") && (
              <Module4Pump
                value={draftInputs.pump}
                result={computed.pumpResult}
                syncedFlowLpm={computed.waterResult.transferPumpFlowLpm}
                sectionMode={
                  activeTab === "booster"
                    ? "booster"
                    : activeTab === "pump_head"
                    ? "head"
                    : "power"
                }
                onChange={(pump) => setDraftInputs((prev) => ({ ...prev, pump }))}
              />
            )}

            {activeTab === "sanitation" && (
              <Module6Sanitation
                value={draftInputs.sanitation}
                result={computed.sanitationResult}
                syncedOccupants={computed.waterInput.occupantsCount}
                syncedWaterPerCapita={computed.waterInput.unitConsumptionLiters}
                onChange={(sanitation) => setDraftInputs((prev) => ({ ...prev, sanitation }))}
              />
            )}

            {activeTab === "drainage" && (
              <Module7Drainage
                value={draftInputs.drainage}
                result={computed.drainageResult}
                syncedRoofAreaM2={computed.stats.totalRoofAreaM2}
                syncedRainfallMmHr={draftInputs.global.rainfallIntensityMmHr}
                globalConfig={draftInputs.global}
                onChangeGlobalConfig={handleGlobalChange}
                onChange={(drainage) => setDraftInputs((prev) => ({ ...prev, drainage }))}
              />
            )}

            {activeTab === "hvac" && (
              <Module5Hvac
                value={draftInputs.hvac}
                result={computed.hvacResult}
                syncedLightingPerRoomW={computed.lightingPerHvacZoneW}
                importedRooms={committedInputs.global.importedRooms}
                onChange={(hvac) => setDraftInputs((prev) => ({ ...prev, hvac }))}
                onImmediateSystemSelect={(acSystemType) => {
                  setDraftInputs((prev) => ({
                    ...prev,
                    hvac: { ...prev.hvac, acSystemType },
                  }));
                  setCommittedInputs((prev) => ({
                    ...prev,
                    hvac: { ...prev.hvac, acSystemType },
                  }));
                }}
              />
            )}

            {activeTab === "lighting" && (
              <Module1Lighting
                value={draftInputs.lighting}
                result={computed.lightingResult}
                typology={draftInputs.global.typology}
                importedExcelFileName={draftInputs.global.importedExcelFileName}
                onChange={(lighting) => setDraftInputs((prev) => ({ ...prev, lighting }))}
                onImportRoomsFromExcel={handleImportRoomsFromModule}
              />
            )}

            {activeTab === "lightning" && (
              <ModuleL11LightningProtection
                value={draftInputs.lightningProtection}
                result={computed.lightningResult}
                syncedLengthM={computed.approxLengthM}
                syncedWidthM={computed.approxWidthM}
                syncedHeightM={computed.stats.maxFloorCount * 4}
                onChange={(lightningProtection) =>
                  setDraftInputs((prev) => ({ ...prev, lightningProtection }))
                }
              />
            )}

            {activeTab === "electrical" && (
              <Module2Electrical
                value={draftInputs.electrical}
                result={computed.electricalResult}
                syncedLightingKw={computed.lightingResult.totalBuildingLightingKw}
                syncedHvacKw={computed.hvacResult.estimatedCompressorElecKw}
                syncedPumpKw={computed.pumpResult.recommendedMotorKw}
                syncedLiftKw={computed.elevatorResult.totalDemandKw}
                onChange={(electrical) => setDraftInputs((prev) => ({ ...prev, electrical }))}
              />
            )}

            {activeTab === "fire" && (
              <Module8Fire
                value={draftInputs.fire}
                result={computed.fireResult}
                syncedAreaPerFloorM2={computed.stats.avgFloorAreaM2}
                syncedFloorCount={computed.stats.maxFloorCount}
                onChange={(fire) => setDraftInputs((prev) => ({ ...prev, fire }))}
              />
            )}

            {activeTab === "low_current" && (
              <ModuleL14LowCurrent
                result={computed.lowCurrentResult}
                cadCeilingHeightM={committedInputs.global.cadBimAnalysis?.metrics.ceilingHeightM}
                cadEnabled={committedInputs.global.cadBimAnalysis?.enabled}
              />
            )}

            {activeTab === "elevator" && (
              <ModuleL15Elevator
                value={draftInputs.elevator ?? computed.elevatorInput}
                result={computed.elevatorResult}
                syncedPopulationCount={draftInputs.global.populationCount}
                syncedFloorCount={computed.stats.maxFloorCount}
                onChange={(elevator) => setDraftInputs((prev) => ({ ...prev, elevator }))}
              />
            )}

            {activeTab === "ottv" && (
              <ModuleL16Ottv
                value={draftInputs.ottv ?? computed.ottvInput}
                result={computed.ottvResult}
                syncedFloorAreaM2={computed.stats.avgFloorAreaM2}
                syncedFloorCount={computed.stats.maxFloorCount}
                syncedWwrPct={
                  draftInputs.global.cadBimAnalysis?.enabled
                    ? draftInputs.global.cadBimAnalysis.metrics.windowWallRatioPct
                    : computed.ottvResult.averageWwrPercent
                }
                onChange={(ottv) => setDraftInputs((prev) => ({ ...prev, ottv }))}
              />
            )}

            {activeTab === "rttv" && (
              <ModuleRttv
                projectName={committedInputs.global.projectName}
                projectLocation={committedInputs.global.projectLocation}
                syncedRoofAreaM2={computed.stats.totalRoofAreaM2}
              />
            )}

            {activeTab === "water_balance" && (
              <ModuleWaterBalance
                projectName={committedInputs.global.projectName}
                projectLocation={committedInputs.global.projectLocation}
                typology={committedInputs.global.typology}
                populationCount={committedInputs.global.populationCount}
                totalFloorAreaM2={computed.stats.totalBuildingAreaM2}
                roofAreaM2={computed.drainageInput.catchmentAreaM2}
                dailyRainfallMmDay={
                  committedInputs.global.historicalClimate?.annualRainfallMm
                    ? Number(
                        (committedInputs.global.historicalClimate.annualRainfallMm / 365).toFixed(1)
                      )
                    : undefined
                }
              />
            )}

            {activeTab === "bgh" && (
              <ModuleL17Bgh syncSnapshot={activeBghSyncSnapshot} />
            )}

            {activeTab === "co2_ventilation" && (
              <ModuleL18Co2Sensor
                projectName={committedInputs.global.projectName}
                projectLocation={committedInputs.global.projectLocation}
                importedRooms={committedInputs.global.importedRooms}
              />
            )}

            {activeTab === "history" && (
              <HistoryPanel
                entries={historyEntries}
                activeProjectCode={committedInputs.global.projectCode}
                activeProjectName={committedInputs.global.projectName}
                activeAreaM2={computed.stats.totalBuildingAreaM2}
                activeRoomCount={committedInputs.global.importedRooms.reduce(
                  (sum, r) => sum + (r.quantity || 1),
                  0
                )}
                onSaveCurrentSnapshot={handleSaveHistorySnapshot}
                onLoadEntry={handleLoadHistoryEntry}
                onExportEntryPdf={handleExportHistoryPdf}
                onExportEntryWord={handleExportHistoryWord}
                onDeleteEntry={handleDeleteHistoryEntry}
                onClearAll={handleClearAllHistory}
              />
            )}
          </section>
        </div>
      </main>

      {/* Hidden Printable Engineering Calculation Sheet for React-to-Print */}
      <div className="hidden print:block">
        <PrintableReportSheet
          ref={printRef}
          global={committedInputs.global}
          lighting={computed.lightingResult}
          electrical={computed.electricalResult}
          water={computed.waterResult}
          pump={computed.pumpResult}
          hvac={computed.hvacResult}
          sanitation={computed.sanitationResult}
          drainage={computed.drainageResult}
          fire={computed.fireResult}
          lightningProtection={computed.lightningResult}
          lowCurrent={computed.lowCurrentResult}
          elevator={computed.elevatorResult}
          ottv={computed.ottvResult}
          schedule={computed.schedule}
          lightingInput={computed.lightingInput}
          electricalInput={computed.electricalInput}
          waterInput={computed.waterInput}
          pumpInput={computed.pumpInput}
          hvacInput={computed.hvacInput}
          sanitationInput={computed.sanitationInput}
          drainageInput={computed.drainageInput}
          fireInput={computed.fireInput}
          lightningInput={computed.lightningInput}
          elevatorInput={computed.elevatorInput}
          ottvInput={computed.ottvInput}
          bghState={activeBghReport.state}
          bghAssessment={activeBghReport.assessment}
        />
      </div>
    </div>
  );
}
