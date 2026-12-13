import * as XLSX from "xlsx";
import { formatInt, formatNum } from "../utils";

export type BghCategoryId = "A" | "B" | "C" | "D" | "E";
export type BghItemStatus = "MEMENUHI" | "TIDAK_MEMENUHI" | "BELUM_DIISI";

export interface BghProjectInfo {
  projectName: string;
  location: string;
  totalFloorAreaM2: number;
  mainElectricalKva: number;
  floorCount: number;
}

export type AcSystemKind =
  | "SPLIT_INVERTER"
  | "VRV_VRF"
  | "CHILLER_AIR_COOLED"
  | "CHILLER_WATER_COOLED";

export type RefrigerantKind =
  | "R32"
  | "R410A"
  | "R290"
  | "R134A"
  | "R1234YF"
  | "R22"
  | "R123"
  | "";

export interface BghChecklistInputs {
  // Kategori A (1..15)
  a01_rainwaterSiteChecked?: boolean;
  a01_retentionVolumeM3: number | null;
  a01_catchmentAreaM2: number | null;
  a02_outdoorAutoLight?: boolean;
  a03_ottvRttvWm2: number | null;
  a04_wwrPercent: number | null;
  a05_passiveSpaceVentilation?: boolean;
  a06_acTempC: number | null;
  a06_acRhPercent: number | null;
  a07_acEfficiencyChecked?: boolean;
  a07_acType: AcSystemKind;
  a07_acCop: number | null;
  a08_lightingLpdChecked?: boolean;
  a09_switchPer30m2Checked?: boolean;
  a10_occupancySensorChecked?: boolean;
  a11_daylightGroupingChecked?: boolean;
  a12_luxSensorDaylightChecked?: boolean;
  a13_liftTrafficChecked?: boolean;
  a14_liftVvvfChecked?: boolean;
  a15_energySavingsPercent: number | null;

  // Kategori B (16..17)
  b16_submeterChecked?: boolean;
  b17_renewableChecked?: boolean;
  b17_solarKwp: number | null;

  // Kategori C (18..24)
  c18_pdamChecked?: boolean;
  c19_rainwaterHarvestChecked?: boolean;
  c20_greyWaterChecked?: boolean;
  c20_greyWaterMeterChecked?: boolean;
  c21_blackWaterChecked?: boolean;
  c21_blackWaterMeterChecked?: boolean;
  c22_groundwaterMeterChecked?: boolean;
  c23_waterBalanceChecked?: boolean;
  c24_totalFixtures: number | null;
  c24_efficientFixtures: number | null;

  // Kategori D (25..28)
  d25_freshAirChecked?: boolean;
  d26_co2SensorDenseChecked?: boolean;
  d27_coSensorParkingChecked?: boolean;
  d28_refrigerant: RefrigerantKind;

  // Kategori E (29..31)
  e29_preTreatmentChecked?: boolean;
  e30_fullStpChecked?: boolean;
  e31_effluentStandardChecked?: boolean;
  e31_recycleFunctions: string[];
}

export type BghInputMode = "AUTO" | "MANUAL";

export interface BghMepSyncSnapshot {
  projectName: string;
  location: string;
  buildingTypology?: string;
  totalFloorAreaM2: number;
  floorCount: number;
  roofAreaM2?: number;
  occupantsCount?: number;
  mainElectricalKva: number;
  ottvWm2?: number;
  wwrPercent?: number;
  rttvWm2?: number;
  rainCatchmentM2?: number;
  rainRetentionM3?: number;
  rainDurationHr?: number;
  srahRequiredUnits?: number;
  hasPassiveVentilationRooms?: boolean;
  acTempC?: number;
  hvacIndoorRhPercent?: number;
  hvacExhaustCmh?: number;
  acRecommendedType?: AcSystemKind;
  acDerivedCop?: number;
  hasFreshAirSupply?: boolean;
  lightingPass?: boolean;
  lightingLpdWm2?: number;
  lightingMaxLpdWm2?: number;
  lightingAreaM2?: number;
  lightingTotalKw?: number;
  lightingTotalRoomsCount?: number;
  lightingSmallRoomsCount?: number;
  lightingDaylightZones?: boolean;
  hvacCompressorKw?: number;
  hvacTotalTr?: number;
  hasElevatorAnalysis?: boolean;
  elevatorVvvf?: boolean;
  electricalBreakdownCount?: number;
  estimatedEnergySavingsPct?: number;
  recommendedSolarKwp?: number;
  pdamActive?: boolean;
  waterDemandM3Day?: number;
  waterPrimaryM3Day?: number;
  waterSavingsPct?: number;
  waterRainHarvestActive?: boolean;
  waterGreyWaterActive?: boolean;
  waterRecycleFunctions?: string[];
  totalFixturesEstimated?: number;
  efficientFixturesEstimated?: number;
  co2MandatoryZonesCount?: number;
  co2RequiredSensorsCount?: number;
  hasClosedParkingArea?: boolean;
  stpVolumeM3?: number;
  hasBioStp?: boolean;
}

export interface BghState {
  inputMode?: BghInputMode;
  project: BghProjectInfo;
  items: BghChecklistInputs;
  updatedAtIso: string;
}

export interface BghChecklistItemDefinition {
  id: string;
  number: number;
  category: BghCategoryId;
  subCategory: string;
  title: string;
  technicalCriteria: string;
  sniReference: string;
  inputType: string;
  validationLogic: string;
  isBonusItem?: boolean;
  rksTemplate: string;
}

export interface BghItemEvaluation {
  def: BghChecklistItemDefinition;
  status: BghItemStatus;
  statusReason: string;
  bonusPoints: number;
  maxBonusPoints: number;
  measuredSummary: string;
  generatedRksLine: string;
}

export interface BghCategorySummary {
  id: BghCategoryId;
  title: string;
  shortTitle: string;
  totalItems: number;
  mandatoryItems: number;
  memenuhiCount: number;
  tidakMemenuhiCount: number;
  belumDiisiCount: number;
  compliancePct: number;
  bonusPointsEarned: number;
  maxBonusPoints: number;
}

export interface BghAssessmentResult {
  evaluations: BghItemEvaluation[];
  categories: BghCategorySummary[];
  mandatoryTotal: number;
  mandatoryPassed: number;
  mandatoryFailed: number;
  mandatoryUnfilled: number;
  mandatoryCompliancePct: number;
  totalPassedAll: number;
  totalBonusPoints: number;
  maxBonusPoints: number;
  eligibilityStatus: "MEMENUHI" | "PERLU_PERBAIKAN";
  eligibilityLabel: string;
}

export const BGH_CATEGORY_META: Record<
  BghCategoryId,
  { title: string; shortTitle: string; description: string }
> = {
  A: {
    title: "Kategori A: Efisiensi Energi & Selubung Bangunan",
    shortTitle: "Energi & Selubung",
    description: "Tapak hujan 10 thn, OTTV/RTTV ≤ 35 W/m², WWR < 30%, HVAC, Tata Cahaya, Lift, & Penghematan Energi.",
  },
  B: {
    title: "Kategori B: Sistem Kelistrikan & Energi Terbarukan",
    shortTitle: "Listrik & EBT",
    description: "Pengelompokan beban & submeter energi (> 100 kVA wajib) serta rencana PLTS Atap / energi terbarukan.",
  },
  C: {
    title: "Kategori C: Konservasi Air",
    shortTitle: "Konservasi Air",
    description: "PDAM, pemanenan air hujan, daur ulang grey/black water (+meter air), neraca air, & water fixture hemat air ≥ 25%.",
  },
  D: {
    title: "Kategori D: Kualitas Udara Dalam Ruang & Refrigeran",
    shortTitle: "Kualitas Udara",
    description: "Suplai fresh air SNI 03-6572-2001, sensor CO2 ≤ 1000 ppm, sensor CO parkir ≤ 25 ppm, & refrigeran ODP = 0.",
  },
  E: {
    title: "Kategori E: Pengelolaan Air Limbah",
    shortTitle: "Air Limbah",
    description: "Pra-pengolahan komunal, fasilitas IPAL/STP lengkap, baku mutu efluen, & daur ulang multi-fungsi (≥ 2 fungsi).",
  },
};

export const REFRIGERANT_OPTIONS: {
  value: Exclude<RefrigerantKind, "">;
  label: string;
  odp: number;
  gwp: number;
  compliant: boolean;
}[] = [
  { value: "R32", label: "R-32 (ODP = 0, GWP rendah 675 — Direkomendasikan)", odp: 0, gwp: 675, compliant: true },
  { value: "R410A", label: "R-410A (ODP = 0 — Umum VRF/Split)", odp: 0, gwp: 2088, compliant: true },
  { value: "R290", label: "R-290 Propana (ODP = 0, GWP 3 — Alami)", odp: 0, gwp: 3, compliant: true },
  { value: "R134A", label: "R-134a (ODP = 0 — Chiller Sentrifugal/Screw)", odp: 0, gwp: 1430, compliant: true },
  { value: "R1234YF", label: "R-1234yf / HFO (ODP = 0, GWP < 1 — Chiller Baru)", odp: 0, gwp: 1, compliant: true },
  { value: "R22", label: "R-22 HCFC (ODP = 0,055 — DILARANG / Phase-out)", odp: 0.055, gwp: 1810, compliant: false },
  { value: "R123", label: "R-123 HCFC (ODP = 0,02 — TIDAK MEMENUHI)", odp: 0.02, gwp: 77, compliant: false },
];

export const AC_EFFICIENCY_STANDARDS: Record<
  AcSystemKind,
  { label: string; minCop: number; maxKwPerTr: number; sniNote: string }
> = {
  SPLIT_INVERTER: {
    label: "AC Split / Cassette Inverter",
    minCop: 3.2,
    maxKwPerTr: 1.1,
    sniNote: "SNI 6390:2020 min COP ≥ 3,20 (≤ 1,10 kW/TR)",
  },
  VRV_VRF: {
    label: "Sistem VRF / VRV Inverter",
    minCop: 3.5,
    maxKwPerTr: 1.0,
    sniNote: "SNI 6390:2020 min COP ≥ 3,50 (≤ 1,00 kW/TR)",
  },
  CHILLER_AIR_COOLED: {
    label: "Air-Cooled Chiller",
    minCop: 2.9,
    maxKwPerTr: 1.21,
    sniNote: "SNI 6390:2020 min COP ≥ 2,90 (≤ 1,21 kW/TR)",
  },
  CHILLER_WATER_COOLED: {
    label: "Water-Cooled Chiller",
    minCop: 4.9,
    maxKwPerTr: 0.72,
    sniNote: "SNI 6390:2020 min COP ≥ 4,90 (≤ 0,72 kW/TR)",
  },
};

export const WATER_RECYCLE_FUNCTION_OPTIONS: { id: string; label: string }[] = [
  { id: "flushing_toilet", label: "Flushing Kloset & Peturasan" },
  { id: "irigasi_lanskap", label: "Penyiraman Lanskap / Taman" },
  { id: "cooling_tower", label: "Make-up Water Cooling Tower" },
  { id: "cuci_kendaraan_jalan", label: "Pencucian Area Servis / Parkir" },
];

