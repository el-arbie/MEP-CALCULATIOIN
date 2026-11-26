import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { PATENTED_MEP_CONSULTANT, summarizeBuildingMasses } from "./defaults";
import { BUILDING_TYPOLOGIES, INDONESIAN_CITIES, PIPE_MATERIALS } from "./presets";
import type {
  DrainageInput,
  DrainageResult,
  ElectricalInput,
  ElectricalResult,
  EquipmentScheduleItem,
  FireProtectionInput,
  FireProtectionResult,
  GlobalProjectConfig,
  HvacInput,
  HvacResult,
  LightingResult,
  LightningProtectionInput,
  LightningProtectionResult,
  LowCurrentResult,
  PumpInput,
  PumpResult,
  SanitationInput,
  SanitationResult,
  WaterSupplyInput,
  WaterSupplyResult,
} from "./types";
import { formatInt, formatNum } from "../utils";

export interface PdfExportPayload {
  global: GlobalProjectConfig;
  lighting: LightingResult;
  electrical: ElectricalResult;
  water: WaterSupplyResult;
  pump: PumpResult;
  hvac: HvacResult;
  sanitation: SanitationResult;
  drainage: DrainageResult;
  fire: FireProtectionResult;
  lightningProtection: LightningProtectionResult;
  lowCurrent?: LowCurrentResult;
  schedule: EquipmentScheduleItem[];
  electricalInput?: ElectricalInput;
  waterInput?: WaterSupplyInput;
  pumpInput?: PumpInput;
  hvacInput?: HvacInput;
  sanitationInput?: SanitationInput;
  drainageInput?: DrainageInput;
  fireInput?: FireProtectionInput;
  lightningInput?: LightningProtectionInput;
}

type DocWithTable = jsPDF & { lastAutoTable?: { finalY: number } };

const NAVY: [number, number, number] = [15, 38, 66];
const BLUE: [number, number, number] = [29, 78, 216];
const SLATE_BG: [number, number, number] = [241, 245, 249];
const BORDER_GRAY: [number, number, number] = [203, 213, 225];
const TEXT_DARK: [number, number, number] = [15, 23, 42];
const TEXT_MUTED: [number, number, number] = [71, 85, 105];

function getFinalY(doc: jsPDF, fallback: number): number {
  const y = (doc as DocWithTable).lastAutoTable?.finalY;
  return typeof y === "number" ? y : fallback;
}

function drawRunningHeaderFooter(
  doc: jsPDF,
  projectName: string,
  sectionLabel: string,
  consultantName: string
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  doc.setFillColor(...NAVY);
  doc.rect(14, 10, pageWidth - 28, 8, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text(`LAPORAN PERENCANAAN MEP — ${projectName}`, 17, 15.2);
  doc.setFont("helvetica", "normal");
  doc.text(sectionLabel, pageWidth - 17, 15.2, { align: "right" });

  doc.setDrawColor(...BORDER_GRAY);
  doc.setLineWidth(0.3);
  doc.line(14, pageHeight - 13, pageWidth - 14, pageHeight - 13);
  doc.setFontSize(7.5);
  doc.setTextColor(...TEXT_MUTED);
  doc.text(`Konsultan MEP (Paten): ${consultantName}`, 14, pageHeight - 8.5);
}

function addSectionPage(
  doc: jsPDF,
  projectName: string,
  sectionLabel: string,
  consultantName: string
): number {
  doc.addPage();
  drawRunningHeaderFooter(doc, projectName, sectionLabel, consultantName);
  return 24;
}

function ensureSpace(
  doc: jsPDF,
  currentY: number,
  neededHeight: number,
  projectName: string,
  sectionLabel: string,
  consultantName: string
): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (currentY + neededHeight > pageHeight - 18) {
    return addSectionPage(doc, projectName, sectionLabel, consultantName);
  }
  return currentY;
}

function drawSubReportCover(
  doc: jsPDF,
  projectName: string,
  projectLocation: string,
  reportSubtitle: string,
  monthYearLabel: string,
  consultantName: string
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.addPage();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(...NAVY);
  doc.text("PROYEK", pageWidth / 2, 42, { align: "center" });

  const nameLines = doc.splitTextToSize(projectName.toUpperCase(), pageWidth - 48) as string[];
  doc.setFontSize(16);
  doc.text(nameLines, pageWidth / 2, 54, { align: "center" });

  doc.setFontSize(12);
  doc.setTextColor(...TEXT_MUTED);
  doc.text(projectLocation.toUpperCase(), pageWidth / 2, 54 + nameLines.length * 7 + 4, {
    align: "center",
  });

  doc.setDrawColor(...BLUE);
  doc.setLineWidth(0.6);
  doc.line(40, 96, pageWidth - 40, 96);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.setTextColor(...TEXT_DARK);
  doc.text("Laporan Perencanaan", pageWidth / 2, 118, { align: "center" });
  doc.setDrawColor(...TEXT_DARK);
  doc.setLineWidth(0.3);
  doc.line(pageWidth / 2 - 26, 120, pageWidth / 2 + 26, 120);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...NAVY);
  doc.text("Pekerjaan Instalasi", pageWidth / 2, 132, { align: "center" });
  doc.setFontSize(16);
  doc.setTextColor(...BLUE);
  doc.text(reportSubtitle, pageWidth / 2, 143, { align: "center" });

  // Signature box (matching PDF sub-cover style)
  doc.setDrawColor(...BORDER_GRAY);
  doc.setLineWidth(0.4);
  doc.line(pageWidth / 2 - 36, 206, pageWidth / 2 + 36, 206);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...NAVY);
  doc.text(consultantName, pageWidth / 2, 213, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...TEXT_MUTED);
  doc.text("Konsultan Perencana Mekanikal & Elektrikal (MEP)", pageWidth / 2, 219, {
    align: "center",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...TEXT_DARK);
  doc.text(monthYearLabel.toUpperCase(), pageWidth / 2, pageHeight - 30, { align: "center" });
}

function drawChapterBanner(
  doc: jsPDF,
  y: number,
  kicker: string,
  title: string,
  subtitle?: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const boxHeight = subtitle ? 18 : 13;

  doc.setFillColor(...SLATE_BG);
  doc.setDrawColor(...BLUE);
  doc.setLineWidth(0.8);
  doc.rect(14, y, pageWidth - 28, boxHeight, "F");
  doc.line(14, y, 14, y + boxHeight);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.8);
  doc.setTextColor(...BLUE);
  doc.text(kicker.toUpperCase(), 18, y + 5);

  doc.setFontSize(11.5);
  doc.setTextColor(...NAVY);
  doc.text(title, 18, y + 10.8);

  if (subtitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(subtitle, 18, y + 15.5);
  }

  return y + boxHeight + 4.5;
}

function drawSubHeading(
  doc: jsPDF,
  y: number,
  text: string,
  projectName: string,
  sectionLabel: string,
  consultantName: string
): number {
  const nextY = ensureSpace(doc, y, 13, projectName, sectionLabel, consultantName);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.8);
  doc.setTextColor(...NAVY);
  doc.text(text, 14, nextY);
  doc.setDrawColor(...BORDER_GRAY);
  doc.setLineWidth(0.35);
  doc.line(14, nextY + 1.4, doc.internal.pageSize.getWidth() - 14, nextY + 1.4);
  return nextY + 5.5;
}

