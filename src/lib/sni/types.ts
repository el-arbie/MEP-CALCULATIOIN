export type BuildingTypologyId =
  | "office"
  | "hospital"
  | "school"
  | "hotel"
  | "mall"
  | "residential";

export type FireHazardClass = "RINGAN" | "SEDANG";

export interface FormulaStep {
  label: string;
  formula: string;
  substitution: string;
  result: string;
  reference?: string;
}

export interface EquipmentScheduleItem {
  system: string;
  tag: string;
  description: string;
  qty: string;
  capacity: string;
  standardRef: string;
}

export interface BuildingMassItem {
  id: string;
  name: string;
  floorAreaM2: number;
  floorCount: number;
  roofAreaM2: number;
  populationCount: number;
  importedRooms?: ImportedLightingRoom[];
  importedExcelFileName?: string;
}

export interface ImportedLightingRoom {
  id: string;
  roomNumber?: string;
  massName: string;
  floorLabel: string;
  roomName: string;
  roomFunctionId: string;
  areaM2: number;
  lengthM?: number;
  widthM?: number;
  ceilingHeightM: number;
  targetLux: number;
  maxLpdLimit: number;
  quantity: number;
  occupants?: number;
  elevationM?: number;
}

export interface RevitExtractedMetadata {
  formatVersion?: string;
  build?: string;
  appName?: string;
  locale?: string;
  worksharing?: string;
  centralModelPath?: string;
  projectName?: string;
  projectNumber?: string;
  buildingName?: string;
  clientName?: string;
  author?: string;
  linkedFiles: string[];
  streamCount: number;
  partitionCount: number;
  elemTableSizeKb: number;
  detectedLevels: string[];
  detectedCategories: string[];
}

export interface CadBimExtractedMetrics {
  totalAreaM2: number;
  roofAreaM2: number;
  floorCount: number;
  ceilingHeightM: number;
  buildingHeightM: number;
  windowWallRatioPct: number;
  maxFeederLengthM: number;
  detectedRoomCount: number;
  detectedLayers: string[];
  fixtureCounts: {
    lights: number;
    acUnits: number;
    plumbingFixtures: number;
    fireDetectors: number;
    sprinklers: number;
    cctvCameras: number;
  };
}

export interface CadBimAnalysisConfig {
  enabled: boolean;
  applyGeometryToMass: boolean;
  sourceFormat: "NONE" | "DWG" | "DXF" | "REVIT_RVT" | "REVIT_IFC" | "REVIT_CSV";
  fileName?: string;
  fileVersionInfo?: string;
  cadUnitScale: "mm" | "cm" | "m";
  parseStatus: "IDLE" | "PARSED_GEOMETRY" | "PARSED_METADATA" | "HEADER_MANUAL_VERIFY";
  summaryNotes: string[];
  previewImageDataUrl?: string;
  revitMetadata?: RevitExtractedMetadata;
  metrics: CadBimExtractedMetrics;
}

export type HistoricalRainfallMode =
  | "MONONOBE_5MIN"
  | "MONONOBE_15MIN"
  | "MONONOBE_60MIN"
  | "SNI_MIN_100"
  | "HOURLY_ERA5";

export type HistoricalStatBasis = "EXTREME_MAX" | "ANNUAL_AVG";

export interface HistoricalYearSummary {
  year: number;
  daysAnalyzed: number;
  annualRainfallMm: number;
  maxDailyRainfallMm: number;
  maxDailyDate?: string;
  maxHourlyRainfallMmHr: number;
  mononobe5MinMmHr: number;
  mononobe15MinMmHr: number;
  mononobe60MinMmHr: number;
  maxOutdoorTempC: number;
  maxTempDate?: string;
}

export type HistoricalSourceKind = "OPEN_METEO" | "BMKG_FILE";

export interface BmkgUploadedDocumentItem {
  id: string;
  fileName: string;
  stationName?: string;
  enabled: boolean;
  yearsLabel: string;
  daysAnalyzed: number;
  annualRainfallMm: number;
  maxDailyRainfallMm: number;
  mononobe5MinMmHr: number;
  hasTemperatureData: boolean;
  maxOutdoorTempC?: number;
  yearlyBreakdown: HistoricalYearSummary[];
}