export const BGH_CHECKLIST_CATALOG: BghChecklistItemDefinition[] = [
  {
    id: "BGH-A01",
    number: 1,
    category: "A",
    subCategory: "Tapak (Drainase Air Hujan)",
    title: "Pengelolaan 100% Air Hujan Tapak (Min. 2 Jam)",
    technicalCriteria:
      "Pengelolaan 100% air hujan pada area tapak dan bangunan selama minimal 2 jam (sumur resapan / kolam retensi / detensi) mengacu pada curah hujan rata-rata harian 10 tahun terakhir.",
    sniReference: "Permen PUPR No. 21/2021; SNI 03-2453-2002 (SRAH) & SNI 8153:2015",
    inputType: "Checkbox + input volume tampungan (m³) & luas atap/tangkapan (m²) opsional",
    validationLogic: "Memenuhi jika checklist pengelolaan 100% air hujan dicentang aktif.",
    rksTemplate:
      "Sistem drainase tapak & atap wajib menampung/meresapkan 100% limpasan air hujan durasi minimal 2 jam melalui Sumur Resapan Air Hujan (SRAH) / kolam detensi berbasis curah hujan 10 tahun terakhir.",
  },
  {
    id: "BGH-A02",
    number: 2,
    category: "A",
    subCategory: "Pencahayaan Ruang Luar",
    title: "Kontrol Otomatis Penerangan Luar (Timer / Photocell)",
    technicalCriteria:
      "Penerangan ruang luar menggunakan saklar otomatis (astronomical timer) atau sensor cahaya (photocell).",
    sniReference: "Permen PUPR No. 21/2021 & SNI 6197:2020",
    inputType: "Checkbox",
    validationLogic: "Memenuhi jika dicentang aktif.",
    rksTemplate:
      "Seluruh rangkaian penerangan luar bangunan dan lanskap wajib dikontrol otomatis melalui panel timer astronomis dan/atau sensor photocell.",
  },
  {
    id: "BGH-A03",
    number: 3,
    category: "A",
    subCategory: "Selubung Bangunan (OTTV & RTTV)",
    title: "Nilai Akumulasi OTTV & RTTV ≤ 35 W/m²",
    technicalCriteria:
      "Nilai perpindahan termal menyeluruh dinding & atap (OTTV / RTTV) maksimal 35 Watt/m².",
    sniReference: "SNI 6389:2020 (Konservasi Energi Selubung Bangunan) & Permen PUPR 21/2021",
    inputType: "Angka (Watt/m²)",
    validationLogic: "Memenuhi jika nilai OTTV/RTTV ≤ 35,0 W/m².",
    rksTemplate:
      "Desain fasad, material dinding masif, dan spesifikasi kaca wajib memenuhi batas perpindahan panas selubung bangunan OTTV ≤ 35 W/m² sesuai SNI 6389:2020.",
  },
  {
    id: "BGH-A04",
    number: 4,
    category: "A",
    subCategory: "Selubung Bangunan (WWR)",
    title: "Window to Wall Ratio (WWR) < 30%",
    technicalCriteria:
      "Perbandingan luas bukaan kaca transparan terhadap total luas fasad eksterior (WWR) kurang dari 30%.",
    sniReference: "SNI 6389:2020 & Permen PUPR No. 21/2021",
    inputType: "Angka (%)",
    validationLogic: "Memenuhi jika WWR < 30%.",
    rksTemplate:
      "Rasio bukaan kaca terhadap dinding luar bangunan (WWR) dibatasi kurang dari 30% untuk menekan beban radiasi matahari.",
  },
  {
    id: "BGH-A05",
    number: 5,
    category: "A",
    subCategory: "Ventilasi Ruang Pasif",
    title: "Ruang Pasif Tanpa AC (Ventilasi Alami / Mekanis)",
    technicalCriteria:
      "Ruang pasif (koridor, lobby lift, toilet) tidak dikondisikan dengan AC dan dilengkapi ventilasi alami atau mekanis untuk kenyamanan termal.",
    sniReference: "SNI 03-6572-2001 & Permen PUPR No. 21/2021",
    inputType: "Checkbox",
    validationLogic: "Memenuhi jika dicentang aktif.",
    rksTemplate:
      "Area sirkulasi dan ruang pasif (koridor, lobi lift, dan toilet) dirancang non-AC menggunakan ventilasi silang alami dan/atau exhaust fan mekanis sesuai SNI 03-6572-2001.",
  },
  {
    id: "BGH-A06",
    number: 6,
    category: "A",
    subCategory: "Pengkondisian Udara (Suhu & RH)",
    title: "Desain AC Suhu 25°C ± 1°C & RH 60% ± 10%",
    technicalCriteria:
      "Desain AC dengan temperatur ruangan minimal 25°C ± 1°C (rentang 24–26°C) dan kelembapan relatif (RH) 60% ± 10% (rentang 50–70%).",
    sniReference: "SNI 6390:2020 & Permen PUPR No. 21/2021",
    inputType: "Angka Suhu (°C) & RH (%)",
    validationLogic: "Memenuhi jika 24 ≤ Suhu ≤ 26°C dan 50 ≤ RH ≤ 70%.",
    rksTemplate:
      "Sistem tata udara (AC) disetel pada kondisi termal hemat energi 25°C ± 1°C dan kelembapan relatif 60% ± 10%.",
  },
  {
    id: "BGH-A07",
    number: 7,
    category: "A",
    subCategory: "Pengkondisian Udara (Efisiensi Mesin)",
    title: "Efisiensi COP / kW per TR Mesin AC Sesuai SNI",
    technicalCriteria:
      "Nilai kW/TR atau COP unit AC memenuhi batas efisiensi energi minimum standar SNI 6390:2020.",
    sniReference: "SNI 6390:2020 Tabel Efisiensi Mesin Tata Udara",
    inputType: "Checkbox + Dropdown jenis AC & input COP",
    validationLogic: "Memenuhi jika dicentang & COP ≥ batas minimum jenis AC sesuai SNI 6390:2020.",
    rksTemplate:
      "Unit mesin pendingin AC wajib menggunakan unit inverter berefisiensi tinggi yang memenuhi rasio COP / kW per TR minimum standar SNI 6390:2020.",
  },
  {
    id: "BGH-A08",
    number: 8,
    category: "A",
    subCategory: "Pencahayaan Buatan (Daya Maksimum)",
    title: "LPD (Watt/m²) & Iluminansi (Lux) Sesuai SNI",
    technicalCriteria:
      "Daya pencahayaan maksimum (Watt/m²) dan tingkat pencahayaan (Lux) setiap ruangan memenuhi standar SNI 6197:2020.",
    sniReference: "SNI 6197:2020 (Konservasi Energi Sistem Pencahayaan)",
    inputType: "Checkbox",
    validationLogic: "Memenuhi jika dicentang sesuai hasil audit LPD.",
    rksTemplate:
      "Seluruh armatur menggunakan lampu LED efisiensi tinggi dengan densitas daya pencahayaan (LPD) dan tingkat iluminansi sesuai SNI 6197:2020.",
  },
  {
    id: "BGH-A09",
    number: 9,
    category: "A",
    subCategory: "Pencahayaan Buatan (Zonasi Saklar)",
    title: "Zonasi Saklar Minimal 1 Saklar per Ruang < 30 m²",
    technicalCriteria:
      "Terdapat minimal 1 saklar terpisah untuk setiap ruangan dengan luas < 30 m².",
    sniReference: "SNI 6197:2020 & PUIL 2020",
    inputType: "Checkbox",
    validationLogic: "Memenuhi jika dicentang aktif.",
    rksTemplate:
      "Instalasi pencahayaan dalam gedung dilengkapi zonasi pengsaklaran independen dengan minimal 1 saklar untuk setiap ruangan seluas kurang dari 30 m².",
  },
  {
    id: "BGH-A10",
    number: 10,
    category: "A",
    subCategory: "Pencahayaan Buatan (Sensor Penghuni)",
    title: "Occupancy / Motion Sensor di Ruang Fungsi Tertentu",
    technicalCriteria:
      "Penggunaan occupancy/motion sensor (PIR/Ultrasonik) pada ruang fungsi tertentu (toilet, ruang rapat, gudang, koridor).",
    sniReference: "SNI 6197:2020 & Permen PUPR No. 21/2021",
    inputType: "Checkbox",
    validationLogic: "Memenuhi jika dicentang aktif.",
    rksTemplate:
      "Ruang toilet, koridor, ruang rapat, dan ruang utilitas dilengkapi sensor gerak/okupansi otomatis untuk mematikan lampu saat tidak digunakan.",
  },
  {
    id: "BGH-A11",
    number: 11,
    category: "A",
    subCategory: "Pencahayaan Alami (Pengelompokan Lampu)",
    title: "Pemisahan Grouping Lampu Area Cahaya Alami vs Dalam",
    technicalCriteria:
      "Pemisahan grouping/zonasi saklar lampu antara zona perimeter yang mendapat cahaya alami dengan zona interior tanpa cahaya alami.",
    sniReference: "SNI 6197:2020 Ps. Pencahayaan Alami",
    inputType: "Checkbox",
    validationLogic: "Memenuhi jika dicentang aktif.",
    rksTemplate:
      "Sirkuit armatur lampu pada zona perimeter (≤ 4 m dari jendela fasad) dipisahkan grupnya terhadap zona interior bangunan.",
  },
  {
    id: "BGH-A12",
    number: 12,
    category: "A",
    subCategory: "Pencahayaan Alami (Sensor Lux)",
    title: "Daylight Harvesting / Lux Sensor Area Perimeter",
    technicalCriteria:
      "Area pencahayaan alami dilengkapi sensor intensitas cahaya (lux sensor / daylight harvesting) yang meredupkan/mengatur penyalaan lampu otomatis.",
    sniReference: "SNI 6197:2020 & Permen PUPR No. 21/2021",
    inputType: "Checkbox",
    validationLogic: "Memenuhi jika dicentang aktif.",
    rksTemplate:
      "Zona pencahayaan alami dilengkapi lux sensor / kontrol dimming otomatis (daylight harvesting) guna memanfaatkan cahaya siang hari.",
  },
  {
    id: "BGH-A13",
    number: 13,
    category: "A",
    subCategory: "Transportasi Dalam Gedung (Traffic Analysis)",
    title: "Traffic Analysis Lift Sesuai SNI 03-6573-2001",
    technicalCriteria:
      "Perhitungan traffic analysis kebutuhan unit lift, interval waktu tunggu, dan kapasitas angkut 5 menit (HC5) sesuai SNI 03-6573-2001.",
    sniReference: "SNI 03-6573-2001 (Tata Cara Perancangan Sistem Transportasi Vertikal)",
    inputType: "Checkbox",
    validationLogic: "Memenuhi jika dicentang aktif.",
    rksTemplate:
      "Jumlah, kecepatan, dan kapasitas kabin lift ditetapkan berdasarkan analisis trafik 5-menit (HC5) dan waktu tunggu SNI 03-6573-2001.",
  },
  {
    id: "BGH-A14",
    number: 14,
    category: "A",
    subCategory: "Transportasi Dalam Gedung (Teknologi VVVF)",
    title: "Penggerak Lift Hemat Energi VVVF",
    technicalCriteria:
      "Elevator menggunakan teknologi penggerak Variable Voltage Variable Frequency (VVVF) / regenerative drive.",
    sniReference: "Permen PUPR No. 21/2021 & SNI 03-6573-2001",
    inputType: "Checkbox",
    validationLogic: "Memenuhi jika dicentang aktif.",
    rksTemplate:
      "Seluruh unit lift penumpang maupun servis wajib menggunakan mesin Gearless Traction dengan kontrol Variable Voltage Variable Frequency (VVVF).",
  },
  {
    id: "BGH-A15",
    number: 15,
    category: "A",
    subCategory: "Perhitungan Penghematan Energi Listrik (Skoring)",
    title: "Poin Bonus Penghematan Energi vs Baseline (Maks 5 Poin)",
    technicalCriteria:
      "Perhitungan persentase penghematan energi listrik terhadap bangunan baseline SNI. Setiap 2% penghematan memperoleh +1 poin bonus (maksimal 5 poin untuk penghematan ≥ 10%).",
    sniReference: "Permen PUPR No. 21/2021 (SNI 6197, 6389, 6390:2020)",
    inputType: "Angka % Penghematan → Poin = min(5, floor(% / 2))",
    validationLogic: "Memenuhi jika penghematan ≥ 2% (≥ 1 poin); maksimal +5 poin untuk ≥ 10%.",
    isBonusItem: true,
    rksTemplate:
      "Evaluasi intensitas konsumsi energi (IKE) desain bangunan ditargetkan mencapai penghematan energi listrik terhadap baseline SNI.",
  },
  {
    id: "BGH-B16",
    number: 16,
    category: "B",
    subCategory: "Pengelompokan Beban & Submeter",
    title: "Pemisahan kWh Meter & Submeter Wajib (> 100 kVA)",
    technicalCriteria:
      "Pengelompokan beban listrik (AC, Tata Cahaya, Stop Kontak, Pompa/Lift) dengan kWh meter terpisah, serta wajib tersedia submeter energi jika daya utama > 100 kVA.",
    sniReference: "Permen PUPR No. 21/2021 & PUIL 2020 (SNI 0225:2020)",
    inputType: "Kapasitas Daya Utama (kVA) + Checkbox Submeter",
    validationLogic: "Jika daya > 100 kVA wajib submeter aktif; jika ≤ 100 kVA opsional/direkomendasikan.",
    rksTemplate:
      "Panel Utama (PUTR/MDB) dan panel distribusi utama wajib dilengkapi pemisahan kelompok beban dan digital power submeter untuk pencahayaan, HVAC, stop kontak, dan utilitas mekanikal.",
  },
  {
    id: "BGH-B17",
    number: 17,
    category: "B",
    subCategory: "Energi Terbarukan",
    title: "Pemanfaatan Energi Terbarukan (PLTS Atap / Solar PV)",
    technicalCriteria:
      "Rencana pemanfaatan sumber energi listrik terbarukan di tapak/atap bangunan (seperti PLTS Atap / Solar PV grid-tied).",
    sniReference: "Permen PUPR No. 21/2021 & Permen ESDM PLTS Atap",
    inputType: "Checkbox + kapasitas kWp opsional",
    validationLogic: "Memenuhi jika sistem energi terbarukan dicentang aktif.",
    rksTemplate:
      "Bangunan dilengkapi instalasi Pembangkit Listrik Tenaga Surya (PLTS) Atap yang terinterkoneksi ke panel MDB/sinkronisasi jaringan.",
  },
  {
    id: "BGH-C18",
    number: 18,
    category: "C",
    subCategory: "Sumber Air - PDAM",
    title: "Sumber Air Utama PDAM / Pengelola Berizin",
    technicalCriteria:
      "Menggunakan suplai air bersih dari PDAM atau penyedia air minum perpipaan berizin.",
    sniReference: "SNI 8153:2015 & Permen PUPR No. 21/2021",
    inputType: "Checkbox",
    validationLogic: "Memenuhi jika dicentang aktif.",
    rksTemplate:
      "Kebutuhan air bersih utama disuplai dari jaringan perpipaan PDAM / badan pengelola berizin menuju Ground Water Tank (GWT).",
  },
  {
    id: "BGH-C19",
    number: 19,
    category: "C",
    subCategory: "Sumber Air - Rainwater Harvesting",
    title: "Pemanfaatan & Pengolahan Air Hujan (RWH)",
    technicalCriteria:
      "Terdapat sistem pemanenan air hujan (Rainwater Harvesting) lengkap dengan penyaringan awal dan tangki penampungan.",
    sniReference: "Permen PUPR No. 21/2021 & SNI 8153:2015",
    inputType: "Checkbox",
    validationLogic: "Memenuhi jika dicentang aktif.",
    rksTemplate:
      "Sebagian limpasan air hujan dari atap dikumpulkan melalui unit first-flush diverter dan filtrasi ke tangki Rainwater Harvesting untuk utilitas non-konsumsi.",
  },
  {
    id: "BGH-C20",
    number: 20,
    category: "C",
    subCategory: "Sumber Air - Daur Ulang Grey Water",
    title: "Daur Ulang Grey Water (+1 Poin jika Bermeter Air)",
    technicalCriteria:
      "Pemanfaatan air daur ulang dari air bekas (wastafel, shower, drain AC). Jika dilengkapi meter air terpisah, mendapat +1 poin bonus.",
    sniReference: "Permen PUPR No. 21/2021 & SNI 8153:2015",
    inputType: "Checkbox Grey Water + Checkbox Meter Air Terpisah",
    validationLogic: "Memenuhi jika daur ulang Grey Water aktif; +1 poin bonus jika meter air terpisah aktif.",
    rksTemplate:
      "Jaringan pipa pembuangan air bekas (grey water) dipisahkan dari black water untuk diolah kembali dan dilengkapi water meter terpisah pada jalur keluarannya.",
  },
  {
    id: "BGH-C21",
    number: 21,
    category: "C",
    subCategory: "Sumber Air - Daur Ulang Black Water",
    title: "Daur Ulang Black Water (+1 Poin jika Bermeter Air)",
    technicalCriteria:
      "Pemanfaatan air daur ulang hasil olahan IPAL/STP dari air kotor (black water). Jika dilengkapi meter air terpisah, mendapat +1 poin bonus.",
    sniReference: "Permen PUPR No. 21/2021 & SNI 2398:2017",
    inputType: "Checkbox Black Water + Checkbox Meter Air Terpisah",
    validationLogic: "Memenuhi jika daur ulang Black Water aktif; +1 poin bonus jika meter air terpisah aktif.",
    rksTemplate:
      "Efluen olahan air kotor (black water) dari unit STP/Bio-STP disaring lanjutan untuk didaur ulang dengan pemasangan flow/water meter khusus.",
  },
  {
    id: "BGH-C22",
    number: 22,
    category: "C",
    subCategory: "Meter Air Tanah",
    title: "Pemasangan Meter Air di Setiap Keluaran Air Tanah",
    technicalCriteria:
      "Pemasangan water meter di setiap titik keluaran sistem pengambilan air tanah untuk pengendalian pemakaian.",
    sniReference: "Permen PUPR No. 21/2021",
    inputType: "Checkbox",
    validationLogic: "Memenuhi jika dicentang aktif.",
    rksTemplate:
      "Setiap pipa keluaran dari sumur dalam/sumber air tanah wajib dipasang meter air (water meter) terkalibrasi.",
  },
  {
    id: "BGH-C23",
    number: 23,
    category: "C",
    subCategory: "Neraca Air (Water Balance)",
    title: "Dokumen Perhitungan Neraca Air (Water Balance)",
    technicalCriteria:
      "Terdapat perhitungan rencana penghematan dan distribusi konsumsi air dalam bentuk diagram neraca air (Water Balance).",
    sniReference: "SNI 8153:2015 & Permen PUPR No. 21/2021",
    inputType: "Checkbox",
    validationLogic: "Memenuhi jika dicentang aktif.",
    rksTemplate:
      "Perencanaan sistem plambing wajib melampirkan diagram Neraca Air (Water Balance) yang menyeimbangkan pasokan PDAM, rainwater, daur ulang, dan buangan.",
  },
  {
    id: "BGH-C24",
    number: 24,
    category: "C",
    subCategory: "Water Fixture Hemat Air",
    title: "Pengadaan Water Fixture Hemat Air Minimal 25%",
    technicalCriteria:
      "Minimal 25% dari total pengadaan produk alat saniter menggunakan water fixture hemat air (dual-flush, keran aerator/sensor).",
    sniReference: "SNI 8153:2015 & Permen PUPR No. 21/2021",
    inputType: "Angka Total Fixture & Fixture Hemat Air (Hitung % otomatis)",
    validationLogic: "Memenuhi jika persentase fixture hemat air ≥ 25% dari total fixture.",
    rksTemplate:
      "Minimal 25% dari total unit alat saniter (kloset, peturasan, keran wastafel) menggunakan tipe hemat air berlabel efisiensi / dual-flush.",
  },
  {
    id: "BGH-D25",
    number: 25,
    category: "D",
    subCategory: "Suplai Udara Segar (Fresh Air)",
    title: "Ventilasi & Fresh Air Sesuai SNI 03-6572-2001",
    technicalCriteria:
      "Setiap ruangan ber-AC maupun non-AC dirancang memiliki suplai udara segar (fresh air) sesuai SNI 03-6572-2001 dengan memperhitungkan kadar CO2 dan/atau CO.",
    sniReference: "SNI 03-6572-2001 Tabel 4.4.1 & 4.4.2; ASHRAE 62.1",
    inputType: "Checkbox",
    validationLogic: "Memenuhi jika dicentang aktif.",
    rksTemplate:
      "Seluruh zona ber-AC dan ruang tertutup wajib dilengkapi sistem pasokan udara segar (fresh air fan/ducting) terfiltrasi sesuai laju ventilasi SNI 03-6572-2001.",
  },
  {
    id: "BGH-D26",
    number: 26,
    category: "D",
    subCategory: "Sensor & Kontrol CO2 Ruang Padat",
    title: "Sensor CO2 + Alarm & Ventilasi Otomatis (≤ 1000 ppm)",
    technicalCriteria:
      "Ruang tertutup berkepadatan tinggi (ruang rapat besar, auditorium, ruang kelas/serbaguna) dilengkapi sensor CO2 dengan alarm dan exhaust/ventilasi otomatis menjaga batas ≤ 1000 ppm.",
    sniReference: "Permen PUPR No. 21/2021 & SNI 03-6572-2001",
    inputType: "Checkbox",
    validationLogic: "Memenuhi jika dicentang aktif.",
    rksTemplate:
      "Ruang berkepadatan tinggi dipasang sensor CO2 terintegrasi sistem kontrol BAS/ventilasi yang mengaktifkan suplai udara segar & exhaust otomatis bila konsentrasi > 1000 ppm.",
  },
  {
    id: "BGH-D27",
    number: 27,
    category: "D",
    subCategory: "Sensor & Kontrol CO Parkir Tertutup",
    title: "Sensor CO Parkir Tertutup + Jet Fan (≤ 25 ppm)",
    technicalCriteria:
      "Area parkir tertutup (bukaan dinding < 3 sisi / basement) dilengkapi sensor CO dengan alarm dan jet fan/exhaust otomatis menjaga batas maksimal 25 ppm.",
    sniReference: "SNI 03-6420-2000 & Permen PUPR No. 21/2021",
    inputType: "Checkbox",
    validationLogic: "Memenuhi jika dicentang aktif.",
    rksTemplate:
      "Area parkir basement/tertutup dilengkapi detektor gas Karbon Monoksida (CO) yang terhubung ke panel kontrol jet fan & exhaust untuk menjaga kadar ≤ 25 ppm.",
  },
  {
    id: "BGH-D28",
    number: 28,
    category: "D",
    subCategory: "Refrigeran Ramah Lingkungan (ODP = 0)",
    title: "Wajib Refrigeran Dengan Nilai ODP = 0",
    technicalCriteria:
      "Seluruh unit mesin pendingin udara (AC) wajib menggunakan refrigeran dengan nilai Ozone Depletion Potential (ODP) = 0 (contoh: R-32, R-410A, R-290).",
    sniReference: "Permen PUPR No. 21/2021 & Protokol Montreal / SNI 6390:2020",
    inputType: "Dropdown jenis refrigeran",
    validationLogic: "Memenuhi jika refrigeran terpilih memiliki ODP = 0 (R-32, R-410A, R-290, R-134a, R-1234yf).",
    rksTemplate:
      "Seluruh peralatan tata udara hanya diperbolehkan memakai refrigeran ramah ozon (ODP = 0) tanpa HCFC/CFC.",
  },
  {
    id: "BGH-E29",
    number: 29,
    category: "E",
    subCategory: "Pra-Pengolahan ke Saluran Kota",
    title: "Unit Pra-Pengolahan (Bak Kontrol, Grease Trap, Bar Screen)",
    technicalCriteria:
      "Saluran limbah menuju jaringan air limbah kota/komunal wajib dilengkapi unit pra-pengolahan berupa bak kontrol, perangkap lemak (grease trap), dan saringan kasar (bar screen).",
    sniReference: "SNI 8153:2015 & Permen PUPR No. 21/2021",
    inputType: "Checkbox",
    validationLogic: "Memenuhi jika dicentang aktif.",
    rksTemplate:
      "Jaringan air kotor dan air dapur wajib melewati bar screen, grease trap, dan bak kontrol sebelum masuk ke unit pengolahan atau saluran komunal.",
  },
  {
    id: "BGH-E30",
    number: 30,
    category: "E",
    subCategory: "Fasilitas IPAL / STP Lengkap",
    title: "Instalasi Pengolahan Air Limbah (IPAL/STP) Lengkap",
    technicalCriteria:
      "Bangunan memiliki fasilitas pengolahan air limbah lengkap meliputi pra-pengolahan, pengolahan biologi/kimia, desinfeksi, serta penanganan lumpur.",
    sniReference: "SNI 2398:2017 & Permen PUPR No. 21/2021",
    inputType: "Checkbox",
    validationLogic: "Memenuhi jika dicentang aktif.",
    rksTemplate:
      "Pengolahan limbah domestik bangunan menggunakan unit IPAL/Bio-STP terpadu yang mencakup ruang ekualisasi, reaktor aerob-anaerob, klarifier, desinfeksi, dan ruang lumpur.",
  },
  {
    id: "BGH-E31",
    number: 31,
    category: "E",
    subCategory: "Baku Mutu Air Olahan & Daur Ulang Multi-Fungsi",
    title: "Baku Mutu Efluen & Pemanfaatan Daur Ulang ≥ 2 Fungsi",
    technicalCriteria:
      "Kualitas efluen IPAL memenuhi baku mutu peraturan perundang-undangan serta memanfaatkan air daur ulang untuk lebih dari satu fungsi (≥ 2 fungsi, misal flushing + penyiraman taman).",
    sniReference: "Permen LHK No. P.68/2016 & Permen PUPR No. 21/2021",
    inputType: "Checkbox Baku Mutu + Multi-select fungsi daur ulang",
    validationLogic: "Memenuhi jika baku mutu dicentang DAN ≥ 2 fungsi pemanfaatan air daur ulang dipilih.",
    rksTemplate:
      "Efluen STP wajib memenuhi baku mutu Permen LHK P.68/2016 dan disalurkan kembali lewat jaringan pipa terpisah untuk sekurang-kurangnya dua fungsi pemanfaatan.",
  },
];

