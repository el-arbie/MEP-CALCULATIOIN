import type { CityRainfallPreset } from "./presets";
import type { HistoricalClimateData } from "./types";

interface OpenMeteoArchiveResponse {
  daily?: {
    time?: string[];
    precipitation_sum?: (number | null)[];
    temperature_2m_max?: (number | null)[];
  };
  hourly?: {
    precipitation?: (number | null)[];
  };
}

/**
 * Mengonversi hujan harian maksimum R24 (mm/hari) ke intensitas hujan durasi pendek t (jam)
 * menggunakan persamaan standar Mononobe: I = (R24 / 24) * (24 / t)^(2/3).
 */
export function computeMononobeIntensity(r24Mm: number, durationHours: number): number {
  if (!Number.isFinite(r24Mm) || r24Mm <= 0 || durationHours <= 0) return 0;
  return Number(((r24Mm / 24) * Math.pow(24 / durationHours, 2 / 3)).toFixed(1));
}

async function queryArchiveYear(
  city: CityRainfallPreset,
  year: number
): Promise<OpenMeteoArchiveResponse | null> {
  const url =
    `https://archive-api.open-meteo.com/v1/archive` +
    `?latitude=${encodeURIComponent(city.latitude)}` +
    `&longitude=${encodeURIComponent(city.longitude)}` +
    `&start_date=${year}-01-01` +
    `&end_date=${year}-12-31` +
    `&daily=precipitation_sum,temperature_2m_max` +
    `&hourly=precipitation` +
    `&timezone=${encodeURIComponent(city.timezone)}`;

  const res = await fetch(url);
  if (!res.ok) return null;
  const json = (await res.json()) as OpenMeteoArchiveResponse;
  const dailyRain = json.daily?.precipitation_sum ?? [];
  const validDays = dailyRain.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (validDays.length < 300) {
    return null;
  }
  return json;
}

/**
 * Mengambil data historis curah hujan & suhu maksimum 1 tahun penuh sebelumnya
 * dari Open-Meteo Archive API (model satelit/reanalisis ERA5, tanpa API key).
 */
export async function fetchPreviousYearClimateForCity(
  city: CityRainfallPreset
): Promise<HistoricalClimateData> {
  const currentYear = new Date().getFullYear();
  const candidateYears = [currentYear - 1, currentYear - 2, 2025, 2024].filter(
    (y, idx, arr) => y >= 2020 && arr.indexOf(y) === idx
  );

  let chosenYear: number | null = null;
  let payload: OpenMeteoArchiveResponse | null = null;

  for (const yr of candidateYears) {
    try {
      const res = await queryArchiveYear(city, yr);
      if (res) {
        chosenYear = yr;
        payload = res;
        break;
      }
    } catch {
      // Try earlier year if year is not yet complete/available
    }
  }

  if (!payload || !chosenYear || !payload.daily) {
    throw new Error(
      `Gagal mengambil data historis Open-Meteo Archive untuk ${city.name}. Periksa koneksi internet Anda.`
    );
  }

  const dates = payload.daily.time ?? [];
  const dailyPrecip = payload.daily.precipitation_sum ?? [];
  const dailyTempMax = payload.daily.temperature_2m_max ?? [];
  const hourlyPrecip = payload.hourly?.precipitation ?? [];

  let annualRainfallMm = 0;
  let maxDailyRainfallMm = 0;
  let maxDailyDate: string | undefined;
  let daysAnalyzed = 0;

  for (let i = 0; i < dailyPrecip.length; i++) {
    const val = dailyPrecip[i];
    if (typeof val === "number" && Number.isFinite(val)) {
      daysAnalyzed++;
      annualRainfallMm += val;
      if (val > maxDailyRainfallMm) {
        maxDailyRainfallMm = val;
        maxDailyDate = dates[i];
      }
    }
  }

  let maxOutdoorTempC = city.outdoorDesignTempC;
  let maxTempDate: string | undefined;
  let hasTemp = false;
  for (let i = 0; i < dailyTempMax.length; i++) {
    const val = dailyTempMax[i];
    if (typeof val === "number" && Number.isFinite(val)) {
      if (!hasTemp || val > maxOutdoorTempC) {
        hasTemp = true;
        maxOutdoorTempC = val;
        maxTempDate = dates[i];
      }
    }
  }

  let maxHourlyRainfallMmHr = 0;
  for (let i = 0; i < hourlyPrecip.length; i++) {
    const val = hourlyPrecip[i];
    if (typeof val === "number" && Number.isFinite(val) && val > maxHourlyRainfallMmHr) {
      maxHourlyRainfallMmHr = val;
    }
  }

  const mononobe5MinMmHr = computeMononobeIntensity(maxDailyRainfallMm, 5 / 60);
  const mononobe15MinMmHr = computeMononobeIntensity(maxDailyRainfallMm, 15 / 60);
  const mononobe60MinMmHr = computeMononobeIntensity(maxDailyRainfallMm, 1);

  return {
    source: "Open-Meteo Historical Archive (ERA5 Reanalysis)",
    cityId: city.id,
    cityName: city.name,
    year: chosenYear,
    latitude: city.latitude,
    longitude: city.longitude,
    daysAnalyzed,
    annualRainfallMm: Number(annualRainfallMm.toFixed(1)),
    maxDailyRainfallMm: Number(maxDailyRainfallMm.toFixed(1)),
    maxDailyDate,
    maxHourlyRainfallMmHr: Number(maxHourlyRainfallMmHr.toFixed(1)),
    mononobe5MinMmHr,
    mononobe15MinMmHr,
    mononobe60MinMmHr,
    maxOutdoorTempC: Number(maxOutdoorTempC.toFixed(1)),
    maxTempDate,
    fetchedAtIso: new Date().toISOString(),
  };
}