function drawParagraph(
  doc: jsPDF,
  y: number,
  text: string,
  projectName: string,
  sectionLabel: string,
  consultantName: string,
  fontSize = 8.6
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const lines = doc.splitTextToSize(text, pageWidth - 28) as string[];
  const needed = lines.length * (fontSize * 0.43) + 2.5;
  const startY = ensureSpace(doc, y, needed, projectName, sectionLabel, consultantName);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(fontSize);
  doc.setTextColor(...TEXT_DARK);
  doc.text(lines, 14, startY);
  return startY + lines.length * (fontSize * 0.43) + 2.2;
}

function drawBullets(
  doc: jsPDF,
  y: number,
  items: string[],
  projectName: string,
  sectionLabel: string,
  consultantName: string
): number {
  let cursor = y;
  const pageWidth = doc.internal.pageSize.getWidth();
  for (const item of items) {
    const lines = doc.splitTextToSize(`- ${item}`, pageWidth - 34) as string[];
    const needed = lines.length * 3.9 + 1.2;
    cursor = ensureSpace(doc, cursor, needed, projectName, sectionLabel, consultantName);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.4);
    doc.setTextColor(...TEXT_DARK);
    doc.text(lines, 17, cursor);
    cursor += lines.length * 3.9 + 1.1;
  }
  return cursor + 1.5;
}