export function createDefaultBghState(projectOverrides?: Partial<BghProjectInfo>): BghState {
  return {
    inputMode: "AUTO",
    project: {
      projectName: projectOverrides?.projectName ?? "Gedung Perkantoran Terpadu",
      location: projectOverrides?.location ?? "Gorontalo",
      totalFloorAreaM2: projectOverrides?.totalFloorAreaM2 ?? 4000,
      mainElectricalKva: projectOverrides?.mainElectricalKva ?? 450,
      floorCount: projectOverrides?.floorCount ?? 5,
    },
    items: {
      a01_rainwaterSiteChecked: undefined,
      a01_retentionVolumeM3: null,
      a01_catchmentAreaM2: null,
      a02_outdoorAutoLight: undefined,
      a03_ottvRttvWm2: null,
      a04_wwrPercent: null,
      a05_passiveSpaceVentilation: undefined,
      a06_acTempC: 25,
      a06_acRhPercent: 60,
      a07_acEfficiencyChecked: undefined,
      a07_acType: "VRV_VRF",
      a07_acCop: null,
      a08_lightingLpdChecked: undefined,
      a09_switchPer30m2Checked: undefined,
      a10_occupancySensorChecked: undefined,
      a11_daylightGroupingChecked: undefined,
      a12_luxSensorDaylightChecked: undefined,
      a13_liftTrafficChecked: undefined,
      a14_liftVvvfChecked: undefined,
      a15_energySavingsPercent: null,

      b16_submeterChecked: undefined,
      b17_renewableChecked: undefined,
      b17_solarKwp: null,

      c18_pdamChecked: undefined,
      c19_rainwaterHarvestChecked: undefined,
      c20_greyWaterChecked: undefined,
      c20_greyWaterMeterChecked: false,
      c21_blackWaterChecked: undefined,
      c21_blackWaterMeterChecked: false,
      c22_groundwaterMeterChecked: undefined,
      c23_waterBalanceChecked: undefined,
      c24_totalFixtures: null,
      c24_efficientFixtures: null,

      d25_freshAirChecked: undefined,
      d26_co2SensorDenseChecked: undefined,
      d27_coSensorParkingChecked: undefined,
      d28_refrigerant: "R32",

      e29_preTreatmentChecked: undefined,
      e30_fullStpChecked: undefined,
      e31_effluentStandardChecked: undefined,
      e31_recycleFunctions: [],
    },
    updatedAtIso: new Date().toISOString(),
  };
}

/**
 * Menyelaraskan data proyek & item checklist BGH L-17 secara otomatis dari hasil hitung L-01 s.d. L-16.
 */
