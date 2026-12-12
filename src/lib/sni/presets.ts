import type { BuildingTypologyId, FireHazardClass } from "./types";

export interface CityRainfallPreset {
  id: string;
  name: string;
  province: string;
  defaultIntensityMmHr: number;
  outdoorDesignTempC: number;
  latitude: number;
  longitude: number;
  timezone: string;
}

export const INDONESIAN_CITIES: CityRainfallPreset[] = [
  { id: "jakarta", name: "DKI Jakarta", province: "DKI Jakarta", defaultIntensityMmHr: 140, outdoorDesignTempC: 34, latitude: -6.2088, longitude: 106.8456, timezone: "Asia/Jakarta" },
  { id: "surabaya", name: "Surabaya", province: "Jawa Timur", defaultIntensityMmHr: 130, outdoorDesignTempC: 34.5, latitude: -7.2575, longitude: 112.7521, timezone: "Asia/Jakarta" },
  { id: "bandung", name: "Bandung", province: "Jawa Barat", defaultIntensityMmHr: 120, outdoorDesignTempC: 29.5, latitude: -6.9175, longitude: 107.6191, timezone: "Asia/Jakarta" },
  { id: "medan", name: "Medan", province: "Sumatera Utara", defaultIntensityMmHr: 145, outdoorDesignTempC: 33.5, latitude: 3.5952, longitude: 98.6722, timezone: "Asia/Jakarta" },
  { id: "makassar", name: "Makassar", province: "Sulawesi Selatan", defaultIntensityMmHr: 135, outdoorDesignTempC: 33.5, latitude: -5.1477, longitude: 119.4327, timezone: "Asia/Makassar" },
  { id: "semarang", name: "Semarang", province: "Jawa Tengah", defaultIntensityMmHr: 130, outdoorDesignTempC: 34, latitude: -6.9932, longitude: 110.4203, timezone: "Asia/Jakarta" },
  { id: "yogyakarta", name: "Yogyakarta", province: "DI Yogyakarta", defaultIntensityMmHr: 125, outdoorDesignTempC: 33, latitude: -7.7956, longitude: 110.3695, timezone: "Asia/Jakarta" },
  { id: "denpasar", name: "Denpasar", province: "Bali", defaultIntensityMmHr: 120, outdoorDesignTempC: 33, latitude: -8.6705, longitude: 115.2126, timezone: "Asia/Makassar" },
  { id: "balikpapan", name: "Balikpapan", province: "Kalimantan Timur", defaultIntensityMmHr: 150, outdoorDesignTempC: 33, latitude: -1.2379, longitude: 116.8529, timezone: "Asia/Makassar" },
  { id: "palembang", name: "Palembang", province: "Sumatera Selatan", defaultIntensityMmHr: 140, outdoorDesignTempC: 33.5, latitude: -2.9761, longitude: 104.7754, timezone: "Asia/Jakarta" },
  { id: "gorontalo", name: "Gorontalo", province: "Gorontalo", defaultIntensityMmHr: 120, outdoorDesignTempC: 33.5, latitude: 0.5435, longitude: 123.0568, timezone: "Asia/Makassar" },
];

export interface BuildingTypologyPreset {
  id: BuildingTypologyId;
  label: string;
  shortLabel: string;
  description: string;
  defaultAreaPerFloorM2: number;
  defaultFloorCount: number;
  defaultRoofAreaM2: number;
  // Lighting (SNI 6197:2020)
  defaultRoomFunctionId: string;
  defaultTargetLux: number;
  defaultMaxLpd: number;
  // Water (SNI 03-7065-2005 / SNI 8153:2015)
  waterDemandLPerCapita: number;
  waterUnitLabel: string;
  occupantDensityM2PerPerson: number;
  operatingHoursPerDay: number;
  c1PeakHour: number;
  c2PeakMinute: number;
  // Electrical (PUIL 2020)
  socketLoadWPerM2: number;
  essentialLoadPercent: number;
  // HVAC (SNI 6390:2020)
  indoorDesignTempC: number;
  freshAirCfmPerPerson: number;
  // Fire (SNI 03-1745-2000 & SNI 03-3989-2000)
  fireHazardClass: FireHazardClass;
}

