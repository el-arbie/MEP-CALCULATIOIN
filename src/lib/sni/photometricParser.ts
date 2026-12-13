import type { ParsedPhotometricData } from "./types";

/**
 * Membangun kurva distribusi candela parametrik Lambertian / batwing terkalibrasi
 * ketika pengguna belum mengunggah file .ies / .ldt pabrikan.
 */
export function createParametricPhotometric(
  lumensPerLuminaire: number,
  wattPerLuminaire: number,
  beamAngleDeg = 110,
  luminaireName = "LED Downlight / Panel SNI (Default)"
): ParsedPhotometricData {
  const safeLumens = Math.max(50, lumensPerLuminaire);
  const halfAngleRad = (Math.min(165, Math.max(20, beamAngleDeg)) / 2) * (Math.PI / 180);
  // I(g) = I0 * cos^m(g), at half-angle cos^m(halfAngle) = 0.5 => m = ln(0.5)/ln(cos(halfAngle))
  const cosHalf = Math.max(0.05, Math.cos(halfAngleRad));
  const exponentM = Math.min(12, Math.max(0.5, Math.log(0.5) / Math.log(cosHalf)));

  // Integral I0 * cos^m(g) * 2*pi*sin(g) dg from 0..pi/2 = 2*pi*I0 / (m + 1) = Lumens
  const peakCd = (safeLumens * (exponentM + 1)) / (2 * Math.PI);

  const gammaAnglesDeg = [
    0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90,
  ];
  const row = gammaAnglesDeg.map((g) => {
    const rad = (g * Math.PI) / 180;
    const val = g >= 90 ? 0 : peakCd * Math.pow(Math.max(0, Math.cos(rad)), exponentM);
    return Number(val.toFixed(1));
  });

  return {
    format: "PARAMETRIC",
    manufacturer: "MEP-Calc SNI Generic",
    luminaireName,
    wattPerLuminaire,
    lumensPerLuminaire: safeLumens,
    cAnglesDeg: [0],
    gammaAnglesDeg,
    candelaMatrix: [row],
    maxCandela: Number(peakCd.toFixed(1)),
    beamAngleDeg,
  };
}

function estimateBeamAngle(gammaAnglesDeg: number[], rowCd: number[]): number {
  if (gammaAnglesDeg.length < 2 || rowCd.length < 2) return 110;
  const cd0 = Math.max(...rowCd);
  if (cd0 <= 0) return 110;
  const halfTarget = cd0 * 0.5;
  for (let i = 1; i < gammaAnglesDeg.length; i++) {
    if (rowCd[i] <= halfTarget) {
      const g0 = gammaAnglesDeg[i - 1];
      const g1 = gammaAnglesDeg[i];
      const c0 = rowCd[i - 1];
      const c1 = rowCd[i];
      const frac = c0 !== c1 ? (c0 - halfTarget) / (c0 - c1) : 0;
      return Math.round(Math.min(170, Math.max(15, 2 * (g0 + frac * (g1 - g0)))));
    }
  }
  return 120;
}

function integrateLumensFromCandela(
  cAnglesDeg: number[],
  gammaAnglesDeg: number[],
  candelaMatrix: number[][]
): number {
  let totalLumens = 0;
  for (let gi = 0; gi < gammaAnglesDeg.length - 1; gi++) {
    const g1 = (gammaAnglesDeg[gi] * Math.PI) / 180;
    const g2 = (gammaAnglesDeg[gi + 1] * Math.PI) / 180;
    const dOmega = 2 * Math.PI * (Math.cos(g1) - Math.cos(g2));
    if (dOmega <= 0) continue;
    let avgCd = 0;
    for (let ci = 0; ci < candelaMatrix.length; ci++) {
      const cVal1 = candelaMatrix[ci][gi] ?? 0;
      const cVal2 = candelaMatrix[ci][gi + 1] ?? 0;
      avgCd += 0.5 * (cVal1 + cVal2);
    }
    avgCd /= Math.max(1, cAnglesDeg.length);
    totalLumens += avgCd * dOmega;
  }
  return Math.max(50, Math.round(totalLumens));
}