export function applyBghAutoSync(
  state: BghState,
  snapshot: BghMepSyncSnapshot
): BghState {
  const autoRainSiteChecked =
    snapshot.srahRequiredUnits !== undefined && snapshot.rainDurationHr !== undefined
      ? snapshot.srahRequiredUnits > 0 && snapshot.rainDurationHr >= 2
      : state.items.a01_rainwaterSiteChecked;

  const hasLightingAndElec =
    (snapshot.lightingTotalKw ?? 0) > 0 && snapshot.mainElectricalKva > 0;
  const autoOutdoorLight = hasLightingAndElec
    ? true
    : state.items.a02_outdoorAutoLight;

  const autoPassiveVent =
    snapshot.hasPassiveVentilationRooms !== undefined
      ? snapshot.hasPassiveVentilationRooms
      : (snapshot.hvacExhaustCmh ?? 0) > 0
        ? true
        : state.items.a05_passiveSpaceVentilation;

  const acType: AcSystemKind = snapshot.acRecommendedType ?? state.items.a07_acType;
  const acStd = AC_EFFICIENCY_STANDARDS[acType];
  const acCop =
    snapshot.acDerivedCop !== undefined ? snapshot.acDerivedCop : state.items.a07_acCop;
  const autoAcEffChecked =
    acCop !== null && Number.isFinite(acCop)
      ? acCop >= acStd.minCop
      : state.items.a07_acEfficiencyChecked;

  const autoSwitchPer30m2 =
    snapshot.lightingTotalRoomsCount !== undefined
      ? snapshot.lightingTotalRoomsCount > 0
      : hasLightingAndElec
        ? true
        : state.items.a09_switchPer30m2Checked;

  const autoOccupancySensor = hasLightingAndElec
    ? true
    : state.items.a10_occupancySensorChecked;

  const hasDaylight =
    snapshot.lightingDaylightZones !== undefined
      ? snapshot.lightingDaylightZones
      : (snapshot.wwrPercent ?? 0) > 0 && (snapshot.lightingTotalKw ?? 0) > 0;

  const autoSubmeter =
    snapshot.electricalBreakdownCount !== undefined
      ? snapshot.electricalBreakdownCount >= 2 && snapshot.mainElectricalKva > 0
      : snapshot.mainElectricalKva > 0
        ? true
        : state.items.b16_submeterChecked;

  const autoSolarKwp =
    snapshot.recommendedSolarKwp !== undefined
      ? snapshot.recommendedSolarKwp
      : state.items.b17_solarKwp;
  const autoRenewableChecked =
    snapshot.recommendedSolarKwp !== undefined
      ? snapshot.recommendedSolarKwp > 0
      : state.items.b17_renewableChecked;

  const autoRainHarvest =
    snapshot.waterRainHarvestActive !== undefined
      ? snapshot.waterRainHarvestActive
      : snapshot.srahRequiredUnits !== undefined
        ? snapshot.srahRequiredUnits > 0
        : state.items.c19_rainwaterHarvestChecked;

  const autoGreyWater =
    snapshot.waterGreyWaterActive !== undefined
      ? snapshot.waterGreyWaterActive
      : state.items.c20_greyWaterChecked;

  const autoBlackWater =
    snapshot.hasBioStp !== undefined
      ? snapshot.hasBioStp
      : state.items.c21_blackWaterChecked;

  const autoWaterActive = (snapshot.waterDemandM3Day ?? 0) > 0;

  const autoCo2Dense =
    snapshot.co2RequiredSensorsCount !== undefined
      ? snapshot.co2RequiredSensorsCount > 0 || snapshot.co2MandatoryZonesCount === 0
      : snapshot.hasFreshAirSupply !== undefined
        ? snapshot.hasFreshAirSupply
        : state.items.d26_co2SensorDenseChecked;

  const autoCoParking =
    snapshot.hasClosedParkingArea !== undefined
      ? snapshot.hasClosedParkingArea
      : snapshot.totalFloorAreaM2 > 0
        ? true
        : state.items.d27_coSensorParkingChecked;

  const autoRefrigerant: RefrigerantKind =
    acType === "CHILLER_WATER_COOLED" || acType === "CHILLER_AIR_COOLED"
      ? "R134A"
      : acType === "VRV_VRF"
        ? "R410A"
        : "R32";

  const autoPreTreatment =
    snapshot.stpVolumeM3 !== undefined
      ? snapshot.stpVolumeM3 > 0
      : snapshot.hasBioStp !== undefined
        ? true
        : state.items.e29_preTreatmentChecked;

  const autoEffluentStd =
    snapshot.hasBioStp !== undefined
      ? snapshot.hasBioStp
      : state.items.e31_effluentStandardChecked;

  const autoRecycleFuncs =
    snapshot.waterRecycleFunctions && snapshot.waterRecycleFunctions.length > 0
      ? snapshot.waterRecycleFunctions
      : snapshot.hasBioStp
        ? ["flushing_toilet", "irigasi_lanskap"]
        : state.items.e31_recycleFunctions;

  return {
    ...state,
    project: {
      projectName: snapshot.projectName,
      location: snapshot.location,
      totalFloorAreaM2: snapshot.totalFloorAreaM2,
      floorCount: snapshot.floorCount,
      mainElectricalKva: Number(snapshot.mainElectricalKva.toFixed(1)),
    },
    items: {
      ...state.items,
      a01_rainwaterSiteChecked: autoRainSiteChecked,
      a01_catchmentAreaM2: snapshot.rainCatchmentM2 ?? state.items.a01_catchmentAreaM2,
      a01_retentionVolumeM3: snapshot.rainRetentionM3 ?? state.items.a01_retentionVolumeM3,
      a02_outdoorAutoLight: autoOutdoorLight,
      a03_ottvRttvWm2:
        snapshot.ottvWm2 !== undefined ? snapshot.ottvWm2 : state.items.a03_ottvRttvWm2,
      a04_wwrPercent:
        snapshot.wwrPercent !== undefined ? snapshot.wwrPercent : state.items.a04_wwrPercent,
      a05_passiveSpaceVentilation: autoPassiveVent,
      a06_acTempC: snapshot.acTempC ?? state.items.a06_acTempC,
      a06_acRhPercent: snapshot.hvacIndoorRhPercent ?? state.items.a06_acRhPercent ?? 60,
      a07_acType: acType,
      a07_acCop: acCop,
      a07_acEfficiencyChecked: autoAcEffChecked,
      a08_lightingLpdChecked:
        snapshot.lightingPass !== undefined
          ? snapshot.lightingPass
          : state.items.a08_lightingLpdChecked,
      a09_switchPer30m2Checked: autoSwitchPer30m2,
      a10_occupancySensorChecked: autoOccupancySensor,
      a11_daylightGroupingChecked:
        snapshot.lightingDaylightZones !== undefined || hasLightingAndElec
          ? hasDaylight
          : state.items.a11_daylightGroupingChecked,
      a12_luxSensorDaylightChecked:
        snapshot.lightingDaylightZones !== undefined || hasLightingAndElec
          ? hasDaylight
          : state.items.a12_luxSensorDaylightChecked,
      a13_liftTrafficChecked:
        snapshot.hasElevatorAnalysis !== undefined
          ? snapshot.hasElevatorAnalysis
          : state.items.a13_liftTrafficChecked,
      a14_liftVvvfChecked:
        snapshot.elevatorVvvf !== undefined
          ? snapshot.elevatorVvvf
          : state.items.a14_liftVvvfChecked,
      a15_energySavingsPercent:
        snapshot.estimatedEnergySavingsPct !== undefined
          ? snapshot.estimatedEnergySavingsPct
          : state.items.a15_energySavingsPercent,

      b16_submeterChecked: autoSubmeter,
      b17_renewableChecked: autoRenewableChecked,
      b17_solarKwp: autoSolarKwp,

      c18_pdamChecked:
        snapshot.pdamActive !== undefined ? snapshot.pdamActive : state.items.c18_pdamChecked,
      c19_rainwaterHarvestChecked: autoRainHarvest,
      c20_greyWaterChecked: autoGreyWater,
      c20_greyWaterMeterChecked:
        autoGreyWater !== undefined ? autoGreyWater : state.items.c20_greyWaterMeterChecked,
      c21_blackWaterChecked: autoBlackWater,
      c21_blackWaterMeterChecked:
        autoBlackWater !== undefined ? autoBlackWater : state.items.c21_blackWaterMeterChecked,
      c22_groundwaterMeterChecked: autoWaterActive
        ? true
        : state.items.c22_groundwaterMeterChecked,
      c23_waterBalanceChecked: autoWaterActive
        ? true
        : state.items.c23_waterBalanceChecked,
      c24_totalFixtures: snapshot.totalFixturesEstimated ?? state.items.c24_totalFixtures,
      c24_efficientFixtures:
        snapshot.efficientFixturesEstimated ?? state.items.c24_efficientFixtures,

      d25_freshAirChecked:
        snapshot.hasFreshAirSupply !== undefined
          ? snapshot.hasFreshAirSupply
          : state.items.d25_freshAirChecked,
      d26_co2SensorDenseChecked: autoCo2Dense,
      d27_coSensorParkingChecked: autoCoParking,
      d28_refrigerant: autoRefrigerant,

      e29_preTreatmentChecked: autoPreTreatment,
      e30_fullStpChecked:
        snapshot.hasBioStp !== undefined ? snapshot.hasBioStp : state.items.e30_fullStpChecked,
      e31_effluentStandardChecked: autoEffluentStd,
      e31_recycleFunctions: autoRecycleFuncs,
    },
  };
}

function evalTriBool(val: boolean | undefined, trueReason: string, falseReason: string): {
  status: BghItemStatus;
  reason: string;
} {
  if (val === undefined) return { status: "BELUM_DIISI", reason: "Belum dievaluasi" };
  if (val) return { status: "MEMENUHI", reason: trueReason };
  return { status: "TIDAK_MEMENUHI", reason: falseReason };
}