export const BUILDING_TYPOLOGIES: Record<BuildingTypologyId, BuildingTypologyPreset> = {
  office: {
    id: "office",
    label: "Perkantoran (Office Building)",
    shortLabel: "Perkantoran",
    description: "Gedung perkantoran komersial / pemerintahan bertingkat",
    defaultAreaPerFloorM2: 800,
    defaultFloorCount: 5,
    defaultRoofAreaM2: 900,
    defaultRoomFunctionId: "ruang_kerja",
    defaultTargetLux: 350,
    defaultMaxLpd: 11,
    waterDemandLPerCapita: 50,
    waterUnitLabel: "L/pegawai/hari",
    occupantDensityM2PerPerson: 10,
    operatingHoursPerDay: 9,
    c1PeakHour: 1.75,
    c2PeakMinute: 3.5,
    socketLoadWPerM2: 18,
    essentialLoadPercent: 30,
    indoorDesignTempC: 24,
    freshAirCfmPerPerson: 20,
    fireHazardClass: "RINGAN",
  },
  hospital: {
    id: "hospital",
    label: "Rumah Sakit / Fasilitas Kesehatan",
    shortLabel: "Rumah Sakit",
    description: "Fasilitas pelayanan kesehatan, rawat inap, dan ruang tindakan",
    defaultAreaPerFloorM2: 1200,
    defaultFloorCount: 4,
    defaultRoofAreaM2: 1350,
    defaultRoomFunctionId: "rawat_inap",
    defaultTargetLux: 300,
    defaultMaxLpd: 13,
    waterDemandLPerCapita: 500,
    waterUnitLabel: "L/tempat tidur/hari",
    occupantDensityM2PerPerson: 16,
    operatingHoursPerDay: 24,
    c1PeakHour: 1.6,
    c2PeakMinute: 3.2,
    socketLoadWPerM2: 28,
    essentialLoadPercent: 75,
    indoorDesignTempC: 21,
    freshAirCfmPerPerson: 35,
    fireHazardClass: "RINGAN",
  },
  school: {
    id: "school",
    label: "Sekolah / Kampus (Educational)",
    shortLabel: "Sekolah/Kampus",
    description: "Gedung pendidikan, ruang kuliah, dan laboratorium",
    defaultAreaPerFloorM2: 900,
    defaultFloorCount: 3,
    defaultRoofAreaM2: 1000,
    defaultRoomFunctionId: "ruang_kelas",
    defaultTargetLux: 350,
    defaultMaxLpd: 11,
    waterDemandLPerCapita: 40,
    waterUnitLabel: "L/siswa/hari",
    occupantDensityM2PerPerson: 3,
    operatingHoursPerDay: 8,
    c1PeakHour: 1.85,
    c2PeakMinute: 3.5,
    socketLoadWPerM2: 12,
    essentialLoadPercent: 25,
    indoorDesignTempC: 25,
    freshAirCfmPerPerson: 15,
    fireHazardClass: "RINGAN",
  },
  hotel: {
    id: "hotel",
    label: "Hotel / Apartemen (Residential High-Rise)",
    shortLabel: "Hotel/Apartemen",
    description: "Hunian bertingkat tinggi, kamar tamu, dan fasilitas publik",
    defaultAreaPerFloorM2: 1000,
    defaultFloorCount: 8,
    defaultRoofAreaM2: 1100,
    defaultRoomFunctionId: "kamar_hotel",
    defaultTargetLux: 200,
    defaultMaxLpd: 10,
    waterDemandLPerCapita: 250,
    waterUnitLabel: "L/penghuni/hari",
    occupantDensityM2PerPerson: 18,
    operatingHoursPerDay: 24,
    c1PeakHour: 2.0,
    c2PeakMinute: 4.0,
    socketLoadWPerM2: 16,
    essentialLoadPercent: 40,
    indoorDesignTempC: 24,
    freshAirCfmPerPerson: 20,
    fireHazardClass: "RINGAN",
  },
  mall: {
    id: "mall",
    label: "Mall / Pusat Perbelanjaan (Commercial)",
    shortLabel: "Mall/Komersial",
    description: "Area ritel, atrium, food court, dan area komersial padat",
    defaultAreaPerFloorM2: 2400,
    defaultFloorCount: 4,
    defaultRoofAreaM2: 2600,
    defaultRoomFunctionId: "area_retail",
    defaultTargetLux: 500,
    defaultMaxLpd: 15,
    waterDemandLPerCapita: 35,
    waterUnitLabel: "L/pengunjung/hari",
    occupantDensityM2PerPerson: 6,
    operatingHoursPerDay: 12,
    c1PeakHour: 1.75,
    c2PeakMinute: 3.5,
    socketLoadWPerM2: 22,
    essentialLoadPercent: 35,
    indoorDesignTempC: 24,
    freshAirCfmPerPerson: 15,
    fireHazardClass: "SEDANG",
  },
  residential: {
    id: "residential",
    label: "Rumah Tinggal (Residential House)",
    shortLabel: "Rumah Tinggal",
    description: "Hunian rumah tinggal / vila pribadi 1–3 lantai beserta ruang keluarga & servis",
    defaultAreaPerFloorM2: 120,
    defaultFloorCount: 2,
    defaultRoofAreaM2: 140,
    defaultRoomFunctionId: "ruang_tamu_keluarga",
    defaultTargetLux: 150,
    defaultMaxLpd: 8,
    waterDemandLPerCapita: 120,
    waterUnitLabel: "L/penghuni/hari",
    occupantDensityM2PerPerson: 30,
    operatingHoursPerDay: 16,
    c1PeakHour: 2.0,
    c2PeakMinute: 4.0,
    socketLoadWPerM2: 12,
    essentialLoadPercent: 20,
    indoorDesignTempC: 25,
    freshAirCfmPerPerson: 15,
    fireHazardClass: "RINGAN",
  },
};

