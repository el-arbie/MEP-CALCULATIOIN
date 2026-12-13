import { createParametricPhotometric, samplePhotometricCandela } from "./photometricParser";
import type { ParsedPhotometricData, RoomReflectanceConfig } from "./types";

export interface GridLuminairePoint {
  index: number;
  xM: number;
  yM: number;
}

export interface PhotometricGridSimulation {
  sourceLabel: string;
  lengthM: number;
  widthM: number;
  mountingHeightM: number;
  gridCols: number;
  gridRows: number;
  totalLuminaires: number;
  spacingXM: number;
  spacingYM: number;
  shrRatio: number;
  shrStatus: "PASS" | "WARNING";
  eAvgLux: number;
  eMinLux: number;
  eMaxLux: number;
  uniformityU0: number;
  uniformityMinMax: number;
  uniformityStatus: "PASS" | "WARNING";
  /** Matriks nilai Lux [row][col] untuk False Color Heatmap (sel bidang kerja) */
  luxMatrix: number[][];
  sampleCols: number;
  sampleRows: number;
  cellWidthM: number;
  cellHeightM: number;
  luminaires: GridLuminairePoint[];
  photometricUsed: ParsedPhotometricData;
}

/**
 * Menghitung Coefficient of Utilization (CU) adaptif dari Room Index (k) & Reflektan Rongga Ruang (Plafon/Dinding/Lantai).
 */
export function computeReflectanceAdjustedCu(
  roomIndexK: number,
  baseCu = 0.6,
  reflectances?: RoomReflectanceConfig
): number {
  let curveCu: number;
  if (roomIndexK <= 0.5) {
    curveCu = 0.4;
  } else if (roomIndexK <= 1.0) {
    curveCu = 0.4 + ((roomIndexK - 0.5) / 0.5) * 0.13;
  } else if (roomIndexK <= 2.0) {
    curveCu = 0.53 + ((roomIndexK - 1.0) / 1.0) * 0.12;
  } else if (roomIndexK <= 3.5) {
    curveCu = 0.65 + ((roomIndexK - 2.0) / 1.5) * 0.07;
  } else {
    curveCu = 0.72;
  }

  const refl = reflectances ?? { ceilingPct: 70, wallPct: 50, floorPct: 20 };
  const reflFactor =
    1 +
    ((refl.ceilingPct - 70) / 100) * 0.18 +
    ((refl.wallPct - 50) / 100) * 0.22 +
    ((refl.floorPct - 20) / 100) * 0.1;

  const adjusted = curveCu * (baseCu / 0.6) * reflFactor;
  return Number(Math.min(0.84, Math.max(0.32, adjusted)).toFixed(2));
}

/**
 * Menentukan susunan grid simetris (nx × ny) yang optimal sesuai rasio aspek ruangan P/L.
 */
export function pickSymmetricLuminaireGrid(
  lampCount: number,
  lengthM: number,
  widthM: number,
  manualCols?: number,
  manualRows?: number
): { cols: number; rows: number } {
  if (manualCols && manualRows && manualCols >= 1 && manualRows >= 1) {
    return { cols: Math.round(manualCols), rows: Math.round(manualRows) };
  }
  const n = Math.max(1, Math.round(lampCount));
  const aspect = Math.max(0.25, Math.min(4, lengthM / Math.max(0.5, widthM)));

  let bestCols = Math.max(1, Math.round(Math.sqrt(n * aspect)));
  let bestRows = Math.max(1, Math.ceil(n / bestCols));
  let bestScore = Infinity;

  for (let c = 1; c <= n; c++) {
    const r = Math.ceil(n / c);
    const excess = c * r - n;
    const gridAspect = c / r;
    const score = Math.abs(Math.log(gridAspect / aspect)) + excess * 0.18;
    if (score < bestScore) {
      bestScore = score;
      bestCols = c;
      bestRows = r;
    }
  }
  return { cols: bestCols, rows: bestRows };
}

/**
 * Simulasi fotometrik point-by-point di bidang kerja (ala DIALux evo):
 * Menghitung E_min, E_max, E_avg, Uniformity U0, SHR, tata letak titik lampu, dan matriks heatmap Lux.
 */