export function evaluateBghAssessment(state: BghState): BghAssessmentResult {
  const { project, items } = state;

  const evaluateItem = (def: BghChecklistItemDefinition): BghItemEvaluation => {
    let status: BghItemStatus = "BELUM_DIISI";
    let statusReason = "Belum dievaluasi";
    let bonusPoints = 0;
    let maxBonusPoints = 0;
    let measuredSummary = "-";
    let generatedRksLine = def.rksTemplate;

    switch (def.id) {
      case "BGH-A01": {
        const res = evalTriBool(
          items.a01_rainwaterSiteChecked,
          "Pengelolaan 100% air hujan durasi min. 2 jam terpenuhi",
          "Belum memenuhi pengelolaan 100% air hujan 2 jam"
        );
        status = res.status;
        statusReason = res.reason;
        const volStr =
          items.a01_retentionVolumeM3 !== null ? `Vol. tampungan ${formatNum(items.a01_retentionVolumeM3, 1)} m³` : "";
        const areaStr =
          items.a01_catchmentAreaM2 !== null ? `Luas tangkapan ${formatInt(items.a01_catchmentAreaM2)} m²` : "";
        measuredSummary = [volStr, areaStr].filter(Boolean).join(" · ") || (items.a01_rainwaterSiteChecked ? "100% Terkelola" : "-");
        if (volStr || areaStr) {
          generatedRksLine = `${def.rksTemplate} (Desain rencana: ${measuredSummary}).`;
        }
        break;
      }
      case "BGH-A02": {
        const res = evalTriBool(items.a02_outdoorAutoLight, "Kontrol Timer/Photocell aktif", "Belum memakai kontrol otomatis");
        status = res.status;
        statusReason = res.reason;
        measuredSummary = items.a02_outdoorAutoLight ? "Timer / Photocell" : "-";
        break;
      }
      case "BGH-A03": {
        const val = items.a03_ottvRttvWm2;
        if (val === null || !Number.isFinite(val)) {
          status = "BELUM_DIISI";
          statusReason = "Isi nilai OTTV/RTTV (W/m²)";
        } else if (val <= 35) {
          status = "MEMENUHI";
          statusReason = `Lolos: ${formatNum(val, 2)} ≤ 35,0 W/m²`;
          measuredSummary = `${formatNum(val, 2)} W/m²`;
          generatedRksLine = `Selubung bangunan dirancang memenuhi SNI 6389:2020 dengan nilai OTTV/RTTV terhitung sebesar ${formatNum(val, 2)} W/m² (≤ batas maksimum 35,0 W/m²).`;
        } else {
          status = "TIDAK_MEMENUHI";
          statusReason = `Melebihi batas: ${formatNum(val, 2)} > 35,0 W/m²`;
          measuredSummary = `${formatNum(val, 2)} W/m² (> 35)`;
        }
        break;
      }
      case "BGH-A04": {
        const val = items.a04_wwrPercent;
        if (val === null || !Number.isFinite(val)) {
          status = "BELUM_DIISI";
          statusReason = "Isi rasio WWR (%)";
        } else if (val < 30) {
          status = "MEMENUHI";
          statusReason = `Lolos: ${formatNum(val, 1)}% < 30%`;
          measuredSummary = `${formatNum(val, 1)}%`;
          generatedRksLine = `Rasio bukaan transparan terhadap dinding luar (WWR) dibatasi sebesar ${formatNum(val, 1)}% (< 30% sesuai SNI 6389:2020).`;
        } else {
          status = "TIDAK_MEMENUHI";
          statusReason = `Melebihi batas: ${formatNum(val, 1)}% ≥ 30%`;
          measuredSummary = `${formatNum(val, 1)}% (≥ 30%)`;
        }
        break;
      }
      case "BGH-A05": {
        const res = evalTriBool(items.a05_passiveSpaceVentilation, "Ruang pasif non-AC dengan ventilasi alami/mekanis", "Ruang pasif masih memakai AC tanpa ventilasi memadai");
        status = res.status;
        statusReason = res.reason;
        measuredSummary = items.a05_passiveSpaceVentilation ? "Non-AC + Ventilasi" : "-";
        break;
      }
      case "BGH-A06": {
        const t = items.a06_acTempC;
        const rh = items.a06_acRhPercent;
        if (t === null || rh === null) {
          status = "BELUM_DIISI";
          statusReason = "Isi suhu (°C) dan RH (%)";
        } else if (t >= 24 && t <= 26 && rh >= 50 && rh <= 70) {
          status = "MEMENUHI";
          statusReason = `Lolos: ${formatNum(t, 1)}°C (24–26°C) & RH ${formatInt(rh)}% (50–70%)`;
          measuredSummary = `${formatNum(t, 1)}°C / ${formatInt(rh)}% RH`;
          generatedRksLine = `Parameter desain ruangan ber-AC ditetapkan pada temperatur ${formatNum(t, 1)}°C dan kelembapan relatif ${formatInt(rh)}% RH sesuai standar efisiensi Permen PUPR 21/2021.`;
        } else {
          status = "TIDAK_MEMENUHI";
          statusReason = `Di luar rentang (24–26°C, 50–70% RH)`;
          measuredSummary = `${formatNum(t, 1)}°C / ${formatInt(rh)}% RH`;
        }
        break;
      }
      case "BGH-A07": {
        const std = AC_EFFICIENCY_STANDARDS[items.a07_acType];
        const cop = items.a07_acCop;
        if (items.a07_acEfficiencyChecked === undefined && cop === null) {
          status = "BELUM_DIISI";
          statusReason = "Pilih jenis AC, isi COP & centang";
        } else if (cop !== null && cop < std.minCop) {
          status = "TIDAK_MEMENUHI";
          statusReason = `COP ${formatNum(cop, 2)} < min ${std.minCop} (${std.label})`;
          measuredSummary = `${std.label} · COP ${formatNum(cop, 2)}`;
        } else if (items.a07_acEfficiencyChecked || (cop !== null && cop >= std.minCop)) {
          status = "MEMENUHI";
          const copText = cop !== null ? `COP ${formatNum(cop, 2)} (≥ ${std.minCop})` : `Sesuai ${std.sniNote}`;
          statusReason = `Lolos: ${copText}`;
          measuredSummary = `${std.label}${cop !== null ? ` · COP ${formatNum(cop, 2)}` : ""}`;
          generatedRksLine = `Sistem pendingin menggunakan tipe ${std.label} berefisiensi tinggi${cop !== null ? ` dengan nilai COP minimum ${formatNum(cop, 2)}` : ""} mengacu ${std.sniNote}.`;
        } else {
          status = "TIDAK_MEMENUHI";
          statusReason = "Efisiensi mesin AC belum memenuhi SNI 6390:2020";
        }
        break;
      }
      case "BGH-A08": {
        const res = evalTriBool(items.a08_lightingLpdChecked, "LPD & Lux memenuhi SNI 6197:2020", "LPD melebihi batas SNI 6197:2020");
        status = res.status;
        statusReason = res.reason;
        measuredSummary = items.a08_lightingLpdChecked ? "Sesuai SNI 6197:2020" : "-";
        break;
      }
      case "BGH-A09": {
        const res = evalTriBool(items.a09_switchPer30m2Checked, "Min. 1 saklar untuk tiap ruang < 30 m²", "Zonasi saklar < 30 m² belum terpenuhi");
        status = res.status;
        statusReason = res.reason;
        measuredSummary = items.a09_switchPer30m2Checked ? "Min. 1 saklar / <30 m²" : "-";
        break;
      }
      case "BGH-A10": {
        const res = evalTriBool(items.a10_occupancySensorChecked, "Sensor gerak/okupansi dipasang pada ruang fungsi tertentu", "Belum menggunakan occupancy/motion sensor");
        status = res.status;
        statusReason = res.reason;
        measuredSummary = items.a10_occupancySensorChecked ? "Motion/Occupancy Sensor" : "-";
        break;
      }
      case "BGH-A11": {
        const res = evalTriBool(items.a11_daylightGroupingChecked, "Grouping lampu area daylight dipisah dari area dalam", "Grouping saklar daylight belum dipisah");
        status = res.status;
        statusReason = res.reason;
        measuredSummary = items.a11_daylightGroupingChecked ? "Grouping Terpisah" : "-";
        break;
      }
      case "BGH-A12": {
        const res = evalTriBool(items.a12_luxSensorDaylightChecked, "Sensor Lux / daylight harvesting aktif", "Belum ada kontrol Lux sensor daylight");
        status = res.status;
        statusReason = res.reason;
        measuredSummary = items.a12_luxSensorDaylightChecked ? "Lux Sensor Aktif" : "-";
        break;
      }
      case "BGH-A13": {
        const res = evalTriBool(items.a13_liftTrafficChecked, "Traffic analysis lift sesuai SNI 03-6573-2001", "Belum ada perhitungan traffic analysis lift");
        status = res.status;
        statusReason = res.reason;
        measuredSummary = items.a13_liftTrafficChecked ? "SNI 03-6573-2001" : "-";
        break;
      }
      case "BGH-A14": {
        const res = evalTriBool(items.a14_liftVvvfChecked, "Elevator memakai teknologi hemat energi VVVF", "Lift belum memakai drive VVVF");
        status = res.status;
        statusReason = res.reason;
        measuredSummary = items.a14_liftVvvfChecked ? "VVVF Drive" : "-";
        break;
      }
      case "BGH-A15": {
        maxBonusPoints = 5;
        const pct = items.a15_energySavingsPercent;
        if (pct === null || !Number.isFinite(pct)) {
          status = "BELUM_DIISI";
          statusReason = "Isi % penghematan vs baseline";
        } else {
          bonusPoints = Math.min(5, Math.floor(Math.max(0, pct) / 2));
          measuredSummary = `Hemat ${formatNum(pct, 1)}% (+${bonusPoints} poin)`;
          if (bonusPoints >= 1) {
            status = "MEMENUHI";
            statusReason = `Penghematan ${formatNum(pct, 1)}% → +${bonusPoints} dari maks 5 poin bonus`;
            generatedRksLine = `Target kinerja energi desain mencapai penghematan konsumsi listrik sebesar ${formatNum(pct, 1)}% dibandingkan bangunan baseline SNI (meraih ${bonusPoints} poin bonus BGH).`;
          } else {
            status = "TIDAK_MEMENUHI";
            statusReason = `Penghematan ${formatNum(pct, 1)}% < 2% (0 poin bonus)`;
          }
        }
        break;
      }
      case "BGH-B16": {
        const kva = project.mainElectricalKva;
        const requiresMandatorySubmeter = kva > 100;
        if (items.b16_submeterChecked === undefined) {
          status = "BELUM_DIISI";
          statusReason = requiresMandatorySubmeter
            ? `Daya ${formatNum(kva, 0)} kVA > 100 kVA — wajib submeter!`
            : "Centang ketersediaan kWh/submeter";
        } else if (items.b16_submeterChecked) {
          status = "MEMENUHI";
          statusReason = requiresMandatorySubmeter
            ? `Wajib > 100 kVA (${formatNum(kva, 0)} kVA): Submeter tersedia`
            : `Submeter & pemisahan beban tersedia (${formatNum(kva, 0)} kVA)`;
          measuredSummary = `${formatNum(kva, 0)} kVA · Submeter Aktif`;
          generatedRksLine = `Dengan kapasitas daya utama ${formatNum(kva, 0)} kVA, Panel PUTR/MDB wajib dilengkapi pengelompokan beban dan submeter digital per sistem utilitas.`;
        } else {
          status = "TIDAK_MEMENUHI";
          statusReason = requiresMandatorySubmeter
            ? `Daya ${formatNum(kva, 0)} kVA (> 100 kVA) WAJIB memiliki submeter!`
            : "Pengelompokan beban kWh meter belum terpenuhi";
          measuredSummary = `${formatNum(kva, 0)} kVA · Tanpa Submeter`;
        }
        break;
      }
      case "BGH-B17": {
        const res = evalTriBool(items.b17_renewableChecked, "Rencana PLTS Atap / energi terbarukan tersedia", "Belum direncanakan sumber energi terbarukan");
        status = res.status;
        statusReason = res.reason;
        measuredSummary =
          items.b17_renewableChecked && items.b17_solarKwp !== null
            ? `PLTS ${formatNum(items.b17_solarKwp, 1)} kWp`
            : items.b17_renewableChecked
            ? "PLTS Atap Aktif"
            : "-";
        if (items.b17_renewableChecked && items.b17_solarKwp !== null) {
          generatedRksLine = `Bangunan direncanakan memanfaatkan energi terbarukan berupa PLTS Atap (Solar PV) berkapasitas ${formatNum(items.b17_solarKwp, 1)} kWp yang tersinkronisasi ke panel utama.`;
        }
        break;
      }
      case "BGH-C18": {
        const res = evalTriBool(items.c18_pdamChecked, "Sumber air PDAM / berizin aktif", "Belum memakai sumber air PDAM/berizin");
        status = res.status;
        statusReason = res.reason;
        measuredSummary = items.c18_pdamChecked ? "PDAM" : "-";
        break;
      }
      case "BGH-C19": {
        const res = evalTriBool(items.c19_rainwaterHarvestChecked, "Sistem Rainwater Harvesting direncanakan", "Belum ada pemanfaatan air hujan");
        status = res.status;
        statusReason = res.reason;
        measuredSummary = items.c19_rainwaterHarvestChecked ? "RWH Aktif" : "-";
        break;
      }
      case "BGH-C20": {
        maxBonusPoints = 1;
        if (items.c20_greyWaterChecked === undefined) {
          status = "BELUM_DIISI";
          statusReason = "Belum dievaluasi";
        } else if (items.c20_greyWaterChecked) {
          status = "MEMENUHI";
          bonusPoints = items.c20_greyWaterMeterChecked ? 1 : 0;
          statusReason = bonusPoints
            ? "Daur ulang Grey Water + Meter Air Terpisah (+1 poin bonus)"
            : "Daur ulang Grey Water aktif (tambah meter air untuk +1 poin bonus)";
          measuredSummary = bonusPoints ? "Grey Water + Meter (+1 pt)" : "Grey Water Aktif";
          if (bonusPoints) {
            generatedRksLine = `Sistem plambing memisahkan dan mendaur ulang air bekas (grey water) serta memasang meter air khusus pada jalur keluaran daur ulang.`;
          }
        } else {
          status = "TIDAK_MEMENUHI";
          statusReason = "Belum ada pemanfaatan daur ulang Grey Water";
        }
        break;
      }
      case "BGH-C21": {
        maxBonusPoints = 1;
        if (items.c21_blackWaterChecked === undefined) {
          status = "BELUM_DIISI";
          statusReason = "Belum dievaluasi";
        } else if (items.c21_blackWaterChecked) {
          status = "MEMENUHI";
          bonusPoints = items.c21_blackWaterMeterChecked ? 1 : 0;
          statusReason = bonusPoints
            ? "Daur ulang Black Water + Meter Air Terpisah (+1 poin bonus)"
            : "Daur ulang Black Water aktif (tambah meter air untuk +1 poin bonus)";
          measuredSummary = bonusPoints ? "Black Water + Meter (+1 pt)" : "Black Water Aktif";
          if (bonusPoints) {
            generatedRksLine = `Air olahan STP/black water dimanfaatkan kembali melalui instalasi filtrasi lanjutan dan dilengkapi meter air terpisah.`;
          }
        } else {
          status = "TIDAK_MEMENUHI";
          statusReason = "Belum ada pemanfaatan daur ulang Black Water";
        }
        break;
      }
      case "BGH-C22": {
        const res = evalTriBool(items.c22_groundwaterMeterChecked, "Meter air tanah terpasang di tiap titik keluaran", "Belum dipasang meter air tanah");
        status = res.status;
        statusReason = res.reason;
        measuredSummary = items.c22_groundwaterMeterChecked ? "Bermeter Air Tanah" : "-";
        break;
      }
      case "BGH-C23": {
        const res = evalTriBool(items.c23_waterBalanceChecked, "Perhitungan Neraca Air (Water Balance) tersedia", "Belum ada dokumen Neraca Air");
        status = res.status;
        statusReason = res.reason;
        measuredSummary = items.c23_waterBalanceChecked ? "Water Balance Ada" : "-";
        break;
      }
      case "BGH-C24": {
        const total = items.c24_totalFixtures;
        const eff = items.c24_efficientFixtures;
        if (total === null || eff === null || total <= 0) {
          status = "BELUM_DIISI";
          statusReason = "Isi jumlah total & jumlah fixture hemat air";
        } else {
          const pct = (Math.min(eff, total) / total) * 100;
          measuredSummary = `${formatInt(eff)}/${formatInt(total)} (${formatNum(pct, 1)}%)`;
          if (pct >= 25) {
            status = "MEMENUHI";
            statusReason = `Lolos: ${formatNum(pct, 1)}% ≥ 25%`;
            generatedRksLine = `Pengadaan alat saniter menggunakan ${formatInt(eff)} unit water fixture hemat air dari total ${formatInt(total)} unit (${formatNum(pct, 1)}% ≥ batas minimum 25%).`;
          } else {
            status = "TIDAK_MEMENUHI";
            statusReason = `Kurang: ${formatNum(pct, 1)}% < syarat minimal 25%`;
          }
        }
        break;
      }
      case "BGH-D25": {
        const res = evalTriBool(items.d25_freshAirChecked, "Suplai fresh air memenuhi SNI 03-6572-2001", "Ventilasi fresh air belum memadai");
        status = res.status;
        statusReason = res.reason;
        measuredSummary = items.d25_freshAirChecked ? "SNI 03-6572-2001" : "-";
        break;
      }
      case "BGH-D26": {
        const res = evalTriBool(items.d26_co2SensorDenseChecked, "Sensor CO2 + kontrol exhaust ≤ 1000 ppm aktif", "Ruang padat belum dilengkapi sensor CO2");
        status = res.status;
        statusReason = res.reason;
        measuredSummary = items.d26_co2SensorDenseChecked ? "Sensor CO2 ≤ 1000 ppm" : "-";
        break;
      }
      case "BGH-D27": {
        const res = evalTriBool(items.d27_coSensorParkingChecked, "Sensor CO parkir tertutup + jet fan ≤ 25 ppm aktif", "Parkir tertutup belum dilengkapi sensor CO");
        status = res.status;
        statusReason = res.reason;
        measuredSummary = items.d27_coSensorParkingChecked ? "Sensor CO ≤ 25 ppm" : "-";
        break;
      }
      case "BGH-D28": {
        const ref = items.d28_refrigerant;
        if (!ref) {
          status = "BELUM_DIISI";
          statusReason = "Pilih jenis refrigeran mesin AC";
        } else {
          const found = REFRIGERANT_OPTIONS.find((r) => r.value === ref);
          if (found?.compliant) {
            status = "MEMENUHI";
            statusReason = `Lolos: ${found.value} memiliki ODP = 0 (GWP ${found.gwp})`;
            measuredSummary = `${found.value} (ODP = 0)`;
            generatedRksLine = `Seluruh unit sistem pendingin udara wajib menggunakan refrigeran ${found.value} dengan nilai Ozone Depletion Potential (ODP) = 0.`;
          } else {
            status = "TIDAK_MEMENUHI";
            statusReason = `DILARANG: ${ref} memiliki ODP = ${found?.odp ?? ">0"} (bukan ODP 0)`;
            measuredSummary = `${ref} (ODP > 0)`;
          }
        }
        break;
      }
      case "BGH-E29": {
        const res = evalTriBool(items.e29_preTreatmentChecked, "Pra-pengolahan (bak kontrol, grease trap, bar screen) tersedia", "Unit pra-pengolahan air limbah belum lengkap");
        status = res.status;
        statusReason = res.reason;
        measuredSummary = items.e29_preTreatmentChecked ? "Grease Trap & Bar Screen" : "-";
        break;
      }
      case "BGH-E30": {
        const res = evalTriBool(items.e30_fullStpChecked, "Fasilitas IPAL/STP pengolahan biologi/kimia & lumpur lengkap", "Fasilitas IPAL/STP lengkap belum tersedia");
        status = res.status;
        statusReason = res.reason;
        measuredSummary = items.e30_fullStpChecked ? "IPAL/STP Lengkap" : "-";
        break;
      }
      case "BGH-E31": {
        const funcs = items.e31_recycleFunctions ?? [];
        const bm = items.e31_effluentStandardChecked;
        if (bm === undefined && funcs.length === 0) {
          status = "BELUM_DIISI";
          statusReason = "Centang baku mutu & pilih ≥ 2 fungsi daur ulang";
        } else if (bm && funcs.length >= 2) {
          status = "MEMENUHI";
          const labels = funcs
            .map((id) => WATER_RECYCLE_FUNCTION_OPTIONS.find((o) => o.id === id)?.label ?? id)
            .join(", ");
          statusReason = `Lolos: Baku mutu terpenuhi + ${funcs.length} fungsi daur ulang`;
          measuredSummary = `Baku Mutu + ${funcs.length} fungsi`;
          generatedRksLine = `Efluen STP memenuhi baku mutu peraturan perundang-undangan dan air hasil daur ulang dimanfaatkan untuk ${funcs.length} fungsi sekaligus (${labels}).`;
        } else {
          status = "TIDAK_MEMENUHI";
          statusReason = !bm
            ? "Baku mutu efluen belum dicentang memenuhi"
            : `Perlu ≥ 2 fungsi pemanfaatan air daur ulang (baru ${funcs.length})`;
          measuredSummary = `${funcs.length} fungsi dipilih`;
        }
        break;
      }
    }

    return {
      def,
      status,
      statusReason,
      bonusPoints,
      maxBonusPoints,
      measuredSummary,
      generatedRksLine,
    };
  };

  const evaluations = BGH_CHECKLIST_CATALOG.map(evaluateItem);
  const categoryIds: BghCategoryId[] = ["A", "B", "C", "D", "E"];

  const categories: BghCategorySummary[] = categoryIds.map((catId) => {
    const catEvals = evaluations.filter((e) => e.def.category === catId);
    const mandatory = catEvals.filter((e) => !e.def.isBonusItem);
    const memenuhiCount = catEvals.filter((e) => e.status === "MEMENUHI").length;
    const tidakMemenuhiCount = catEvals.filter((e) => e.status === "TIDAK_MEMENUHI").length;
    const belumDiisiCount = catEvals.filter((e) => e.status === "BELUM_DIISI").length;
    const mandatoryPassCount = mandatory.filter((e) => e.status === "MEMENUHI").length;
    const compliancePct =
      mandatory.length > 0 ? Number(((mandatoryPassCount / mandatory.length) * 100).toFixed(1)) : 0;
    const bonusPointsEarned = catEvals.reduce((s, e) => s + e.bonusPoints, 0);
    const maxBonus = catEvals.reduce((s, e) => s + e.maxBonusPoints, 0);

    return {
      id: catId,
      title: BGH_CATEGORY_META[catId].title,
      shortTitle: BGH_CATEGORY_META[catId].shortTitle,
      totalItems: catEvals.length,
      mandatoryItems: mandatory.length,
      memenuhiCount,
      tidakMemenuhiCount,
      belumDiisiCount,
      compliancePct,
      bonusPointsEarned,
      maxBonusPoints: maxBonus,
    };
  });

  const mandatoryEvals = evaluations.filter((e) => !e.def.isBonusItem);
  const mandatoryTotal = mandatoryEvals.length;
  const mandatoryPassed = mandatoryEvals.filter((e) => e.status === "MEMENUHI").length;
  const mandatoryFailed = mandatoryEvals.filter((e) => e.status === "TIDAK_MEMENUHI").length;
  const mandatoryUnfilled = mandatoryEvals.filter((e) => e.status === "BELUM_DIISI").length;
  const mandatoryCompliancePct =
    mandatoryTotal > 0 ? Number(((mandatoryPassed / mandatoryTotal) * 100).toFixed(1)) : 0;
  const totalPassedAll = evaluations.filter((e) => e.status === "MEMENUHI").length;
  const totalBonusPoints = evaluations.reduce((s, e) => s + e.bonusPoints, 0);
  const maxBonusPoints = evaluations.reduce((s, e) => s + e.maxBonusPoints, 0);

  const eligibilityStatus: "MEMENUHI" | "PERLU_PERBAIKAN" =
    mandatoryCompliancePct >= 80 && mandatoryFailed === 0 ? "MEMENUHI" : "PERLU_PERBAIKAN";
  const eligibilityLabel =
    eligibilityStatus === "MEMENUHI"
      ? totalBonusPoints >= 5
        ? "MEMENUHI — KUALIFIKASI UTAMA"
        : "MEMENUHI STANDAR BGH MEP"
      : "PERLU PERBAIKAN / KELENGKAPAN";

  return {
    evaluations,
    categories,
    mandatoryTotal,
    mandatoryPassed,
    mandatoryFailed,
    mandatoryUnfilled,
    mandatoryCompliancePct,
    totalPassedAll,
    totalBonusPoints,
    maxBonusPoints,
    eligibilityStatus,
    eligibilityLabel,
  };
}