function parseIesText(text: string, fileName: string): ParsedPhotometricData {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  let manufacturer = "Pabrikan IES";
  let luminaireName = fileName.replace(/\.(ies|ldt)$/i, "");
  let tiltIdx = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    const upper = line.toUpperCase();
    if (upper.startsWith("[MANUFAC]")) {
      manufacturer = line.slice(9).trim() || manufacturer;
    } else if (upper.startsWith("[LUMINAIRE]")) {
      luminaireName = line.slice(11).trim() || luminaireName;
    } else if (upper.startsWith("[LUMCAT]") && luminaireName === fileName.replace(/\.(ies|ldt)$/i, "")) {
      luminaireName = line.slice(8).trim() || luminaireName;
    } else if (upper.startsWith("TILT=")) {
      tiltIdx = i;
      break;
    }
  }

  if (tiltIdx === -1) {
    throw new Error(`Format IES LM-63 pada "${fileName}" tidak ditemukan baris TILT=.`);
  }

  // Skip inline TILT data if TILT=INCLUDE
  let startNumericLine = tiltIdx + 1;
  if (lines[tiltIdx].toUpperCase().includes("INCLUDE")) {
    // TILT=INCLUDE has 4 numeric/header lines after TILT=INCLUDE (lamp-to-luminaire, count, angles, multipliers)
    startNumericLine += 4;
  }

  const tokens: number[] = [];
  for (let i = startNumericLine; i < lines.length; i++) {
    const parts = lines[i]
      .trim()
      .split(/[\s,]+/)
      .filter(Boolean);
    for (const p of parts) {
      const num = Number(p);
      if (Number.isFinite(num)) tokens.push(num);
    }
  }

  if (tokens.length < 15) {
    throw new Error(`Data numerik fotometrik pada "${fileName}" tidak lengkap.`);
  }

  const numLamps = Math.max(1, tokens[0]);
  const lumensPerLampRaw = tokens[1];
  const candelaMultiplier = tokens[2] || 1;
  const numV = Math.round(tokens[3]);
  const numH = Math.round(tokens[4]);
  const inputWattsRaw = tokens[12];

  if (numV < 2 || numH < 1 || tokens.length < 13 + numV + numH + numV * numH) {
    throw new Error(`Jumlah sudut vertikal/horizontal (Nv=${numV}, Nh=${numH}) tidak valid pada "${fileName}".`);
  }

  let cursor = 13;
  const gammaAnglesDeg = tokens.slice(cursor, cursor + numV);
  cursor += numV;
  const cAnglesDeg = tokens.slice(cursor, cursor + numH);
  cursor += numH;

  const candelaMatrix: number[][] = [];
  let maxCandela = 0;
  for (let h = 0; h < numH; h++) {
    const row: number[] = [];
    for (let v = 0; v < numV; v++) {
      const cd = Math.max(0, (tokens[cursor++] ?? 0) * candelaMultiplier);
      if (cd > maxCandela) maxCandela = cd;
      row.push(Number(cd.toFixed(2)));
    }
    candelaMatrix.push(row);
  }

  const totalLumens =
    lumensPerLampRaw > 0
      ? Math.round(numLamps * lumensPerLampRaw)
      : integrateLumensFromCandela(cAnglesDeg, gammaAnglesDeg, candelaMatrix);
  const wattPerLuminaire =
    Number.isFinite(inputWattsRaw) && inputWattsRaw > 0.5
      ? Number(inputWattsRaw.toFixed(1))
      : Number(Math.max(5, totalLumens / 110).toFixed(1));

  return {
    format: "IES",
    fileName,
    manufacturer,
    luminaireName,
    wattPerLuminaire,
    lumensPerLuminaire: totalLumens,
    cAnglesDeg,
    gammaAnglesDeg,
    candelaMatrix,
    maxCandela: Number(maxCandela.toFixed(1)),
    beamAngleDeg: estimateBeamAngle(gammaAnglesDeg, candelaMatrix[0] ?? []),
  };
}

function parseLdtText(text: string, fileName: string): ParsedPhotometricData {
  const lines = text.replace(/\r\n/g, "\n").split("\n").map((l) => l.trim());
  if (lines.length < 44) {
    throw new Error(`File EULUMDAT "${fileName}" terlalu pendek (minimal 44 baris).`);
  }

  const manufacturer = lines[0] || "Pabrikan LDT";
  const numC = Math.max(1, Number(lines[3]) || 1);
  const numG = Math.max(2, Number(lines[5]) || 19);
  const luminaireName = lines[8] || fileName.replace(/\.ldt$/i, "");
  const numSets = Math.max(1, Number(lines[25]) || 1);

  // Baris set lampu dimulai di index 26 (masing-masing 6 baris dalam spesifikasi standar)
  let totalLumens = 0;
  let totalWatts = 0;
  let setCursor = 26;
  for (let s = 0; s < numSets; s++) {
    const nLamps = Math.max(1, Number(lines[setCursor]) || 1);
    const flux = Number(lines[setCursor + 2]?.replace(",", ".")) || 0;
    const watt = Number(lines[setCursor + 5]?.replace(",", ".")) || 0;
    totalLumens += nLamps * flux;
    totalWatts += watt;
    setCursor += 6;
  }

  // Skip 10 direct ratios (setCursor .. setCursor + 9)
  let angleCursor = setCursor + 10;
  const cAnglesDeg: number[] = [];
  for (let i = 0; i < numC && angleCursor < lines.length; i++) {
    cAnglesDeg.push(Number(lines[angleCursor++]?.replace(",", ".")) || 0);
  }
  const gammaAnglesDeg: number[] = [];
  for (let i = 0; i < numG && angleCursor < lines.length; i++) {
    gammaAnglesDeg.push(Number(lines[angleCursor++]?.replace(",", ".")) || 0);
  }

  const safeFlux = totalLumens > 0 ? totalLumens : 3000;
  const scaleFactor = safeFlux / 1000; // EULUMDAT candela umumnya dalam cd / 1000 lm

  const candelaMatrix: number[][] = [];
  let maxCandela = 0;
  for (let ci = 0; ci < numC; ci++) {
    const row: number[] = [];
    for (let gi = 0; gi < numG; gi++) {
      const cdPerKlm = Number(lines[angleCursor++]?.replace(",", ".")) || 0;
      const cd = Math.max(0, cdPerKlm * scaleFactor);
      if (cd > maxCandela) maxCandela = cd;
      row.push(Number(cd.toFixed(2)));
    }
    candelaMatrix.push(row);
  }

  return {
    format: "LDT",
    fileName,
    manufacturer,
    luminaireName,
    wattPerLuminaire: totalWatts > 0 ? Number(totalWatts.toFixed(1)) : Number((safeFlux / 110).toFixed(1)),
    lumensPerLuminaire: Math.round(safeFlux),
    cAnglesDeg,
    gammaAnglesDeg,
    candelaMatrix,
    maxCandela: Number(maxCandela.toFixed(1)),
    beamAngleDeg: estimateBeamAngle(gammaAnglesDeg, candelaMatrix[0] ?? []),
  };
}