export interface RoomLightingPreset {
  id: string;
  label: string;
  targetLux: number;
  maxLpd: number;
  note: string;
}

export const ROOM_LIGHTING_PRESETS: RoomLightingPreset[] = [
  { id: "ruang_kerja", label: "Ruang Kerja Kantor", targetLux: 350, maxLpd: 11, note: "SNI 6197:2020 (350 Lux, maks 11 W/m²)" },
  { id: "ruang_rapat", label: "Ruang Rapat / Konferensi", targetLux: 300, maxLpd: 11, note: "SNI 6197:2020 (300 Lux, maks 11 W/m²)" },
  { id: "ruang_server", label: "Ruang Server / NOC / IT", targetLux: 300, maxLpd: 11, note: "SNI 6197:2020 (300 Lux, maks 11 W/m²)" },
  { id: "ruang_kelas", label: "Ruang Kelas / Kuliah", targetLux: 350, maxLpd: 11, note: "SNI 6197:2020 (350 Lux, maks 11 W/m²)" },
  { id: "ruang_operasi", label: "Ruang Operasi / Tindakan RS", targetLux: 1000, maxLpd: 20, note: "SNI 6197:2020 (Umum 300-1000 Lux)" },
  { id: "rawat_inap", label: "Ruang Rawat Inap RS", targetLux: 250, maxLpd: 13, note: "SNI 6197:2020 (250 Lux, maks 13 W/m²)" },
  { id: "kamar_hotel", label: "Kamar Hotel / Unit Hunian", targetLux: 200, maxLpd: 10, note: "SNI 6197:2020 (150-250 Lux, maks 10 W/m²)" },
  { id: "ruang_tamu_keluarga", label: "Ruang Tamu / Keluarga (Rumah)", targetLux: 150, maxLpd: 8, note: "SNI 6197:2020 (Rumah Tinggal 120-150 Lux)" },
  { id: "kamar_tidur_rumah", label: "Kamar Tidur (Rumah Tinggal)", targetLux: 150, maxLpd: 8, note: "SNI 6197:2020 (Rumah Tinggal 120-250 Lux)" },
  { id: "dapur_rumah", label: "Dapur / Ruang Makan (Rumah)", targetLux: 250, maxLpd: 10, note: "SNI 6197:2020 (Dapur 250 Lux)" },
  { id: "garasi_carport", label: "Garasi / Carport / Teras", targetLux: 60, maxLpd: 4, note: "SNI 6197:2020 (Garasi / Teras 60 Lux)" },
  { id: "area_retail", label: "Area Retail / Toko Mall", targetLux: 500, maxLpd: 15, note: "SNI 6197:2020 (500 Lux, maks 15 W/m²)" },
  { id: "lobby", label: "Lobby / Resepsionis / Tunggu", targetLux: 250, maxLpd: 12, note: "SNI 6197:2020 (200-300 Lux, maks 12 W/m²)" },
  { id: "multifungsi", label: "Ruang Multifungsi / Serbaguna", targetLux: 250, maxLpd: 12, note: "SNI 6197:2020 (250 Lux, maks 12 W/m²)" },
  { id: "ruang_panel", label: "Ruang Panel / Utilitas M&E", targetLux: 200, maxLpd: 8, note: "SNI 6197:2020 (200 Lux, maks 8 W/m²)" },
  { id: "toilet", label: "Toilet / Lavatory / KM", targetLux: 150, maxLpd: 7, note: "SNI 6197:2020 (150 Lux, maks 7 W/m²)" },
  { id: "koridor", label: "Koridor / Selasar / Sirkulasi", targetLux: 100, maxLpd: 5, note: "SNI 6197:2020 (100 Lux, maks 5 W/m²)" },
  { id: "gudang", label: "Gudang / Arsip / Penyimpanan", targetLux: 100, maxLpd: 6, note: "SNI 6197:2020 (100 Lux, maks 6 W/m²)" },
  { id: "taman_luar", label: "Taman / Area Terbuka", targetLux: 20, maxLpd: 2, note: "SNI 6197:2020 (Pencahayaan Lanskap 20 Lux)" },
];