export function generateBghRksNarrative(
  state: BghState,
  assessment: BghAssessmentResult
): string {
  const { project } = state;
  const lines: string[] = [
    `SPESIFIKASI TEKNIS (RKS) & CATATAN PERENCANAAN DED — BANGUNAN GEDUNG HIJAU (BGH) BIDANG MEP`,
    `Mengacu pada Permen PUPR No. 21 Tahun 2021 & Standar Nasional Indonesia (SNI)`,
    `================================================================================`,
    `Proyek            : ${project.projectName}`,
    `Lokasi            : ${project.location}`,
    `Luas Lantai Total : ${formatInt(project.totalFloorAreaM2)} m² (${project.floorCount} Lantai)`,
    `Kapasitas Listrik : ${formatInt(project.mainElectricalKva)} kVA`,
    `Pemenuhan Wajib   : ${assessment.mandatoryPassed}/${assessment.mandatoryTotal} (${assessment.mandatoryCompliancePct}%) · Poin Bonus: ${assessment.totalBonusPoints}/${assessment.maxBonusPoints} poin`,
    ``,
  ];

  for (const cat of assessment.categories) {
    const passedItems = assessment.evaluations.filter(
      (e) => e.def.category === cat.id && e.status === "MEMENUHI"
    );
    lines.push(`${cat.title.toUpperCase()}`);
    if (passedItems.length === 0) {
      lines.push(`  - (Belum ada item berstatus MEMENUHI pada kategori ini.)`);
    } else {
      passedItems.forEach((ev, idx) => {
        lines.push(
          `  ${idx + 1}. [${ev.def.id} · ${ev.def.subCategory}] ${ev.generatedRksLine} [Acuan: ${ev.def.sniReference}]`
        );
      });
    }
    lines.push(``);
  }

  return lines.join("\n");
}