export interface HistoricalClimateData {
  source: string;
  sourceKind?: HistoricalSourceKind;
  uploadedFileName?: string;
  stationName?: string;
  bmkgDocuments?: BmkgUploadedDocumentItem[];
  cityId: string;
  cityName: string;
  year: number;
  startYear?: number;
  endYear?: number;
  latitude: number;
  longitude: number;
  daysAnalyzed: number;
  annualRainfallMm: number;
  maxDailyRainfallMm: number;
  maxDailyDate?: string;
  maxHourlyRainfallMmHr: number;
  mononobe5MinMmHr: number;
  mononobe15MinMmHr: number;
  mononobe60MinMmHr: number;
  maxOutdoorTempC: number;
  maxTempDate?: string;
  fetchedAtIso: string;
  yearlyBreakdown?: HistoricalYearSummary[];
  selectedYears?: number[];
  statBasis?: HistoricalStatBasis;
  rainfallMode?: HistoricalRainfallMode;
  useRainfallData?: boolean;
  useTemperatureData?: boolean;
}

export interface GlobalProjectConfig {
  projectName: string;
  projectCode: string;
  buildingTypeLabel: string;
  projectLocation: string;
  projectYear: number;
  approvalPlaceDate: string;
  engineerName: string;
  cityId: string;
  rainfallIntensityMmHr: number;
  typology: BuildingTypologyId;
  floorAreaM2: number;
  floorCount: number;
  roofAreaM2: number;
  populationCount: number;
  autoPopulation: boolean;
  buildingMasses: BuildingMassItem[];
  importedRooms: ImportedLightingRoom[];
  importedExcelFileName?: string;
  cadBimAnalysis?: CadBimAnalysisConfig;
  historicalClimate?: HistoricalClimateData;
}

// ==========================================
// 1. PENCAHAYAAN (SNI 6197:2020 & FOTOMETRIK IES/LDT)
// ==========================================
export interface ParsedPhotometricData {
  format: "IES" | "LDT" | "PARAMETRIC";
  fileName?: string;
  manufacturer: string;
  luminaireName: string;
  wattPerLuminaire: number;
  lumensPerLuminaire: number;
  cAnglesDeg: number[];
  gammaAnglesDeg: number[];
  /** Matrix [cIndex][gammaIndex] in candela (cd) */
  candelaMatrix: number[][];
  maxCandela: number;
  beamAngleDeg: number;
}

export interface RoomReflectanceConfig {
  ceilingPct: number;
  wallPct: number;
  floorPct: number;
}

export interface LightingInput {
  roomFunctionId: string;
  roomName: string;
  targetLux: number;
  maxLpdLimit: number;
  lengthM: number;
  widthM: number;
  ceilingHeightM: number;
  workPlaneHeightM: number;
  lampTypeId: string;
  wattPerLamp: number;
  lumensPerLamp: number;
  cu: number;
  llf: number;
  roomCount: number;
  autoSelectLampBySni?: boolean;
  importedRooms?: ImportedLightingRoom[];
  reflectances?: RoomReflectanceConfig;
  photometric?: ParsedPhotometricData;
  manualGridCols?: number;
  manualGridRows?: number;
}

export interface LightingRoomResult {
  id: string;
  roomNumber?: string;
  massName: string;
  floorLabel: string;
  roomName: string;
  roomFunctionId: string;
  areaM2: number;
  quantity: number;
  totalAreaM2: number;
  ceilingHeightM: number;
  targetLux: number;
  maxLpdLimit: number;
  lampLabel?: string;
  wattPerLamp?: number;
  lumensPerLamp?: number;
  cuUsed?: number;
  lampCountPerRoom: number;
  totalLampCount: number;
  gridSuggestion: string;
  totalPowerPerRoomW: number;
  totalPowerAllQtyW: number;
  actualLux: number;
  lpdWattPerM2: number;
  sniStatus: "PASS" | "WARNING";
}