export interface LampSpecPreset {
  id: string;
  label: string;
  watt: number;
  lumens: number;
  defaultCu: number;
  defaultLlf: number;
}

export const LAMP_SPECS: LampSpecPreset[] = [
  { id: "led_panel_36", label: "LED Panel 60x60 36W (4.200 lm)", watt: 36, lumens: 4200, defaultCu: 0.62, defaultLlf: 0.8 },
  { id: "led_panel_40", label: "LED Panel 60x60 40W (4.800 lm)", watt: 40, lumens: 4800, defaultCu: 0.62, defaultLlf: 0.8 },
  { id: "led_panel_24", label: "LED Panel / Troffer 24W (2.750 lm)", watt: 24, lumens: 2750, defaultCu: 0.6, defaultLlf: 0.8 },
  { id: "led_downlight_18", label: "LED Downlight 18W (2.050 lm)", watt: 18, lumens: 2050, defaultCu: 0.58, defaultLlf: 0.8 },
  { id: "led_downlight_12", label: "LED Downlight 12W (1.380 lm)", watt: 12, lumens: 1380, defaultCu: 0.58, defaultLlf: 0.8 },
  { id: "led_downlight_9", label: "LED Downlight 9W (1.050 lm)", watt: 9, lumens: 1050, defaultCu: 0.56, defaultLlf: 0.8 },
  { id: "led_downlight_7", label: "LED Downlight 7W (800 lm)", watt: 7, lumens: 800, defaultCu: 0.54, defaultLlf: 0.8 },
  { id: "led_downlight_5", label: "LED Downlight 5W (580 lm)", watt: 5, lumens: 580, defaultCu: 0.52, defaultLlf: 0.8 },
  { id: "led_t8_18", label: "LED Tube T8 2x18W (3.900 lm)", watt: 36, lumens: 3900, defaultCu: 0.6, defaultLlf: 0.78 },
  { id: "led_cleanroom_45", label: "LED Cleanroom IP65 45W (5.400 lm)", watt: 45, lumens: 5400, defaultCu: 0.62, defaultLlf: 0.82 },
  { id: "led_highbay_100", label: "LED Highbay 100W (13.000 lm)", watt: 100, lumens: 13000, defaultCu: 0.65, defaultLlf: 0.75 },
];

export const PIPE_MATERIALS: Record<
  "PVC" | "PPR" | "GIP" | "HDPE",
  { label: string; hazenWilliamsC: number }
> = {
  PVC: { label: "PVC AW / Class VP", hazenWilliamsC: 150 },
  PPR: { label: "PPR PN-10 / PN-20", hazenWilliamsC: 150 },
  HDPE: { label: "HDPE PE-100", hazenWilliamsC: 140 },
  GIP: { label: "GIP / Galvanized Iron Pipe", hazenWilliamsC: 120 },
};

