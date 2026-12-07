import { createDefaultCadBimAnalysis } from "./cadBimImport";
import {
  BUILDING_TYPOLOGIES,
  ELEVATOR_SNI_DEFAULTS_BY_TYPOLOGY,
  INDONESIAN_CITIES,
  LAMP_SPECS,
  ROOM_LIGHTING_PRESETS,
} from "./presets";
import type {
  BuildingMassItem,
  BuildingTypologyId,
  DrainageInput,
  ElectricalInput,
  ElevatorInput,
  FireProtectionInput,
  GlobalProjectConfig,
  HvacInput,
  ImportedLightingRoom,
  LightingInput,
  LightningProtectionInput,
  PumpInput,
  SanitationInput,
  WaterSupplyInput,
} from "./types";

export const PATENTED_MEP_CONSULTANT = "Mohamad Rifal, ST., MT";

export interface AllModuleInputs {
  global: GlobalProjectConfig;
  lighting: LightingInput;
  electrical: ElectricalInput;
  water: WaterSupplyInput;
  pump: PumpInput;
  hvac: HvacInput;
  sanitation: SanitationInput;
  drainage: DrainageInput;
  fire: FireProtectionInput;
  lightningProtection: LightningProtectionInput;
  elevator?: ElevatorInput;
}

export function summarizeBuildingMasses(masses: BuildingMassItem[]) {
  const safeMasses =
    masses.length > 0
      ? masses
      : [
          {
            id: "mass-1",
            name: "Massa 1",
            floorAreaM2: 800,
            floorCount: 1,
            roofAreaM2: 800,
            populationCount: 80,
          },
        ];
  const totalBuildingAreaM2 = safeMasses.reduce(
    (sum, m) => sum + m.floorAreaM2 * m.floorCount,
    0
  );
  const totalRoofAreaM2 = safeMasses.reduce((sum, m) => sum + m.roofAreaM2, 0);
  const totalPopulation = safeMasses.reduce((sum, m) => sum + (m.populationCount ?? 0), 0);
  const maxFloorCount = Math.max(...safeMasses.map((m) => m.floorCount));
  const avgFloorAreaM2 =
    maxFloorCount > 0 ? Math.round(totalBuildingAreaM2 / maxFloorCount) : safeMasses[0].floorAreaM2;

  return {
    massCount: safeMasses.length,
    totalBuildingAreaM2,
    totalRoofAreaM2,
    totalPopulation,
    maxFloorCount,
    avgFloorAreaM2,
  };
}

/**
 * Menghitung Luas/Lantai, Jumlah Lantai, dan Luas Atap secara otomatis
 * dari daftar ruangan hasil import Excel atau ekstraksi CAD/BIM.
 */
export function deriveMassGeometryFromRooms(rooms: ImportedLightingRoom[]): {
  floorAreaM2: number;
  floorCount: number;
  roofAreaM2: number;
  totalAreaM2: number;
} | null {
  if (!rooms || rooms.length === 0) return null;

  const floorAreas = new Map<string, number>();
  let explicitRoofArea = 0;

  for (const r of rooms) {
    const area = Math.max(0, Number(r.areaM2 || 0)) * Math.max(1, Number(r.quantity || 1));
    if (area <= 0) continue;

    const rawFloor = (r.floorLabel || "Lantai 1").trim();
    const normFloor = rawFloor.toLowerCase().replace(/\s+/g, " ");
    const normRoom = (r.roomName || "").toLowerCase();

    if (/^(?:atap|roof|rooftop|dak\s*atap)$/i.test(normFloor) || /\broof\s*area\b|\bluas\s*atap\b/i.test(normRoom)) {
      explicitRoofArea += area;
      continue;
    }

    floorAreas.set(normFloor, (floorAreas.get(normFloor) ?? 0) + area);
  }

  if (floorAreas.size === 0 && explicitRoofArea > 0) {
    const rounded = Math.max(1, Math.round(explicitRoofArea));
    return {
      floorAreaM2: rounded,
      floorCount: 1,
      roofAreaM2: rounded,
      totalAreaM2: rounded,
    };
  }

  const floorCount = Math.max(1, floorAreas.size);
  const perFloorValues = Array.from(floorAreas.values());
  const totalAreaM2 = perFloorValues.reduce((s, v) => s + v, 0);
  const floorAreaM2 = Math.max(1, Math.round(totalAreaM2 / floorCount));
  const maxSingleFloor = perFloorValues.length > 0 ? Math.max(...perFloorValues) : floorAreaM2;
  const roofAreaM2 = Math.max(
    1,
    Math.round(explicitRoofArea > 0 ? explicitRoofArea : maxSingleFloor)
  );

  return {
    floorAreaM2,
    floorCount,
    roofAreaM2,
    totalAreaM2: Math.round(totalAreaM2),
  };
}