export interface LightingResult {
  mode: "SINGLE_TYPICAL" | "EXCEL_ROOMS";
  areaM2: number;
  mountingHeightM: number;
  roomIndexK: number;
  rawLampCount: number;
  lampCountPerRoom: number;
  totalLampCount: number;
  gridSuggestion: string;
  totalPowerPerRoomW: number;
  totalBuildingLightingW: number;
  totalBuildingLightingKw: number;
  actualLux: number;
  lpdWattPerM2: number;
  maxLpdLimit: number;
  sniStatus: "PASS" | "WARNING";
  warningRoomsCount?: number;
  lpdMarginPercent: number;
  totalRoomTypes: number;
  totalImportedRoomsQty: number;
  selectedLampSummary?: string;
  photometricSummary?: {
    sourceLabel: string;
    gridCols: number;
    gridRows: number;
    spacingXM: number;
    spacingYM: number;
    shrRatio: number;
    eAvgLux: number;
    eMinLux: number;
    eMaxLux: number;
    uniformityU0: number;
    uniformityStatus: "PASS" | "WARNING";
  };
  roomResults: LightingRoomResult[];
  steps: FormulaStep[];
}

// ==========================================
// 2. ELEKTRIKAL TOTAL (PUIL 2020 / SNI 0225)
// ==========================================
export interface ElectricalInput {
  syncLightingFromMod1: boolean;
  syncHvacFromMod5: boolean;
  syncPumpFromMod4: boolean;
  syncLiftFromMod15?: boolean;
  lightingLoadKw: number;
  socketLoadKw: number;
  hvacLoadKw: number;
  pumpLoadKw: number;
  liftLoadKw: number;
  otherLoadKw: number;
  demandFactor: number;
  powerFactor: number;
  systemPhase: "3-PHASE" | "1-PHASE";
  essentialLoadPercent: number;
}

export interface ElectricalLoadBreakdownItem {
  name: string;
  connectedKw: number;
  demandKw: number;
}

export interface ElectricalResult {
  totalConnectedKw: number;
  totalDemandKw: number;
  totalApparentKva: number;
  nominalCurrentA: number;
  breakerType: "MCB" | "MCCB" | "ACB";
  recommendedBreakerA: number;
  cableType: string;
  recommendedCableMm2: string;
  recommendedTrafoKva: number;
  trafoLoadingPercent: number;
  essentialKva: number;
  recommendedGensetKva: number;
  isHospitalEssentialNote: boolean;
  maxFeederLengthM?: number;
  voltageDropPercent?: number;
  capacitorBankKvar?: number;
  breakdown: ElectricalLoadBreakdownItem[];
  steps: FormulaStep[];
}

// ==========================================
// 3. AIR BERSIH & TANGKI (SNI 8153:2015 / SNI 03-7065-2005)
// ==========================================
export interface WaterSupplyInput {
  syncPopulationFromGlobal: boolean;
  occupantsCount: number;
  unitConsumptionLiters: number;
  lossFactorPercent: number;
  operatingHoursPerDay: number;
  c1PeakHour: number;
  c2PeakMinute: number;
  pdamSupplyRatio: number; // proporsi pasokan harian PDAM Qs/Qd (misal 0.35 - 0.67)
  peakDurationTpMin: number;
  pumpCycleDurationTpuMin: number;
  includeFireReserveInGwt: boolean;
  fireReserveM3: number;
}

export interface WaterSupplyResult {
  netDailyDemandLiters: number;
  totalDailyDemandQdLiters: number;
  totalDailyDemandQdM3: number;
  averageHourlyQhLiters: number;
  averageHourlyQhM3: number;
  peakHourQhMaxLiters: number;
  peakHourQhMaxM3: number;
  peakMinuteQmMaxLpm: number;
  pdamSupplyQsM3: number;
  gwtDomesticM3: number;
  gwtTotalWithFireM3: number;
  transferPumpFlowLpm: number;
  roofTankVeM3: number;
  hourlyProfile: { hour: string; demandM3: number; pdamM3: number }[];
  steps: FormulaStep[];
}

// ==========================================
// 4. POMPA TRANSFER & BOOSTER (SNI 8153:2015)
// ==========================================
export interface PumpInput {
  syncFlowFromMod3: boolean;
  flowRateLpm: number;
  staticHeadM: number;
  pipeLengthM: number;
  pipeMaterialId: "PVC" | "PPR" | "GIP" | "HDPE";
  pipeDiameterMm: number;
  elbow90Count: number;
  gateValveCount: number;
  checkValveCount: number;
  teeCount: number;
  residualHeadM: number;
  pumpEfficiency: number;
  motorEfficiency: number;
  // L-05 Pompa Booster
  boosterUpperFloorsCount: number;
  boosterResidualBar: number;
  boosterEfficiency: number;
}