export function simulatePhotometricGrid(params: {
  lengthM: number;
  widthM: number;
  ceilingHeightM: number;
  workPlaneHeightM: number;
  lampCount: number;
  lumensPerLamp: number;
  wattPerLamp: number;
  llf: number;
  reflectances?: RoomReflectanceConfig;
  photometric?: ParsedPhotometricData;
  manualGridCols?: number;
  manualGridRows?: number;
  lampLabel?: string;
}): PhotometricGridSimulation {
  const lengthM = Math.max(1, params.lengthM);
  const widthM = Math.max(1, params.widthM);
  const mountingHeightM = Math.max(0.5, params.ceilingHeightM - params.workPlaneHeightM);
  const llf = Math.min(0.95, Math.max(0.4, params.llf || 0.8));

  const photometricUsed =
    params.photometric ??
    createParametricPhotometric(
      params.lumensPerLamp,
      params.wattPerLamp,
      110,
      params.lampLabel ?? `LED ${params.wattPerLamp}W (${params.lumensPerLamp} lm)`
    );

  // Skala fluks jika user memakai curve IES tapi menimpa lumen manual (atau pakai langsung lumen file IES)
  const fluxScale =
    photometricUsed.lumensPerLuminaire > 0 && params.photometric === undefined
      ? params.lumensPerLamp / photometricUsed.lumensPerLuminaire
      : 1;

  const { cols: gridCols, rows: gridRows } = pickSymmetricLuminaireGrid(
    params.lampCount,
    lengthM,
    widthM,
    params.manualGridCols,
    params.manualGridRows
  );

  const spacingXM = lengthM / gridCols;
  const spacingYM = widthM / gridRows;
  const shrRatio = Math.max(spacingXM, spacingYM) / mountingHeightM;
  const shrStatus: "PASS" | "WARNING" = shrRatio <= 1.55 ? "PASS" : "WARNING";

  const luminaires: GridLuminairePoint[] = [];
  let idx = 1;
  for (let ry = 0; ry < gridRows; ry++) {
    const yM = (ry + 0.5) * spacingYM;
    for (let cx = 0; cx < gridCols; cx++) {
      const xM = (cx + 0.5) * spacingXM;
      luminaires.push({ index: idx++, xM, yM });
    }
  }

  const refl = params.reflectances ?? { ceilingPct: 70, wallPct: 50, floorPct: 20 };
  // Komponen pantulan antar permukaan rongga ruang (inter-reflected diffuse bounce)
  const roomAreaM2 = lengthM * widthM;
  const totalLumensInstalled =
    luminaires.length *
    (params.photometric ? photometricUsed.lumensPerLuminaire : params.lumensPerLamp);
  const roomIndexK = roomAreaM2 / (mountingHeightM * (lengthM + widthM));
  const avgReflectanceRatio =
    (0.25 * refl.ceilingPct + 0.55 * refl.wallPct + 0.2 * refl.floorPct) / 100;
  const interReflectedShare = Math.min(0.32, Math.max(0.05, avgReflectanceRatio * (0.18 + 0.08 * Math.min(3, roomIndexK))));
  const indirectLux = (totalLumensInstalled * llf * interReflectedShare) / roomAreaM2;

  const sampleCols = 14;
  const sampleRows = 10;
  const cellWidthM = lengthM / sampleCols;
  const cellHeightM = widthM / sampleRows;

  const luxMatrix: number[][] = [];
  let sumLux = 0;
  let minLux = Infinity;
  let maxLux = 0;

  for (let sr = 0; sr < sampleRows; sr++) {
    const py = (sr + 0.5) * cellHeightM;
    const rowArr: number[] = [];
    for (let sc = 0; sc < sampleCols; sc++) {
      const px = (sc + 0.5) * cellWidthM;
      let directLux = 0;

      for (const lum of luminaires) {
        const dx = px - lum.xM;
        const dy = py - lum.yM;
        const r2 = dx * dx + dy * dy;
        const d2 = r2 + mountingHeightM * mountingHeightM;
        const d = Math.sqrt(d2);
        const cosGamma = Math.min(1, Math.max(0, mountingHeightM / d));
        const gammaDeg = (Math.acos(cosGamma) * 180) / Math.PI;
        const cDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

        const cd = samplePhotometricCandela(photometricUsed, gammaDeg, cDeg) * fluxScale;
        directLux += (cd * cosGamma) / d2;
      }

      const totalPointLux = directLux * llf + indirectLux;
      const rounded = Number(totalPointLux.toFixed(0));
      rowArr.push(rounded);
      sumLux += totalPointLux;
      if (totalPointLux < minLux) minLux = totalPointLux;
      if (totalPointLux > maxLux) maxLux = totalPointLux;
    }
    luxMatrix.push(rowArr);
  }

  const totalSamples = sampleCols * sampleRows;
  const eAvgLux = totalSamples > 0 ? sumLux / totalSamples : 0;
  const eMinLux = Number.isFinite(minLux) ? minLux : 0;
  const eMaxLux = maxLux;
  const uniformityU0 = eAvgLux > 0 ? eMinLux / eAvgLux : 0;
  const uniformityMinMax = eMaxLux > 0 ? eMinLux / eMaxLux : 0;
  const uniformityStatus: "PASS" | "WARNING" = uniformityU0 >= 0.6 ? "PASS" : "WARNING";

  const sourceLabel =
    photometricUsed.format === "PARAMETRIC"
      ? "Kurva Fotometrik Standar SNI"
      : `${photometricUsed.format}: ${photometricUsed.luminaireName}`;

  return {
    sourceLabel,
    lengthM,
    widthM,
    mountingHeightM: Number(mountingHeightM.toFixed(2)),
    gridCols,
    gridRows,
    totalLuminaires: luminaires.length,
    spacingXM: Number(spacingXM.toFixed(2)),
    spacingYM: Number(spacingYM.toFixed(2)),
    shrRatio: Number(shrRatio.toFixed(2)),
    shrStatus,
    eAvgLux: Number(eAvgLux.toFixed(0)),
    eMinLux: Number(eMinLux.toFixed(0)),
    eMaxLux: Number(eMaxLux.toFixed(0)),
    uniformityU0: Number(uniformityU0.toFixed(2)),
    uniformityMinMax: Number(uniformityMinMax.toFixed(2)),
    uniformityStatus,
    luxMatrix,
    sampleCols,
    sampleRows,
    cellWidthM: Number(cellWidthM.toFixed(2)),
    cellHeightM: Number(cellHeightM.toFixed(2)),
    luminaires,
    photometricUsed,
  };
}