/**
 * Membaca file fotometrik asli pabrikan format IES (.ies) atau EULUMDAT (.ldt).
 */
export async function parsePhotometricFile(file: File): Promise<ParsedPhotometricData> {
  const text = await file.text();
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "ldt" || (!text.toUpperCase().includes("TILT=") && text.split("\n").length >= 44)) {
    return parseLdtText(text, file.name);
  }
  return parseIesText(text, file.name);
}

/**
 * Menginterpolasi intensitas candela I(gamma, C) dari matriks fotometrik untuk simulasi titik-per-titik.
 */
export function samplePhotometricCandela(
  data: ParsedPhotometricData,
  gammaDeg: number,
  cDeg: number
): number {
  const gammas = data.gammaAnglesDeg;
  const cs = data.cAnglesDeg;
  const mat = data.candelaMatrix;
  if (gammas.length === 0 || mat.length === 0) return 0;

  if (gammaDeg > gammas[gammas.length - 1]) return 0;
  const clampedG = Math.max(gammas[0], Math.min(gammas[gammas.length - 1], gammaDeg));

  // Cari indeks gamma terdekat untuk interpolasi linier
  let gi = 0;
  while (gi < gammas.length - 2 && gammas[gi + 1] < clampedG) gi++;
  const g0 = gammas[gi];
  const g1 = gammas[Math.min(gammas.length - 1, gi + 1)];
  const gFrac = g1 !== g0 ? (clampedG - g0) / (g1 - g0) : 0;

  // Normalisasi C ke rentang C maksimum pada file (misal simetri 0..90 atau 0..180 atau 0..360)
  const maxC = cs[cs.length - 1] ?? 0;
  let normC = ((cDeg % 360) + 360) % 360;
  if (maxC <= 0.1) {
    normC = 0;
  } else if (maxC <= 90.1) {
    normC = normC % 180;
    if (normC > 90) normC = 180 - normC;
  } else if (maxC <= 180.1) {
    if (normC > 180) normC = 360 - normC;
  }

  let ci = 0;
  while (ci < cs.length - 2 && cs[ci + 1] < normC) ci++;
  const c0 = cs[ci] ?? 0;
  const c1 = cs[Math.min(cs.length - 1, ci + 1)] ?? c0;
  const cFrac = c1 !== c0 ? (normC - c0) / (c1 - c0) : 0;

  const row0 = mat[ci] ?? mat[0];
  const row1 = mat[Math.min(mat.length - 1, ci + 1)] ?? row0;

  const v00 = row0[gi] ?? 0;
  const v01 = row0[Math.min(row0.length - 1, gi + 1)] ?? v00;
  const v10 = row1[gi] ?? v00;
  const v11 = row1[Math.min(row1.length - 1, gi + 1)] ?? v10;

  const cdC0 = v00 + gFrac * (v01 - v00);
  const cdC1 = v10 + gFrac * (v11 - v10);
  return Math.max(0, cdC0 + cFrac * (cdC1 - cdC0));
}

/**
 * Mengunduh contoh file fotometrik IESNA:LM-63-2002 (.ies) agar pengguna bisa langsung menguji import IES.
 */
export function downloadSampleIesFile(label = "LED Panel 36W 4000lm", watt = 36, lumens = 4000) {
  const sample = createParametricPhotometric(lumens, watt, 110, label);
  const gammasStr = sample.gammaAnglesDeg.join(" ");
  const cdStr = sample.candelaMatrix[0].map((v) => v.toFixed(1)).join(" ");
  const content = [
    "IESNA:LM-63-2002",
    `[MANUFAC] MEP-Calc SNI Reference`,
    `[LUMCAT] SNI-LED-${watt}W`,
    `[LUMINAIRE] ${label}`,
    `[LAMP] LED SMD ${lumens}lm`,
    "TILT=NONE",
    `1 ${lumens} 1.0 ${sample.gammaAnglesDeg.length} 1 1 2 0.6 0.6 0.05`,
    `1.0 1.0 ${watt}`,
    gammasStr,
    "0",
    cdStr,
  ].join("\n");

  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `contoh-${watt}w-${lumens}lm.ies`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