export function exportBghToCsv(state: BghState, assessment: BghAssessmentResult) {
  const esc = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const headers = [
    "No",
    "ID",
    "Kategori",
    "Sub-Kategori",
    "Kriteria Teknis",
    "Standar SNI",
    "Nilai Terukur",
    "Status",
    "Keterangan Validasi",
    "Poin Bonus",
    "Rekomendasi RKS / DED",
  ];

  const rows = assessment.evaluations.map((ev) => [
    ev.def.number,
    ev.def.id,
    ev.def.category,
    ev.def.subCategory,
    ev.def.title,
    ev.def.sniReference,
    ev.measuredSummary,
    ev.status,
    ev.statusReason,
    ev.bonusPoints,
    ev.generatedRksLine,
  ]);

  const csvContent =
    "\uFEFF" +
    [
      `Proyek,${esc(state.project.projectName)},Lokasi,${esc(state.project.location)},Luas (m2),${state.project.totalFloorAreaM2},Listrik (kVA),${state.project.mainElectricalKva}`,
      `Kepatuhan Wajib (%),${assessment.mandatoryCompliancePct}%,Total Bonus Poin,${assessment.totalBonusPoints}/${assessment.maxBonusPoints},Status,${esc(assessment.eligibilityLabel)}`,
      "",
      headers.map(esc).join(","),
      ...rows.map((r) => r.map(esc).join(",")),
    ].join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Audit-BGH-MEP-${state.project.projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const BGH_STORAGE_KEY = "mep-calc-sni-bgh-v1";

/**
 * Memuat state BGH L-17 terbaru (termasuk yang tersimpan di browser),
 * menyelaraskannya otomatis dengan L-01..L-16 bila inputMode = "AUTO",
 * serta mengembalikan hasil evaluasi dan narasi RKS siap ekspor.
 */
export function loadEffectiveBghReportData(snapshot: BghMepSyncSnapshot): {
  state: BghState;
  assessment: BghAssessmentResult;
  rksNarrative: string;
} {
  let rawState = createDefaultBghState({
    projectName: snapshot.projectName,
    location: snapshot.location,
    totalFloorAreaM2: snapshot.totalFloorAreaM2,
    mainElectricalKva: Number(snapshot.mainElectricalKva.toFixed(1)),
    floorCount: snapshot.floorCount,
  });

  if (typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(BGH_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as BghState;
        if (parsed && parsed.project && parsed.items) {
          rawState = {
            ...parsed,
            inputMode: parsed.inputMode ?? "AUTO",
          };
        }
      }
    } catch {
      // Abaikan error parsing localStorage
    }
  }

  const effectiveState =
    (rawState.inputMode ?? "AUTO") === "AUTO"
      ? applyBghAutoSync(rawState, snapshot)
      : rawState;
  const assessment = evaluateBghAssessment(effectiveState);
  const rksNarrative = generateBghRksNarrative(effectiveState, assessment);

  return { state: effectiveState, assessment, rksNarrative };
}

export function exportBghToExcel(state: BghState, assessment: BghAssessmentResult) {
  const wb = XLSX.utils.book_new();

  const summaryRows: (string | number)[][] = [
    ["LAPORAN AUDIT & PERENCANAAN BANGUNAN GEDUNG HIJAU (BGH) — BIDANG MEP"],
    ["Standar Acuan", "Permen PUPR No. 21 Tahun 2021 & SNI Terkait"],
    ["Nama Proyek", state.project.projectName],
    ["Lokasi", state.project.location],
    ["Luas Lantai Total (m²)", state.project.totalFloorAreaM2],
    ["Jumlah Lantai", state.project.floorCount],
    ["Kapasitas Listrik Utama (kVA)", state.project.mainElectricalKva],
    ["Pemenuhan Kriteria Wajib", `${assessment.mandatoryPassed} / ${assessment.mandatoryTotal} (${assessment.mandatoryCompliancePct}%)`],
    ["Total Poin Bonus BGH", `${assessment.totalBonusPoints} / ${assessment.maxBonusPoints} poin`],
    ["Status Kelayakan", assessment.eligibilityLabel],
    [],
    ["RINGKASAN PER KATEGORI", "MEMENUHI", "TIDAK MEMENUHI", "BELUM DIISI", "% WAJIB", "POIN BONUS"],
    ...assessment.categories.map((c) => [
      c.title,
      c.memenuhiCount,
      c.tidakMemenuhiCount,
      c.belumDiisiCount,
      `${c.compliancePct}%`,
      `${c.bonusPointsEarned}/${c.maxBonusPoints}`,
    ]),
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary["!cols"] = [{ wch: 46 }, { wch: 16 }, { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, "Ringkasan_BGH");

  const detailRows: (string | number)[][] = [
    [
      "No",
      "ID",
      "Kategori",
      "Sub-Kategori",
      "Judul Kriteria",
      "Standar SNI",
      "Nilai / Input",
      "Status",
      "Keterangan Validasi",
      "Poin Bonus",
      "Narasi RKS / Catatan DED",
    ],
    ...assessment.evaluations.map((ev) => [
      ev.def.number,
      ev.def.id,
      ev.def.category,
      ev.def.subCategory,
      ev.def.title,
      ev.def.sniReference,
      ev.measuredSummary,
      ev.status,
      ev.statusReason,
      ev.bonusPoints,
      ev.generatedRksLine,
    ]),
  ];
  const wsDetail = XLSX.utils.aoa_to_sheet(detailRows);
  wsDetail["!cols"] = [
    { wch: 5 },
    { wch: 10 },
    { wch: 9 },
    { wch: 28 },
    { wch: 36 },
    { wch: 30 },
    { wch: 24 },
    { wch: 16 },
    { wch: 36 },
    { wch: 11 },
    { wch: 60 },
  ];
  XLSX.utils.book_append_sheet(wb, wsDetail, "Checklist_31_Item");

  XLSX.writeFile(
    wb,
    `Audit-BGH-MEP-${state.project.projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.xlsx`
  );
}

// ---------------------------------------------------------------------------
// PERBANDINGAN BASELINE SNI / KONVENSIONAL VS HASIL DESAIN BGH
// ---------------------------------------------------------------------------

export type BghBaselineRowStatus = "LEBIH_HEMAT" | "SESUAI_BASELINE" | "BOROS" | "BELUM_TERISI";

export interface BghBaselineComparisonRow {
  id: string;
  parameter: string;
  shortName: string;
  category: string;
  standardRef: string;
  baselineValueNum: number | null;
  bghValueNum: number | null;
  unit: string;
  baselineLabel: string;
  bghLabel: string;
  deltaLabel: string;
  /** Indeks beban/konsumsi relatif terhadap Baseline = 100% (< 100% = lebih hemat/efisien) */
  baselineIndexPct: number;
  bghIndexPct: number | null;
  higherIsBetter: boolean;
  status: BghBaselineRowStatus;
  note: string;
}

export interface BghBaselineChartDatum {
  name: string;
  Baseline: number;
  "Desain BGH": number;
  unit: string;
  baselineDisplay: string;
  bghDisplay: string;
}

export interface BghBaselineComparisonResult {
  rows: BghBaselineComparisonRow[];
  chartData: BghBaselineChartDatum[];
  summary: {
    betterThanBaselineCount: number;
    compliantOrBetterCount: number;
    evaluatedCount: number;
    energySavingsPct: number | null;
    baselineIkeKwhM2Yr: number;
    bghIkeKwhM2Yr: number | null;
    pltsContributionKwhM2Yr: number;
    waterSavingsPct: number | null;
    complianceGapPct: number;
    overallVerdict: "UNGGUL_BGH" | "MEMENUHI_BASELINE" | "PERLU_PENINGKATAN";
    overallVerdictLabel: string;
  };
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function buildBghBaselineComparison(
  state: BghState,
  assessment: BghAssessmentResult,
  snapshot?: BghMepSyncSnapshot
): BghBaselineComparisonResult {
  const { project, items } = state;
  const rows: BghBaselineComparisonRow[] = [];

  // 1. OTTV Selubung (SNI 6389:2020)
  const ottvBaseline = 35.0;
  const ottvActual = items.a03_ottvRttvWm2 ?? snapshot?.ottvWm2 ?? null;
  let ottvStatus: BghBaselineRowStatus = "BELUM_TERISI";
  let ottvDelta = "Belum diinput";
  let ottvIdx: number | null = null;
  if (ottvActual !== null && Number.isFinite(ottvActual)) {
    ottvIdx = round1(Math.max(0, (ottvActual / ottvBaseline) * 100));
    const diff = ottvActual - ottvBaseline;
    const pct = Math.abs(diff / ottvBaseline) * 100;
    if (ottvActual < ottvBaseline * 0.99) {
      ottvStatus = "LEBIH_HEMAT";
      ottvDelta = `-${formatNum(Math.abs(diff), 2)} W/m² (${formatNum(pct, 1)}% di bawah batas maks.)`;
    } else if (ottvActual <= ottvBaseline) {
      ottvStatus = "SESUAI_BASELINE";
      ottvDelta = "Tepat di ambang batas SNI";
    } else {
      ottvStatus = "BOROS";
      ottvDelta = `+${formatNum(diff, 2)} W/m² (+${formatNum(pct, 1)}% di atas batas)`;
    }
  }
  rows.push({
    id: "ottv",
    parameter: "Selubung OTTV",
    shortName: "OTTV",
    category: "Selubung",
    standardRef: "SNI 6389:2020 (BGH-A03)",
    baselineValueNum: ottvBaseline,
    bghValueNum: ottvActual,
    unit: "W/m²",
    baselineLabel: "≤ 35,00 W/m²",
    bghLabel: ottvActual !== null ? `${formatNum(ottvActual, 2)} W/m²` : "-",
    deltaLabel: ottvDelta,
    baselineIndexPct: 100,
    bghIndexPct: ottvIdx,
    higherIsBetter: false,
    status: ottvStatus,
    note:
      snapshot?.rttvWm2 !== undefined
        ? `Termasuk kontrol RTTV atap terukur: ${formatNum(snapshot.rttvWm2, 2)} W/m² (batas ≤ 35,00 W/m²).`
        : "Batas maksimum beban termal selubung bangunan BGH adalah 35,00 W/m².",
  });

  // 2. Window to Wall Ratio (WWR)
  const wwrBaselineConv = 40.0; // Benchmark fasad kaca konvensional
  const wwrActual = items.a04_wwrPercent ?? snapshot?.wwrPercent ?? null;
  let wwrStatus: BghBaselineRowStatus = "BELUM_TERISI";
  let wwrDelta = "Belum diinput";
  let wwrIdx: number | null = null;
  if (wwrActual !== null && Number.isFinite(wwrActual)) {
    wwrIdx = round1(Math.max(0, (wwrActual / wwrBaselineConv) * 100));
    const diffConv = wwrActual - wwrBaselineConv;
    const relConvPct = Math.abs(diffConv / wwrBaselineConv) * 100;
    if (wwrActual < 30) {
      wwrStatus = "LEBIH_HEMAT";
      wwrDelta = `-${formatNum(Math.abs(diffConv), 1)} poin vs konvensional (${formatNum(relConvPct, 1)}% lebih kecil · margin ${formatNum(30 - wwrActual, 1)}% di bawah batas BGH)`;
    } else if (wwrActual <= wwrBaselineConv) {
      wwrStatus = "BOROS";
      wwrDelta = `+${formatNum(wwrActual - 30, 1)} poin melewati batas BGH (<30%)`;
    } else {
      wwrStatus = "BOROS";
      wwrDelta = `+${formatNum(diffConv, 1)} poin lebih tinggi dari konvensional 40,0%`;
    }
  }
  rows.push({
    id: "wwr",
    parameter: "Rasio Kaca (WWR)",
    shortName: "WWR",
    category: "Selubung",
    standardRef: "Permen PUPR 21/2021 (BGH-A04)",
    baselineValueNum: wwrBaselineConv,
    bghValueNum: wwrActual,
    unit: "%",
    baselineLabel: "40,0% (Konvensional) / Batas <30%",
    bghLabel: wwrActual !== null ? `${formatNum(wwrActual, 1)}%` : "-",
    deltaLabel: wwrDelta,
    baselineIndexPct: 100,
    bghIndexPct: wwrIdx,
    higherIsBetter: false,
    status: wwrStatus,
    note: "Pengurangan bukaan kaca (<30%) menekan radiasi matahari masuk dan menurunkan beban pendinginan AC.",
  });

  // 3. Daya Pencahayaan Spesifik (LPD)
  const lpdBaseline = snapshot?.lightingMaxLpdWm2 ?? 10.0;
  // Hitung ulang eksak dari total W / total luas area L-10 bila tersedia untuk menghindari double rounding
  const exactLpdFromTotals =
    snapshot?.lightingTotalKw !== undefined &&
    snapshot?.lightingAreaM2 !== undefined &&
    snapshot.lightingAreaM2 > 0
      ? (snapshot.lightingTotalKw * 1000) / snapshot.lightingAreaM2
      : undefined;
  const lpdActual = exactLpdFromTotals ?? snapshot?.lightingLpdWm2 ?? null;
  let lpdStatus: BghBaselineRowStatus = "BELUM_TERISI";
  let lpdDelta = "Belum disinkronkan dari L-10";
  let lpdIdx: number | null = null;
  if (lpdActual !== null && Number.isFinite(lpdActual) && lpdBaseline > 0) {
    const ratioOfLimitPct = (lpdActual / lpdBaseline) * 100;
    lpdIdx = round1(Math.max(0, ratioOfLimitPct));
    const diff = lpdActual - lpdBaseline;
    const marginPct = ((lpdBaseline - lpdActual) / lpdBaseline) * 100;
    if (lpdActual <= lpdBaseline * 0.9) {
      lpdStatus = "LEBIH_HEMAT";
      lpdDelta = `Margin -${formatNum(Math.abs(diff), 2)} W/m² (${formatNum(marginPct, 1)}% di bawah batas SNI · terpakai ${formatNum(ratioOfLimitPct, 1)}%)`;
    } else if (lpdActual <= lpdBaseline) {
      lpdStatus = "SESUAI_BASELINE";
      lpdDelta = `Memenuhi batas SNI (-${formatNum(Math.abs(diff), 2)} W/m² · terpakai ${formatNum(ratioOfLimitPct, 1)}%)`;
    } else {
      lpdStatus = "BOROS";
      lpdDelta = `+${formatNum(diff, 2)} W/m² (+${formatNum(Math.abs(marginPct), 1)}% melewati batas maks. SNI)`;
    }
  } else if (items.a08_lightingLpdChecked === true) {
    lpdStatus = "SESUAI_BASELINE";
    lpdDelta = "Terverifikasi memenuhi batas SNI (Manual)";
    lpdIdx = 85;
  }

  let lpdNote =
    "Daya pencahayaan spesifik LED + zonasi/sensor menurunkan beban listrik & kalor lampu.";
  if (
    snapshot?.lightingTotalKw !== undefined &&
    snapshot?.lightingAreaM2 !== undefined &&
    snapshot.lightingAreaM2 > 0 &&
    lpdActual !== null
  ) {
    const grossFloorArea = project.totalFloorAreaM2;
    const grossLpd =
      grossFloorArea > 0 ? (snapshot.lightingTotalKw * 1000) / grossFloorArea : null;
    const grossDiffNotice =
      grossLpd !== null &&
      Math.abs(snapshot.lightingAreaM2 - grossFloorArea) / Math.max(1, grossFloorArea) > 0.05
        ? ` | Thd luas bangunan ${formatInt(grossFloorArea)} m² = ${formatNum(grossLpd, 2)} W/m²`
        : "";
    lpdNote = `Pembuktian L-10: ${formatNum(snapshot.lightingTotalKw, 2)} kW ÷ ${formatInt(snapshot.lightingAreaM2)} m² = ${formatNum(lpdActual, 2)} W/m² vs batas tertimbang SNI ${formatNum(lpdBaseline, 2)} W/m²${grossDiffNotice}.`;
  } else if (snapshot?.lightingTotalKw !== undefined) {
    lpdNote = `Total beban lampu terpasang: ${formatNum(snapshot.lightingTotalKw, 2)} kW.`;
  }

  rows.push({
    id: "lighting_lpd",
    parameter: "Daya Lampu (LPD)",
    shortName: "LPD Lampu",
    category: "Tata Cahaya",
    standardRef: "SNI 6197:2020 (BGH-A08)",
    baselineValueNum: lpdBaseline,
    bghValueNum: lpdActual,
    unit: "W/m²",
    baselineLabel: `Batas Maks. ${formatNum(lpdBaseline, 2)} W/m²`,
    bghLabel:
      lpdActual !== null
        ? `${formatNum(lpdActual, 2)} W/m²`
        : items.a08_lightingLpdChecked
          ? "Lolos SNI (Manual)"
          : "-",
    deltaLabel: lpdDelta,
    baselineIndexPct: 100,
    bghIndexPct: lpdIdx,
    higherIsBetter: false,
    status: lpdStatus,
    note: lpdNote,
  });

  // 4. Temperatur Desain AC & RH
  const tempBaselineConv = 22.0;
  const tempActual = items.a06_acTempC ?? snapshot?.acTempC ?? null;
  const rhActual = items.a06_acRhPercent;
  let tempStatus: BghBaselineRowStatus = "BELUM_TERISI";
  let tempDelta = "Belum diinput";
  let tempLoadIdx: number | null = null;
  if (tempActual !== null && Number.isFinite(tempActual)) {
    const tempInRange = tempActual >= 24 && tempActual <= 26;
    const rhOk = rhActual === null || (rhActual >= 50 && rhActual <= 70);
    // Estimasi aturan praktis HVAC: +1°C setpoint menghemat ~6% energi kompresor
    const estimatedLoadPct = Math.max(55, round1(100 - (tempActual - tempBaselineConv) * 6));
    tempLoadIdx = estimatedLoadPct;
    const estSave = (tempActual - tempBaselineConv) * 6;
    if (tempInRange && rhOk) {
      tempStatus = "LEBIH_HEMAT";
      tempDelta = `+${formatNum(tempActual - tempBaselineConv, 1)}°C (Est. beban kompresor ${formatNum(estSave, 1)}% lebih hemat)`;
    } else if (tempActual > tempBaselineConv && tempActual < 24) {
      tempStatus = "BOROS";
      tempDelta = `Masih di bawah rentang BGH 24–26°C`;
    } else if (tempInRange && !rhOk) {
      tempStatus = "BOROS";
      tempDelta = `Suhu ok, RH ${formatNum(rhActual ?? 0, 0)}% di luar 50–70%`;
    } else {
      tempStatus = "BOROS";
      tempDelta = `Di luar rentang BGH 24–26°C`;
    }
  }
  rows.push({
    id: "ac_temp",
    parameter: "Setpoint Suhu AC",
    shortName: "Suhu AC",
    category: "Tata Udara",
    standardRef: "SNI 6390:2020 (BGH-A06)",
    baselineValueNum: tempBaselineConv,
    bghValueNum: tempActual,
    unit: "°C",
    baselineLabel: "22,0°C / 50% RH (Konvensional)",
    bghLabel:
      tempActual !== null
        ? `${formatNum(tempActual, 1)}°C${rhActual !== null ? ` / ${formatNum(rhActual, 0)}% RH` : ""}`
        : "-",
    deltaLabel: tempDelta,
    baselineIndexPct: 100,
    bghIndexPct: tempLoadIdx,
    higherIsBetter: true,
    status: tempStatus,
    note: "Desain BGH 25°C ± 1°C & RH 60% ± 10% mencegah over-cooling (~6% hemat per °C kenaikan).",
  });

  // 5. Efisiensi Mesin AC (COP vs SNI 6390:2020)
  const acStd = AC_EFFICIENCY_STANDARDS[items.a07_acType];
  const copBaseline = acStd.minCop;
  const derivedCopFromL09 =
    snapshot?.hvacTotalTr && snapshot.hvacTotalTr > 0 && snapshot?.hvacCompressorKw && snapshot.hvacCompressorKw > 0
      ? (snapshot.hvacTotalTr * 3.517) / snapshot.hvacCompressorKw
      : null;
  const isCopFromL09 = items.a07_acCop === null && derivedCopFromL09 !== null;
  const copActual = items.a07_acCop ?? derivedCopFromL09;
  let copStatus: BghBaselineRowStatus = "BELUM_TERISI";
  let copDelta = "Isi nilai COP unit AC";
  let copLoadIdx: number | null = null;
  if (copActual !== null && Number.isFinite(copActual) && copActual > 0) {
    copLoadIdx = round1(Math.max(40, (copBaseline / copActual) * 100));
    const diffPct = ((copActual - copBaseline) / copBaseline) * 100;
    const suffix = isCopFromL09 ? " (Ref. desain L-09)" : "";
    if (copActual >= copBaseline * 1.05) {
      copStatus = "LEBIH_HEMAT";
      copDelta = `+${formatNum(copActual - copBaseline, 2)} COP (${formatNum(diffPct, 1)}% lebih efisien)${suffix}`;
    } else if (copActual >= copBaseline) {
      copStatus = "SESUAI_BASELINE";
      copDelta = `Memenuhi min. SNI (+${formatNum(diffPct, 1)}%)${suffix}`;
    } else {
      copStatus = "BOROS";
      copDelta = `${formatNum(copActual - copBaseline, 2)} COP (${formatNum(diffPct, 1)}% di bawah SNI)${suffix}`;
    }
  } else if (items.a07_acEfficiencyChecked) {
    copStatus = "SESUAI_BASELINE";
    copDelta = "Sesuai SNI 6390:2020 (Checkbox)";
    copLoadIdx = 92;
  }
  rows.push({
    id: "ac_cop",
    parameter: `Efisiensi Mesin AC (${acStd.label})`,
    shortName: "Efisiensi AC",
    category: "Tata Udara",
    standardRef: "SNI 6390:2020 (BGH-A07)",
    baselineValueNum: copBaseline,
    bghValueNum: copActual,
    unit: "COP",
    baselineLabel: `Min. ${formatNum(copBaseline, 2)} COP`,
    bghLabel:
      copActual !== null
        ? `${formatNum(copActual, 2)} COP (${formatNum(3.517 / Math.max(copActual, 0.1), 2)} kW/TR)${isCopFromL09 ? " · L-09" : ""}`
        : items.a07_acEfficiencyChecked
          ? "Lolos SNI"
          : "-",
    deltaLabel: copDelta,
    baselineIndexPct: 100,
    bghIndexPct: copLoadIdx,
    higherIsBetter: true,
    status: copStatus,
    note:
      snapshot?.hvacTotalTr && snapshot?.hvacCompressorKw
        ? `${acStd.sniNote} · Beban L-09: ${formatNum(snapshot.hvacTotalTr, 1)} TR (${formatNum(snapshot.hvacCompressorKw, 1)} kW kompresor).`
        : acStd.sniNote,
  });

  // 6. Penghematan Energi Listrik & PLTS
  const typologyIkeMap: Record<string, number> = {
    office: 240,
    hospital: 350,
    school: 160,
    hotel: 280,
    mall: 330,
    residential: 110,
  };
  const baselineIke =
    snapshot?.buildingTypology && typologyIkeMap[snapshot.buildingTypology]
      ? typologyIkeMap[snapshot.buildingTypology]
      : 240;
  const elecSavingsInput = items.a15_energySavingsPercent;
  const solarKwp = items.b17_renewableChecked && items.b17_solarKwp ? items.b17_solarKwp : 0;
  const floorArea = Math.max(1, project.totalFloorAreaM2 || 1);
  // Estimasi produksi spesifik PLTS di Indonesia: ~1.350 kWh/kWp/tahun
  const pltsKwhYr = solarKwp * 1350;
  const pltsContributionKwhM2Yr = pltsKwhYr / floorArea;
  const pltsOffsetPct = (pltsContributionKwhM2Yr / baselineIke) * 100;

  let netEnergySavingsPct: number | null = null;
  let bghIke: number | null = null;
  let energyStatus: BghBaselineRowStatus = "BELUM_TERISI";
  let energyDelta = "Isi % penghematan energi BGH-A15";
  let energyIdx: number | null = null;

  if (elecSavingsInput !== null && Number.isFinite(elecSavingsInput)) {
    const ikeAfterEfficiency = Math.max(0, baselineIke * (1 - elecSavingsInput / 100));
    bghIke = round1(Math.max(0, ikeAfterEfficiency - pltsContributionKwhM2Yr));
    netEnergySavingsPct = round1(((baselineIke - bghIke) / baselineIke) * 100);
    energyIdx = round1(Math.max(0, (bghIke / baselineIke) * 100));
    const actualPltsSharePct = Math.max(0, netEnergySavingsPct - elecSavingsInput);
    if (netEnergySavingsPct >= 10) {
      energyStatus = "LEBIH_HEMAT";
      energyDelta = `Hemat ${formatNum(netEnergySavingsPct, 1)}%${
        pltsContributionKwhM2Yr > 0
          ? ` (Efisiensi A15: ${formatNum(elecSavingsInput, 1)}% + PLTS: ${formatNum(actualPltsSharePct, 1)}%)`
          : ""
      } · Bonus A15: ${Math.min(5, Math.floor(elecSavingsInput / 2))}/5 poin`;
    } else if (netEnergySavingsPct > 0) {
      energyStatus = "SESUAI_BASELINE";
      energyDelta = `Hemat ${formatNum(netEnergySavingsPct, 1)}% (target optimal BGH ≥ 10%)`;
    } else {
      energyStatus = "BOROS";
      energyDelta = "Belum ada penghematan terhadap baseline";
    }
  } else if (pltsContributionKwhM2Yr > 0) {
    bghIke = round1(Math.max(0, baselineIke - pltsContributionKwhM2Yr));
    netEnergySavingsPct = round1(((baselineIke - bghIke) / baselineIke) * 100);
    energyIdx = round1(Math.max(0, (bghIke / baselineIke) * 100));
    energyStatus = "LEBIH_HEMAT";
    energyDelta = `Kontribusi PLTS ${formatNum(solarKwp, 1)} kWp (${formatNum(pltsOffsetPct, 1)}% baseline IKE)`;
  }

  rows.push({
    id: "energy_ike",
    parameter: "Konsumsi Energi Listrik (IKE)",
    shortName: "Energi Listrik",
    category: "Energi & EBT",
    standardRef: "SNI 6196/6390 & BGH-A15/B17",
    baselineValueNum: 100,
    bghValueNum: energyIdx,
    unit: "%",
    baselineLabel: `100% (~${formatInt(baselineIke)} kWh/m²/thn)`,
    bghLabel:
      energyIdx !== null && bghIke !== null
        ? `${formatNum(energyIdx, 1)}% (~${formatNum(bghIke, 1)} kWh/m²/thn)`
        : "-",
    deltaLabel: energyDelta,
    baselineIndexPct: 100,
    bghIndexPct: energyIdx,
    higherIsBetter: false,
    status: energyStatus,
    note:
      solarKwp > 0
        ? `Termasuk estimasi PLTS ${formatNum(solarKwp, 1)} kWp (~1.350 kWh/kWp/thn = ${formatNum(pltsContributionKwhM2Yr, 1)} kWh/m²/thn di area ${formatInt(floorArea)} m²).`
        : "Setiap penghematan listrik 2% terhadap baseline menghasilkan 1 poin bonus BGH (maks. 5 poin).",
  });

  // 7. Konservasi Air Primer (Neraca Air) & Water Fixture
  const waterSav = snapshot?.waterSavingsPct;
  const waterDem = snapshot?.waterDemandM3Day;
  const waterPrim = snapshot?.waterPrimaryM3Day;
  let waterStatus: BghBaselineRowStatus = "BELUM_TERISI";
  let waterDelta = "Aktifkan Neraca Air (L-18) untuk angka presisi";
  let waterIdx: number | null = null;

  if (waterSav !== undefined && Number.isFinite(waterSav)) {
    waterIdx = round1(Math.max(0, 100 - waterSav));
    if (waterSav >= 20) {
      waterStatus = "LEBIH_HEMAT";
      waterDelta = `Hemat ${formatNum(waterSav, 1)}% pasokan air primer (Target BGH ≥ 20%)`;
    } else if (waterSav > 0) {
      waterStatus = "SESUAI_BASELINE";
      waterDelta = `Hemat ${formatNum(waterSav, 1)}% (tingkatkan daur ulang ke ≥ 20%)`;
    } else {
      waterStatus = "BOROS";
      waterDelta = "0% daur ulang air / pemanenan air hujan";
    }
  } else {
    // Fallback perkiraan status dari item BGH-C19/C20/C21/C23 jika Neraca Air belum dibuka
    const activeSources = [
      items.c19_rainwaterHarvestChecked,
      items.c20_greyWaterChecked,
      items.c21_blackWaterChecked,
    ].filter(Boolean).length;
    if (activeSources > 0) {
      const estSav = activeSources * 12;
      waterIdx = 100 - estSav;
      waterStatus = estSav >= 20 ? "LEBIH_HEMAT" : "SESUAI_BASELINE";
      waterDelta = `${activeSources} sumber air alternatif aktif (estimasi ~${estSav}% hemat)`;
    }
  }

  rows.push({
    id: "water_balance",
    parameter: "Kebutuhan Air Primer (PDAM)",
    shortName: "Air Primer",
    category: "Konservasi Air",
    standardRef: "SNI 8153:2015 & BGH-C19..C23",
    baselineValueNum: waterDem ?? 100,
    bghValueNum: waterPrim ?? waterIdx,
    unit: waterDem !== undefined ? "m³/hari" : "%",
    baselineLabel: waterDem !== undefined ? `${formatNum(waterDem, 2)} m³/hr (100% PDAM)` : "100% Air Primer",
    bghLabel:
      waterPrim !== undefined
        ? `${formatNum(waterPrim, 2)} m³/hr (${formatNum(waterIdx ?? 100, 1)}%)`
        : waterIdx !== null
          ? `${waterIdx}% (Estimasi BGH)`
          : "-",
    deltaLabel: waterDelta,
    baselineIndexPct: 100,
    bghIndexPct: waterIdx,
    higherIsBetter: false,
    status: waterStatus,
    note: "Pemanenan air hujan + daur ulang grey/black water memangkas ketergantungan air bersih primer.",
  });

  // 8. Water Fixture Hemat Air (BGH-C24) & Kepatuhan BGH Keseluruhan
  const totFix = items.c24_totalFixtures;
  const effFix = items.c24_efficientFixtures;
  let fixPct: number | null = null;
  let fixStatus: BghBaselineRowStatus = "BELUM_TERISI";
  let fixDelta = "Isi jumlah fixture pada BGH-C24";
  let fixIdx: number | null = null;
  if (totFix !== null && effFix !== null && totFix > 0) {
    fixPct = round1((effFix / totFix) * 100);
    // Indeks pemakaian air saniter estimasi: fixture hemat menghemat ~30% per unit
    fixIdx = round1(100 - Math.min(35, fixPct * 0.3));
    if (fixPct >= 25) {
      fixStatus = "LEBIH_HEMAT";
      fixDelta = `${formatNum(fixPct, 1)}% hemat air (+${formatNum(fixPct - 25, 1)}% di atas syarat min. 25%)`;
    } else {
      fixStatus = "BOROS";
      fixDelta = `${formatNum(fixPct, 1)}% (kurang ${formatNum(25 - fixPct, 1)}% dari syarat min. 25%)`;
    }
  }
  rows.push({
    id: "water_fixture",
    parameter: "Rasio Saniter Hemat Air",
    shortName: "Saniter Hemat",
    category: "Konservasi Air",
    standardRef: "Permen PUPR 21/2021 (BGH-C24)",
    baselineValueNum: 25,
    bghValueNum: fixPct,
    unit: "%",
    baselineLabel: "Min. 25,0% unit hemat air",
    bghLabel: fixPct !== null ? `${formatNum(fixPct, 1)}% (${effFix}/${totFix} unit)` : "-",
    deltaLabel: fixDelta,
    baselineIndexPct: 100,
    bghIndexPct: fixIdx,
    higherIsBetter: true,
    status: fixStatus,
    note: "Penggunaan keran aerator, dual-flush toilet, dan urinal hemat air minimal 25% total fixture.",
  });

  // 9. Kepatuhan Wajib BGH MEP vs Ambang 80%
  const complianceGap = round1(assessment.mandatoryCompliancePct - 80);
  const compStatus: BghBaselineRowStatus =
    assessment.mandatoryCompliancePct >= 90
      ? "LEBIH_HEMAT"
      : assessment.mandatoryCompliancePct >= 80
        ? "SESUAI_BASELINE"
        : "BOROS";
  rows.push({
    id: "bgh_score",
    parameter: "Skor Kepatuhan Wajib BGH",
    shortName: "Skor BGH",
    category: "Audit BGH",
    standardRef: "Permen PUPR No. 21/2021",
    baselineValueNum: 80,
    bghValueNum: assessment.mandatoryCompliancePct,
    unit: "%",
    baselineLabel: "Min. 80,0% kriteria wajib",
    bghLabel: `${formatNum(assessment.mandatoryCompliancePct, 1)}% (+${assessment.totalBonusPoints}/7 poin)`,
    deltaLabel:
      complianceGap >= 0
        ? `+${formatNum(complianceGap, 1)}% di atas ambang minimal 80%`
        : `${formatNum(complianceGap, 1)}% di bawah ambang minimal 80%`,
    baselineIndexPct: 100,
    bghIndexPct: round1((assessment.mandatoryCompliancePct / 80) * 100),
    higherIsBetter: true,
    status: compStatus,
    note: `${assessment.mandatoryPassed} dari ${assessment.mandatoryTotal} kriteria wajib terpenuhi; bonus ${assessment.totalBonusPoints} poin.`,
  });

  // Data grafik (fokus metrik konsumsi/beban relatif Baseline = 100%, lebih kecil = lebih hemat)
  const chartMetricIds = new Set(["ottv", "wwr", "lighting_lpd", "ac_temp", "ac_cop", "energy_ike", "water_balance"]);
  const chartData: BghBaselineChartDatum[] = rows
    .filter((r) => chartMetricIds.has(r.id) && r.bghIndexPct !== null)
    .map((r) => ({
      name: r.shortName,
      Baseline: r.baselineIndexPct,
      "Desain BGH": r.bghIndexPct ?? r.baselineIndexPct,
      unit: r.unit,
      baselineDisplay: r.baselineLabel,
      bghDisplay: r.bghLabel,
    }));

  const evaluatedRows = rows.filter((r) => r.status !== "BELUM_TERISI");
  const betterCount = evaluatedRows.filter((r) => r.status === "LEBIH_HEMAT").length;
  const compliantOrBetterCount = evaluatedRows.filter(
    (r) => r.status === "LEBIH_HEMAT" || r.status === "SESUAI_BASELINE"
  ).length;

  const overallVerdict: "UNGGUL_BGH" | "MEMENUHI_BASELINE" | "PERLU_PENINGKATAN" =
    assessment.eligibilityStatus === "MEMENUHI" && betterCount >= Math.ceil(evaluatedRows.length * 0.6)
      ? "UNGGUL_BGH"
      : assessment.eligibilityStatus === "MEMENUHI"
        ? "MEMENUHI_BASELINE"
        : "PERLU_PENINGKATAN";

  const overallVerdictLabel =
    overallVerdict === "UNGGUL_BGH"
      ? "UNGGUL — Desain BGH Melampaui Baseline SNI"
      : overallVerdict === "MEMENUHI_BASELINE"
        ? "MEMENUHI — Sesuai Baseline SNI & BGH"
        : "PERLU PENINGKATAN — Ada Parameter di Bawah Baseline";

  return {
    rows,
    chartData,
    summary: {
      betterThanBaselineCount: betterCount,
      compliantOrBetterCount,
      evaluatedCount: evaluatedRows.length,
      energySavingsPct: netEnergySavingsPct,
      baselineIkeKwhM2Yr: baselineIke,
      bghIkeKwhM2Yr: bghIke,
      pltsContributionKwhM2Yr: round1(pltsContributionKwhM2Yr),
      waterSavingsPct: waterSav !== undefined ? round1(waterSav) : null,
      complianceGapPct: complianceGap,
      overallVerdict,
      overallVerdictLabel,
    },
  };
}