export interface PumpResult {
  flowRateM3Hr: number;
  flowRateM3Sec: number;
  hazenWilliamsC: number;
  velocityMs: number;
  velocityStatus: "OPTIMAL" | "LOW" | "HIGH";
  frictionLossM: number;
  minorLossM: number;
  totalDynamicHeadM: number;
  hydraulicPowerKw: number;
  shaftPowerKw: number;
  recommendedMotorKw: number;
  suctionPipeMm: number;
  dischargePipeMm: number;
  headerPipeMm: number;
  pumpConfigLabel: string;
  // L-05 Pompa Booster
  boosterFlowLpm: number;
  boosterHeadM: number;
  boosterMotorKw: number;
  boosterConfigLabel: string;
  boosterSteps: FormulaStep[];
  steps: FormulaStep[];
}

// ==========================================
// 5. HVAC COOLING LOAD (SNI 6390:2020)
// ==========================================
export type HvacAcSystemOption =
  | "AUTO"
  | "SPLIT_INVERTER"
  | "VRV_VRF"
  | "CHILLER_AIR_COOLED"
  | "CHILLER_WATER_COOLED";

export type HvacAcSystemKind = Exclude<HvacAcSystemOption, "AUTO">;

export type HvacEfficiencyInputMode = "AUTO_SNI" | "COP" | "KW_PER_TR";

export interface HvacInput {
  syncLightingFromMod1: boolean;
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
  zoneCount: number;
  acSystemType?: HvacAcSystemOption;
  efficiencyInputMode?: HvacEfficiencyInputMode;
  manualCop?: number;
  manualKwPerTr?: number;
  importedRooms?: ImportedLightingRoom[];
  roomLightingResults?: LightingRoomResult[];
  occupantDensityM2PerPerson?: number;
  socketLoadWPerM2?: number;
}

export interface HvacRoomResult {
  id: string;
  roomNumber?: string;
  massName: string;
  floorLabel: string;
  roomName: string;
  areaM2: number;
  ceilingHeightM: number;
  occupantsCount: number;
  lightingPowerW: number;
  freshAirCfm: number;
  freshAirCmh: number;
  coolingBtuHrPerRoom: number;
  coolingBtuHrAllQty: number;
  coolingTrAllQty: number;
  coolingPkPerRoom: number;
  coolingPkAllQty: number;
  quantity: number;
  recommendedAcUnit: string;
}

export interface HvacResult {
  mode?: "SINGLE_TYPICAL" | "EXCEL_ROOMS";
  conductionBtuHr: number;
  solarRadiationBtuHr: number;
  occupantsSensibleBtuHr: number;
  occupantsLatentBtuHr: number;
  lightingBtuHr: number;
  equipmentBtuHr: number;
  ventilationSensibleBtuHr: number;
  ventilationLatentBtuHr: number;
  subtotalBtuHr: number;
  safetyFactorBtuHr: number;
  totalCoolingBtuHr: number;
  totalCoolingKwThermal: number;
  totalCoolingTr: number;
  totalCoolingPk: number;
  estimatedCompressorElecKw: number;
  acSystemType?: HvacAcSystemKind;
  acSystemLabel?: string;
  designCop?: number;
  kwPerTr?: number;
  eer?: number;
  sniMinCop?: number;
  sniMaxKwPerTr?: number;
  copSniStatus?: "PASS" | "WARNING";
  totalFreshAirCfm: number;
  totalFreshAirCmh: number;
  exhaustAirCmh: number;
  recommendedSystem: string;
  loadBreakdown: { category: string; btuHr: number; sharePct: number }[];
  roomResults?: HvacRoomResult[];
  steps: FormulaStep[];
}

// ==========================================
// 6. SANITASI & TANGKI SEPTIK / STP (SNI 2398:2017)
// ==========================================
export interface SanitationInput {
  syncFromWaterMod: boolean;
  occupantsCount: number;
  cleanWaterPerCapitaL: number;
  wastewaterRatioPercent: number;
  detentionTimeDays: number;
  desludgingPeriodYears: number;
  sludgeRateLPerPersonYear: number;
  freeboardPercent: number;
  systemType: "KONVENSIONAL" | "BIO_STP";
  soilType: "SAND" | "SANDY_LOAM" | "CLAY_LOAM";
}