export const STANDARD_BREAKER_RATINGS_A = [
  6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 320, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3200,
];

// Tabel KHA Kabel Konduktor Tembaga NYM/NYY di Udara (PUIL 2020)
export const CABLE_AMPACITY_TABLE: {
  sizeMm2: number;
  ampacityAirA: number;
  label: string;
}[] = [
  { sizeMm2: 2.5, ampacityAirA: 24, label: "2.5 mm²" },
  { sizeMm2: 4, ampacityAirA: 32, label: "4 mm²" },
  { sizeMm2: 6, ampacityAirA: 41, label: "6 mm²" },
  { sizeMm2: 10, ampacityAirA: 57, label: "10 mm²" },
  { sizeMm2: 16, ampacityAirA: 76, label: "16 mm²" },
  { sizeMm2: 25, ampacityAirA: 101, label: "25 mm²" },
  { sizeMm2: 35, ampacityAirA: 125, label: "35 mm²" },
  { sizeMm2: 50, ampacityAirA: 151, label: "50 mm²" },
  { sizeMm2: 70, ampacityAirA: 192, label: "70 mm²" },
  { sizeMm2: 95, ampacityAirA: 232, label: "95 mm²" },
  { sizeMm2: 120, ampacityAirA: 269, label: "120 mm²" },
  { sizeMm2: 150, ampacityAirA: 309, label: "150 mm²" },
  { sizeMm2: 185, ampacityAirA: 353, label: "185 mm²" },
  { sizeMm2: 240, ampacityAirA: 415, label: "240 mm²" },
  { sizeMm2: 300, ampacityAirA: 477, label: "300 mm²" },
];

export const STANDARD_TRAFO_KVA = [
  100, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500,
];

export const STANDARD_GENSET_KVA = [
  20, 30, 45, 60, 80, 100, 125, 150, 200, 250, 300, 350, 400, 500, 630, 750, 800, 1000, 1250, 1500,
];

export const STANDARD_MOTOR_KW = [
  0.37, 0.55, 0.75, 1.1, 1.5, 2.2, 3.0, 4.0, 5.5, 7.5, 11, 15, 18.5, 22, 30, 37, 45, 55, 75,
];

export const STANDARD_PIPE_DIAMETERS_MM = [25, 32, 40, 50, 65, 80, 100, 125, 150, 200];

// Kapasitas Pipa Tegak (Downspout) & Horizontal Air Hujan (SNI 8153:2015 Tabel)
export const RAIN_DOWNSPOUT_CAPACITY: { dnMm: number; maxFlowLps: number }[] = [
  { dnMm: 50, maxFlowLps: 1.5 },
  { dnMm: 75, maxFlowLps: 4.5 },
  { dnMm: 100, maxFlowLps: 9.8 },
  { dnMm: 125, maxFlowLps: 18.2 },
  { dnMm: 150, maxFlowLps: 30.2 },
  { dnMm: 200, maxFlowLps: 65.0 },
];

export const RAIN_HORIZONTAL_CAPACITY: {
  dnMm: number;
  slope1PctLps: number;
  slope2PctLps: number;
}[] = [
  { dnMm: 75, slope1PctLps: 2.1, slope2PctLps: 3.0 },
  { dnMm: 100, slope1PctLps: 4.6, slope2PctLps: 6.5 },
  { dnMm: 125, slope1PctLps: 8.3, slope2PctLps: 11.7 },
  { dnMm: 150, slope1PctLps: 13.5, slope2PctLps: 19.1 },
  { dnMm: 200, slope1PctLps: 29.0, slope2PctLps: 41.0 },
  { dnMm: 250, slope1PctLps: 52.5, slope2PctLps: 74.2 },
];

export const RUNOFF_COEFFICIENTS: { id: string; label: string; c: number }[] = [
  { id: "concrete_metal", label: "Atap Dak Beton / Metal (C = 0.95)", c: 0.95 },
  { id: "tile_roof", label: "Atap Genteng Keramik / Tanah (C = 0.85)", c: 0.85 },
  { id: "asphalt_paving", label: "Perkerasan Aspal / Paving (C = 0.75)", c: 0.75 },
  { id: "garden_soil", label: "Taman / Ruang Terbuka Hijau (C = 0.30)", c: 0.3 },
];

