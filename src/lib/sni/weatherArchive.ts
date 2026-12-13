import type { CityRainfallPreset } from "./presets";
import type {
  HistoricalClimateData,
  HistoricalRainfallMode,
  HistoricalStatBasis,
  HistoricalYearSummary,
} from "./types";

interface OpenMeteoArchiveResponse {
  daily?: {
    time?: string[];
    precipitation_sum?: (number | null)[];
    temperature_2m_max?: (number | null)[];
  };
  hourly?: {
    time?: string[];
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

async function queryArchiveRange(
  city: CityRainfallPreset,
  startYear: number,
  endYear: number
): Promise<OpenMeteoArchiveResponse | null> {
  const url =
    `https://archive-api.open-meteo.com/v1/archive` +
    `?latitude=${encodeURIComponent(city.latitude)}` +
    `&longitude=${encodeURIComponent(city.longitude)}` +
    `&start_date=${startYear}-01-01` +
    `&end_date=${endYear}-12-31` +
    `&daily=precipitation_sum,temperature_2m_max` +
    `&hourly=precipitation` +
    `&timezone=${encodeURIComponent(city.timezone)}`;

  const res = await fetch(url);
  if (!res.ok) return null;
  const json = (await res.json()) as OpenMeteoArchiveResponse;
  const dailyRain = json.daily?.precipitation_sum ?? [];
  const validDays = dailyRain.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const expectedMinDays = Math.max(300, (endYear - startYear + 1) * 300);
  if (validDays.length < expectedMinDays) {
    return null;
  }
  return json;
}

async function queryTenYearChunks(
  city: CityRainfallPreset,
  startYear: number,
  endYear: number
): Promise<OpenMeteoArchiveResponse[] | null> {
  const midYear = Math.floor((startYear + endYear) / 2);
  const [firstHalf, secondHalf] = await Promise.all([
    queryArchiveRange(city, startYear, midYear),
    queryArchiveRange(city, midYear + 1, endYear),
  ]);
  if (firstHalf && secondHalf) {
    return [firstHalf, secondHalf];
  }
  return null;
}

function buildYearlyBreakdownFromResponses(
  responses: OpenMeteoArchiveResponse[],
  fallbackOutdoorTempC: number
): HistoricalYearSummary[] {
  const byYear = new Map<
    number,
    {
      daysAnalyzed: number;
      annualRainfallMm: number;
      maxDailyRainfallMm: number;
      maxDailyDate?: string;
      maxHourlyRainfallMmHr: number;
      maxOutdoorTempC: number;
      hasTemp: boolean;
      maxTempDate?: string;
    }
  >();

  const ensureYear = (yr: number) => {
    let bucket = byYear.get(yr);
    if (!bucket) {
      bucket = {
        daysAnalyzed: 0,
        annualRainfallMm: 0,
        maxDailyRainfallMm: 0,
        maxHourlyRainfallMmHr: 0,
        maxOutdoorTempC: fallbackOutdoorTempC,
        hasTemp: false,
      };
      byYear.set(yr, bucket);
    }
    return bucket;
  };

  for (const payload of responses) {
    const dates = payload.daily?.time ?? [];
    const dailyPrecip = payload.daily?.precipitation_sum ?? [];
    const dailyTempMax = payload.daily?.temperature_2m_max ?? [];
    const hourlyDates = payload.hourly?.time ?? [];
    const hourlyPrecip = payload.hourly?.precipitation ?? [];

    for (let i = 0; i < dates.length; i++) {
      const dateStr = dates[i];
      const yr = Number(dateStr?.slice(0, 4));
      if (!Number.isFinite(yr) || yr < 1950) continue;
      const bucket = ensureYear(yr);

      const rain = dailyPrecip[i];
      if (typeof rain === "number" && Number.isFinite(rain)) {
        bucket.daysAnalyzed++;
        bucket.annualRainfallMm += rain;
        if (rain > bucket.maxDailyRainfallMm) {
          bucket.maxDailyRainfallMm = rain;
          bucket.maxDailyDate = dateStr;
        }
      }

      const temp = dailyTempMax[i];
      if (typeof temp === "number" && Number.isFinite(temp)) {
        if (!bucket.hasTemp || temp > bucket.maxOutdoorTempC) {
          bucket.hasTemp = true;
          bucket.maxOutdoorTempC = temp;
          bucket.maxTempDate = dateStr;
        }
      }
    }

    for (let i = 0; i < hourlyPrecip.length; i++) {
      const val = hourlyPrecip[i];
      if (typeof val !== "number" || !Number.isFinite(val)) continue;
      const timeStr = hourlyDates[i];
      const yr = Number(timeStr?.slice(0, 4));
      if (!Number.isFinite(yr) || yr < 1950) continue;
      const bucket = ensureYear(yr);
      if (val > bucket.maxHourlyRainfallMmHr) {
        bucket.maxHourlyRainfallMmHr = val;
      }
    }
  }

  return Array.from(byYear.entries())
    .sort(([a], [b]) => a - b)
    .filter(([, b]) => b.daysAnalyzed >= 300)
    .map(([year, b]) => {
      const maxDaily = Number(b.maxDailyRainfallMm.toFixed(1));
      return {
        year,
        daysAnalyzed: b.daysAnalyzed,
        annualRainfallMm: Number(b.annualRainfallMm.toFixed(1)),
        maxDailyRainfallMm: maxDaily,
        maxDailyDate: b.maxDailyDate,
        maxHourlyRainfallMmHr: Number(b.maxHourlyRainfallMmHr.toFixed(1)),
        mononobe5MinMmHr: computeMononobeIntensity(maxDaily, 5 / 60),
        mononobe15MinMmHr: computeMononobeIntensity(maxDaily, 15 / 60),
        mononobe60MinMmHr: computeMononobeIntensity(maxDaily, 1),
        maxOutdoorTempC: Number(b.maxOutdoorTempC.toFixed(1)),
        maxTempDate: b.maxTempDate,
      };
    });
}

/**
 * Menghitung ringkasan iklim historis berdasarkan tahun-tahun yang dicentang & basis statistik pilihan pengguna.
 */
export function summarizeSelectedHistoricalClimate(
  climate: HistoricalClimateData,
  fallbackOutdoorTempC: number,
  overrides?: Partial<
    Pick<
      HistoricalClimateData,
      "selectedYears" | "statBasis" | "rainfallMode" | "useRainfallData" | "useTemperatureData"
    >
  >
): HistoricalClimateData {
  const breakdown = climate.yearlyBreakdown;
  const statBasis: HistoricalStatBasis =
    overrides?.statBasis ?? climate.statBasis ?? "EXTREME_MAX";
  const rainfallMode: HistoricalRainfallMode =
    overrides?.rainfallMode ?? climate.rainfallMode ?? "MONONOBE_5MIN";
  const useRainfallData = overrides?.useRainfallData ?? climate.useRainfallData ?? true;
  const useTemperatureData = overrides?.useTemperatureData ?? climate.useTemperatureData ?? true;

  if (!breakdown || breakdown.length === 0) {
    return {
      ...climate,
      statBasis,
      rainfallMode,
      useRainfallData,
      useTemperatureData,
    };
  }

  const allYears = breakdown.map((y) => y.year);
  const rawSelected = overrides?.selectedYears ?? climate.selectedYears ?? allYears;
  const validSelected = rawSelected.filter((yr) => allYears.includes(yr));
  const selectedYears = validSelected.length > 0 ? [...validSelected].sort((a, b) => a - b) : [allYears[allYears.length - 1]];

  const activeRows = breakdown.filter((y) => selectedYears.includes(y.year));
  const daysAnalyzed = activeRows.reduce((s, r) => s + r.daysAnalyzed, 0);
  const avgAnnualRainfall =
    activeRows.reduce((s, r) => s + r.annualRainfallMm, 0) / activeRows.length;

  let maxDailyRow = activeRows[0];
  let maxHourly = 0;
  let maxTempRow = activeRows[0];

  for (const r of activeRows) {
    if (r.maxDailyRainfallMm > maxDailyRow.maxDailyRainfallMm) {
      maxDailyRow = r;
    }
    if (r.maxHourlyRainfallMmHr > maxHourly) {
      maxHourly = r.maxHourlyRainfallMmHr;
    }
    if (r.maxOutdoorTempC > maxTempRow.maxOutdoorTempC) {
      maxTempRow = r;
    }
  }

  const avgR24 =
    activeRows.reduce((s, r) => s + r.maxDailyRainfallMm, 0) / activeRows.length;
  const avgHourly =
    activeRows.reduce((s, r) => s + r.maxHourlyRainfallMmHr, 0) / activeRows.length;
  const avgTemp =
    activeRows.reduce((s, r) => s + r.maxOutdoorTempC, 0) / activeRows.length;

  const effectiveR24 =
    statBasis === "ANNUAL_AVG"
      ? Number(avgR24.toFixed(1))
      : Number(maxDailyRow.maxDailyRainfallMm.toFixed(1));
  const effectiveHourly =
    statBasis === "ANNUAL_AVG"
      ? Number(avgHourly.toFixed(1))
      : Number(maxHourly.toFixed(1));
  const effectiveTemp =
    statBasis === "ANNUAL_AVG"
      ? Number(avgTemp.toFixed(1))
      : Number((maxTempRow.maxOutdoorTempC || fallbackOutdoorTempC).toFixed(1));

  return {
    ...climate,
    year: selectedYears[selectedYears.length - 1],
    startYear: breakdown[0].year,
    endYear: breakdown[breakdown.length - 1].year,
    daysAnalyzed,
    annualRainfallMm: Number(avgAnnualRainfall.toFixed(1)),
    maxDailyRainfallMm: effectiveR24,
    maxDailyDate: statBasis === "ANNUAL_AVG" ? undefined : maxDailyRow.maxDailyDate,
    maxHourlyRainfallMmHr: effectiveHourly,
    mononobe5MinMmHr: computeMononobeIntensity(effectiveR24, 5 / 60),
    mononobe15MinMmHr: computeMononobeIntensity(effectiveR24, 15 / 60),
    mononobe60MinMmHr: computeMononobeIntensity(effectiveR24, 1),
    maxOutdoorTempC: effectiveTemp,
    maxTempDate: statBasis === "ANNUAL_AVG" ? undefined : maxTempRow.maxTempDate,
    selectedYears,
    statBasis,
    rainfallMode,
    useRainfallData,
    useTemperatureData,
  };
}

export function getSelectedRainfallIntensityMmHr(
  climate: HistoricalClimateData,
  fallbackCityIntensityMmHr: number
): number {
  if (climate.useRainfallData === false) {
    return fallbackCityIntensityMmHr;
  }
  const mode = climate.rainfallMode ?? "MONONOBE_5MIN";
  switch (mode) {
    case "SNI_MIN_100":
      return Math.max(100, Math.round(climate.mononobe5MinMmHr));
    case "MONONOBE_15MIN":
      return Math.max(10, Math.round(climate.mononobe15MinMmHr));
    case "MONONOBE_60MIN":
      return Math.max(10, Math.round(climate.mononobe60MinMmHr));
    case "HOURLY_ERA5":
      return Math.max(10, Math.round(climate.maxHourlyRainfallMmHr));
    case "MONONOBE_5MIN":
    default:
      return Math.max(10, Math.round(climate.mononobe5MinMmHr || fallbackCityIntensityMmHr));
  }
}

/**
 * Mengambil data historis curah hujan & suhu maksimum 10 tahun terakhir penuh
 * dari Open-Meteo Archive API (model satelit/reanalisis ERA5, tanpa API key).
 */
export async function fetchPreviousYearClimateForCity(
  city: CityRainfallPreset
): Promise<HistoricalClimateData> {
  const currentYear = new Date().getFullYear();
  const candidateEndYears = [currentYear - 1, currentYear - 2, 2025, 2024].filter(
    (y, idx, arr) => y >= 2020 && arr.indexOf(y) === idx
  );

  let chosenEndYear: number | null = null;
  let responses: OpenMeteoArchiveResponse[] | null = null;

  for (const endYr of candidateEndYears) {
    const startYr = endYr - 9;
    try {
      const chunkRes = await queryTenYearChunks(city, startYr, endYr);
      if (chunkRes) {
        chosenEndYear = endYr;
        responses = chunkRes;
        break;
      }
    } catch {
      // Try earlier 10-year window if latest year is incomplete
    }
  }

  if (!responses || !chosenEndYear) {
    throw new Error(
      `Gagal mengambil data historis 10 tahun Open-Meteo Archive untuk ${city.name}. Periksa koneksi internet Anda.`
    );
  }

  const breakdown = buildYearlyBreakdownFromResponses(responses, city.outdoorDesignTempC);
  if (breakdown.length === 0) {
    throw new Error(
      `Data harian Open-Meteo Archive 10 tahun tidak mencukupi untuk ${city.name}.`
    );
  }

  const allYears = breakdown.map((b) => b.year);
  const base: HistoricalClimateData = {
    source: "Open-Meteo Historical Archive (ERA5 Reanalysis 10 Tahun)",
    sourceKind: "OPEN_METEO",
    cityId: city.id,
    cityName: city.name,
    year: breakdown[breakdown.length - 1].year,
    startYear: breakdown[0].year,
    endYear: breakdown[breakdown.length - 1].year,
    latitude: city.latitude,
    longitude: city.longitude,
    daysAnalyzed: 0,
    annualRainfallMm: 0,
    maxDailyRainfallMm: 0,
    maxHourlyRainfallMmHr: 0,
    mononobe5MinMmHr: 0,
    mononobe15MinMmHr: 0,
    mononobe60MinMmHr: 0,
    maxOutdoorTempC: city.outdoorDesignTempC,
    fetchedAtIso: new Date().toISOString(),
    yearlyBreakdown: breakdown,
    selectedYears: allYears,
    statBasis: "EXTREME_MAX",
    rainfallMode: "MONONOBE_5MIN",
    useRainfallData: true,
    useTemperatureData: true,
  };

  return summarizeSelectedHistoricalClimate(base, city.outdoorDesignTempC);
}