export interface SanitationResult {
  wastewaterFlowLDays: number;
  wastewaterFlowM3Day: number;
  detentionVolumeVaM3: number;
  sludgeVolumeVlM3: number;
  wetVolumeM3: number;
  freeboardVolumeM3: number;
  totalTankVolumeM3: number;
  recLengthM: number;
  recWidthM: number;
  recDepthM: number;
  absorptionFieldLengthM: number;
  infiltrationWellUnits: number;
  steps: FormulaStep[];
}

// ==========================================
// 7. DRAINASE AIR HUJAN & SRAH (SNI 8153:2015 & SNI 03-2453-2002)
// ==========================================
export interface DrainageInput {
  syncFromGlobal: boolean;
  syncCatchmentArea?: boolean;
  syncRainfallIntensity?: boolean;
  catchmentAreaM2: number;
  runoffCoeffC: number;
  rainfallIntensityMmHr: number;
  gutterSlopePercent: 1 | 2;
  downspoutCount: number;
  rainDurationHr: number;
  soilPermeabilityMPerHr: number;
  srahDiameterM: number;
  srahDepthM: number;
}

export interface DrainageResult {
  totalRunoffLps: number;
  totalRunoffM3Hr: number;
  flowPerDownspoutLps: number;
  recommendedDownspoutMm: number;
  recommendedHorizontalPipeMm: number;
  srahFloodVolumeM3: number;
  srahSingleUnitVolumeM3: number;
  srahSingleUnitInfiltrationM3: number;
  srahRequiredUnits: number;
  steps: FormulaStep[];
}

// ==========================================
// 8. PROTEKSI KEBAKARAN (SNI 03-1745-2000 & SNI 03-3989-2000)
// ==========================================
export interface FireProtectionInput {
  syncFromGlobal: boolean;
  hazardClass: FireHazardClass;
  areaPerFloorM2: number;
  floorCount: number;
  buildingHeightM: number;
  hydrantDurationMin: number;
  sprinklerDurationMin: number;
  pillarHydrantSpacingM: number;
  buildingMasses?: BuildingMassItem[];
}

export interface FireProtectionResult {
  totalAreaM2: number;
  aparPerFloor: number;
  totalAparUnits: number;
  aparSpec: string;
  ihbPerFloor: number;
  totalIhbUnits: number;
  pillarHydrantUnits: number;
  hydrantFlowGpm: number;
  hydrantFlowLpm: number;
  sprinklerCoveragePerHeadM2: number;
  sprinklerHeadsPerFloor: number;
  totalSprinklerHeads: number;
  sprinklerFlowGpm: number;
  sprinklerFlowLpm: number;
  fireReserveHydrantM3: number;
  fireReserveSprinklerM3: number;
  totalFireReserveM3: number;
  firePumpSpec: string;
  steps: FormulaStep[];
}

// ==========================================
// 11. PENANGKAL PETIR (SNI 03-7015-2004)
// ==========================================
export interface LightningProtectionInput {
  syncFromGlobal: boolean;
  buildingLengthM: number;
  buildingWidthM: number;
  buildingHeightM: number;
  thunderstormDaysTd: number;
  protectionRadiusR: number;
  allowableFrequencyNc: number;
  faultDurationSec: number;
}

export interface LightningProtectionResult {
  equivalentAreaAeM2: number;
  groundFlashDensityNg: number;
  annualStrikeFrequencyNd: number;
  needsLightningProtection: boolean;
  protectionLevelLabel: string;
  maxLightningCurrentKa: number;
  strikingDistanceRsM: number;
  requiredConductorAreaMm2: number;
  recommendedBcCableMm2: number;
  airTerminalCount: number;
  steps: FormulaStep[];
}

// ==========================================
// 12. ARUS LEMAH / LAL (FIRE ALARM, SOUND, PABX, CCTV)
// ==========================================
export interface LowCurrentResult {
  totalAreaM2: number;
  floorCount: number;
  ceilingHeightM: number;
  heightMultiplierPct: number;
  smokeDetectors: number;
  heatDetectors: number;
  totalDetectorsWithSpare: number;
  manualCallPoints: number;
  alarmBells: number;
  mcfaZones: number;
  fireAlarmUpsKva: number;
  ceilingSpeakers: number;
  boxSpeakers: number;
  hornSpeakers: number;
  soundTotalWatt: number;
  recommendedAmplifierW: number;
  splAt3mDb: number;
  soundUpsKva: number;
  telephoneExtensions: number;
  telephoneWithSpare: number;
  erlangTrafficE: number;
  recommendedTrunkLines: number;
  pabxSpec: string;
  indoorCameras: number;
  outdoorCameras: number;
  totalCamerasWithSpare: number;
  nvr16ChUnits: number;
  steps: FormulaStep[];
}

