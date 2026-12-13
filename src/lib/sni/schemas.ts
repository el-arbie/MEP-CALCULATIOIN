import { z } from "zod";

export const buildingMassSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, "Nama massa wajib diisi"),
  floorAreaM2: z.coerce.number().min(0).max(500000),
  floorCount: z.coerce.number().int().min(1).max(120),
  roofAreaM2: z.coerce.number().min(0).max(200000),
  populationCount: z.coerce.number().int().min(1).max(500000),
});

export const importedLightingRoomSchema = z.object({
  id: z.string().min(1),
  massName: z.string().min(1),
  floorLabel: z.string().min(1),
  roomName: z.string().min(1),
  roomFunctionId: z.string().min(1),
  areaM2: z.coerce.number().min(1).max(100000),
  lengthM: z.coerce.number().min(0.5).max(500).optional(),
  widthM: z.coerce.number().min(0.5).max(500).optional(),
  ceilingHeightM: z.coerce.number().min(2.0).max(25),
  targetLux: z.coerce.number().min(20).max(3000),
  maxLpdLimit: z.coerce.number().min(2).max(50),
  quantity: z.coerce.number().int().min(1).max(1000),
  occupants: z.coerce.number().int().min(0).max(50000).optional(),
  elevationM: z.coerce.number().min(-50).max(500).optional(),
});

export const globalConfigSchema = z.object({
  projectName: z.string().min(2, "Nama proyek minimal 2 karakter"),
  projectCode: z.string().min(1, "Kode proyek wajib diisi"),
  buildingTypeLabel: z.string().min(1),
  projectLocation: z.string().min(1),
  projectYear: z.coerce.number().int().min(2000).max(2100),
  approvalPlaceDate: z.string().min(1),
  engineerName: z.string().min(2, "Nama engineer wajib diisi"),
  cityId: z.string().min(1),
  rainfallIntensityMmHr: z.coerce.number().min(20).max(400),
  typology: z.enum(["office", "hospital", "school", "hotel", "mall", "residential"]),
  floorAreaM2: z.coerce.number().min(0).max(500000),
  floorCount: z.coerce.number().int().min(1).max(120),
  roofAreaM2: z.coerce.number().min(0).max(200000),
  populationCount: z.coerce.number().int().min(1).max(500000),
  autoPopulation: z.boolean(),
  buildingMasses: z.array(buildingMassSchema).min(1),
  importedRooms: z.array(importedLightingRoomSchema),
  importedExcelFileName: z.string().optional(),
});

export const lightingSchema = z.object({
  roomFunctionId: z.string().min(1),
  roomName: z.string().min(1, "Nama ruangan wajib diisi"),
  targetLux: z.coerce.number().min(20).max(3000),
  maxLpdLimit: z.coerce.number().min(2).max(50),
  lengthM: z.coerce.number().min(1).max(200),
  widthM: z.coerce.number().min(1).max(200),
  ceilingHeightM: z.coerce.number().min(2.2).max(25),
  workPlaneHeightM: z.coerce.number().min(0).max(2),
  lampTypeId: z.string().min(1),
  wattPerLamp: z.coerce.number().min(1).max(2000),
  lumensPerLamp: z.coerce.number().min(50).max(200000),
  cu: z.coerce.number().min(0.2).max(0.95),
  llf: z.coerce.number().min(0.4).max(0.95),
  roomCount: z.coerce.number().int().min(1).max(1000),
  autoSelectLampBySni: z.boolean().optional(),
  importedRooms: z.array(importedLightingRoomSchema).optional(),
  reflectances: z
    .object({
      ceilingPct: z.coerce.number().min(5).max(95),
      wallPct: z.coerce.number().min(5).max(95),
      floorPct: z.coerce.number().min(5).max(95),
    })
    .optional(),
  photometric: z.custom<import("./types").ParsedPhotometricData>().optional(),
  manualGridCols: z.coerce.number().int().min(1).max(30).optional(),
  manualGridRows: z.coerce.number().int().min(1).max(30).optional(),
});

export const electricalSchema = z.object({
  syncLightingFromMod1: z.boolean(),
  syncHvacFromMod5: z.boolean(),
  syncPumpFromMod4: z.boolean(),
  syncLiftFromMod15: z.boolean().optional(),
  lightingLoadKw: z.coerce.number().min(0).max(50000),
  socketLoadKw: z.coerce.number().min(0).max(50000),
  hvacLoadKw: z.coerce.number().min(0).max(50000),
  pumpLoadKw: z.coerce.number().min(0).max(10000),
  liftLoadKw: z.coerce.number().min(0).max(10000),
  otherLoadKw: z.coerce.number().min(0).max(50000),
  demandFactor: z.coerce.number().min(0.2).max(1.0),
  powerFactor: z.coerce.number().min(0.6).max(1.0),
  systemPhase: z.enum(["3-PHASE", "1-PHASE"]),
  essentialLoadPercent: z.coerce.number().min(0).max(100),
});