export const SOIL_INFILTRATION_PRESETS: Record<
  "SAND" | "SANDY_LOAM" | "CLAY_LOAM",
  { label: string; percolationLPerM2Day: number; permeabilityMPerHr: number }
> = {
  SAND: { label: "Tanah Pasir / Kerikil (Daya Serap Tinggi)", percolationLPerM2Day: 60, permeabilityMPerHr: 0.15 },
  SANDY_LOAM: { label: "Lempung Berpasir (Daya Serap Sedang)", percolationLPerM2Day: 35, permeabilityMPerHr: 0.06 },
  CLAY_LOAM: { label: "Tanah Lempung / Liat (Daya Serap Rendah)", percolationLPerM2Day: 18, permeabilityMPerHr: 0.02 },
};

// Kapasitas Standar Kabin Lift Penumpang (SNI 03-6573-2001, @ 68 kg/orang)
export const ELEVATOR_CAR_CAPACITIES: {
  kg: number;
  nominalPersons: number;
  label: string;
}[] = [
  { kg: 450, nominalPersons: 6, label: "450 kg (±6 Orang — Home/Low-Rise)" },
  { kg: 630, nominalPersons: 8, label: "630 kg (±8 Orang — Kompak)" },
  { kg: 800, nominalPersons: 10, label: "800 kg (±10–11 Orang — Standar)" },
  { kg: 1000, nominalPersons: 13, label: "1.000 kg (±13–14 Orang — Perkantoran/Hotel)" },
  { kg: 1150, nominalPersons: 16, label: "1.150 kg (±16–17 Orang — Komersial/RS)" },
  { kg: 1350, nominalPersons: 18, label: "1.350 kg (±18–20 Orang — High-Traffic)" },
  { kg: 1600, nominalPersons: 21, label: "1.600 kg (±21–24 Orang — Bed/Service/Mall)" },
];

export const ELEVATOR_SPEED_OPTIONS: { mps: number; label: string }[] = [
  { mps: 0.75, label: "0.75 m/det (45 mpm — Rumah/2–4 Lt)" },
  { mps: 1.0, label: "1.00 m/det (60 mpm — Low-Rise ≤ 6 Lt)" },
  { mps: 1.5, label: "1.50 m/det (90 mpm — Mid-Rise 5–10 Lt)" },
  { mps: 1.75, label: "1.75 m/det (105 mpm — Mid-Rise 8–14 Lt)" },
  { mps: 2.0, label: "2.00 m/det (120 mpm — High-Rise 10–20 Lt)" },
  { mps: 2.5, label: "2.50 m/det (150 mpm — Tower > 15 Lt)" },
];

// Parameter Standar HC5 & Waktu Tunggu per Tipologi (SNI 03-6573-2001)
export const ELEVATOR_SNI_DEFAULTS_BY_TYPOLOGY: Record<
  BuildingTypologyId,
  {
    hc5TargetPercent: number;
    maxWaitingTimeSec: number;
    defaultCarCapacityKg: number;
    defaultSpeedMps: number;
  }
> = {
  office: { hc5TargetPercent: 12, maxWaitingTimeSec: 35, defaultCarCapacityKg: 1000, defaultSpeedMps: 1.5 },
  hospital: { hc5TargetPercent: 10, maxWaitingTimeSec: 45, defaultCarCapacityKg: 1600, defaultSpeedMps: 1.0 },
  school: { hc5TargetPercent: 14, maxWaitingTimeSec: 40, defaultCarCapacityKg: 1000, defaultSpeedMps: 1.0 },
  hotel: { hc5TargetPercent: 8, maxWaitingTimeSec: 60, defaultCarCapacityKg: 1000, defaultSpeedMps: 1.75 },
  mall: { hc5TargetPercent: 12, maxWaitingTimeSec: 40, defaultCarCapacityKg: 1350, defaultSpeedMps: 1.5 },
  residential: { hc5TargetPercent: 6, maxWaitingTimeSec: 60, defaultCarCapacityKg: 450, defaultSpeedMps: 0.75 },
};

// ==========================================
// OTTV SELUBUNG BANGUNAN (SNI 6389:2020)
// ==========================================
export const OTTV_MAX_LIMIT_WM2 = 35;