// ==========================================
// 13. TRANSPORTASI VERTIKAL / LIFT (SNI 03-6573-2001 & PUIL 2020)
// ==========================================
export type ElevatorDriveType = "GEARLESS_VVVF" | "GEARED_VVVF" | "HYDRAULIC";

export interface ElevatorInput {
  syncFromGlobal: boolean;
  populationCount: number;
  floorCount: number;
  servedUpperFloors: number;
  floorToFloorHeightM: number;
  carCapacityKg: number;
  ratedSpeedMps: number;
  driveType: ElevatorDriveType;
  counterweightBalanceRatio: number;
  hc5TargetPercent: number;
  maxWaitingTimeSec: number;
  manualUnitMode: boolean;
  manualUnitCount: number;
}

export interface ElevatorResult {
  nominalPersonsPerCar: number;
  effectivePersonsPerCar: number;
  travelHeightM: number;
  probableStopsS: number;
  highestReversalFloorHrev: number;
  roundTripTimeSec: number;
  unitHandlingCapacity5Min: number;
  requiredHc5Persons: number;
  unitsByCapacity: number;
  unitsByWaitingTime: number;
  recommendedUnitCount: number;
  finalUnitCount: number;
  isManualCount: boolean;
  actualGhcPersons: number;
  actualHc5Percent: number;
  waitingIntervalSec: number;
  sniStatus: "PASS" | "WARNING";
  unitMechanicalKw: number;
  unitMotorKw: number;
  unitRatedKw: number;
  totalInstalledKw: number;
  diversityFactor: number;
  totalDemandKw: number;
  totalApparentKva: number;
  nominalCurrentA: number;
  recommendedBreakerA: number;
  steps: FormulaStep[];
}

// ==========================================
// 14. OTTV SELUBUNG BANGUNAN (SNI 6389:2020)
// ==========================================
export type OttvOrientationId = "U" | "TL" | "T" | "TG" | "S" | "BD" | "B" | "BL";

export interface OttvFacadeInput {
  id: string;
  orientation: OttvOrientationId;
  grossWallAreaM2: number;
  windowAreaM2: number;
  wallUValueWm2K: number;
  wallAbsorptanceAlpha: number;
  tdEkK: number;
  windowUValueWm2K: number;
  deltaTK: number;
  shadingCoeffSc: number;
  externalShadingFactor: number;
}

export interface OttvInput {
  syncFromGlobal: boolean;
  wallPresetId: string;
  absorptancePresetId: string;
  glazingPresetId: string;
  wallUValueWm2K: number;
  wallAbsorptanceAlpha: number;
  tdEkK: number;
  windowUValueWm2K: number;
  deltaTK: number;
  shadingCoeffSc: number;
  externalShadingFactor: number;
  facades: OttvFacadeInput[];
}

export interface OttvFacadeResult {
  id: string;
  orientation: OttvOrientationId;
  orientationLabel: string;
  solarFactorSf: number;
  grossWallAreaM2: number;
  windowAreaM2: number;
  opaqueWallAreaM2: number;
  wwr: number;
  wallConductionWm2: number;
  fenConductionWm2: number;
  solarRadiationWm2: number;
  ottvWm2: number;
  heatGainW: number;
}

export interface OttvResult {
  totalFacadeAreaM2: number;
  totalOpaqueWallAreaM2: number;
  totalWindowAreaM2: number;
  averageWwrPercent: number;
  weightedWallConductionWm2: number;
  weightedFenConductionWm2: number;
  weightedSolarRadiationWm2: number;
  overallOttvWm2: number;
  totalEnvelopeHeatGainKw: number;
  maxLimitWm2: number;
  marginWm2: number;
  sniStatus: "PASS" | "WARNING";
  dominantComponent: "Konduksi Dinding" | "Konduksi Kaca" | "Radiasi Matahari";
  facades: OttvFacadeResult[];
  steps: FormulaStep[];
}