export const waterSupplySchema = z.object({
  syncPopulationFromGlobal: z.boolean(),
  occupantsCount: z.coerce.number().int().min(1).max(500000),
  unitConsumptionLiters: z.coerce.number().min(5).max(2000),
  lossFactorPercent: z.coerce.number().min(0).max(50),
  operatingHoursPerDay: z.coerce.number().min(1).max(24),
  c1PeakHour: z.coerce.number().min(1.0).max(3.5),
  c2PeakMinute: z.coerce.number().min(1.5).max(6.0),
  pdamSupplyRatio: z.coerce.number().min(0.1).max(0.95),
  peakDurationTpMin: z.coerce.number().min(10).max(240),
  pumpCycleDurationTpuMin: z.coerce.number().min(5).max(120),
  includeFireReserveInGwt: z.boolean(),
  fireReserveM3: z.coerce.number().min(0).max(5000),
});

export const pumpSchema = z.object({
  syncFlowFromMod3: z.boolean(),
  flowRateLpm: z.coerce.number().min(5).max(10000),
  staticHeadM: z.coerce.number().min(1).max(400),
  pipeLengthM: z.coerce.number().min(1).max(2000),
  pipeMaterialId: z.enum(["PVC", "PPR", "GIP", "HDPE"]),
  pipeDiameterMm: z.coerce.number().min(20).max(300),
  elbow90Count: z.coerce.number().int().min(0).max(100),
  gateValveCount: z.coerce.number().int().min(0).max(50),
  checkValveCount: z.coerce.number().int().min(0).max(20),
  teeCount: z.coerce.number().int().min(0).max(50),
  residualHeadM: z.coerce.number().min(2).max(60),
  pumpEfficiency: z.coerce.number().min(0.3).max(0.92),
  motorEfficiency: z.coerce.number().min(0.5).max(0.97),
  boosterUpperFloorsCount: z.coerce.number().int().min(1).max(30),
  boosterResidualBar: z.coerce.number().min(0.5).max(8),
  boosterEfficiency: z.coerce.number().min(0.3).max(0.92),
});

export const hvacSchema = z.object({
  syncLightingFromMod1: z.boolean(),
  roomAreaM2: z.coerce.number().min(4).max(50000),
  ceilingHeightM: z.coerce.number().min(2.2).max(20),
  outdoorTempC: z.coerce.number().min(22).max(45),
  indoorTempC: z.coerce.number().min(16).max(28),
  glassAreaM2: z.coerce.number().min(0).max(10000),
  glassOrientation: z.enum(["N", "E", "S", "W"]),
  hasExposedRoof: z.boolean(),
  occupantsCount: z.coerce.number().int().min(0).max(10000),
  lightingPowerW: z.coerce.number().min(0).max(500000),
  equipmentPowerW: z.coerce.number().min(0).max(500000),
  freshAirCfmPerPerson: z.coerce.number().min(5).max(150),
  zoneCount: z.coerce.number().int().min(1).max(500),
  acSystemType: z
    .enum(["AUTO", "SPLIT_INVERTER", "VRV_VRF", "CHILLER_AIR_COOLED", "CHILLER_WATER_COOLED"])
    .optional(),
  efficiencyInputMode: z.enum(["AUTO_SNI", "COP", "KW_PER_TR"]).optional(),
  manualCop: z.coerce.number().min(1.0).max(12.0).optional(),
  manualKwPerTr: z.coerce.number().min(0.3).max(3.5).optional(),
});

export const sanitationSchema = z.object({
  syncFromWaterMod: z.boolean(),
  occupantsCount: z.coerce.number().int().min(1).max(200000),
  cleanWaterPerCapitaL: z.coerce.number().min(10).max(2000),
  wastewaterRatioPercent: z.coerce.number().min(50).max(100),
  detentionTimeDays: z.coerce.number().min(0.5).max(5),
  desludgingPeriodYears: z.coerce.number().min(1).max(10),
  sludgeRateLPerPersonYear: z.coerce.number().min(20).max(80),
  freeboardPercent: z.coerce.number().min(10).max(40),
  systemType: z.enum(["KONVENSIONAL", "BIO_STP"]),
  soilType: z.enum(["SAND", "SANDY_LOAM", "CLAY_LOAM"]),
});