export const OTTV_SOLAR_FACTORS: Record<
  "U" | "TL" | "T" | "TG" | "S" | "BD" | "B" | "BL",
  { label: string; sfWm2: number }
> = {
  U: { label: "Utara (U)", sfWm2: 130 },
  TL: { label: "Timur Laut (TL)", sfWm2: 113 },
  T: { label: "Timur (T)", sfWm2: 112 },
  TG: { label: "Tenggara (TG)", sfWm2: 97 },
  S: { label: "Selatan (S)", sfWm2: 97 },
  BD: { label: "Barat Daya (BD)", sfWm2: 176 },
  B: { label: "Barat (B)", sfWm2: 243 },
  BL: { label: "Barat Laut (BL)", sfWm2: 211 },
};

export const OTTV_WALL_PRESETS: {
  id: string;
  label: string;
  uwWm2K: number;
  tdEkK: number;
  weightClassLabel: string;
}[] = [
  {
    id: "brick_150",
    label: "Bata Merah Plester 150 mm (Berat Sedang, Uw 2,76)",
    uwWm2K: 2.76,
    tdEkK: 12,
    weightClassLabel: "126–195 kg/m² → TDek 12 K",
  },
  {
    id: "aac_100",
    label: "Bata Ringan / Hebel 100 mm + Plester (Uw 1,45)",
    uwWm2K: 1.45,
    tdEkK: 15,
    weightClassLabel: "< 125 kg/m² → TDek 15 K",
  },
  {
    id: "precast_150",
    label: "Beton Precast / Dinding Beton 150 mm (Berat, Uw 3,10)",
    uwWm2K: 3.1,
    tdEkK: 10,
    weightClassLabel: "> 195 kg/m² → TDek 10 K",
  },
  {
    id: "insulated_acp",
    label: "Panel ACP + Insulasi Rockwool 50 mm (Uw 0,68)",
    uwWm2K: 0.68,
    tdEkK: 15,
    weightClassLabel: "< 125 kg/m² → TDek 15 K",
  },
];

export const OTTV_ABSORPTANCE_PRESETS: {
  id: string;
  label: string;
  alpha: number;
}[] = [
  { id: "white_light", label: "Cat Putih / Krem Sangat Terang (α = 0,30)", alpha: 0.3 },
  { id: "beige_cream", label: "Cat Krem / Abu Muda (α = 0,45)", alpha: 0.45 },
  { id: "concrete_gray", label: "Beton Ekspos / Abu Sedang (α = 0,61)", alpha: 0.61 },
  { id: "brick_terracotta", label: "Bata Ekspos / Warna Sedang-Gelap (α = 0,72)", alpha: 0.72 },
  { id: "dark_charcoal", label: "Cat Gelap / Hitam / Granit Tua (α = 0,88)", alpha: 0.88 },
];

export const OTTV_GLAZING_PRESETS: {
  id: string;
  label: string;
  ufWm2K: number;
  sc: number;
}[] = [
  { id: "clear_6mm", label: "Kaca Bening / Clear 6 mm (Uf 5,70 | SC 0,95)", ufWm2K: 5.7, sc: 0.95 },
  { id: "tinted_stopsol", label: "Kaca Tinted / Stopsol 8 mm (Uf 5,40 | SC 0,58)", ufWm2K: 5.4, sc: 0.58 },
  { id: "reflective_lowe", label: "Kaca Reflective Low-E Single (Uf 3,80 | SC 0,42)", ufWm2K: 3.8, sc: 0.42 },
  { id: "dgu_lowe", label: "Double Glazing Low-E + Argon (Uf 1,90 | SC 0,32)", ufWm2K: 1.9, sc: 0.32 },
];

export const OTTV_SHADING_OPTIONS: {
  label: string;
  factor: number;
}[] = [
  { label: "Tanpa Peneduh Eksternal (SHF = 1,00)", factor: 1.0 },
  { label: "Overhang / Canopy Ringan 0,6 m (SHF = 0,85)", factor: 0.85 },
  { label: "Sirip Horizontal / Sun Shading 1,0 m (SHF = 0,72)", factor: 0.72 },
  { label: "Louvre / Double Skin Facade (SHF = 0,55)", factor: 0.55 },
];