function renderStandardTable(
  doc: jsPDF,
  startY: number,
  head: string[],
  body: (string | number)[][],
  headFill: [number, number, number] = NAVY,
  columnStyles?: Record<
    number,
    {
      halign?: "left" | "center" | "right";
      cellWidth?: number;
      fontStyle?: "normal" | "bold" | "italic" | "bolditalic";
    }
  >
): number {
  autoTable(doc, {
    startY,
    head: [head],
    body,
    theme: "grid",
    margin: { left: 14, right: 14, top: 22, bottom: 18 },
    styles: {
      fontSize: 7.9,
      cellPadding: 2.1,
      textColor: TEXT_DARK,
      lineColor: BORDER_GRAY,
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: headFill,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.9,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles,
  });
  return getFinalY(doc, startY + 12) + 4.5;
}

export function exportEngineeringReportPdf(payload: PdfExportPayload) {
  const {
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
    lowCurrent,
    schedule,
    electricalInput,
    waterInput,
    pumpInput,
    hvacInput,
    sanitationInput,
    drainageInput,
    fireInput,
    lightningInput,
  } = payload;

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const consultantName = PATENTED_MEP_CONSULTANT;
  const typology = BUILDING_TYPOLOGIES[global.typology];
  const city = INDONESIAN_CITIES.find((c) => c.id === global.cityId);
  const stats = summarizeBuildingMasses(global.buildingMasses);

  const demandFactor = electricalInput?.demandFactor ?? 0.78;
  const powerFactor = electricalInput?.powerFactor ?? 0.85;
  const outdoorTempC = hvacInput?.outdoorTempC ?? city?.outdoorDesignTempC ?? 33.5;
  const indoorTempC = hvacInput?.indoorTempC ?? typology?.indoorDesignTempC ?? 24;
  const freshAirPerPerson = hvacInput?.freshAirCfmPerPerson ?? typology?.freshAirCfmPerPerson ?? 20;
  const pipeMaterialLabel = pumpInput
    ? PIPE_MATERIALS[pumpInput.pipeMaterialId]?.label ?? pumpInput.pipeMaterialId
    : "PPR / PVC";
  const cadBim = global.cadBimAnalysis;
  const replaceDkiJakarta = (text: string): string =>
    text
      .replace(/\bDKI\s*Jakarta\b/gi, "Gorontalo")
      .replace(/\bProvinsi\s+Gorontalo\b/gi, "Gorontalo");
  const pdfLocation = replaceDkiJakarta(global.projectLocation);
  const pdfProvince = replaceDkiJakarta(city?.province ?? "GORONTALO");
  const pdfCoverLocation =
    pdfLocation.toUpperCase() === pdfProvince.toUpperCase()
      ? pdfLocation.toUpperCase()
      : `${pdfLocation.toUpperCase()} — ${pdfProvince.toUpperCase()}`;
  const pdfApprovalPlaceDate = replaceDkiJakarta(global.approvalPlaceDate);
  const monthYearLabel = pdfApprovalPlaceDate || `Tahun ${global.projectYear}`;

  const buildingMasses =
    global.buildingMasses && global.buildingMasses.length > 0
      ? global.buildingMasses
      : [
          {
            id: "mass-1",
            name: "Massa 1 (Gedung Utama)",
            floorAreaM2: global.floorAreaM2,
            floorCount: global.floorCount,
            roofAreaM2: global.roofAreaM2,
            populationCount: global.populationCount,
          },
        ];

  const dataBangunanRows: (string | number)[][] = buildingMasses.map((m, idx) => [
    idx + 1,
    m.name,
    `${m.floorCount} Lantai (${formatInt(m.floorAreaM2)} m2/lt)`,
    formatInt(m.floorAreaM2 * m.floorCount),
    formatInt(m.populationCount),
    `0.00 s/d +${(m.floorCount * 4).toFixed(2)} m`,
  ]);
  dataBangunanRows.push([
    "-",
    "TOTAL BANGUNAN / KAWASAN",
    `Maks ${stats.maxFloorCount} Lantai (${stats.massCount} Massa)`,
    `${formatInt(stats.totalBuildingAreaM2)} m2`,
    `${formatInt(stats.totalPopulation)} Org`,
    "-",
  ]);

  // =========================================================================
  // HALAMAN 1: COVER UTAMA LAPORAN PERENCANAAN MEKANIKAL & ELEKTRIKAL
  // Mengikuti Halaman 1 contoh_laporan_compressed.pdf
  // =========================================================================
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 26, "F");
  doc.setFillColor(...BLUE);
  doc.rect(0, 26, pageWidth, 2.5, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text("DOKUMEN PERENCANAAN TEKNIS MEKANIKAL, ELEKTRIKAL & PLAMBING (MEP)", pageWidth / 2, 16, {
    align: "center",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(...NAVY);
  doc.text("PROYEK", pageWidth / 2, 46, { align: "center" });

  doc.setFontSize(17);
  const projectTitleLines = doc.splitTextToSize(
    global.projectName.toUpperCase(),
    pageWidth - 44
  ) as string[];
  doc.text(projectTitleLines, pageWidth / 2, 57, { align: "center" });

  const afterTitleY = 57 + projectTitleLines.length * 7.5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(...BLUE);
  doc.text(`${global.buildingTypeLabel} (${typology?.shortLabel ?? "GEDUNG"})`, pageWidth / 2, afterTitleY + 2, {
    align: "center",
  });
  doc.setTextColor(...TEXT_MUTED);
  doc.setFontSize(11);
  doc.text(
    pdfCoverLocation,
    pageWidth / 2,
    afterTitleY + 9,
    { align: "center" }
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...NAVY);
  doc.text("LAPORAN PERENCANAAN", pageWidth / 2, 108, { align: "center" });
  doc.text("MEKANIKAL DAN ELEKTRIKAL:", pageWidth / 2, 116, { align: "center" });

  const bulletItems = [
    "-  TATA UDARA DALAM GEDUNG (TUG)",
    "-  PLAMBING, DRAINASE & SANITASI (SDP)",
    "-  ARUS KUAT (LAK)",
    "-  ARUS LEMAH (LAL)",
  ];
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...TEXT_DARK);
  bulletItems.forEach((line, idx) => {
    doc.text(line, 56, 128 + idx * 8);
  });

  autoTable(doc, {
    startY: 168,
    head: [["RINGKASAN IDENTITAS & KAPASITAS DESAIN", "NILAI PERENCANAAN"]],
    body: [
      ["Kode Dokumen / Tahun", `${global.projectCode} / ${global.projectYear}`],
      [
        "Massa, Luas & Populasi",
        `${stats.massCount} Massa | Maks ${stats.maxFloorCount} Lt | ${formatInt(stats.totalBuildingAreaM2)} m2 | ${formatInt(stats.totalPopulation)} Org`,
      ],
      [
        "Tata Udara (TUG) & Plambing (SDP)",
        `${formatNum(hvac.totalCoolingTr, 1)} TR (${formatNum(hvac.totalCoolingPk, 0)} PK) | Air ${formatNum(water.totalDailyDemandQdM3, 2)} m3/hr | GWT ${formatNum(water.gwtTotalWithFireM3, 1)} m3`,
      ],
      [
        "Arus Kuat (LAK) & Arus Lemah (LAL)",
        `Demand ${formatNum(electrical.totalDemandKw, 1)} kW (Trafo ${electrical.recommendedTrafoKva} kVA) | ${lowCurrent ? `${lowCurrent.totalDetectorsWithSpare} Detektor / ${lowCurrent.totalCamerasWithSpare} CCTV` : "-"}`,
      ],
      ...(cadBim?.enabled
        ? [
            [
              "Input Geometri CAD / BIM",
              `${cadBim.sourceFormat} (${cadBim.fileName ?? "Terverifikasi"}) — Plafon ${cadBim.metrics.ceilingHeightM}m, WWR ${cadBim.metrics.windowWallRatioPct}%, Feeder ${cadBim.metrics.maxFeederLengthM}m`,
            ],
          ]
        : []),
    ],
    theme: "grid",
    margin: { left: 20, right: 20 },
    styles: { fontSize: 8.2, cellPadding: 2.6, textColor: TEXT_DARK },
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: "bold" },
    columnStyles: { 0: { cellWidth: 66, fontStyle: "bold" } },
  });

  doc.setFillColor(...NAVY);
  doc.rect(0, pageHeight - 40, pageWidth, 40, "F");
  doc.setTextColor(191, 219, 254);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.8);
  doc.text("KONSULTAN PERENCANA MEKANIKAL & ELEKTRIKAL (MEP):", pageWidth / 2, pageHeight - 29, {
    align: "center",
  });
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text(consultantName, pageWidth / 2, pageHeight - 20, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(monthYearLabel.toUpperCase(), pageWidth / 2, pageHeight - 10, { align: "center" });

  // =========================================================================
  // HALAMAN 2: DAFTAR PERHITUNGAN (L-01 s/d LAL), MASSA & ANALISIS CAD/BIM
  // =========================================================================
  const overviewSec = "DAFTAR PERHITUNGAN & REFERENSI (L-01)";
  let y = addSectionPage(doc, global.projectName, overviewSec, consultantName);
  y = drawChapterBanner(
    doc,
    y,
    "Lampiran L-01 & Indeks Laporan",
    "DAFTAR PERHITUNGAN M&E, DATA MASSA & BASIS REFERENSI SNI / BUKU",
    "Rekapitulasi seluruh lampiran teknis, analisis file CAD/BIM opsional & acuan pustaka"
  );

  y = renderStandardTable(
    doc,
    y,
    ["KODE", "MODUL PERHITUNGAN MEP", "ACUAN STANDAR & BUKU REFERENSI", "HASIL UTAMA"],
    [
      ["L-01", "Data Bangunan, Massa & Populasi", "Dokumen Proyek, SNI & Data CAD/BIM", `${stats.massCount} Massa, ${formatInt(stats.totalBuildingAreaM2)} m2, ${formatInt(stats.totalPopulation)} Org`],
      ["L-02", "Kebutuhan Air Bersih Per Hari (Qd)", "SNI 03-7065-2005 Tabel 1; Soufyan-Morimura (1991)", `${formatNum(water.totalDailyDemandQdM3, 2)} m3/hari | Qh-max ${formatNum(water.peakHourQhMaxM3, 2)} m3/jam`],
      ["L-03", "Kapasitas Tangki Bawah (GWT) & Atas", "SNI 03-7065-2005; Tyler G. Hicks; SNI 8153:2015", `GWT ${formatNum(water.gwtTotalWithFireM3, 1)} m3 | Roof Tank ${formatNum(water.roofTankVeM3, 1)} m3`],
      ["L-04", "Pompa Angkat / Transfer & Head Loss", "Hazen-Williams; Sularso (Pompa & Kompresor)", `${formatNum(pump.flowRateM3Hr, 2)} m3/jam | TDH ${formatNum(pump.totalDynamicHeadM, 1)} m (${pump.recommendedMotorKw} kW)`],
      ["L-05", "Kapasitas & Tekanan Pompa Booster", "Soufyan & Morimura (hal. 50); Sularso; SNI 8153", `${formatNum(pump.boosterFlowLpm, 0)} LPM | Head ${formatNum(pump.boosterHeadM, 1)} m (${pump.boosterMotorKw} kW)`],
      ["L-06", "Air Limbah & Tangki Septik / STP (80%)", "SNI 2398:2017; SNI 03-7065-2005; Permen LHK P.68", `${formatNum(sanitation.wastewaterFlowM3Day, 2)} m3/hr | Tank ${formatNum(sanitation.totalTankVolumeM3, 2)} m3`],
      ["L-07", "Sistem Air Hujan & Talang Atap", "SNI 03-6481-2000 Tabel 7.33.5; SNI 8153:2015; UPC", `${formatNum(drainage.totalRunoffLps, 2)} L/dtk | Tegak DN ${drainage.recommendedDownspoutMm} mm`],
      ["L-08", "Sumur Resapan Air Hujan (SRAH)", "SNI 03-2453-2002 (Metode Sunjoto)", `Vab ${formatNum(drainage.srahFloodVolumeM3, 2)} m3 -> ${drainage.srahRequiredUnits} Unit SRAH`],
      ["L-09", "Tata Udara Gedung (TUG / Cooling Load)", "SNI 03-6572-2001; SNI 6390:2020; ASHRAE; Carrier; SMACNA", `${formatInt(hvac.totalCoolingBtuHr)} BTU/jam (${formatNum(hvac.totalCoolingTr, 1)} TR / ${formatNum(hvac.totalCoolingPk, 0)} PK)`],
      ["L-10", "Tata Cahaya & Titik Lampu (LAK)", "SNI 6197:2020; SNI 03-6575-2001; Philips / DIALux", `${formatInt(lighting.totalLampCount)} Lampu | ${formatNum(lighting.totalBuildingLightingKw, 2)} kW (LPD ${formatNum(lighting.lpdWattPerM2, 2)} W/m2)`],
      ["L-11", "Proteksi Petir Eksternal", "SNI 03-7015-2004; IEC 62305; Metode Bola Bergulir", `${lightningProtection.protectionLevelLabel} | BC ${lightningProtection.recommendedBcCableMm2} mm2 (${lightningProtection.airTerminalCount} Air Term.)`],
      ["L-12", "Skedul Beban Listrik, KHA, Cap Bank & Trafo", "PUIL 2011/2020 (SNI 0225); SNI 04-7018-2004", `Demand ${formatNum(electrical.totalDemandKw, 1)} kW | Trafo ${electrical.recommendedTrafoKva} kVA | Genset ${electrical.recommendedGensetKva} kVA`],
      ["L-13", "Proteksi Kebakaran (APAR, Hydrant, Sprinkler)", "SNI 03-1745 & 3989; PerMenPU 26/PRT/M/2008; NFPA", `${fire.totalAparUnits} APAR | ${fire.totalIhbUnits} IHB | ${fire.totalSprinklerHeads} Sprinkler`],
      ...(lowCurrent
        ? [
            [
              "L-14",
              "Instalasi Arus Lemah (Fire Alarm, EVAC, PABX, CCTV)",
              "SNI 03-3985-2000; NFPA 72; Tabel Erlang-B; Perkap 01/2005",
              `${lowCurrent.totalDetectorsWithSpare} Detektor | Amp ${lowCurrent.recommendedAmplifierW}W | ${lowCurrent.pabxSpec} | ${lowCurrent.totalCamerasWithSpare} Cam`,
            ],
          ]
        : []),
    ],
    NAVY,
    { 0: { cellWidth: 13, fontStyle: "bold" } }
  );

  if (cadBim?.enabled) {
    y = drawSubHeading(doc, y, "Analisis Input File CAD / BIM (DWG / DXF / Revit) — Opsional", global.projectName, overviewSec, consultantName);
    y = renderStandardTable(
      doc,
      y,
      ["PARAMETER EKSTRAKSI CAD / BIM", "NILAI TERVERIFIKASI", "DAMPAK PADA PERHITUNGAN MEP"],
      [
        ["Format & Nama File", `${cadBim.sourceFormat} — ${cadBim.fileName ?? "-"} (${cadBim.fileVersionInfo ?? "-"})`, `Status: ${cadBim.parseStatus} (Skala unit CAD: ${cadBim.cadUnitScale})`],
        ["Geometri Bangunan Terbaca", `Luas ${formatInt(cadBim.metrics.totalAreaM2)} m2 | Tinggi Gedung ${cadBim.metrics.buildingHeightM} m | Plafon ${cadBim.metrics.ceilingHeightM} m`, "Menentukan tinggi gantung h (L-10), static head pompa (L-04) & faktor tinggi detektor (L-14)"],
        ["Rasio Bukaan Kaca (WWR) & Feeder", `WWR Kaca ${cadBim.metrics.windowWallRatioPct}% | Feeder Terjauh ${cadBim.metrics.maxFeederLengthM} m`, "Menentukan beban radiasi kaca HVAC (L-09) & susut tegangan PUIL <= 4% (L-12)"],
      ],
      BLUE,
      { 0: { cellWidth: 50, fontStyle: "bold" } }
    );
  }

  // =========================================================================
  // BAGIAN 1: LAPORAN PERENCANAAN TATA UDARA DALAM GEDUNG (TUG)
  // =========================================================================
  drawSubReportCover(
    doc,
    global.projectName,
    pdfLocation,
    "TATA UDARA GEDUNG (TUG)",
    monthYearLabel,
    consultantName
  );

  const tugSec = "BAGIAN 1 — TATA UDARA GEDUNG (TUG)";
  y = addSectionPage(doc, global.projectName, tugSec, consultantName);
  y = drawChapterBanner(
    doc,
    y,
    "Laporan Perencanaan 1",
    "PEKERJAAN INSTALASI TATA UDARA GEDUNG (TUG)",
    "Mengikuti sistematika: 1. Umum · 2. Maksud & Tujuan · 3. Standar · 4. Kriteria · 5. Perhitungan · 6. Cara Kerja"
  );

  y = drawSubHeading(doc, y, "1. UMUM (1.1 Data Proyek · 1.2 Fungsi Bangunan · 1.3 Data Bangunan)", global.projectName, tugSec, consultantName);
  y = drawParagraph(
    doc,
    y,
    `1.1 Data Proyek: ${global.projectName}, berlokasi di ${pdfLocation}. 1.2 Fungsi Bangunan: Bangunan ini difungsikan sebagai ${global.buildingTypeLabel} terdiri atas ${stats.massCount} massa bangunan dengan tinggi maksimum ${stats.maxFloorCount} lantai (luas total ${formatInt(stats.totalBuildingAreaM2)} m2) dan populasi desain ${formatInt(stats.totalPopulation)} orang.`,
    global.projectName,
    tugSec,
    consultantName
  );
  y = renderStandardTable(
    doc,
    y,
    ["NO", "MASSA BANGUNAN", "JUMLAH LANTAI & LUAS/LT", "TOTAL LUAS (m2)", "POPULASI", "KETINGGIAN PEIL"],
    dataBangunanRows,
    NAVY,
    { 0: { halign: "center", cellWidth: 10 }, 3: { halign: "right" }, 4: { halign: "right" } }
  );

  y = drawSubHeading(doc, y, "2. MAKSUD DAN TUJUAN & 3. STANDAR PERATURAN SERTA REFERENSI", global.projectName, tugSec, consultantName);
  y = drawBullets(
    doc,
    y,
    [
      "Maksud & Tujuan: Mengkondisikan temperatur (DB), kelembaban relatif (RH), pasokan oksigen/fresh air serta ventilasi mekanis agar nyaman bagi penghuni dan aman bagi peralatan.",
      "Standar & Peraturan (3.1): SNI 03-6572-2001 (Pasal 4.4.1 & 4.4.2 Ventilasi & Pengkondisian Udara), SNI 6390:2020 (Konservasi Energi Tata Udara), SNI 03-6571-2001 (Pengendalian Asap Kebakaran Ps. 5.3 Pressurasi Tangga), SNI 19-6470-2000, SNI 03-6420-2000, SNI 03-6769-2000 (Ps. 9.2), PUIL 2020 & PerMenPU No. 26/PRT/M/2008.",
      "Referensi Buku & Pedoman (3.2): Handbook of Air Conditioning (Carrier), SMACNA HVAC Duct Construction Standard (1985), ASHRAE Handbook Fundamentals & Std. 62.1 (Indoor Air Quality), ASHRAE GRP 158 Ps. 5, Mechanical & Electrical Equipment for Buildings (William J. McGuinness Sect. 16.8), serta Program Perhitungan Beban Pendingin (DK-BIM / Daikin).",
    ],
    global.projectName,
    tugSec,
    consultantName
  );

  y = drawSubHeading(doc, y, "4. KRITERIA PERANCANGAN TATA UDARA (4.1 s/d 4.12)", global.projectName, tugSec, consultantName);
  y = renderStandardTable(
    doc,
    y,
    ["KRITERIA PERANCANGAN (TUG)", "SPESIFIKASI / NILAI DESAIN & REFERENSI"],
    [
      [`4.2 Kondisi Udara Luar (${replaceDkiJakarta(city?.name ?? pdfLocation)})`, `Dry Bulb ${formatNum(outdoorTempC, 1)} degC | Wet Bulb 28-32 degC | RH 80-90% (SNI 6390:2020)`],
      ["4.3 Kondisi Udara Dalam Ruang", `Ruang Kerja / Utama: ${formatNum(indoorTempC, 1)} +/- 2 degC dan 50 - 60% RH`],
      ["4.4 Kecepatan Ducting (Equal Friction)", "Ducting utama maks 10 m/s (statis <= 7.5 mmWG); Diffuser suplai 2.0-3.5 m/s; Grille balik 1.5-3.0 m/s"],
      ["4.5 Pertukaran Udara (SNI 03-6572-2001 Tbl 4.4.1)", "Toilet: 12 ACH | Storage/Koridor: 8 ACH | Parkir: 6 ACH | Ruang Mesin: 15 ACH"],
      ["4.7 Penyelamatan Asap (PerMenPU 26/2008)", "Tekanan tangga kebakaran 0.12 - 0.19 in wg (maks 50 Pa); Pressurized fan kabel tahan api FRC 2 jam @ 200 degC"],
      ["4.8 - 4.9 Aktivitas & Fresh Air (Tbl 4.4.2)", `Kerja ringan; Pasokan udara segar ${freshAirPerPerson} CFM/orang (Total ${formatInt(hvac.totalFreshAirCmh)} CMH Fresh Air)`],
      ["4.12 U-Value Struktur Arsitektur", "Dinding bata 150mm: 2.76 W/m2.K | Atap beton 150mm: 1.136 W/m2.K | Lantai: 2.32 W/m2.K | Kaca T-Sunlux 8mm: 4.8 W/m2.K (SC=0.35)"],
    ],
    BLUE,
    { 0: { cellWidth: 64, fontStyle: "bold" } }
  );

  y = drawSubHeading(doc, y, "5. PERHITUNGAN BEBAN PENDINGIN (LAMPIRAN L-09) & 6. CARA KERJA SISTEM", global.projectName, tugSec, consultantName);
  const hvacRows = (hvac.loadBreakdown ?? []).map((b) => [
    b.category,
    formatInt(b.btuHr),
    `${formatNum(b.sharePct, 1)}%`,
  ]);
  hvacRows.push(["Subtotal + Safety Factor 10%", `${formatInt(hvac.subtotalBtuHr)} + ${formatInt(hvac.safetyFactorBtuHr)}`, "-"]);
  hvacRows.push(["TOTAL BEBAN PENDINGIN DESAIN", `${formatInt(hvac.totalCoolingBtuHr)} BTU/jam (${formatNum(hvac.totalCoolingTr, 2)} TR / ${formatNum(hvac.totalCoolingPk, 1)} PK)`, "100.0%"]);

  y = renderStandardTable(
    doc,
    y,
    ["KOMPONEN BEBAN PENDINGIN (SNI 6390:2020 / ASHRAE)", "BEBAN (BTU/JAM)", "PORSI"],
    hvacRows,
    NAVY,
    { 1: { halign: "right" }, 2: { halign: "right" } }
  );

  if (hvac.roomResults && hvac.roomResults.length > 0) {
    y = drawSubHeading(doc, y, "TABEL BEBAN PENDINGIN & KEBUTUHAN AC PER RUANGAN (DATA EXCEL)", global.projectName, tugSec, consultantName);
    y = renderStandardTable(
      doc,
      y,
      ["NO", "MASSA / LANTAI", "NAMA RUANGAN", "LUAS (m2)", "ORG", "QTY", "FRESH AIR", "BTU/JAM", "PK", "REKOMENDASI UNIT AC"],
      hvac.roomResults.map((r, idx) => [
        idx + 1,
        `${r.massName} / ${r.floorLabel}`,
        r.roomName,
        formatNum(r.areaM2, 1),
        r.occupantsCount,
        r.quantity,
        `${formatInt(r.freshAirCmh * r.quantity)} CMH`,
        formatInt(r.coolingBtuHrAllQty),
        formatNum(r.coolingPkAllQty, 1),
        r.recommendedAcUnit,
      ]),
      BLUE,
      {
        0: { halign: "center", cellWidth: 8 },
        3: { halign: "right" },
        4: { halign: "center" },
        5: { halign: "center" },
        6: { halign: "right" },
        7: { halign: "right" },
        8: { halign: "right" },
      }
    );
  }

  y = drawParagraph(
    doc,
    y,
    `6. Uraian Cara Kerja Sistem: Rekomendasi sistem ${hvac.recommendedSystem} dengan estimasi daya listrik kompresor ${formatNum(hvac.estimatedCompressorElecKw, 2)} kW serta kapasitas exhaust mekanis toilet/utilitas sebesar ${formatInt(hvac.exhaustAirCmh)} CMH. Saat PLN padam, unit disuplai Genset; saat kebakaran, exhaust ruangan & AC normal diputus oleh MCFA sedangkan pressurized fan tangga & smoke extract fan diaktifkan otomatis.`,
    global.projectName,
    tugSec,
    consultantName
  );

  // =========================================================================
  // BAGIAN 2: LAPORAN PERENCANAAN PLAMBING, DRAINASE & SANITASI (SDP)
  // =========================================================================
  drawSubReportCover(
    doc,
    global.projectName,
    pdfLocation,
    "PLAMBING, DRAINASE & SANITASI (SDP)",
    monthYearLabel,
    consultantName
  );

  const sdpSec = "BAGIAN 2 — PLAMBING, DRAINASE & SANITASI (SDP)";
  y = addSectionPage(doc, global.projectName, sdpSec, consultantName);
  y = drawChapterBanner(
    doc,
    y,
    "Laporan Perencanaan 2",
    "PEKERJAAN INSTALASI PLAMBING, DRAINASE & SANITASI (SDP)",
    "Mengikuti sistematika: 1. Umum · 2.2 Standar & Buku Referensi · 2.3 Kriteria · 2.4 Perhitungan · Lampiran 1 s/d 8"
  );

  y = drawSubHeading(doc, y, "2.2 STANDAR, PERATURAN & BUKU REFERENSI PLAMBING", global.projectName, sdpSec, consultantName);
  y = drawBullets(
    doc,
    y,
    [
      "Standar SNI (2.2.1): SNI 03-7065-2005 (Tata Cara Perencanaan Sistem Plambing), SNI 8153:2015 (Sistem Plambing pada Bangunan Gedung), SNI 03-6481-2000 (Plambing BAP & Pipa Air Hujan), SNI 03-6373-2000 (Sistem Ven), SNI 03-2453-2002 (Sumur Resapan Air Hujan), dan SNI 2398:2017 (Tangki Septik / STP).",
      "Referensi Buku Teknis (2.2.2): Soufyan & Morimura (1991, Perancangan dan Pemeliharaan Sistem Plambing, hal. 50-51 & 174), Sularso & Haruo Tahara (Pompa dan Kompresor), Tyler G. Hicks (Standard Handbook of Engineering Calculations), Rodger Walker, H.E. Bovay, G.S. Birdie, dan Uniform Plumbing Code (UPC).",
    ],
    global.projectName,
    sdpSec,
    consultantName
  );

  y = drawSubHeading(doc, y, "2.3 KRITERIA PERANCANGAN AIR BERSIH, AIR KOTOR, VEN & AIR HUJAN", global.projectName, sdpSec, consultantName);
  y = drawBullets(
    doc,
    y,
    [
      "Air Bersih (2.3.1): Batas kecepatan aliran dalam pipa 0,9 - 2,0 m/detik (Soufyan & Morimura, 1991 hal. 51). Sisa tekanan alat plambing min 0,7 bar (statik maks 4-5 bar, hal. 50). Material pipa air bersih PPR PN-10/20.",
      "Air Kotor & Kotoran (2.3.2): Batas kecepatan 0,6 - 1,2 m/detik (Soufyan & Morimura hal. 174). Kemiringan pipa air kotor <= DN 80 min 1/50 dan >= DN 100 min 1/100 (SNI 03-6481-2000 hal. 75). Air kotor dapur melewati Grease Trap menuju STP (80% air bersih).",
      "Sistem Ven (2.3.3): Menggunakan ven tunggal, ven lup dan ven pipa tegak (SNI 03-6481-2000 Tabel 7.34.3 hal. 106), diameter minimum 32 mm (atau 40 mm untuk closet 100 mm).",
      "Air Hujan (2.3.4): Berdasarkan curah hujan desain kota & luasan atap mengacu SNI 03-6481-2000 Tabel 7.33.5 hal. 105; limpasan dialirkan ke Sumur Resapan Air Hujan (SRAH) sesuai SNI 03-2453-2002.",
    ],
    global.projectName,
    sdpSec,
    consultantName
  );

  y = drawSubHeading(doc, y, "LAMPIRAN 1 s/d 4: AIR BERSIH, GWT & ROOF TANK, POMPA TRANSFER & BOOSTER", global.projectName, sdpSec, consultantName);
  y = renderStandardTable(
    doc,
    y,
    ["LAMPIRAN", "URAIAN PERHITUNGAN & REFERENSI BUKU/SNI", "HASIL PERHITUNGAN"],
    [
      ["Lamp. 1 (L-02)", `Pemakaian Air Bersih (${formatInt(waterInput?.occupantsCount ?? stats.totalPopulation)} org x ${waterInput?.unitConsumptionLiters ?? typology?.waterDemandLPerCapita ?? 50} L + ${waterInput?.lossFactorPercent ?? 20}% loss) [SNI 03-7065 Tbl 1]`, `Qn = ${formatInt(water.netDailyDemandLiters)} L/hr | Qd = ${formatNum(water.totalDailyDemandQdM3, 2)} m3/hr`],
      ["Lamp. 1 (L-02)", "Debit Rata-rata (Qh), Jam Puncak (Qh-max) & Menit Puncak (Qm-max)", `Qh ${formatNum(water.averageHourlyQhM3, 2)} m3/j | Qh-max ${formatNum(water.peakHourQhMaxM3, 2)} m3/j | Qm-max ${formatNum(water.peakMinuteQmMaxLpm, 1)} LPM`],
      ["Lamp. 2 (L-03)", "Kapasitas Tangki Bawah (GWT = Domestik + Cadangan Kebakaran)", `GWT Domestik ${formatNum(water.gwtDomesticM3, 2)} m3 | Total dgn Fire Reserve = ${formatNum(water.gwtTotalWithFireM3, 2)} m3`],
      ["Lamp. 2 (L-03)", "Kapasitas Tangki Atas (Roof Tank Ve = (Qp - Qmax)Tp + Qpu.Tpu)", `VE = ${formatNum(water.roofTankVeM3, 2)} m3 (Pompa Pengisi ${formatNum(water.transferPumpFlowLpm, 1)} LPM)`],
      ["Lamp. 3 (L-04)", `Pompa Angkat LP-1,2 (${pipeMaterialLabel} DN ${pump.dischargePipeMm} mm, v = ${formatNum(pump.velocityMs, 2)} m/dtk) [Hazen-Williams & Sularso]`, `Q = ${formatNum(pump.flowRateM3Hr, 2)} m3/j | Hf=${formatNum(pump.frictionLossM, 2)}m + Hm=${formatNum(pump.minorLossM, 2)}m -> TDH ${formatNum(pump.totalDynamicHeadM, 1)} m | Motor ${pump.recommendedMotorKw} kW (1D+1S)`],
      ["Lamp. 4 (L-05)", "Pompa Booster Lantai Atas BP-1,2 (Parallel Alternate 1D + 1S)", `Q = ${formatNum(pump.boosterFlowLpm, 0)} LPM | Head ${formatNum(pump.boosterHeadM, 1)} m | Daya 2 x ${pump.boosterMotorKw} kW`],
    ],
    NAVY,
    { 0: { cellWidth: 24, fontStyle: "bold" } }
  );

  y = drawSubHeading(doc, y, "LAMPIRAN 5 s/d 8: AIR HUJAN, TALANG ATAP, SUMUR RESAPAN (SRAH) & STP", global.projectName, sdpSec, consultantName);
  y = renderStandardTable(
    doc,
    y,
    ["LAMPIRAN", "PERHITUNGAN DRAINASE HUJAN, SRAH & STP", "HASIL PERHITUNGAN & DIMENSI"],
    [
      ["Lamp. 5 (L-07)", `Limpasan Air Hujan Rasional (C=${drainageInput?.runoffCoeffC ?? 0.9}, I=${drainageInput?.rainfallIntensityMmHr ?? global.rainfallIntensityMmHr} mm/j, Atap=${formatInt(drainageInput?.catchmentAreaM2 ?? stats.totalRoofAreaM2)} m2)`, `Q = ${formatNum(drainage.totalRunoffLps, 2)} L/dtk (${formatNum(drainage.totalRunoffM3Hr, 2)} m3/j)`],
      ["Lamp. 6 (L-07)", "Tabel Beban Maksimum Talang Atap (SNI 03-6481-2000 Tbl 7.33.5 hal. 105)", `${drainageInput?.downspoutCount ?? "-"} Pipa Tegak DN ${drainage.recommendedDownspoutMm} mm | Kolektor Datar DN ${drainage.recommendedHorizontalPipeMm} mm`],
      ["Lamp. 7 (L-08)", "Kolam Sumur Resapan Air Hujan (SRAH) [SNI 03-2453-2002 Metode Sunjoto]", `Vol. Banjir Vab = ${formatNum(drainage.srahFloodVolumeM3, 2)} m3 -> ${drainage.srahRequiredUnits} Unit SRAH (@ ${formatNum(drainage.srahSingleUnitVolumeM3, 2)} m3)`],
      ["Lamp. 8 (L-06)", "Kapasitas Air Buangan / STP / Tangki Septik (80% Air Bersih) [SNI 2398:2017]", `Debit Limbah = ${formatNum(sanitation.wastewaterFlowM3Day, 2)} m3/hr | Vol. Tank ${formatNum(sanitation.totalTankVolumeM3, 2)} m3 (${sanitation.recLengthM}x${sanitation.recWidthM}x${sanitation.recDepthM} m)`],
    ],
    BLUE,
    { 0: { cellWidth: 24, fontStyle: "bold" } }
  );

  // =========================================================================
  // BAGIAN 3: LAPORAN PERENCANAAN ARUS KUAT (LAK), PENERANGAN, PETIR & KEBAKARAN
  // =========================================================================
  drawSubReportCover(
    doc,
    global.projectName,
    pdfLocation,
    "LISTRIK ARUS KUAT (LAK), PENERANGAN & PROTEKSI",
    monthYearLabel,
    consultantName
  );

  const lakSec = "BAGIAN 3 — LISTRIK ARUS KUAT (LAK) & PROTEKSI";
  y = addSectionPage(doc, global.projectName, lakSec, consultantName);
  y = drawChapterBanner(
    doc,
    y,
    "Laporan Perencanaan 3",
    "PEKERJAAN INSTALASI LISTRIK ARUS KUAT (LAK), PENERANGAN, PETIR & KEBAKARAN",
    "Mengikuti sistematika: Dasar Perencanaan · Sumber Daya PLN/Genset · Pembumian · KHA/Cap Bank/Drop Voltage · Penerangan"
  );

  y = drawSubHeading(doc, y, "2. DASAR PERENCANAAN, PEMBUMIAN & 3. SUMBER DAYA LISTRIK", global.projectName, lakSec, consultantName);
  y = drawBullets(
    doc,
    y,
    [
      "Dasar Hukum & SNI (2.2): UU No. 30/2009 (Ketenagalistrikan), PP No. 70/2009 (Konservasi Energi), Permen ESDM No. 5 & 10/2021, SNI 04-0225-2011 / PUIL 2020, SNI 03-7015-2004 (Proteksi Petir), SNI 6197:2020 & SNI 03-6575-2001 (Penerangan), SNI 03-6574-2001 (Pencahayaan Darurat min 2 jam), PerMenPU 26/PRT/M/2008 & SNI 03-1745/3989 (Kebakaran).",
      "Konsep Pembumian (2.5): Sistem pembumian pengaman (PP) terpisah dengan jarak antar bak kontrol >= 20 m — Pentanahan Panel Tegangan Rendah PHBTR & Netral/Body Genset maksimal R <= 2 Ohm; Pentanahan Petir & Elektronik maksimal R <= 1 Ohm.",
      "Sumber Daya & Kebakaran (3.1 - 4.5): Suplai utama PLN melalui Gardu ke PUTR/MDB, cadangan Diesel Genset Silent Type otomatis via AMF/ATS. Saat kebakaran: MCFA memutus beban AC normal dan tetap menghidupkan pompa pemadam, pressurized fan & smoke extract menggunakan kabel tahan api (FRC).",
    ],
    global.projectName,
    lakSec,
    consultantName
  );

  y = drawSubHeading(doc, y, "LAMPIRAN 1 s/d 3: TABEL BEBAN LISTRIK (L-12), KHA, KAPASITOR BANK & DROP VOLTAGE", global.projectName, lakSec, consultantName);
  const elecRows = electrical.breakdown.map((b) => [
    b.name,
    formatNum(b.connectedKw, 2),
    formatNum(b.demandKw, 2),
  ]);
  elecRows.push([
    "GRAND TOTAL BEBAN LISTRIK GEDUNG",
    `${formatNum(electrical.totalConnectedKw, 2)} kW`,
    `${formatNum(electrical.totalDemandKw, 2)} kW`,
  ]);

  y = renderStandardTable(
    doc,
    y,
    ["PANEL / KELOMPOK BEBAN LISTRIK", "DAYA TERPASANG (kW)", "DAYA TERPAKAI / DEMAND (kW)"],
    elecRows,
    NAVY,
    { 1: { halign: "right" }, 2: { halign: "right" } }
  );

  y = renderStandardTable(
    doc,
    y,
    ["ANALISIS DISTRIBUSI ARUS KUAT (PUIL 2020)", "HASIL PERHITUNGAN & REFERENSI"],
    [
      ["Sistem Tegangan, DF & Faktor Daya", `${electricalInput?.systemPhase === "1-PHASE" ? "1-Fasa 220V" : "3-Fasa 380/220V"} | DF = ${demandFactor} | cos phi = ${powerFactor}`],
      ["Daya Semu & Arus Nominal (In)", `S = ${formatNum(electrical.totalApparentKva, 2)} kVA | In = ${formatNum(electrical.nominalCurrentA, 1)} A (KHA min 1.25x In [PUIL Tbl 7.3])`],
      ["Pengaman Utama MDB & Kabel Feeder", `${electrical.breakerType} ${electrical.recommendedBreakerA} A | ${electrical.cableType} ${electrical.recommendedCableMm2} [SPLN 43-1 / Supreme]`],
      ["Drop Voltage Feeder Terjauh (L = " + (electrical.maxFeederLengthM ?? 45) + " m)", `Delta V = ${formatNum(electrical.voltageDropPercent ?? 1.2, 2)}% (Batas Maks PUIL Ps. 4.2.3 <= 4.0%)`],
      ["Kapasitor Bank (Qc = P(tan phi1 - tan phi2))", `${electrical.capacitorBankKvar ?? 25} kVAR (Koreksi cos phi menuju 0.95)`],
      ["Daya Penyambungan Trafo PLN & Genset", `Trafo ${electrical.recommendedTrafoKva} kVA (Load ${formatNum(electrical.trafoLoadingPercent, 1)}%) | Genset ${electrical.recommendedGensetKva} kVA [SNI 04-7018]`],
    ],
    BLUE,
    { 0: { cellWidth: 68, fontStyle: "bold" } }
  );

  y = drawSubHeading(doc, y, "LAMPIRAN 4 & 5: PENERANGAN (L-10), PROTEKSI PETIR (L-11) & KEBAKARAN (L-13)", global.projectName, lakSec, consultantName);
  y = renderStandardTable(
    doc,
    y,
    ["KODE", "PERHITUNGAN PENCAHAYAAN, PETIR & KEBAKARAN", "HASIL DESAIN"],
    [
      ["L-10", `Penerangan (${lighting.mode === "EXCEL_ROOMS" ? `Per Ruangan Excel/CAD: ${lighting.totalRoomTypes} Tipe / ${lighting.totalImportedRoomsQty} Ruang` : "Zona Tipikal"} [SNI 6197:2020 & DIALux])`, `${formatInt(lighting.totalLampCount)} Lampu | ${formatNum(lighting.totalBuildingLightingKw, 2)} kW | ${formatNum(lighting.actualLux, 0)} lx | LPD ${formatNum(lighting.lpdWattPerM2, 2)} W/m2 (${lighting.sniStatus})`],
      ["L-11", `Proteksi Petir Eksternal (Td=${lightningInput?.thunderstormDaysTd ?? "-"}, Ae=${formatInt(lightningProtection.equivalentAreaAeM2)} m2) [SNI 03-7015-2004]`, `Nd = ${formatNum(lightningProtection.annualStrikeFrequencyNd, 4)} /th | ${lightningProtection.protectionLevelLabel} | ${lightningProtection.airTerminalCount} Air Term. | BC ${lightningProtection.recommendedBcCableMm2} mm2 (R <= 1 Ohm)`],
      ["L-13", `APAR, IHB & Pillar Hydrant (${fireInput?.hazardClass ?? "RINGAN"}) [SNI 03-1745-2000 & Permenaker 04/1980]`, `${fire.totalAparUnits} APAR (${fire.aparSpec}) | ${fire.totalIhbUnits} IHB | ${fire.pillarHydrantUnits} Pilar Hydrant (${fire.hydrantFlowGpm} GPM)`],
      ["L-13", `Sprinkler Otomatis & Cadangan Air Pemadam [SNI 03-3989-2000 & PerMenPU 26/2008]`, `${fire.totalSprinklerHeads} Head Sprinkler (${fire.sprinklerFlowGpm} GPM) | Fire Tank ${formatNum(fire.totalFireReserveM3, 1)} m3 (${fire.firePumpSpec})`],
    ],
    NAVY,
    { 0: { cellWidth: 16, fontStyle: "bold" } }
  );

  if (lighting.roomResults && lighting.roomResults.length > 0) {
    const roomRows = lighting.roomResults.map((r, idx) => [
      idx + 1,
      `${r.massName} / ${r.floorLabel}`,
      r.roomName,
      formatNum(r.areaM2, 1),
      r.quantity,
      r.lampCountPerRoom,
      r.totalLampCount,
      formatNum(r.lpdWattPerM2, 2),
      r.sniStatus,
    ]);
    y = renderStandardTable(
      doc,
      y,
      ["NO", "MASSA / LANTAI", "NAMA RUANGAN", "LUAS (m2)", "QTY", "LMP/RG", "TOT LMP", "LPD", "SNI"],
      roomRows,
      BLUE,
      {
        0: { halign: "center", cellWidth: 9 },
        3: { halign: "right" },
        4: { halign: "center" },
        5: { halign: "center" },
        6: { halign: "right" },
        7: { halign: "right" },
        8: { halign: "center" },
      }
    );
  }

  // =========================================================================
  // BAGIAN 4: LAPORAN PERENCANAAN ARUS LEMAH (LAL)
  // Mengikuti bagian ke-4 contoh_laporan_compressed.pdf
  // =========================================================================
  if (lowCurrent) {
    drawSubReportCover(
      doc,
      global.projectName,
      pdfLocation,
      "ARUS LEMAH (LAL) — FIRE ALARM, TATA SUARA, PABX & CCTV",
      monthYearLabel,
      consultantName
    );

    const lalSec = "BAGIAN 4 — INSTALASI ARUS LEMAH (LAL)";
    y = addSectionPage(doc, global.projectName, lalSec, consultantName);
    y = drawChapterBanner(
      doc,
      y,
      "Laporan Perencanaan 4",
      "PEKERJAAN INSTALASI ARUS LEMAH (LAL)",
      "2. Penginderaan Kebakaran · 3. Tata Suara/EVAC · 4. Telepon/PABX (Erlang-B) · 5. CCTV & NVR"
    );

    y = drawSubHeading(doc, y, "DASAR STANDAR & REFERENSI INSTALASI ARUS LEMAH", global.projectName, lalSec, consultantName);
    y = drawBullets(
      doc,
      y,
      [
        "Fire Alarm (2.2): SNI 03-3985-2000 (Tata Cara Perencanaan Sistem Deteksi & Alarm Kebakaran, Bab 5 Tbl 3 faktor ketinggian plafon & Bab 11 hal. 39), NFPA 72 (2016), SNI 04-7018/7019 (Pasokan Darurat) & PerMenPU 26/PRT/M/2008. Kabel instalasi FRC 2x1,5 mm2 & NYA.",
        "Tata Suara / EVAC (3.2): Tegangan 100 VDC high-impedance line; SNI 03-3985-2000 Ps. 12.2.8.3 (UPS 1 kVA + surge arrester & pentanahan <= 1 Ohm), NFPA 72 & NEC 2011. Kriteria SPL suara = (SPLO + 10 log P) - 20 log R > Noise Level 70 dB.",
        "Telepon & CCTV (4.1 & 5.1): UU No. 32/1999 & PP 52/2000 (Telekomunikasi), Tabel Trafik Erlang-B (Lampiran 1 LAL), PUIL 2020 (SNI 0225), Perkap Metro Jaya No. 01/2005 (CCTV), kabel UTP CAT.6 & IP Camera NVR.",
      ],
      global.projectName,
      lalSec,
      consultantName
    );

    y = drawSubHeading(doc, y, "PERHITUNGAN INSTALASI ARUS LEMAH (FIRE ALARM, TATA SUARA, PABX & CCTV)", global.projectName, lalSec, consultantName);
    y = renderStandardTable(
      doc,
      y,
      ["SUB-SISTEM LAL", "PARAMETER & METODE HITUNG SNI / BUKU", "HASIL PERHITUNGAN"],
      [
        ["2. Penginderaan Kebakaran", `Tinggi plafon ${formatNum(lowCurrent.ceilingHeightM, 1)} m (Faktor Tbl 3 SNI 03-3985 = ${lowCurrent.heightMultiplierPct}%) | Cakupan Smoke 92 m2 & Heat 46 m2`, `${lowCurrent.smokeDetectors} Smoke + ${lowCurrent.heatDetectors} Heat -> Total ${lowCurrent.totalDetectorsWithSpare} Detektor (dgn Spare 20%), ${lowCurrent.manualCallPoints} TPM/Bell, MCFA ${lowCurrent.mcfaZones} Zona + UPS ${lowCurrent.fireAlarmUpsKva} kVA`],
        ["3. Tata Suara & EVAC", `Ceiling ${lowCurrent.ceilingSpeakers} bh (3W) + Box ${lowCurrent.boxSpeakers} bh (6W) + Horn ${lowCurrent.hornSpeakers} bh (15W) = ${lowCurrent.soundTotalWatt} W + 20%`, `Power Amplifier ${lowCurrent.recommendedAmplifierW} W | SPL @3m = ${lowCurrent.splAt3mDb} dB (> 70 dB) + UPS ${lowCurrent.soundUpsKva} kVA`],
        ["4. Telepon & PABX (Erlang-B)", `${lowCurrent.telephoneExtensions} Ext aktif + 20% Spare = ${lowCurrent.telephoneWithSpare} Ext | Trafik E = n.h/T = ${lowCurrent.erlangTrafficE} Erlang`, `${lowCurrent.pabxSpec} (${lowCurrent.recommendedTrunkLines} Line CO/PTT + Autodial MCFA)`],
        ["5. Instalasi CCTV & NVR", `Dome Indoor ${lowCurrent.indoorCameras} + Fixed Outdoor ${lowCurrent.outdoorCameras} (+ 20% Spare)`, `${lowCurrent.totalCamerasWithSpare} Kamera IP (UTP CAT.6) | ${lowCurrent.nvr16ChUnits} Unit NVR 16-Channel (Recording 30 hari)`],
      ],
      NAVY,
      { 0: { cellWidth: 38, fontStyle: "bold" } }
    );
  }

  // =========================================================================
  // HALAMAN PENUTUP: EQUIPMENT SCHEDULE & PENGESAHAN KONSULTAN MEP PATEN
  // =========================================================================
  const schedSection = "EQUIPMENT SCHEDULE & PENGESAHAN";
  y = addSectionPage(doc, global.projectName, schedSection, consultantName);
  y = drawChapterBanner(
    doc,
    y,
    "Penutup Laporan",
    "REKAPITULASI PERALATAN UTAMA (EQUIPMENT SCHEDULE) & PENGESAHAN",
    "Ringkasan seluruh peralatan TUG, SDP, LAK, LAL beserta referensi standar SNI"
  );

  y = renderStandardTable(
    doc,
    y,
    ["SISTEM", "TAG", "DESKRIPSI PERALATAN UTAMA", "QTY", "KAPASITAS / SPESIFIKASI", "STANDAR"],
    schedule.map((item) => [
      item.system,
      item.tag,
      item.description,
      item.qty,
      item.capacity,
      item.standardRef,
    ]),
    NAVY,
    {
      0: { cellWidth: 28, fontStyle: "bold" },
      1: { cellWidth: 18 },
      3: { cellWidth: 16, halign: "center" },
    }
  );

  y = ensureSpace(doc, y + 4, 48, global.projectName, schedSection, consultantName);
  const sigBoxX = pageWidth - 96;
  doc.setDrawColor(...BORDER_GRAY);
  doc.setFillColor(...SLATE_BG);
  doc.roundedRect(sigBoxX, y, 82, 42, 2, 2, "FD");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...TEXT_DARK);
  doc.text(pdfApprovalPlaceDate, sigBoxX + 41, y + 7, { align: "center" });
  doc.text("Konsultan Perencana Mekanikal & Elektrikal,", sigBoxX + 41, y + 12.5, {
    align: "center",
  });

  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.4);
  doc.line(sigBoxX + 10, y + 30, sigBoxX + 72, y + 30);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(...NAVY);
  doc.text(consultantName, sigBoxX + 41, y + 35.5, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...TEXT_MUTED);
  doc.text("Ahli / Konsultan MEP", sigBoxX + 41, y + 39.5, { align: "center" });

  // Page numbering
  const totalPages = doc.getNumberOfPages();
  for (let p = 2; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(`Halaman ${p} dari ${totalPages}`, pageWidth - 14, pageHeight - 8.5, {
      align: "right",
    });
  }

  const safeName = (global.projectCode || "MEP-SNI")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .toLowerCase();
  doc.save(`laporan-mep-${safeName}.pdf`);
}