/**
 * Membangun seluruh nilai default MEP sesuai Tipologi Bangunan & Lokasi Kota berdasarkan SNI.
 */
export function buildDefaultsForTypology(
  typology: BuildingTypologyId,
  cityId = "gorontalo",
  overrides?: Partial<Pick<GlobalProjectConfig, "projectName" | "projectCode" | "engineerName">>
): AllModuleInputs {
  const preset = BUILDING_TYPOLOGIES[typology];
  const city = INDONESIAN_CITIES.find((c) => c.id === cityId) ?? INDONESIAN_CITIES[0];
  const roomPreset =
    ROOM_LIGHTING_PRESETS.find((r) => r.id === preset.defaultRoomFunctionId) ??
    ROOM_LIGHTING_PRESETS[0];
  const lamp = LAMP_SPECS[0];

  const floorAreaM2 = preset.defaultAreaPerFloorM2;
  const floorCount = preset.defaultFloorCount;
  const totalBuildingArea = floorAreaM2 * floorCount;
  const roofAreaM2 = preset.defaultRoofAreaM2;

  const occupantsCount = Math.max(
    10,
    Math.round(totalBuildingArea / preset.occupantDensityM2PerPerson)
  );

  const buildingMasses: BuildingMassItem[] = [
    {
      id: "mass-1",
      name: "Massa 1 (Gedung Utama)",
      floorAreaM2,
      floorCount,
      roofAreaM2,
      populationCount: occupantsCount,
    },
  ];

  const global: GlobalProjectConfig = {
    projectName: overrides?.projectName ?? `Gedung ${preset.shortLabel} Terpadu`,
    projectCode: overrides?.projectCode ?? "MEP-SNI-2026-01",
    buildingTypeLabel: preset.shortLabel.toUpperCase(),
    projectLocation: city.name,
    projectYear: 2026,
    approvalPlaceDate: `${city.name}, ${new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}`,
    engineerName: PATENTED_MEP_CONSULTANT,
    cityId: city.id,
    rainfallIntensityMmHr: city.defaultIntensityMmHr,
    typology,
    floorAreaM2,
    floorCount,
    roofAreaM2,
    populationCount: occupantsCount,
    autoPopulation: false,
    buildingMasses,
    importedRooms: [],
    importedExcelFileName: undefined,
    cadBimAnalysis: createDefaultCadBimAnalysis(typology, floorAreaM2, floorCount, roofAreaM2),
  };

  // Hitung zona representatif pencahayaan (misal per lantai atau tipikal ruang 10m x 8m)
  const roomCount = Math.max(1, Math.round(totalBuildingArea / 80));
  const lighting: LightingInput = {
    roomFunctionId: roomPreset.id,
    roomName: roomPreset.label,
    targetLux: preset.defaultTargetLux,
    maxLpdLimit: preset.defaultMaxLpd,
    lengthM: 10,
    widthM: 8,
    ceilingHeightM: 2.8,
    workPlaneHeightM: 0.75,
    lampTypeId: lamp.id,
    wattPerLamp: lamp.watt,
    lumensPerLamp: lamp.lumens,
    cu: lamp.defaultCu,
    llf: lamp.defaultLlf,
    roomCount,
    autoSelectLampBySni: true,
    importedRooms: [],
  };

  // Estimasi awal untuk modul lain
  const estLightingKw = Number(((totalBuildingArea * (preset.defaultMaxLpd * 0.75)) / 1000).toFixed(1));
  const estSocketKw = Number(((totalBuildingArea * preset.socketLoadWPerM2) / 1000).toFixed(1));
  const estHvacKw = Number(((totalBuildingArea * 0.045)).toFixed(1));
  const estLiftKw = floorCount >= 3 ? floorCount * 7.5 : 0;

  const water: WaterSupplyInput = {
    syncPopulationFromGlobal: true,
    occupantsCount,
    unitConsumptionLiters: preset.waterDemandLPerCapita,
    lossFactorPercent: 20,
    operatingHoursPerDay: preset.operatingHoursPerDay,
    c1PeakHour: preset.c1PeakHour,
    c2PeakMinute: preset.c2PeakMinute,
    pdamSupplyRatio: 0.35,
    peakDurationTpMin: 60,
    pumpCycleDurationTpuMin: 20,
    includeFireReserveInGwt: true,
    fireReserveM3: preset.fireHazardClass === "RINGAN" ? 115 : 225,
  };

  const pump: PumpInput = {
    syncFlowFromMod3: true,
    flowRateLpm: 120,
    staticHeadM: floorCount * 4 + 6,
    pipeLengthM: floorCount * 4 + 35,
    pipeMaterialId: "PPR",
    pipeDiameterMm: 50,
    elbow90Count: 6,
    gateValveCount: 2,
    checkValveCount: 1,
    teeCount: 2,
    residualHeadM: 10,
    pumpEfficiency: 0.65,
    motorEfficiency: 0.85,
    boosterUpperFloorsCount: Math.min(3, floorCount),
    boosterResidualBar: 1.5,
    boosterEfficiency: 0.6,
  };

  const electrical: ElectricalInput = {
    syncLightingFromMod1: true,
    syncHvacFromMod5: true,
    syncPumpFromMod4: true,
    syncLiftFromMod15: true,
    lightingLoadKw: estLightingKw,
    socketLoadKw: estSocketKw,
    hvacLoadKw: estHvacKw,
    pumpLoadKw: 7.5,
    liftLoadKw: estLiftKw,
    otherLoadKw: Number((totalBuildingArea * 0.005).toFixed(1)),
    demandFactor: 0.8,
    powerFactor: 0.85,
    systemPhase: "3-PHASE",
    essentialLoadPercent: preset.essentialLoadPercent,
  };

  const zoneArea = 80;
  const hvac: HvacInput = {
    syncLightingFromMod1: true,
    roomAreaM2: zoneArea,
    ceilingHeightM: 2.8,
    outdoorTempC: city.outdoorDesignTempC,
    indoorTempC: preset.indoorDesignTempC,
    glassAreaM2: 18,
    glassOrientation: "W",
    hasExposedRoof: false,
    occupantsCount: Math.max(2, Math.round(zoneArea / preset.occupantDensityM2PerPerson)),
    lightingPowerW: 720,
    equipmentPowerW: Math.round(zoneArea * preset.socketLoadWPerM2 * 0.6),
    freshAirCfmPerPerson: preset.freshAirCfmPerPerson,
    zoneCount: roomCount,
  };

  const sanitation: SanitationInput = {
    syncFromWaterMod: true,
    occupantsCount,
    cleanWaterPerCapitaL: preset.waterDemandLPerCapita,
    wastewaterRatioPercent: 80,
    detentionTimeDays: 1,
    desludgingPeriodYears: 3,
    sludgeRateLPerPersonYear: 35,
    freeboardPercent: 25,
    systemType: occupantsCount > 100 ? "BIO_STP" : "KONVENSIONAL",
    soilType: "SANDY_LOAM",
  };

  const drainage: DrainageInput = {
    syncFromGlobal: true,
    catchmentAreaM2: roofAreaM2,
    runoffCoeffC: 0.95,
    rainfallIntensityMmHr: city.defaultIntensityMmHr,
    gutterSlopePercent: 1,
    downspoutCount: Math.max(2, Math.ceil(roofAreaM2 / 180)),
    rainDurationHr: 1.5,
    soilPermeabilityMPerHr: 0.06,
    srahDiameterM: 1.2,
    srahDepthM: 2.5,
  };

  const fire: FireProtectionInput = {
    syncFromGlobal: true,
    hazardClass: preset.fireHazardClass,
    areaPerFloorM2: floorAreaM2,
    floorCount,
    buildingHeightM: floorCount * 4,
    hydrantDurationMin: 45,
    sprinklerDurationMin: 30,
    pillarHydrantSpacingM: 100,
    buildingMasses,
  };

  const approxLengthM = Math.max(10, Math.round(Math.sqrt(floorAreaM2 * 1.6)));
  const approxWidthM = Math.max(8, Math.round(floorAreaM2 / approxLengthM));
  const lightningProtection: LightningProtectionInput = {
    syncFromGlobal: true,
    buildingLengthM: approxLengthM,
    buildingWidthM: approxWidthM,
    buildingHeightM: floorCount * 4,
    thunderstormDaysTd: 120,
    protectionRadiusR: 45,
    allowableFrequencyNc: 0.1,
    faultDurationSec: 0.001,
  };

  const elevSni = ELEVATOR_SNI_DEFAULTS_BY_TYPOLOGY[typology];
  const elevator: ElevatorInput = {
    syncFromGlobal: true,
    populationCount: occupantsCount,
    floorCount,
    servedUpperFloors: Math.max(1, floorCount - 1),
    floorToFloorHeightM: 4,
    carCapacityKg: elevSni.defaultCarCapacityKg,
    ratedSpeedMps: elevSni.defaultSpeedMps,
    driveType: floorCount <= 3 && typology === "residential" ? "GEARLESS_VVVF" : "GEARLESS_VVVF",
    counterweightBalanceRatio: 0.45,
    hc5TargetPercent: elevSni.hc5TargetPercent,
    maxWaitingTimeSec: elevSni.maxWaitingTimeSec,
    manualUnitMode: typology === "residential" && floorCount <= 2,
    manualUnitCount: typology === "residential" && floorCount <= 2 ? 0 : 2,
  };

  return {
    global,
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
  };
}