export const drainageSchema = z.object({
  syncFromGlobal: z.boolean(),
  syncCatchmentArea: z.boolean().optional(),
  syncRainfallIntensity: z.boolean().optional(),
  catchmentAreaM2: z.coerce.number().min(1).max(200000),
  runoffCoeffC: z.coerce.number().min(0.1).max(1.0),
  rainfallIntensityMmHr: z.coerce.number().min(5).max(500),
  gutterSlopePercent: z.union([z.literal(1), z.literal(2)]),
  downspoutCount: z.coerce.number().int().min(1).max(200),
  rainDurationHr: z.coerce.number().min(0.5).max(6),
  soilPermeabilityMPerHr: z.coerce.number().min(0.005).max(1.0),
  srahDiameterM: z.coerce.number().min(0.6).max(3.0),
  srahDepthM: z.coerce.number().min(1.0).max(5.0),
});

export const fireProtectionSchema = z.object({
  syncFromGlobal: z.boolean(),
  hazardClass: z.enum(["RINGAN", "SEDANG"]),
  areaPerFloorM2: z.coerce.number().min(20).max(500000),
  floorCount: z.coerce.number().int().min(1).max(120),
  buildingHeightM: z.coerce.number().min(3).max(400),
  hydrantDurationMin: z.coerce.number().min(30).max(120),
  sprinklerDurationMin: z.coerce.number().min(30).max(120),
  pillarHydrantSpacingM: z.coerce.number().min(40).max(150),
  buildingMasses: z.array(buildingMassSchema).optional(),
});

export const lightningProtectionSchema = z.object({
  syncFromGlobal: z.boolean(),
  buildingLengthM: z.coerce.number().min(4).max(500),
  buildingWidthM: z.coerce.number().min(4).max(500),
  buildingHeightM: z.coerce.number().min(3).max(400),
  thunderstormDaysTd: z.coerce.number().min(10).max(300),
  protectionRadiusR: z.coerce.number().min(15).max(120),
  allowableFrequencyNc: z.coerce.number().min(0.01).max(1.0),
  faultDurationSec: z.coerce.number().min(0.0001).max(0.1),
});

export const elevatorSchema = z.object({
  syncFromGlobal: z.boolean(),
  populationCount: z.coerce.number().int().min(1).max(500000),
  floorCount: z.coerce.number().int().min(1).max(150),
  servedUpperFloors: z.coerce.number().int().min(1).max(150),
  floorToFloorHeightM: z.coerce.number().min(2.4).max(10),
  carCapacityKg: z.coerce.number().min(250).max(5000),
  ratedSpeedMps: z.coerce.number().min(0.3).max(8),
  driveType: z.enum(["GEARLESS_VVVF", "GEARED_VVVF", "HYDRAULIC"]),
  counterweightBalanceRatio: z.coerce.number().min(0).max(0.6),
  hc5TargetPercent: z.coerce.number().min(2).max(30),
  maxWaitingTimeSec: z.coerce.number().min(15).max(180),
  manualUnitMode: z.boolean(),
  manualUnitCount: z.coerce.number().int().min(0).max(50),
});

export const ottvFacadeSchema = z.object({
  id: z.string(),
  orientation: z.enum(["U", "TL", "T", "TG", "S", "BD", "B", "BL"]),
  grossWallAreaM2: z.coerce.number().min(1).max(500000),
  windowAreaM2: z.coerce.number().min(0).max(500000),
  wallUValueWm2K: z.coerce.number().min(0.1).max(10),
  wallAbsorptanceAlpha: z.coerce.number().min(0.1).max(1.0),
  tdEkK: z.coerce.number().min(1).max(30),
  windowUValueWm2K: z.coerce.number().min(0.5).max(10),
  deltaTK: z.coerce.number().min(1).max(20),
  shadingCoeffSc: z.coerce.number().min(0.05).max(1.0),
  externalShadingFactor: z.coerce.number().min(0.1).max(1.0),
});

export const ottvSchema = z.object({
  syncFromGlobal: z.boolean(),
  wallPresetId: z.string(),
  absorptancePresetId: z.string(),
  glazingPresetId: z.string(),
  wallUValueWm2K: z.coerce.number().min(0.1).max(10),
  wallAbsorptanceAlpha: z.coerce.number().min(0.1).max(1.0),
  tdEkK: z.coerce.number().min(1).max(30),
  windowUValueWm2K: z.coerce.number().min(0.5).max(10),
  deltaTK: z.coerce.number().min(1).max(20),
  shadingCoeffSc: z.coerce.number().min(0.05).max(1.0),
  externalShadingFactor: z.coerce.number().min(0.1).max(1.0),
  facades: z.array(ottvFacadeSchema).min(1),
});
