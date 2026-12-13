import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  applyBghAutoSync,
  createDefaultBghState,
  evaluateBghAssessment,
  generateBghRksNarrative,
  type BghAssessmentResult,
  type BghState,
} from "./bgh";
import { PATENTED_MEP_CONSULTANT, summarizeBuildingMasses } from "./defaults";
import { BUILDING_TYPOLOGIES, INDONESIAN_CITIES, PIPE_MATERIALS } from "./presets";
import type {
  DrainageInput,
  DrainageResult,
  ElectricalInput,
  ElectricalResult,
  ElevatorInput,
  ElevatorResult,
  EquipmentScheduleItem,
  FireProtectionInput,
  FireProtectionResult,
  FormulaStep,
  GlobalProjectConfig,
  HvacInput,
  HvacResult,
  LightingInput,
  LightingResult,
  LightningProtectionInput,
  LightningProtectionResult,
  LowCurrentResult,
  OttvInput,
  OttvResult,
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
  elevator?: ElevatorResult;
  ottv?: OttvResult;
  schedule: EquipmentScheduleItem[];
  lightingInput?: LightingInput;
  electricalInput?: ElectricalInput;
  waterInput?: WaterSupplyInput;
  pumpInput?: PumpInput;
  hvacInput?: HvacInput;
  sanitationInput?: SanitationInput;
  drainageInput?: DrainageInput;
  fireInput?: FireProtectionInput;
  lightningInput?: LightningProtectionInput;
  elevatorInput?: ElevatorInput;
  ottvInput?: OttvInput;
  bghState?: BghState;
  bghAssessment?: BghAssessmentResult;
  bghRksNarrative?: string;
}

type DocWithTable = jsPDF & { lastAutoTable?: { finalY: number } };

const DARK_INK: [number, number, number] = [15, 23, 42];
const HEADER_RULE: [number, number, number] = [15, 38, 66];
const ACCENT_BLUE: [number, number, number] = [29, 78, 216];
const TABLE_GRAY_BG: [number, number, number] = [243, 244, 246];
const BORDER_GRAY: [number, number, number] = [148, 163, 184];
const TEXT_MUTED: [number, number, number] = [71, 85, 105];

interface TocEntry {
  label: string;
  level: 0 | 1 | 2;
  targetPage?: number;
}

interface ReportContext {
  doc: jsPDF;
  projectName: string;
  projectLocation: string;
  buildingTypeLabel: string;
  typologyLabel: string;
  consultantName: string;
  monthYearLabel: string;
  sectionLabel: string;
  contentStartPdfPage: number;
  maxFloorCount: number;
  totalBuildingAreaM2: number;
  totalPopulation: number;
  massSummaryRows: (string | number)[][];
}

function toPdfSafeText(input: string | number | undefined | null): string {
  if (input === undefined || input === null) return "-";
  return String(input)
    .replace(/Σ/g, "Sigma ")
    .replace(/Φ/g, "Phi")
    .replace(/Δ/g, "Delta ")
    .replace(/φ/g, "phi")
    .replace(/ϕ/g, "phi")
    .replace(/α/g, "alpha")
    .replace(/√/g, "akar ")
    .replace(/⌈/g, "ceil(")
    .replace(/⌉/g, ")")
    .replace(/≤/g, "<=")
    .replace(/≥/g, ">=")
    .replace(/→/g, "->")
    .replace(/≈/g, "~=")
    .replace(/±/g, "+/-")
    .replace(/•/g, "-")
    .replace(/▪/g, "-")
    .replace(/×/g, "x")
    .replace(/–|—/g, "-")
    .replace(/²/g, "2")
    .replace(/³/g, "3")
    .replace(/º/g, " deg")
    .replace(/°/g, " deg")
    .replace(/Ω|Ω/g, "Ohm");
}

function getFinalY(doc: jsPDF, fallback: number): number {
  const y = (doc as DocWithTable).lastAutoTable?.finalY;
  return typeof y === "number" ? y : fallback;
}

function drawFooterNumber(doc: jsPDF, relativePageNum: number) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...DARK_INK);
  doc.text(String(relativePageNum), pageWidth - 16, pageHeight - 10, { align: "right" });
}

function startNewContentPage(ctx: ReportContext): number {
  ctx.doc.addPage();
  const relPage = ctx.doc.getNumberOfPages() - ctx.contentStartPdfPage + 1;
  drawFooterNumber(ctx.doc, relPage);
  return 20;
}

function ensureSpace(ctx: ReportContext, y: number, neededHeight: number): number {
  const pageHeight = ctx.doc.internal.pageSize.getHeight();
  if (y + neededHeight > pageHeight - 18) {
    return startNewContentPage(ctx);
  }
  return y;
}

function currentRelPage(ctx: ReportContext): number {
  return ctx.doc.getNumberOfPages() - ctx.contentStartPdfPage + 1;
}

/**
 * Menggambar cover pembatas sub-laporan persis seperti Halaman 6 / 88 / 113 / 155 pada referensi PDF.
 */
function drawSubReportCover(
  doc: jsPDF,
  projectName: string,
  projectLocation: string,
  sectionTitle: string,
  consultantName: string,
  monthYearLabel: string
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.addPage();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(...DARK_INK);
  doc.text("PROYEK", pageWidth / 2, 42, { align: "center" });

  const nameLines = doc.splitTextToSize(
    toPdfSafeText(projectName.toUpperCase()),
    pageWidth - 48
  ) as string[];
  doc.text(nameLines, pageWidth / 2, 52, { align: "center" });

  doc.text(
    toPdfSafeText(projectLocation.toUpperCase()),
    pageWidth / 2,
    52 + nameLines.length * 7.2 + 2,
    { align: "center" }
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.text("Laporan Perencanaan", pageWidth / 2, 118, { align: "center" });
  doc.setDrawColor(...DARK_INK);
  doc.setLineWidth(0.35);
  doc.line(pageWidth / 2 - 22, 119.5, pageWidth / 2 + 22, 119.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("Pekerjaan Instalasi", pageWidth / 2, 128, { align: "center" });
  const subLines = doc.splitTextToSize(
    toPdfSafeText(sectionTitle.toUpperCase()),
    pageWidth - 46
  ) as string[];
  doc.text(subLines, pageWidth / 2, 136, { align: "center" });

  // Blok Konsultan MEP (menggantikan blok penanggung jawab dengan nama konsultan paten)
  doc.setDrawColor(...DARK_INK);
  doc.setLineWidth(0.35);
  doc.line(pageWidth / 2 - 26, 204, pageWidth / 2 + 26, 204);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text(toPdfSafeText(consultantName), pageWidth / 2, 203, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  doc.text("Konsultan Perencana Mekanikal & Elektrikal (MEP)", pageWidth / 2, 210, {
    align: "center",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(toPdfSafeText(monthYearLabel.toUpperCase()), pageWidth / 2, pageHeight - 36, {
    align: "center",
  });
}

function drawReportSectionBanner(
  ctx: ReportContext,
  partTitle: string,
  subTitle: string
): number {
  const { doc } = ctx;
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 18;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(...DARK_INK);
  doc.text("LAPORAN PERENCANAAN", pageWidth / 2, y, { align: "center" });
  y += 6;
  doc.setFontSize(11);
  doc.text(toPdfSafeText(partTitle.toUpperCase()), pageWidth / 2, y, { align: "center" });
  y += 6.2;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  const pLines = doc.splitTextToSize(
    toPdfSafeText(ctx.projectName.toUpperCase()),
    pageWidth - 44
  ) as string[];
  doc.text(pLines, pageWidth / 2, y, { align: "center" });
  y += pLines.length * 5.4 + 0.5;
  doc.text(toPdfSafeText(ctx.projectLocation.toUpperCase()), pageWidth / 2, y, { align: "center" });
  y += 4;
  doc.setDrawColor(...DARK_INK);
  doc.setLineWidth(0.8);
  doc.line(18, y, pageWidth - 18, y);
  if (subTitle) {
    y += 4.5;
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(toPdfSafeText(subTitle), pageWidth / 2, y, { align: "center" });
  }
  return y + 7;
}

function drawMainSectionHeading(
  ctx: ReportContext,
  y: number,
  num: string,
  title: string,
  toc?: TocEntry[]
): number {
  const cursor = ensureSpace(ctx, y, 12);
  if (toc) {
    const entry = toc.find((t) => t.label.startsWith(`${num} `) || t.label === `${num}. ${title}`);
    if (entry && !entry.targetPage) entry.targetPage = currentRelPage(ctx);
  }
  ctx.doc.setFont("helvetica", "bold");
  ctx.doc.setFontSize(9.8);
  ctx.doc.setTextColor(...DARK_INK);
  ctx.doc.text(toPdfSafeText(num), 18, cursor);
  ctx.doc.text(toPdfSafeText(title.toUpperCase()), 30, cursor);
  return cursor + 6;
}

function drawSubSectionHeading(
  ctx: ReportContext,
  y: number,
  code: string,
  title: string,
  toc?: TocEntry[]
): number {
  const cursor = ensureSpace(ctx, y, 10);
  if (toc) {
    const entry = toc.find((t) => t.label.startsWith(`${code} `));
    if (entry && !entry.targetPage) entry.targetPage = currentRelPage(ctx);
  }
  ctx.doc.setFont("helvetica", "bold");
  ctx.doc.setFontSize(9.1);
  ctx.doc.setTextColor(...DARK_INK);
  ctx.doc.text(toPdfSafeText(code), 18, cursor);
  ctx.doc.text(toPdfSafeText(title), 30, cursor);
  return cursor + 5;
}

function drawBodyParagraph(
  ctx: ReportContext,
  y: number,
  text: string,
  leftIndent = 30,
  fontSize = 8.7
): number {
  const pageWidth = ctx.doc.internal.pageSize.getWidth();
  const maxWidth = pageWidth - leftIndent - 18;
  const lines = ctx.doc.splitTextToSize(toPdfSafeText(text), maxWidth) as string[];
  const lineH = fontSize * 0.44;
  const startY = ensureSpace(ctx, y, lines.length * lineH + 2.5);

  ctx.doc.setFont("helvetica", "normal");
  ctx.doc.setFontSize(fontSize);
  ctx.doc.setTextColor(...DARK_INK);
  ctx.doc.text(lines, leftIndent, startY);
  return startY + lines.length * lineH + 2.4;
}

function drawLetteredList(
  ctx: ReportContext,
  y: number,
  items: { prefix: string; title?: string; body: string }[],
  prefixX = 30,
  textX = 37
): number {
  let cursor = y;
  const pageWidth = ctx.doc.internal.pageSize.getWidth();
  const maxWidth = pageWidth - textX - 18;
  for (const item of items) {
    const content = item.title ? `${item.title}: ${item.body}` : item.body;
    const lines = ctx.doc.splitTextToSize(toPdfSafeText(content), maxWidth) as string[];
    const needed = lines.length * 3.9 + 2;
    cursor = ensureSpace(ctx, cursor, needed);
    ctx.doc.setFont("helvetica", item.title ? "bold" : "normal");
    ctx.doc.setFontSize(8.6);
    ctx.doc.setTextColor(...DARK_INK);
    ctx.doc.text(toPdfSafeText(item.prefix), prefixX, cursor);
    ctx.doc.setFont("helvetica", "normal");
    ctx.doc.text(lines, textX, cursor);
    cursor += lines.length * 3.9 + 1.8;
  }
  return cursor + 1.5;
}

function renderReportTable(
  doc: jsPDF,
  startY: number,
  head: string[],
  body: (string | number)[][],
  headFill: [number, number, number] = HEADER_RULE,
  columnStyles?: Record<
    number,
    {
      halign?: "left" | "center" | "right";
      cellWidth?: number;
      fontStyle?: "normal" | "bold" | "italic" | "bolditalic";
    }
  >,
  leftMargin = 18
): number {
  const safeHead = head.map((h) => toPdfSafeText(h));
  const safeBody = body.map((row) => row.map((cell) => toPdfSafeText(cell)));

  autoTable(doc, {
    startY,
    head: [safeHead],
    body: safeBody,
    theme: "grid",
    margin: { left: leftMargin, right: 16, top: 18, bottom: 18 },
    styles: {
      fontSize: 7.7,
      cellPadding: 1.9,
      textColor: DARK_INK,
      lineColor: BORDER_GRAY,
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: headFill,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.7,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles,
  });
  return getFinalY(doc, startY + 12) + 4;
}

function renderSectionStepsTable(
  ctx: ReportContext,
  y: number,
  headingCode: string,
  headingTitle: string,
  steps: FormulaStep[]
): number {
  if (!steps || steps.length === 0) return y;
  let cursor = drawSubSectionHeading(ctx, y, headingCode, headingTitle);
  const rows = steps.map((s, i) => [
    i + 1,
    s.label,
    `${s.formula}\nSubstitusi: ${s.substitution}`,
    `${s.result}${s.reference ? `\n[${s.reference}]` : ""}`,
  ]);
  cursor = renderReportTable(
    ctx.doc,
    cursor,
    ["NO", "TAHAPAN PERHITUNGAN", "RUMUS & SUBSTITUSI NILAI", "HASIL & STANDAR ACUAN"],
    rows,
    ACCENT_BLUE,
    {
      0: { halign: "center", cellWidth: 9 },
      1: { cellWidth: 40, fontStyle: "bold" },
      3: { cellWidth: 50 },
    }
  );
  return cursor;
}

function drawAppendixDividerPage(ctx: ReportContext) {
  const pageWidth = ctx.doc.internal.pageSize.getWidth();
  const pageHeight = ctx.doc.internal.pageSize.getHeight();
  ctx.doc.addPage();
  drawFooterNumber(ctx.doc, currentRelPage(ctx));
  ctx.doc.setFont("helvetica", "bold");
  ctx.doc.setFontSize(15);
  ctx.doc.setTextColor(...DARK_INK);
  ctx.doc.text("L  A  M  P  I  R  A  N", pageWidth / 2, pageHeight * 0.42, { align: "center" });
}

function drawAppendixBadgeHeader(
  ctx: ReportContext,
  badgeTitle: string,
  mainHeading: string,
  subHeading?: string
): number {
  const pageWidth = ctx.doc.internal.pageSize.getWidth();
  ctx.doc.addPage();
  let y = 18;
  ctx.doc.setDrawColor(...DARK_INK);
  ctx.doc.setLineWidth(0.5);
  ctx.doc.rect(pageWidth / 2 - 22, y - 5.5, 44, 8);
  ctx.doc.setFont("helvetica", "bold");
  ctx.doc.setFontSize(10.5);
  ctx.doc.setTextColor(...DARK_INK);
  ctx.doc.text(toPdfSafeText(badgeTitle), pageWidth / 2, y, { align: "center" });

  y += 10;
  ctx.doc.setFontSize(11);
  ctx.doc.text(toPdfSafeText(mainHeading.toUpperCase()), pageWidth / 2, y, { align: "center" });
  if (subHeading) {
    y += 5.5;
    ctx.doc.setFont("helvetica", "normal");
    ctx.doc.setFontSize(8.5);
    ctx.doc.setTextColor(...TEXT_MUTED);
    ctx.doc.text(toPdfSafeText(subHeading), pageWidth / 2, y, { align: "center" });
  }
  drawFooterNumber(ctx.doc, currentRelPage(ctx));
  return y + 7;
}

/**
 * Menggambar DAFTAR ISI kosong terlebih dahulu lalu diisi ulang nomor halamannya setelah seluruh bab ter-render.
 */
function renderTocPage(
  doc: jsPDF,
  tocPageNum: number,
  entries: TocEntry[],
  appendices: { code: string; desc: string }[]
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setPage(tocPageNum);
  let y = 26;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(...DARK_INK);
  doc.text("DAFTAR ISI", 18, y);
  doc.setFontSize(9.5);
  doc.text("Halaman", pageWidth - 18, y, { align: "right" });
  y += 9;

  for (const item of entries) {
    if (y > 245) break;
    const indent = item.level === 0 ? 18 : item.level === 1 ? 30 : 38;
    doc.setFont("helvetica", item.level === 0 ? "bold" : "normal");
    doc.setFontSize(item.level === 0 ? 9.2 : 8.5);
    doc.setTextColor(...DARK_INK);
    const labelSafe = toPdfSafeText(item.label);
    doc.text(labelSafe, indent, y);

    const pageStr = item.targetPage ? String(item.targetPage) : "-";
    const textW = doc.getTextWidth(labelSafe);
    const dotStartX = indent + textW + 2;
    const dotEndX = pageWidth - 26;
    if (dotEndX > dotStartX + 4) {
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...TEXT_MUTED);
      let dx = dotStartX;
      while (dx < dotEndX) {
        doc.text(".", dx, y);
        dx += 2.0;
      }
    }
    doc.setFont("helvetica", item.level === 0 ? "bold" : "normal");
    doc.setTextColor(...DARK_INK);
    doc.text(pageStr, pageWidth - 18, y, { align: "right" });
    y += item.level === 0 ? 5.6 : 4.5;
  }

  y += 4;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...DARK_INK);
  doc.text("LAMPIRAN :", 18, y);
  y += 6;
  doc.setFontSize(8.6);
  for (const app of appendices) {
    if (y > 276) break;
    doc.setFont("helvetica", "bold");
    doc.text(toPdfSafeText(app.code), 18, y);
    doc.setFont("helvetica", "normal");
    doc.text(toPdfSafeText(app.desc), 42, y);
    y += 4.6;
  }
}

/**
 * Bab 1. UMUM (1.1 Data Proyek, 1.2 Fungsi Bangunan, 1.3 Data Bangunan) bersama di setiap bagian laporan.
 */
function renderGeneralChapter1(
  ctx: ReportContext,
  partHeaderTitle: string,
  toc: TocEntry[]
): number {
  let y = drawReportSectionBanner(ctx, partHeaderTitle, "");
  y = drawMainSectionHeading(ctx, y, "1.", "UMUM", toc);
  y = drawSubSectionHeading(ctx, y, "1.1.", "DATA PROYEK", toc);
  y = drawBodyParagraph(ctx, y, `Nama Proyek   : ${ctx.projectName}`, 30);
  y = drawBodyParagraph(ctx, y, `Lokasi        : ${ctx.projectLocation}`, 30);

  y = drawSubSectionHeading(ctx, y, "1.2.", "FUNGSI BANGUNAN", toc);
  y = drawBodyParagraph(
    ctx,
    y,
    `Bangunan ini secara umum difungsikan sebagai ${ctx.buildingTypeLabel} (${ctx.typologyLabel}) terdiri atas ${ctx.massSummaryRows.length - 1} massa bangunan dengan ketinggian maksimum ${ctx.maxFloorCount} lantai (total luas lantai ${formatInt(ctx.totalBuildingAreaM2)} m2 dan populasi desain ${formatInt(ctx.totalPopulation)} orang).`,
    30
  );

  y = drawSubSectionHeading(ctx, y, "1.3.", "DATA BANGUNAN", toc);
  y = renderReportTable(
    ctx.doc,
    y,
    ["No", "Massa / Lantai", "Fungsi / Rincian Ruang", "Luas Lantai (m2)", "Populasi (Org)", "Ketinggian Peil"],
    ctx.massSummaryRows,
    HEADER_RULE,
    {
      0: { halign: "center", cellWidth: 10 },
      3: { halign: "right" },
      4: { halign: "right" },
      5: { halign: "center" },
    }
  );
  return y;
}

export function resolveBghReportPayload(payload: PdfExportPayload): {
  state: BghState;
  assessment: BghAssessmentResult;
  rksNarrative: string;
} {
  if (payload.bghState && payload.bghAssessment) {
    return {
      state: payload.bghState,
      assessment: payload.bghAssessment,
      rksNarrative:
        payload.bghRksNarrative ??
        generateBghRksNarrative(payload.bghState, payload.bghAssessment),
    };
  }
  const stats = summarizeBuildingMasses(payload.global.buildingMasses);
  const cad = payload.global.cadBimAnalysis;
  const baseState = createDefaultBghState({
    projectName: payload.global.projectName,
    location: payload.global.projectLocation,
    totalFloorAreaM2: stats.totalBuildingAreaM2,
    mainElectricalKva: Number(payload.electrical.totalApparentKva.toFixed(1)),
    floorCount: stats.maxFloorCount,
  });
  const syncedState = applyBghAutoSync(baseState, {
    projectName: payload.global.projectName,
    location: payload.global.projectLocation,
    totalFloorAreaM2: stats.totalBuildingAreaM2,
    floorCount: stats.maxFloorCount,
    mainElectricalKva: payload.electrical.totalApparentKva,
    ottvWm2: payload.ottv ? Number(payload.ottv.overallOttvWm2.toFixed(2)) : undefined,
    wwrPercent: payload.ottv
      ? Number(
          (cad?.enabled ? cad.metrics.windowWallRatioPct : payload.ottv.averageWwrPercent).toFixed(
            1
          )
        )
      : undefined,
    rainCatchmentM2: payload.drainageInput?.catchmentAreaM2 ?? stats.totalRoofAreaM2,
    rainRetentionM3: Number(payload.drainage.srahFloodVolumeM3.toFixed(2)),
    rainDurationHr: payload.drainageInput?.rainDurationHr,
    srahRequiredUnits: payload.drainage.srahRequiredUnits,
    hasPassiveVentilationRooms: payload.hvac.roomResults?.some(
      (r) => r.recommendedAcUnit.includes("Exhaust") || r.recommendedAcUnit.includes("Terbuka")
    )
      ? true
      : undefined,
    acTempC: payload.hvacInput?.indoorTempC,
    hasFreshAirSupply: payload.hvac.totalFreshAirCfm > 0,
    lightingPass: payload.lighting.sniStatus === "PASS",
    hasElevatorAnalysis: payload.elevator ? payload.elevator.finalUnitCount >= 0 : undefined,
    elevatorVvvf: payload.elevatorInput ? payload.elevatorInput.driveType !== "HYDRAULIC" : undefined,
    pdamActive: payload.water.pdamSupplyQsM3 > 0,
    hasBioStp: payload.sanitationInput?.systemType === "BIO_STP",
  });
  const assessment = evaluateBghAssessment(syncedState);
  return {
    state: syncedState,
    assessment,
    rksNarrative: generateBghRksNarrative(syncedState, assessment),
  };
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
    elevator,
    ottv,
    schedule,
    lightingInput,
    electricalInput,
    waterInput,
    pumpInput,
    hvacInput,
    sanitationInput,
    drainageInput,
    fireInput,
    lightningInput,
    elevatorInput,
    ottvInput,
  } = payload;
  const resolvedBgh = resolveBghReportPayload(payload);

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
    `${m.name} (${m.floorCount} Lt)`,
    `${global.buildingTypeLabel} — ${formatInt(m.floorAreaM2)} m2/lt`,
    formatInt(m.floorAreaM2 * m.floorCount),
    formatInt(m.populationCount),
    `+/- 0.000 s/d +${(m.floorCount * 4).toFixed(3)} m`,
  ]);
  dataBangunanRows.push([
    "-",
    "TOTAL",
    `${stats.massCount} Massa Bangunan (Maks ${stats.maxFloorCount} Lantai)`,
    formatInt(stats.totalBuildingAreaM2),
    formatInt(stats.totalPopulation),
    "-",
  ]);

  // =========================================================================
  // HALAMAN 1: COVER UTAMA (MENGIKUTI HALAMAN 1 FILE REFERENSI)
  // =========================================================================
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...DARK_INK);
  doc.text("PROYEK", pageWidth / 2, 40, { align: "center" });

  const projectLines = doc.splitTextToSize(
    toPdfSafeText(global.projectName.toUpperCase()),
    pageWidth - 46
  ) as string[];
  doc.setFontSize(15.5);
  doc.text(projectLines, pageWidth / 2, 50, { align: "center" });
  const afterTitleY = 50 + projectLines.length * 7.5;
  doc.setFontSize(14);
  doc.text(toPdfSafeText(pdfCoverLocation), pageWidth / 2, afterTitleY + 2, { align: "center" });

  doc.setFontSize(13.5);
  doc.text("LAPORAN PERENCANAAN", pageWidth / 2, 118, { align: "center" });
  doc.text("MEKANIKAL DAN ELEKTRIKAL:", pageWidth / 2, 125.5, { align: "center" });

  const mainBullets = [
    "-  TATA UDARA DALAM GEDUNG (TUG)",
    "-  PLAMBING, DRAINASE & SANITASI (SDP)",
    "-  ARUS KUAT (LAK)",
    "-  ARUS LEMAH (LAL)",
    "-  BANGUNAN GEDUNG HIJAU (BGH)",
  ];
  doc.setFontSize(11.5);
  mainBullets.forEach((line, idx) => {
    doc.text(line, 58, 136 + idx * 7);
  });

  // Ringkasan identifikasi konsultan & kode proyek di bagian bawah cover (menggantikan lampiran sertifikat personal)
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...TEXT_MUTED);
  doc.text(`Kode Dokumen: ${toPdfSafeText(global.projectCode)} | Tahun DED: ${global.projectYear}`, pageWidth / 2, 186, {
    align: "center",
  });
  doc.setDrawColor(...DARK_INK);
  doc.setLineWidth(0.35);
  doc.line(pageWidth / 2 - 34, 212, pageWidth / 2 + 34, 212);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...DARK_INK);
  doc.text(toPdfSafeText(consultantName), pageWidth / 2, 210.5, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  doc.text("Konsultan Perencana Mekanikal & Elektrikal (MEP)", pageWidth / 2, 218, {
    align: "center",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(toPdfSafeText(monthYearLabel.toUpperCase()), pageWidth / 2, pageHeight - 36, {
    align: "center",
  });

  // =========================================================================
  // HALAMAN 2: INDEKS LAPORAN (L-01 s/d L-17) & REKAP CAD/BIM / HUJAN
  // =========================================================================
  doc.addPage();
  let y = 22;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...DARK_INK);
  doc.text("RINGKASAN EKSEKUTIF, INDEKS LAMPIRAN (L-01 s/d L-17) & STANDAR SNI TERBARU", 18, y);
  y += 4;
  doc.setDrawColor(...DARK_INK);
  doc.setLineWidth(0.6);
  doc.line(18, y, pageWidth - 16, y);
  y += 6;

  y = renderReportTable(
    doc,
    y,
    ["KODE", "MODUL PERHITUNGAN MEP", "ACUAN STANDAR SNI TERBARU & BUKU REFERENSI", "HASIL PERENCANAAN UTAMA"],
    [
      ["L-01", "Data Bangunan, Massa & Populasi", "PP No. 16/2021; Permen PUPR 21/2021 (BGH)", `${stats.massCount} Massa | ${formatInt(stats.totalBuildingAreaM2)} m2 | ${formatInt(stats.totalPopulation)} Org`],
      ["L-02", "Kebutuhan Air Bersih Per Hari (Qd)", "SNI 8153:2015; SNI 03-7065-2005; Soufyan-Morimura", `${formatNum(water.totalDailyDemandQdM3, 2)} m3/hr | Qh-max ${formatNum(water.peakHourQhMaxM3, 2)} m3/j`],
      ["L-03", "Kapasitas Tangki Bawah (GWT) & Atas", "SNI 8153:2015; SNI 03-7065-2005; Tyler G. Hicks", `GWT ${formatNum(water.gwtTotalWithFireM3, 1)} m3 | Roof Tank ${formatNum(water.roofTankVeM3, 1)} m3`],
      ["L-04", "Pompa Angkat / Transfer & Head Loss", "SNI 8153:2015; Hazen-Williams; Sularso & Tahara", `${formatNum(pump.flowRateM3Hr, 2)} m3/j | TDH ${formatNum(pump.totalDynamicHeadM, 1)} m (${pump.recommendedMotorKw} kW)`],
      ["L-05", "Kapasitas & Tekanan Pompa Booster", "SNI 8153:2015; Soufyan & Morimura (hal. 50)", `${formatNum(pump.boosterFlowLpm, 0)} LPM | Head ${formatNum(pump.boosterHeadM, 1)} m (${pump.boosterMotorKw} kW)`],
      ["L-06", "Air Limbah & Tangki Septik / STP (80%)", "SNI 2398:2017; SNI 8153:2015; Permen LHK P.68/2016", `${formatNum(sanitation.wastewaterFlowM3Day, 2)} m3/hr | Vol. ${formatNum(sanitation.totalTankVolumeM3, 2)} m3`],
      ["L-07", "Sistem Air Hujan & Talang Atap", "SNI 8153:2015; SNI 03-6481-2000 Tbl 7.33.5", `${formatNum(drainage.totalRunoffLps, 2)} L/dtk | Tegak DN ${drainage.recommendedDownspoutMm} mm`],
      ["L-08", "Sumur Resapan Air Hujan (SRAH)", "SNI 03-2453-2002 (Metode Hidrolika Sunjoto)", `Vab ${formatNum(drainage.srahFloodVolumeM3, 2)} m3 -> ${drainage.srahRequiredUnits} Unit SRAH`],
      ["L-09", "Tata Udara Gedung (Cooling Load / TUG)", "SNI 6390:2020; SNI 6389:2020; SNI 03-6572-2001; ASHRAE", `${formatInt(hvac.totalCoolingBtuHr)} BTU/j (${formatNum(hvac.totalCoolingTr, 1)} TR / ${formatNum(hvac.totalCoolingPk, 0)} PK)`],
      ["L-10", "Tata Cahaya & Titik Lampu (LAK)", "SNI 6197:2020; SNI 03-6575-2001; SNI 03-6574-2001", `${formatInt(lighting.totalLampCount)} Lampu | ${formatNum(lighting.totalBuildingLightingKw, 2)} kW | LPD ${formatNum(lighting.lpdWattPerM2, 2)} (${lighting.sniStatus})`],
      ["L-11", "Proteksi Petir Eksternal", "SNI 03-7015-2004; IEC 62305 (Bola Bergulir)", `${lightningProtection.protectionLevelLabel} | BC ${lightningProtection.recommendedBcCableMm2} mm2 (${lightningProtection.airTerminalCount} Air Term.)`],
      ["L-12", "Skedul Beban Listrik, KHA, Cap Bank & Trafo", "SNI 0225:2020 (PUIL 2020); SNI 04-7018-2004", `Demand ${formatNum(electrical.totalDemandKw, 1)} kW | Trafo ${electrical.recommendedTrafoKva} kVA | Genset ${electrical.recommendedGensetKva} kVA`],
      ["L-13", "Proteksi Kebakaran (APAR, Hydrant, Sprinkler)", "SNI 3989:2024; SNI 03-1745-2000; SNI 03-6570-2001", `${fire.totalAparUnits} APAR | ${fire.totalIhbUnits} IHB | ${fire.totalSprinklerHeads} Sprinkler`],
      ...(lowCurrent
        ? [
            [
              "L-14",
              "Instalasi Arus Lemah (Alarm, EVAC, PABX, CCTV)",
              "SNI 03-3985-2000; NFPA 72; Erlang-B; Perkap 01/2005",
              `${lowCurrent.totalDetectorsWithSpare} Detektor | Amp ${lowCurrent.recommendedAmplifierW}W | ${lowCurrent.pabxSpec} | ${lowCurrent.totalCamerasWithSpare} Cam`,
            ],
          ]
        : []),
      ...(elevator
        ? [
            [
              "L-15",
              "Transportasi Vertikal / Kebutuhan Lift",
              "SNI 03-6573-2001; PUIL 2020 (SNI 0225:2020)",
              `${elevator.finalUnitCount} Unit (${elevator.isManualCount ? "Manual" : "Auto SNI"}) | ${elevator.nominalPersonsPerCar} Org | HC5 ${elevator.actualHc5Percent}% | ${elevator.totalDemandKw} kW`,
            ],
          ]
        : []),
      ...(ottv
        ? [
            [
              "L-16",
              "Audit OTTV Selubung Bangunan",
              "SNI 6389:2020 (Batas Maks <= 35 W/m2)",
              `OTTV ${formatNum(ottv.overallOttvWm2, 2)} W/m2 (${ottv.sniStatus}) | WWR ${formatNum(ottv.averageWwrPercent, 1)}% | Fasad ${formatInt(ottv.totalFacadeAreaM2)} m2`,
            ],
          ]
        : []),
      [
        "L-17",
        "Audit & Perencanaan Bangunan Gedung Hijau (BGH)",
        "Permen PUPR No. 21 Tahun 2021 (31 Kriteria MEP)",
        `${resolvedBgh.assessment.mandatoryPassed}/${resolvedBgh.assessment.mandatoryTotal} Wajib (${resolvedBgh.assessment.mandatoryCompliancePct}%) | Bonus +${resolvedBgh.assessment.totalBonusPoints}/${resolvedBgh.assessment.maxBonusPoints} | ${resolvedBgh.assessment.eligibilityLabel}`,
      ],
    ],
    HEADER_RULE,
    { 0: { cellWidth: 13, fontStyle: "bold" } },
    18
  );

  if (global.historicalClimate) {
    const hcMain = global.historicalClimate;
    y = renderReportTable(
      doc,
      y,
      ["PARAMETER CURAH HUJAN & IKLIM (L-01)", "SUMBER & RENTANG DATA", "NILAI TERPASANG PADA HITUNGAN"],
      [
        [
          hcMain.sourceKind === "BMKG_FILE"
            ? `BMKG (${hcMain.uploadedFileName ?? "CSV/Excel"})`
            : "Satelit Open-Meteo Archive (ERA5)",
          hcMain.startYear && hcMain.endYear
            ? `${hcMain.startYear}-${hcMain.endYear} (${hcMain.selectedYears?.length ?? 10} thn dipilih)`
            : `Tahun ${hcMain.year}`,
          `I Desain = ${global.rainfallIntensityMmHr} mm/jam | R24 = ${formatNum(hcMain.maxDailyRainfallMm, 1)} mm/hr | T luar = ${formatNum(outdoorTempC, 1)} degC`,
        ],
      ],
      ACCENT_BLUE,
      { 0: { cellWidth: 52, fontStyle: "bold" } },
      18
    );
  }

  if (cadBim?.enabled) {
    const revitMeta = cadBim.revitMetadata;
    const extraMetaRows: [string, string, string][] = revitMeta
      ? [
          [
            "Metadata Revit CFBF",
            `Revit ${revitMeta.formatVersion || "-"} | ${revitMeta.partitionCount} Partisi | ${revitMeta.streamCount} Stream`,
            revitMeta.detectedLevels.length > 0
              ? `Level: ${revitMeta.detectedLevels.slice(0, 4).join(", ")}`
              : `Worksharing: ${revitMeta.worksharing || "Standalone"}`,
          ],
        ]
      : [];
    y = renderReportTable(
      doc,
      y,
      ["EKSTRAKSI INPUT CAD / BIM (OPSIONAL)", "NILAI GEOMETRI & METADATA", "DAMPAK PADA PERHITUNGAN"],
      [
        ["Format & Nama File", `${cadBim.sourceFormat} — ${cadBim.fileName ?? "-"}`, `Status: ${cadBim.parseStatus} (Unit: ${cadBim.cadUnitScale})`],
        ...extraMetaRows,
        ["Geometri Gedung", `Luas ${formatInt(cadBim.metrics.totalAreaM2)} m2 | Tinggi ${cadBim.metrics.buildingHeightM} m | Plafon ${cadBim.metrics.ceilingHeightM} m`, "Menentukan tinggi h (L-10), static head (L-04) & faktor detektor (L-14)"],
        ["Bukaan Kaca (WWR) & Feeder", `WWR ${cadBim.metrics.windowWallRatioPct}% | Feeder Terjauh ${cadBim.metrics.maxFeederLengthM} m`, "Beban radiasi HVAC (L-09) & susut tegangan PUIL 2020 <= 4% (L-12)"],
      ],
      ACCENT_BLUE,
      { 0: { cellWidth: 50, fontStyle: "bold" } },
      18
    );

    if (cadBim.previewImageDataUrl && y < 235) {
      try {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(...DARK_INK);
        doc.text("Pratinjau Model CAD/BIM Terekstrak:", 18, y + 3);
        doc.addImage(cadBim.previewImageDataUrl, "PNG", 18, y + 5, 52, 34);
      } catch {
        // skip unsupported preview encoding cleanly
      }
    }
  }

  // =========================================================================
  // BAGIAN 1: LAPORAN PERENCANAAN TATA UDARA GEDUNG (TUG)
  // =========================================================================
  drawSubReportCover(
    doc,
    global.projectName,
    pdfCoverLocation,
    "TATA UDARA GEDUNG",
    consultantName,
    monthYearLabel
  );

  doc.addPage();
  const tugTocPage = doc.getNumberOfPages();
  const tugToc: TocEntry[] = [
    { label: "1. UMUM", level: 0 },
    { label: "1.1. Data Proyek", level: 1 },
    { label: "1.2. Fungsi Bangunan", level: 1 },
    { label: "1.3. Data Bangunan", level: 1 },
    { label: "2. MAKSUD DAN TUJUAN", level: 0 },
    { label: "3. STANDAR, PERATURAN DAN REFERENSI", level: 0 },
    { label: "3.1. Standar dan peraturan yang berlaku", level: 1 },
    { label: "3.2. Referensi", level: 1 },
    { label: "4. KRITERIA PERANCANGAN", level: 0 },
    { label: "4.1. Dasar pemilihan sistem", level: 1 },
    { label: "4.2. Kondisi udara luar", level: 1 },
    { label: "4.3. Kondisi udara dalam ruangan", level: 1 },
    { label: "4.4. Kecepatan udara dalam cerobong (Ducting)", level: 1 },
    { label: "4.5. Pertukaran udara ventilasi", level: 1 },
    { label: "4.6. Sistem pada saat darurat", level: 1 },
    { label: "4.7. Sistem penyelamatan terhadap bahaya asap", level: 1 },
    { label: "4.8. Aktivitas penghuni", level: 1 },
    { label: "4.9. Kebutuhan udara segar", level: 1 },
    { label: "4.10. Panas dari lampu", level: 1 },
    { label: "4.11. Pemakaian daya listrik lainnya", level: 1 },
    { label: "4.12. U Value dari Dinding, Atap dan Kaca", level: 1 },
    { label: "5. PERHITUNGAN", level: 0 },
    { label: "5.1. Perhitungan beban pendingin (L-09)", level: 1 },
    { label: "6. URAIAN CARA KERJA SISTEM", level: 0 },
    { label: "6.1. Sistem pengkondisian udara (AC)", level: 1 },
    { label: "6.2. Ventilasi mekanis", level: 1 },
  ];

  doc.addPage();
  const tugCtx: ReportContext = {
    doc,
    projectName: global.projectName,
    projectLocation: pdfLocation,
    buildingTypeLabel: global.buildingTypeLabel,
    typologyLabel: typology?.label ?? "Bangunan Gedung",
    consultantName,
    monthYearLabel,
    sectionLabel: "TUG",
    contentStartPdfPage: doc.getNumberOfPages(),
    maxFloorCount: stats.maxFloorCount,
    totalBuildingAreaM2: stats.totalBuildingAreaM2,
    totalPopulation: stats.totalPopulation,
    massSummaryRows: dataBangunanRows,
  };
  drawFooterNumber(doc, 1);

  y = renderGeneralChapter1(tugCtx, "TATA UDARA GEDUNG", tugToc);

  y = drawMainSectionHeading(tugCtx, y, "2.", "MAKSUD DAN TUJUAN", tugToc);
  y = drawBodyParagraph(
    tugCtx,
    y,
    "Sistem pengkondisian udara (Air Conditioning) direncanakan bertujuan untuk mengkondisikan udara di dalam ruangan sesuai dengan suhu temperatur yang diinginkan penghuni ataupun keperluan pengkondisian peralatan yang ada di ruangan.",
    30
  );
  y = drawBodyParagraph(tugCtx, y, "Untuk tujuan itu dilakukan usaha-usaha sebagai berikut :", 30);
  y = drawLetteredList(tugCtx, y, [
    { prefix: "a.", body: "Menjaga dan mengatur temperatur udara di dalam ruangan pada suatu harga yang relatif konstan sesuai dengan kriteria target temperatur dan kondisi ruangan yang berlaku bagi penghuni maupun kebutuhan bagi peralatan." },
    { prefix: "b.", body: "Menjaga dan mengatur kelembaban relatif udara di ruangan pada batas-batas yang masih memenuhi standar kenyamanan penghuni maupun kebutuhan peralatan." },
    { prefix: "c.", body: "Menambahkan udara luar yang segar (Fresh Air) dalam jumlah yang sesuai dengan kebutuhan." },
    { prefix: "d.", body: "Sistem Ventilasi mekanis direncanakan bertujuan untuk mengatur penambahan O2 dan udara segar di dalam ruangan dan mengurangi kadar CO2 maupun bau serta menjaga temperatur ruangan tetap di bawah batas maksimum dengan cara mengadakan pertukaran udara secara mekanis." },
  ]);

  y = drawMainSectionHeading(tugCtx, y, "3.", "STANDAR PERATURAN DAN REFERENSI", tugToc);
  y = drawSubSectionHeading(tugCtx, y, "3.1.", "Standar dan Peraturan yang Berlaku", tugToc);
  y = drawLetteredList(tugCtx, y, [
    { prefix: "a.", body: "SNI 6390:2020 (Konservasi Energi Sistem Tata Udara pada Bangunan Gedung — pembaruan dari SNI 03-6390-2011) dan SNI 6389:2020 (Konservasi Energi Selubung Bangunan pada Bangunan Gedung)." },
    { prefix: "b.", body: "SNI 03-6572-2001, Tata Cara Perancangan Sistem Ventilasi dan Pengkondisian Udara pada Bangunan Gedung (Pasal 4.4.1 Persyaratan Teknis Ventilasi Mekanik & Pasal 4.4.2 Laju Udara Ventilasi)." },
    { prefix: "c.", body: "SNI 03-6571-2001, Sistem Pengendalian Asap Kebakaran pada Bangunan Gedung (Pasal 5 & Pasal 5.3 Sistem Pressurasi Tangga Kebakaran)." },
    { prefix: "d.", body: "SNI 19-6470-2000 (Sistem Udara Bertekanan Sarana Jalan Keluar Kedap Api), SNI 03-6420-2000 (Ventilasi Ruang Parkir), dan SNI 03-6769-2000 Pasal 9.2 (Fan Pelimpasan Asap)." },
    { prefix: "e.", body: "SNI 0225:2020, Persyaratan Umum Instalasi Listrik (PUIL 2020)." },
    { prefix: "f.", body: "PP No. 16 Tahun 2021 (Bangunan Gedung), Permen PUPR No. 21 Tahun 2021 (Bangunan Gedung Hijau / BGH), serta PerMenPU No. 26/PRT/M/2008 tentang Persyaratan Teknis Sistem Proteksi Kebakaran." },
  ]);

  y = drawSubSectionHeading(tugCtx, y, "3.2.", "Referensi", tugToc);
  y = drawLetteredList(tugCtx, y, [
    { prefix: "a.", body: "Handbook of Air Conditioning System Design (Carrier)." },
    { prefix: "b.", body: "Sheet Metal and Air Conditioning National Association (SMACNA) — HVAC Duct Construction Standard." },
    { prefix: "c.", body: "Program Perhitungan Beban Pendingin (DK-BIM / Daikin Heat Load Calculation)." },
    { prefix: "d.", body: "American Society of Heating, Refrigerating and Air-Conditioning Engineers (ASHRAE Handbook Fundamentals, GRP 158 Ps. 5 Infiltrasi & Ventilation, dan ASHRAE Standard 62.1)." },
    { prefix: "e.", body: "Mechanical & Electrical Equipment for Buildings by William J. McGuinness & Benjamin Stein." },
  ]);

  y = drawMainSectionHeading(tugCtx, y, "4.", "KRITERIA PERANCANGAN", tugToc);
  y = drawSubSectionHeading(tugCtx, y, "4.1.", "Dasar Pemilihan Sistem", tugToc);
  y = drawLetteredList(tugCtx, y, [
    { prefix: "a.", body: "Bentuk bangunan, luas bangunan dan tersedianya ruang untuk penempatan unit indoor/outdoor." },
    { prefix: "b.", body: "Hasil perhitungan beban pendingin ruangan (Cooling Load) serta faktor keserempakan." },
    { prefix: "c.", body: "Pertimbangan biaya investasi, biaya operasi (efisiensi COP sesuai SNI 6390:2020), dan biaya perawatan." },
    { prefix: "d.", body: "Ketentuan Pemerintah setempat, permintaan pemberi tugas, serta kemudahan metering & maintenance." },
  ]);

  y = drawSubSectionHeading(tugCtx, y, "4.2.", "Kondisi Udara Luar", tugToc);
  y = drawBodyParagraph(
    tugCtx,
    y,
    `Lokasi Proyek: ${pdfLocation}. Kondisi rancangan udara luar mengacu pada SNI 6390:2020: Temperatur Dry Bulb ${formatNum(outdoorTempC, 1)} degC, Wet Bulb 28–32 degC, Kelembaban Relatif 80–90% RH.`,
    30
  );

  y = drawSubSectionHeading(tugCtx, y, "4.3.", "Kondisi Udara Dalam Ruangan", tugToc);
  y = drawBodyParagraph(
    tugCtx,
    y,
    `Temperatur ruangan kerja utama / perkantoran / lobby / ruang layanan ditetapkan pada ${formatNum(indoorTempC, 1)} degC +/- 2 degC dan kelembaban relatif 50 - 60% RH.`,
    30
  );

  y = drawSubSectionHeading(tugCtx, y, "4.4.", "Kecepatan Udara Dalam Cerobong (Ducting)", tugToc);
  y = drawBodyParagraph(
    tugCtx,
    y,
    "Cerobong aliran udara (ducting) diperhitungkan berdasarkan metoda equal friction. Dipakai ducting kecepatan rendah (maks 10 m/s) dan tekanan statis menengah (maks 7,5 mm WG). Kecepatan udara pada diffuser suplai berkisar 2,0 s/d 3,5 m/s dan pada grille balik 1,5 s/d 3,0 m/s.",
    30
  );

  y = drawSubSectionHeading(tugCtx, y, "4.5.", "Pertukaran Udara Ventilasi", tugToc);
  y = drawBodyParagraph(
    tugCtx,
    y,
    "Berdasarkan Tabel 4.4.1 kebutuhan Ventilasi Mekanis SNI 03-6572-2001: Toilet = 12 ACH (pertukaran udara/jam), Storage/Koridor/Panel = 8–10 ACH, Parkir = 6 ACH, dan Ruang Mesin/Genset = 15 ACH.",
    30
  );

  y = drawSubSectionHeading(tugCtx, y, "4.6.", "Sistem Pada Saat Darurat", tugToc);
  y = drawBodyParagraph(
    tugCtx,
    y,
    "4.6.1 Saat Power Listrik Utama (PLN) Mati: Beban esensial tata udara dan fan ventilasi disuplai oleh Diesel Genset via panel AMF/ATS. 4.6.2 Saat Terjadi Kebakaran: Seluruh unit AC normal dan exhaust ruangan diputus otomatis oleh MCFA agar asap tidak menyebar, sedangkan smoke extract fan, make up air, dan pressurized fan tangga kebakaran (vestibule) diaktifkan penuh.",
    30
  );

  y = drawSubSectionHeading(tugCtx, y, "4.7.", "Sistem Penyelamatan Terhadap Bahaya Asap", tugToc);
  y = drawBodyParagraph(
    tugCtx,
    y,
    "Tekanan udara dalam tangga kebakaran dijaga minimum 0,12 in wg (SNI 03-6571-2001) hingga maksimum 50 Pa atau 0,19 in wg (PerMenPU No. 26/PRT/M/2008 Par 5.8.2) melalui pressure relief motorized damper. Pressurized fan disuplai sumber esensial via kabel tahan api FRC tahan temperatur 200 degC selama 2 jam. Kapasitas smoke extract minimum 6 ACH (SNI 03-6769-2000 Ps. 9.2).",
    30
  );

  y = drawSubSectionHeading(tugCtx, y, "4.8.", "Aktivitas Penghuni", tugToc);
  y = drawBodyParagraph(
    tugCtx,
    y,
    "Aktivitas penghuni pada ruang kerja/pelayanan gedung pada umumnya dikategorikan sebagai kerja ringan (beban sensibel 250 BTU/jam dan beban laten 200 BTU/jam per orang).",
    30
  );

  y = drawSubSectionHeading(tugCtx, y, "4.9.", "Kebutuhan Udara Segar", tugToc);
  y = drawBodyParagraph(
    tugCtx,
    y,
    `Berdasarkan SNI 03-6572-2001 Tabel 4.4.2 & ASHRAE 62.1, pasokan udara segar ditetapkan sebesar ${freshAirPerPerson} CFM/orang (Total kebutuhan Fresh Air terhitung ${formatInt(hvac.totalFreshAirCmh)} CMH).`,
    30
  );

  y = drawSubSectionHeading(tugCtx, y, "4.10.", "Panas Dari Lampu", tugToc);
  y = drawBodyParagraph(
    tugCtx,
    y,
    `Panas dari penerangan dihitung berdasarkan daya lampu terpasang dari modul L-10 (${formatNum(lighting.totalBuildingLightingKw, 2)} kW) dikalikan faktor konversi kalor 3,412 BTU/jam/Watt dan faktor ballast.`,
    30
  );

  y = drawSubSectionHeading(tugCtx, y, "4.11.", "Pemakaian Daya Listrik Lainnya", tugToc);
  y = drawBodyParagraph(
    tugCtx,
    y,
    "Beban kalor peralatan kantor (komputer, printer, server) diperhitungkan sebagai beban panas internal sensibel sesuai densitas stop kontak per luas lantai.",
    30
  );

  y = drawSubSectionHeading(tugCtx, y, "4.12.", "U Value Dari Dinding, Atap dan Kaca", tugToc);
  y = drawBodyParagraph(
    tugCtx,
    y,
    "Mengacu pada selubung bangunan SNI 6389:2020: Dinding luar bata plester 150 mm U = 2,76 W/m2.K, Atap beton 150 mm U = 1,136 W/m2.K, Lantai beton 150 mm U = 2,32 W/m2.K, dan Kaca eksterior U = 4,8 W/m2.K (Shading Coefficient SC = 0,35 - 0,65).",
    30
  );

  y = drawMainSectionHeading(tugCtx, y, "5.", "PERHITUNGAN", tugToc);
  y = drawSubSectionHeading(tugCtx, y, "5.1.", "Perhitungan Beban Pendingin", tugToc);
  y = drawBodyParagraph(
    tugCtx,
    y,
    `Perhitungan beban pendingin dilakukan berdasarkan metode CLTD/SHGF (SNI 6390:2020 & Carrier/ASHRAE). Total beban pendingin desain bangunan tercatat sebesar ${formatInt(hvac.totalCoolingBtuHr)} BTU/jam (${formatNum(hvac.totalCoolingTr, 2)} TR atau setara ${formatNum(hvac.totalCoolingPk, 1)} PK). Rincian perhitungan selengkapnya disajikan pada Lampiran 1.`,
    30
  );

  y = drawMainSectionHeading(tugCtx, y, "6.", "URAIAN CARA KERJA SISTEM", tugToc);
  y = drawSubSectionHeading(tugCtx, y, "6.1.", "Sistem Pengkondisian Udara (AC)", tugToc);
  y = drawBodyParagraph(
    tugCtx,
    y,
    `Untuk ruangan yang dikondisikan direkomendasikan sistem ${hvac.recommendedSystem} dengan estimasi daya kompresor ${formatNum(hvac.estimatedCompressorElecKw, 2)} kW. Tiap ruangan dilengkapi kontrol termostat independen guna menjaga efisiensi energi saat okupansi sebagian.`,
    30
  );
  y = drawSubSectionHeading(tugCtx, y, "6.2.", "Ventilasi Mekanis", tugToc);
  y = drawBodyParagraph(
    tugCtx,
    y,
    `a. Ventilasi Toilet: Udara ruang toilet dibuang ke luar gedung melalui ducting & exhaust fan (${formatInt(hvac.exhaustAirCmh)} CMH total exhaust). b. Ventilasi Ruang M & E: Ruang pompa, panel, dan genset diberikan pertukaran udara mekanis (10–15 ACH) untuk membuang akumulasi panas peralatan.`,
    30
  );

  renderTocPage(doc, tugTocPage, tugToc, [
    { code: "Lampiran 1", desc: "Perhitungan Air Conditioning / Cooling Load (L-09) & Rekap Ruangan" },
    ...(ottv
      ? [{ code: "Lampiran 2", desc: "Perhitungan OTTV Selubung Bangunan (L-16) [SNI 6389:2020]" }]
      : []),
  ]);

  // LAMPIRAN TUG
  drawAppendixDividerPage(tugCtx);
  y = drawAppendixBadgeHeader(
    tugCtx,
    "LAMPIRAN 1",
    "PERHITUNGAN AIR CONDITIONING & COOLING LOAD (L-09)",
    "Paduan Ringkasan Peak Load, Langkah Rumus Matematis & Jadwal Kebutuhan Unit AC per Ruangan"
  );

  const hvacSummaryRows: (string | number)[][] = [
    ["Suhu Udara Luar / Dalam Desain", `${formatNum(outdoorTempC, 1)} degC (Luar) / ${formatNum(indoorTempC, 1)} degC (Dalam)`, "Parameter input tata udara (L-09)"],
    ["Total Beban Pendingin (Peak Load)", `${formatInt(hvac.totalCoolingBtuHr)} BTU/jam (${formatNum(hvac.totalCoolingKwThermal, 1)} kWt)`, `${formatNum(hvac.totalCoolingTr, 2)} TR | ${formatNum(hvac.totalCoolingPk, 1)} PK`],
    ["Efisiensi Mesin AC (COP & kW/TR)", `COP ${formatNum(hvac.designCop ?? 3.4, 2)} | ${formatNum(hvac.kwPerTr ?? 1.03, 2)} kW/TR | EER ${formatNum(hvac.eer ?? 11.6, 1)}`, `SNI 6390:2020 (Min COP ${formatNum(hvac.sniMinCop ?? 2.9, 2)}): ${hvac.copSniStatus ?? "PASS"}`],
    ["Estimasi Daya Listrik Kompresor", `${formatNum(hvac.estimatedCompressorElecKw, 2)} kW`, `Rekomendasi Sistem: ${hvac.recommendedSystem}`],
    ["Kebutuhan Fresh Air & Exhaust", `${formatInt(hvac.totalFreshAirCmh)} CMH (${formatInt(hvac.totalFreshAirCfm)} CFM)`, `Exhaust Toilet/ME: ${formatInt(hvac.exhaustAirCmh)} CMH`],
  ];
  y = renderReportTable(
    doc,
    y,
    ["PARAMETER REKAPITULASI HVAC (L-09)", "HASIL PERHITUNGAN", "KETERANGAN / SISTEM"],
    hvacSummaryRows,
    ACCENT_BLUE,
    { 0: { cellWidth: 56, fontStyle: "bold" } }
  );

  const hvacBreakdownRows = (hvac.loadBreakdown ?? []).map((b) => [
    b.category,
    formatInt(b.btuHr),
    `${formatNum(b.sharePct, 1)}%`,
  ]);
  hvacBreakdownRows.push(["Subtotal + Safety Factor 10%", `${formatInt(hvac.subtotalBtuHr)} + ${formatInt(hvac.safetyFactorBtuHr)}`, "-"]);
  hvacBreakdownRows.push(["TOTAL BEBAN PENDINGIN DESAIN", `${formatInt(hvac.totalCoolingBtuHr)} BTU/jam (${formatNum(hvac.totalCoolingTr, 2)} TR / ${formatNum(hvac.totalCoolingPk, 1)} PK)`, "100.0%"]);

  y = renderReportTable(
    doc,
    y,
    ["KOMPONEN BEBAN PENDINGIN (SNI 6390:2020 / CARRIER)", "BEBAN (BTU/JAM)", "PORSI"],
    hvacBreakdownRows,
    HEADER_RULE,
    { 1: { halign: "right" }, 2: { halign: "right" } }
  );

  y = renderSectionStepsTable(
    tugCtx,
    y,
    "1.1.",
    "Rincian Rumus & Substitusi Perhitungan Beban Pendingin (L-09)",
    hvac.steps
  );

  if (hvac.roomResults && hvac.roomResults.length > 0) {
    y = drawSubSectionHeading(tugCtx, y, "1.2.", "Room List & Peak Load per Ruangan (L-09)");
    y = renderReportTable(
      doc,
      y,
      ["NO", "MASSA / LANTAI", "NAMA RUANGAN", "LUAS (m2)", "ORG", "QTY", "FRESH AIR", "BTU/JAM", "PK", "REKOMENDASI UNIT AC"],
      hvac.roomResults.map((r, idx) => [
        r.roomNumber ?? idx + 1,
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
      ACCENT_BLUE,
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

  if (ottv) {
    y = drawAppendixBadgeHeader(
      tugCtx,
      "LAMPIRAN 2",
      "AUDIT OTTV SELUBUNG BANGUNAN (L-16 · SNI 6389:2020)",
      "Overall Thermal Transfer Value (Batas Maksimum Konservasi Energi <= 35,0 W/m2)"
    );
    y = drawBodyParagraph(
      tugCtx,
      y,
      `Parameter desain material: Absorbtansi permukaan alpha = ${formatNum(ottvInput?.wallAbsorptanceAlpha ?? 0.3, 2)}, Transmitans dinding masif Uw = ${formatNum(ottvInput?.wallUValueWm2K ?? 2.76, 2)} W/m2K (TDEk = ${formatNum(ottvInput?.tdEkK ?? 12, 0)} K), Transmitans kaca Uf = ${formatNum(ottvInput?.windowUValueWm2K ?? 3.8, 2)} W/m2K (Delta T = ${formatNum(ottvInput?.deltaTK ?? 5, 1)} K), dan faktor peneduh eksternal SHF = ${formatNum(ottvInput?.externalShadingFactor ?? 0.85, 2)}. Total luas selubung = ${formatInt(ottv.totalFacadeAreaM2)} m2 (WWR rata-rata ${formatNum(ottv.averageWwrPercent, 1)}%) -> OTTV Total = ${formatNum(ottv.overallOttvWm2, 2)} W/m2 (${ottv.sniStatus === "PASS" ? "MEMENUHI <= 35 W/m2" : "MELEBIHI > 35 W/m2"}).`,
      18
    );
    y = renderReportTable(
      doc,
      y,
      ["ORIENTASI", "SF (W/m2)", "AO (m2)", "KACA (m2)", "WWR", "QW (W/m2)", "QF (W/m2)", "QS (W/m2)", "OTTV SISI"],
      [
        ...ottv.facades.map((f) => [
          f.orientationLabel,
          f.solarFactorSf,
          formatInt(f.grossWallAreaM2),
          formatInt(f.windowAreaM2),
          `${formatNum(f.wwr * 100, 1)}%`,
          formatNum(f.wallConductionWm2, 2),
          formatNum(f.fenConductionWm2, 2),
          formatNum(f.solarRadiationWm2, 2),
          `${formatNum(f.ottvWm2, 2)} W/m2`,
        ]),
        [
          "TOTAL TERTIMBANG",
          "-",
          formatInt(ottv.totalFacadeAreaM2),
          formatInt(ottv.totalWindowAreaM2),
          `${formatNum(ottv.averageWwrPercent, 1)}%`,
          formatNum(ottv.weightedWallConductionWm2, 2),
          formatNum(ottv.weightedFenConductionWm2, 2),
          formatNum(ottv.weightedSolarRadiationWm2, 2),
          `${formatNum(ottv.overallOttvWm2, 2)} (${ottv.sniStatus})`,
        ],
      ],
      ACCENT_BLUE,
      {
        0: { fontStyle: "bold" },
        1: { halign: "right" },
        2: { halign: "right" },
        3: { halign: "right" },
        4: { halign: "right" },
        5: { halign: "right" },
        6: { halign: "right" },
        7: { halign: "right" },
        8: { halign: "right", fontStyle: "bold" },
      }
    );
    y = renderSectionStepsTable(
      tugCtx,
      y,
      "2.1.",
      "Rumus & Substitusi Perhitungan OTTV Selubung (SNI 6389:2020)",
      ottv.steps
    );
  }

  // =========================================================================
  // BAGIAN 2: PLAMBING, DRAINASE & SANITASI (SDP) — PERSIS HALAMAN 88-112
  // =========================================================================
  drawSubReportCover(
    doc,
    global.projectName,
    pdfCoverLocation,
    "PLAMBING, DRAINASE & SANITASI",
    consultantName,
    monthYearLabel
  );

  doc.addPage();
  const sdpTocPage = doc.getNumberOfPages();
  const sdpToc: TocEntry[] = [
    { label: "1. UMUM", level: 0 },
    { label: "1.1. Data Proyek", level: 1 },
    { label: "1.2. Fungsi Bangunan", level: 1 },
    { label: "1.3. Data Bangunan", level: 1 },
    { label: "2. INSTALASI PLAMBING, DRAINASE & SANITASI", level: 0 },
    { label: "2.1. Umum", level: 1 },
    { label: "2.2. Standar Peraturan & Referensi", level: 1 },
    { label: "2.3. Kriteria Perancangan", level: 1 },
    { label: "2.3.1. Sistem Air Bersih", level: 2 },
    { label: "2.3.2. Sistem Air Kotor & Air Kotoran", level: 2 },
    { label: "2.3.3. Sistem Ven", level: 2 },
    { label: "2.3.4. Sistem Air Hujan", level: 2 },
    { label: "2.4. Perhitungan", level: 1 },
    { label: "2.5. Uraian Cara Kerja Sistem", level: 1 },
  ];

  doc.addPage();
  const sdpCtx: ReportContext = {
    doc,
    projectName: global.projectName,
    projectLocation: pdfLocation,
    buildingTypeLabel: global.buildingTypeLabel,
    typologyLabel: typology?.label ?? "Bangunan Gedung",
    consultantName,
    monthYearLabel,
    sectionLabel: "SDP",
    contentStartPdfPage: doc.getNumberOfPages(),
    maxFloorCount: stats.maxFloorCount,
    totalBuildingAreaM2: stats.totalBuildingAreaM2,
    totalPopulation: stats.totalPopulation,
    massSummaryRows: dataBangunanRows,
  };
  drawFooterNumber(doc, 1);

  y = renderGeneralChapter1(sdpCtx, "PLAMBING, DRAINASE DAN SANITASI", sdpToc);

  y = drawMainSectionHeading(sdpCtx, y, "2.", "INSTALASI PLAMBING, DRAINASE & SANITASI", sdpToc);
  y = drawSubSectionHeading(sdpCtx, y, "2.1.", "Umum", sdpToc);
  y = drawBodyParagraph(
    sdpCtx,
    y,
    "Sistem plambing pada bangunan ini direncanakan untuk menyediakan air bersih ke tempat-tempat yang dikehendaki dengan tekanan yang cukup, dan membuang air kotor dari tempat-tempat tertentu tanpa mencemarkan bagian penting lainnya. Pada bab ini diuraikan mengenai sistem air bersih, sistem air kotor dan kotoran, sistem ven serta sistem air hujan.",
    30
  );

  y = drawSubSectionHeading(sdpCtx, y, "2.2.", "Standar Peraturan & Referensi", sdpToc);
  y = drawBodyParagraph(sdpCtx, y, "2.2.1 Standar SNI & Peraturan yang Berlaku Terbaru:", 30);
  y = drawLetteredList(sdpCtx, y, [
    { prefix: "1.", body: "SNI 8153:2015 : Sistem Plambing pada Bangunan Gedung (acuan utama nasional terbaru menggantikan/memperbarui SNI 03-6481-2000)." },
    { prefix: "2.", body: "SNI 03-7065-2005 : Tata Cara Perencanaan Sistem Plambing." },
    { prefix: "3.", body: "SNI 03-2453-2002 : Tata Cara Perencanaan Sumur Resapan Air Hujan (SRAH) untuk Lahan Pekarangan." },
    { prefix: "4.", body: "SNI 2398:2017 : Tata Cara Perencanaan Tangki Septik dengan Pengolahan Lanjutan (STP) serta Permen LHK No. P.68/2016." },
    { prefix: "5.", body: "PP No. 16 Tahun 2021 (Bangunan Gedung) & Permen PUPR No. 21 Tahun 2021 (Bangunan Gedung Hijau / BGH)." },
  ], 34, 41);

  y = drawBodyParagraph(sdpCtx, y, "2.2.2 Referensi Buku Teknik yang Dipakai:", 30);
  y = drawLetteredList(sdpCtx, y, [
    { prefix: "1.", body: "Perancangan dan Pemeliharaan Sistem Plambing — Soufyan & Morimura (1991, hal. 50–51 & 174)." },
    { prefix: "2.", body: "Pompa dan Kompresor — Sularso & Haruo Tahara; Standard Handbook of Engineering Calculations — Tyler G. Hicks." },
    { prefix: "3.", body: "Water Supply Treatment and Distribution (Rodger Walker); Handbook of M&E System (H.E. Bovay); Uniform Plumbing Code (UPC)." },
  ], 34, 41);

  y = drawSubSectionHeading(sdpCtx, y, "2.3.", "Kriteria Perancangan", sdpToc);
  y = drawSubSectionHeading(sdpCtx, y, "2.3.1.", "Sistem Air Bersih", sdpToc);
  y = drawLetteredList(sdpCtx, y, [
    { prefix: "a.", body: "Sumber air bersih utama diperoleh dari jaringan PDAM dan sumber cadangan sumur dalam." },
    { prefix: "b.", body: `Volume reservoir (GWT) dicadangkan untuk pemakaian harian (${formatNum(water.totalDailyDemandQdM3, 2)} m3/hr) ditambah cadangan kebakaran sesuai kriteria SNI.` },
    { prefix: "c.", body: "Batas kecepatan aliran air bersih dalam pipa diambil 0,9 - 2,0 m/detik (Soufyan & Morimura, 1991 hal. 51)." },
    { prefix: "d.", body: "Sisa tekanan minimum pada alat plambing >= 0,7 bar dan tekanan statik maksimum 4 - 5 bar (Soufyan & Morimura, 1991 hal. 50)." },
    { prefix: "e.", body: `Perkiraan pemakaian air bersih per orang: ${waterInput?.unitConsumptionLiters ?? typology?.waterDemandLPerCapita ?? 50} liter/hari/orang (SNI 03-7065-2005 Tabel 1 hal. 4).` },
    { prefix: "f.", body: `Material pipa air bersih menggunakan ${pipeMaterialLabel} untuk mencegah korosi dan menjaga kualitas air minum.` },
  ], 34, 41);

  y = drawSubSectionHeading(sdpCtx, y, "2.3.2.", "Sistem Air Kotor & Air Kotoran", sdpToc);
  y = drawLetteredList(sdpCtx, y, [
    { prefix: "a.", body: "Sumber air kotor berasal dari toilet (kloset, peturasan, wastafel, floor drain) serta bak cuci dapur/pantry." },
    { prefix: "b.", body: "Batas kecepatan aliran penggelontoran diri (self-cleansing) dalam pipa 0,6 s/d 1,2 m/detik (Soufyan & Morimura, 1991 hal. 174)." },
    { prefix: "c.", body: "Kemiringan minimum pipa air kotor ukuran <= DN 80 adalah 1/50 (2%), dan ukuran >= DN 100 adalah 1/100 (1%) (SNI 8153:2015 / SNI 03-6481-2000 hal. 75)." },
    { prefix: "d.", body: "Buangan dapur melewati Perangkap Lemak (Grease Trap) sebelum diolah oleh STP/Biotek menggunakan pipa PVC Class 10 kg/cm2." },
  ], 34, 41);

  y = drawSubSectionHeading(sdpCtx, y, "2.3.3.", "Sistem Ven", sdpToc);
  y = drawBodyParagraph(
    sdpCtx,
    y,
    "Sistem ven menggunakan kombinasi ven tunggal, ven lup, dan ven pipa tegak untuk menjaga sirkulasi udara dan melindungi segel air. Diameter ven individu minimum 32 mm (atau 40 mm untuk cabang kloset DN 100 mm) sesuai SNI 8153:2015 menggunakan pipa PVC class 5 kg/cm2.",
    30
  );

  y = drawSubSectionHeading(sdpCtx, y, "2.3.4.", "Sistem Air Hujan", sdpToc);
  const hc = global.historicalClimate;
  const rainSourceLabel =
    hc?.sourceKind === "BMKG_FILE"
      ? `file BMKG (${hc.uploadedFileName ?? "CSV/Excel"})${hc.stationName ? ` Stasiun ${hc.stationName}` : ""}`
      : "citra satelit Open-Meteo ERA5";
  const rainSourceNote =
    hc && hc.useRainfallData !== false
      ? ` (sumber ${rainSourceLabel} ${
          hc.startYear && hc.endYear && hc.startYear !== hc.endYear
            ? `${hc.startYear}-${hc.endYear}, ${hc.selectedYears?.length ?? 10} thn dipilih`
            : `tahun ${hc.year}`
        }: rerata tahunan ${formatNum(hc.annualRainfallMm, 1)} mm/thn, R24 ${
          hc.statBasis === "ANNUAL_AVG" ? "rerata" : "maks"
        } ${formatNum(hc.maxDailyRainfallMm, 1)} mm/hr)`
      : "";
  y = drawBodyParagraph(
    sdpCtx,
    y,
    `Curah hujan rencana kota ditetapkan sebesar ${drainageInput?.rainfallIntensityMmHr ?? global.rainfallIntensityMmHr} mm/jam${rainSourceNote} dengan bidang tangkapan seluas ${formatInt(drainageInput?.catchmentAreaM2 ?? stats.totalRoofAreaM2)} m2. Kemiringan pipa datar minimum 1/50 (<= DN 80) dan 1/100 (>= DN 100). Beban maksimum merujuk SNI 8153:2015 / Lampiran 6, dan dialirkan menuju Sumur Resapan Air Hujan (Lampiran 7).`,
    30
  );

  y = drawSubSectionHeading(sdpCtx, y, "2.4.", "Perhitungan", sdpToc);
  y = drawBodyParagraph(
    sdpCtx,
    y,
    `Rekapitulasi hasil: Kebutuhan air bersih total Qd = ${formatNum(water.totalDailyDemandQdM3, 2)} m3/hari; GWT total = ${formatNum(water.gwtTotalWithFireM3, 2)} m3; Roof Tank VE = ${formatNum(water.roofTankVeM3, 2)} m3; Pompa Transfer ${formatNum(pump.flowRateM3Hr, 2)} m3/j (TDH ${formatNum(pump.totalDynamicHeadM, 1)} m); Pompa Booster ${formatNum(pump.boosterFlowLpm, 0)} LPM; Limbah STP = ${formatNum(sanitation.wastewaterFlowM3Day, 2)} m3/hari; Limpasan Hujan Q = ${formatNum(drainage.totalRunoffLps, 2)} L/dtk -> ${drainage.srahRequiredUnits} unit SRAH. Rincian lengkap tercantum pada Lampiran 1 s/d 8.`,
    30
  );

  y = drawSubSectionHeading(sdpCtx, y, "2.5.", "Uraian Cara Kerja Sistem", sdpToc);
  y = drawLetteredList(sdpCtx, y, [
    { prefix: "2.5.1", title: "Sistem Air Bersih", body: "Air dari PDAM & sumur dalam masuk ke GWT melewati katup apung. Dua unit Pompa Transfer (1 Duty + 1 Standby) memompa air melalui filtrasi sand/carbon menuju Tangki Air Atas (Roof Tank) berdasarkan kontrol elektroda level. Lantai teratas dibantu Pompa Booster (1,5–3,5 bar), sedangkan lantai bawahnya dilayani sistem gravitasi." },
    { prefix: "2.5.2", title: "Air Kotor & Kotoran", body: "Air buangan dari alat saniter dialirkan secara gravitasi menuju unit STP/Biotek sebelum dilepas ke saluran drainase kota (baku mutu Permen LHK P.68/2016); khusus area basement ditampung pada sewage pit untuk dipompa ke STP." },
    { prefix: "2.5.3", title: "Sistem Ven", body: "Pipa ven mengalirkan udara mulai dari setiap cabang perangkap alat saniter menuju pipa tegak ven utama hingga berakhir di atas atap gedung." },
    { prefix: "2.5.4", title: "Sistem Air Hujan", body: "Air hujan dari roof drain atap dialirkan melalui pipa tegak menuju bak kontrol dan kolam Sumur Resapan Air Hujan (SRAH); air limpasan berlebih (overflow) dialirkan ke saluran drainase kota." },
  ], 30, 41);

  renderTocPage(doc, sdpTocPage, sdpToc, [
    { code: "Lampiran 1", desc: "Perhitungan kebutuhan air bersih perhari (L-02) & Neraca Air" },
    { code: "Lampiran 2", desc: "Kapasitas Tangki Air Bawah (GWT) & Roof Tank (L-03)" },
    { code: "Lampiran 3", desc: "Perhitungan Head Loss Pompa Angkat LP-1,2 (L-04)" },
    { code: "Lampiran 4", desc: "Kapasitas & Head Loss Pompa Booster BP-1,2 (L-05)" },
    { code: "Lampiran 5", desc: "Perhitungan Sistem Air Hujan Atap (L-07)" },
    { code: "Lampiran 6", desc: "Tabel Beban Maksimum Talang Atap (SNI 8153 / SNI 03-6481-2000)" },
    { code: "Lampiran 7", desc: "Perhitungan Kolam Sumur Resapan Air Hujan / SRAH (L-08)" },
    { code: "Lampiran 8", desc: "Perhitungan Air Buangan / STP perhari (L-06)" },
  ]);

  // LAMPIRAN SDP 1..8
  drawAppendixDividerPage(sdpCtx);

  // LAMPIRAN 1: KEBUTUHAN AIR BERSIH & DIAGRAM NERACA AIR (PERSIS HALAMAN 97)
  y = drawAppendixBadgeHeader(sdpCtx, "LAMPIRAN 1", "KEBUTUHAN AIR BERSIH PER HARI (L-02)");
  const occupants = waterInput?.occupantsCount ?? stats.totalPopulation;
  const unitL = waterInput?.unitConsumptionLiters ?? typology?.waterDemandLPerCapita ?? 50;
  const lossPct = waterInput?.lossFactorPercent ?? 20;
  y = drawBodyParagraph(
    sdpCtx,
    y,
    `Dasar perhitungan air bersih menggunakan Referensi SNI 03-7065-2005 Tabel 1 & SNI 8153:2015: Kebutuhan satuan = ${unitL} liter/hari/orang untuk populasi ${formatInt(occupants)} orang, dengan faktor kehilangan / flushing ${lossPct}%.`,
    18
  );
  y = renderSectionStepsTable(sdpCtx, y, "1.1.", "Rumus & Substitusi Kebutuhan Air Bersih Harian (L-02)", water.steps);

  y = renderReportTable(
    doc,
    y,
    ["PARAMETER & HASIL AIR BERSIH & TANGKI (L-02 / L-03)", "NILAI HITUNGAN", "KETERANGAN SNI"],
    [
      ["Populasi & Kebutuhan Satuan", `${formatInt(occupants)} Org x ${unitL} L/org/hr (+${lossPct}% losses)`, `Bersih ${formatInt(water.netDailyDemandLiters)} L/hr`],
      ["Kebutuhan Total Harian (Qd)", `${formatNum(water.totalDailyDemandQdM3, 2)} m3/hari (${formatInt(water.totalDailyDemandQdLiters)} L/hr)`, `Rerata Qh = ${formatNum(water.averageHourlyQhM3, 2)} m3/jam`],
      ["Debit Puncak Jam & Menit", `Qh-max = ${formatNum(water.peakHourQhMaxM3, 2)} m3/jam`, `Qm-max = ${formatNum(water.peakMinuteQmMaxLpm, 1)} LPM`],
      ["Suplai PDAM & Ground Water Tank", `Qs PDAM = ${formatNum(water.pdamSupplyQsM3, 2)} m3/hari | GWT Domestik = ${formatNum(water.gwtDomesticM3, 2)} m3`, `Total GWT (+Fire) = ${formatNum(water.gwtTotalWithFireM3, 2)} m3`],
      ["Tangki Air Atas (Roof Tank / TAA)", `VE = ${formatNum(water.roofTankVeM3, 2)} m3`, `Pompa Pengisi Qpu = ${formatNum(water.transferPumpFlowLpm, 1)} LPM`],
    ],
    ACCENT_BLUE,
    { 0: { cellWidth: 62, fontStyle: "bold" } }
  );

  if (water.hourlyProfile && water.hourlyProfile.length > 0) {
    const half = Math.ceil(water.hourlyProfile.length / 2);
    const hourlyRows: (string | number)[][] = Array.from({ length: half }, (_, i) => {
      const a = water.hourlyProfile[i];
      const b = water.hourlyProfile[i + half];
      return [
        a.hour,
        formatNum(a.demandM3, 2),
        formatNum(a.pdamM3, 2),
        b ? b.hour : "-",
        b ? formatNum(b.demandM3, 2) : "-",
        b ? formatNum(b.pdamM3, 2) : "-",
      ];
    });
    y = renderReportTable(
      doc,
      y,
      ["JAM", "DEMAND (m3)", "PDAM (m3)", "JAM", "DEMAND (m3)", "PDAM (m3)"],
      hourlyRows,
      HEADER_RULE,
      {
        0: { halign: "center", fontStyle: "bold" },
        1: { halign: "right" },
        2: { halign: "right" },
        3: { halign: "center", fontStyle: "bold" },
        4: { halign: "right" },
        5: { halign: "right" },
      }
    );
  }

  // Blok Diagram Vektor Neraca Air Bersih (mirip Page 97)
  y = ensureSpace(sdpCtx, y, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text("NERACA KEBUTUHAN AIR BERSIH HARIAN", pageWidth / 2, y, { align: "center" });
  y += 5;
  doc.setDrawColor(...DARK_INK);
  doc.setLineWidth(0.35);
  // PDAM Box
  doc.rect(24, y, 36, 13);
  doc.setFontSize(7.5);
  doc.text("SUPLAI PDAM", 42, y + 5, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.text(`${formatNum(water.pdamSupplyQsM3, 2)} m3/hari`, 42, y + 10, { align: "center" });
  // GWT Box
  doc.setFont("helvetica", "bold");
  doc.rect(74, y + 4, 38, 16);
  doc.text("GROUND WATER TANK", 93, y + 10, { align: "center" });
  doc.text(`GWT ${formatNum(water.gwtTotalWithFireM3, 1)} m3`, 93, y + 15.5, { align: "center" });
  // Distribusi Box
  doc.rect(128, y, 32, 11);
  doc.text("GEDUNG / TOILET", 144, y + 4.5, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.text(`${formatNum(water.totalDailyDemandQdM3, 2)} m3/hr`, 144, y + 9, { align: "center" });
  // STP Box
  doc.setFont("helvetica", "bold");
  doc.rect(170, y, 26, 11);
  doc.text("UNIT STP", 183, y + 4.5, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.text(`${formatNum(sanitation.wastewaterFlowM3Day, 2)} m3/hr`, 183, y + 9, { align: "center" });
  // Garis panah penghubung
  doc.line(60, y + 6.5, 74, y + 10);
  doc.line(112, y + 11, 128, y + 5.5);
  doc.line(160, y + 5.5, 170, y + 5.5);

  // LAMPIRAN 2: GWT & ROOF TANK + SKEMA (PERSIS HALAMAN 98-99)
  y = drawAppendixBadgeHeader(sdpCtx, "LAMPIRAN 2", "KAPASITAS TANGKI AIR BAWAH (GWT) & ATAS (L-03)");
  y = drawBodyParagraph(
    sdpCtx,
    y,
    `1. Kebutuhan Air (Qd) = ${formatNum(water.totalDailyDemandQdM3, 2)} m3/hari. 2. Sumber Air Bersih: Diambil dari suplai utama PDAM (${formatNum(water.pdamSupplyQsM3, 2)} m3/hari) dan cadangan sumur dalam. 3. Kapasitas GWT Domestik = ${formatNum(water.gwtDomesticM3, 2)} m3; Total GWT termasuk Cadangan Kebakaran = ${formatNum(water.gwtTotalWithFireM3, 2)} m3. Kapasitas Roof Tank VE = (Qp - Qmax) x Tp + Qpu x Tpu = ${formatNum(water.roofTankVeM3, 2)} m3 (Pompa pengisi Qpu = ${formatNum(water.transferPumpFlowLpm, 1)} LPM).`,
    18
  );
  // Skema GWT -> LP -> TAA (mirip Page 98)
  y = ensureSpace(sdpCtx, y, 42);
  doc.setDrawColor(...DARK_INK);
  doc.setLineWidth(0.35);
  doc.rect(26, y + 18, 34, 14);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text(`GWT (${formatNum(water.gwtTotalWithFireM3, 1)} m3)`, 43, y + 26, { align: "center" });
  doc.circle(72, y + 25, 3.5);
  doc.text("LP", 72, y + 32, { align: "center" });
  doc.line(60, y + 25, 68.5, y + 25);
  doc.line(75.5, y + 25, 114, y + 25);
  doc.line(114, y + 25, 114, y + 7);
  doc.line(114, y + 7, 134, y + 7);
  doc.rect(134, y, 42, 14);
  doc.text(`TAA / Roof Tank`, 155, y + 5.5, { align: "center" });
  doc.text(`${formatNum(water.roofTankVeM3, 2)} m3`, 155, y + 10.5, { align: "center" });
  doc.line(155, y + 14, 155, y + 24);
  doc.rect(138, y + 24, 34, 10);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text("TOILET / GEDUNG", 155, y + 30.2, { align: "center" });

  // LAMPIRAN 3: POMPA ANGKAT & HEAD LOSS (PERSIS HALAMAN 100)
  y = drawAppendixBadgeHeader(sdpCtx, "LAMPIRAN 3", "PERHITUNGAN POMPA ANGKAT LP-1, 2 & HEAD LOSS (L-04)");
  const transferFlowLpm = pumpInput?.flowRateLpm ?? Math.round((pump.flowRateM3Hr * 1000) / 60);
  y = renderReportTable(
    doc,
    y,
    ["NO", "URAIAN KOMPONEN / PARAMETER POMPA TRANSFER (L-04)", "DN / QTY", "FLOW", "KECEPATAN / K", "HASIL / HEAD"],
    [
      ["1", `Pipa Lurus (${pipeMaterialLabel}, C = ${pump.hazenWilliamsC})`, `Suction DN ${pump.suctionPipeMm} / Disch. DN ${pump.dischargePipeMm} mm`, `${formatNum(transferFlowLpm, 0)} LPM (${formatNum(pump.flowRateM3Hr, 2)} m3/j)`, `v = ${formatNum(pump.velocityMs, 2)} m/dtk (${pump.velocityStatus})`, `hf = ${formatNum(pump.frictionLossM, 3)} mka`],
      ["2", "Aksesoris (Elbow 90, Gate/Check Valve & Tee)", `${pumpInput?.elbow90Count ?? 8} Elbow · ${pumpInput?.gateValveCount ?? 2} GV · ${pumpInput?.checkValveCount ?? 1} CV`, `${formatNum(transferFlowLpm, 0)} LPM`, "Minor Loss K*v2/2g", `hm = ${formatNum(pump.minorLossM, 3)} mka`],
      ["3", "Total Dynamic Head (TDH) & Header Pipa", `Static ${pumpInput?.staticHeadM ?? "-"}m + Sisa ${pumpInput?.residualHeadM ?? "-"}m (Header DN ${pump.headerPipeMm})`, `${formatNum(pump.flowRateM3Hr, 2)} m3/jam`, `P hidr = ${formatNum(pump.hydraulicPowerKw, 2)} kW | P poros = ${formatNum(pump.shaftPowerKw, 2)} kW`, `TDH = ${formatNum(pump.totalDynamicHeadM, 1)} mka`],
      ["4", "Rekomendasi Motor & Konfigurasi Pompa", pump.pumpConfigLabel, "-", "-", `Motor ${pump.recommendedMotorKw} kW`],
    ],
    HEADER_RULE,
    { 0: { halign: "center", cellWidth: 9 }, 5: { halign: "right", fontStyle: "bold" } }
  );
  y = renderSectionStepsTable(sdpCtx, y, "3.1.", "Rumus Hazen-Williams & Daya Motor Pompa Angkat (L-04)", pump.steps);

  // LAMPIRAN 4: POMPA BOOSTER (PERSIS HALAMAN 102)
  y = drawAppendixBadgeHeader(sdpCtx, "LAMPIRAN 4", "KAPASITAS & TEKANAN POMPA BOOSTER BP-1, 2 (L-05)");
  y = renderReportTable(
    doc,
    y,
    ["PARAMETER POMPA BOOSTER (L-05)", "NILAI HITUNGAN", "KONFIGURASI / SPESIFIKASI"],
    [
      ["Kapasitas Aliran & Head Tekan Booster", `${formatNum(pump.boosterFlowLpm, 0)} LPM | Head ${formatNum(pump.boosterHeadM, 1)} mka`, `${pumpInput?.boosterUpperFloorsCount ?? 2} lt atas · sisa ${pumpInput?.boosterResidualBar ?? 1.5} bar`],
      ["Daya Motor & Sistem Konfigurasi", `${pump.boosterMotorKw} kW`, pump.boosterConfigLabel],
    ],
    ACCENT_BLUE,
    { 0: { cellWidth: 58, fontStyle: "bold" } }
  );
  y = renderSectionStepsTable(
    sdpCtx,
    y,
    "4.1.",
    "Kapasitas Puncak, Head & Daya Motor Pompa Booster (L-05)",
    pump.boosterSteps ?? []
  );

  // LAMPIRAN 5 & 6: SISTEM AIR HUJAN & TABEL BEBAN TALANG ATAP (PERSIS HALAMAN 104-107)
  y = drawAppendixBadgeHeader(sdpCtx, "LAMPIRAN 5", "SISTEM AIR HUJAN ATAP & DIMENSI PIPA (L-07)");
  const drainAreaAuto = drainageInput ? (drainageInput.syncCatchmentArea ?? drainageInput.syncFromGlobal) : true;
  const drainRainAuto = drainageInput ? (drainageInput.syncRainfallIntensity ?? drainageInput.syncFromGlobal) : true;
  y = renderReportTable(
    doc,
    y,
    ["PARAMETER & HASIL DRAINASE ATAP (L-07)", "NILAI / MODE INPUT", "HASIL PERHITUNGAN SNI 8153:2015"],
    [
      ["Luas Tangkapan Atap (A)", `${formatInt(drainageInput?.catchmentAreaM2 ?? stats.totalRoofAreaM2)} m2 (${drainAreaAuto ? "Auto Global" : "Input Manual"})`, `Debit Limpasan Q = ${formatNum(drainage.totalRunoffLps, 2)} L/dtk (${formatNum(drainage.totalRunoffM3Hr, 2)} m3/j)`],
      ["Intensitas Hujan (I) & Koef. C", `I = ${drainageInput?.rainfallIntensityMmHr ?? global.rainfallIntensityMmHr} mm/jam (${drainRainAuto ? "Auto" : "Input Manual"}) · C = ${drainageInput?.runoffCoeffC ?? 0.95}`, `${drainageInput?.downspoutCount ?? "-"} Pipa Tegak @ ${formatNum(drainage.flowPerDownspoutLps, 2)} L/dtk -> DN ${drainage.recommendedDownspoutMm} mm`],
      ["Kemiringan Talang & Kolektor Horizontal", `Kemiringan ${drainageInput?.gutterSlopePercent ?? 1}%`, `Kolektor Horizontal Utama: DN ${drainage.recommendedHorizontalPipeMm} mm`],
    ],
    ACCENT_BLUE,
    { 0: { cellWidth: 58, fontStyle: "bold" } }
  );
  y = renderSectionStepsTable(sdpCtx, y, "5.1.", "Perhitungan Debit Limpasan Rasional & Dimensi Talang (L-07)", drainage.steps.slice(0, 2));

  y = drawAppendixBadgeHeader(
    sdpCtx,
    "LAMPIRAN 6",
    "TABEL BEBAN MAKSIMUM TALANG ATAP (m2 LUAS ATAP)",
    "Referensi: SNI 8153:2015 / SNI 03-6481-2000 Tabel 7.33.5 (Basis Curah Hujan 300 mm/jam)"
  );
  y = renderReportTable(
    doc,
    y,
    ["DN PIPA (mm)", "PIPA TEGAK (m2)", "DATAR 1% (m2)", "DATAR 2% (m2)", "DATAR 4% (m2)", "TALANG 1% (m2)", "TALANG 2% (m2)"],
    [
      [50, 25, "-", "-", "-", "-", "-"],
      [65, 48, "-", "-", "-", "-", "-"],
      [80, 80, "22,5", "31,5", "45,0", "6,0", "9,0"],
      [100, 170, "51,0", "73,5", "103,5", "13,5", "19,5"],
      [125, 320, "93,0", "130,5", "186,0", "24,0", "34,5"],
      [150, 516, "147,0", "210,0", "297,0", "37,5", "52,5"],
      [200, 1076, "319,5", "453,0", "640,5", "78,0", "109,5"],
      [250, "-", "576,0", "813,0", "1153,5", "141,0", "199,5"],
      [300, "-", "927,0", "1309,5", "1855,5", "-", "-"],
      [350, "-", "1657,5", "2340,0", "3316,5", "-", "-"],
    ],
    HEADER_RULE,
    { 0: { halign: "center", fontStyle: "bold" }, 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" }, 6: { halign: "right" } }
  );

  // LAMPIRAN 7: SUMUR RESAPAN (SRAH) (PERSIS HALAMAN 108-111)
  y = drawAppendixBadgeHeader(
    sdpCtx,
    "LAMPIRAN 7",
    "PERHITUNGAN KOLAM SUMUR RESAPAN AIR HUJAN / SRAH (L-08)",
    "Referensi: SNI 03-2453-2002 (Metode Sunjoto)"
  );
  y = renderReportTable(
    doc,
    y,
    ["PARAMETER & HASIL SRAH (L-08)", "NILAI DESAIN", "KETERANGAN / KAPASITAS"],
    [
      ["Durasi Hujan & Permeabilitas Tanah (K)", `t = ${drainageInput?.rainDurationHr ?? 1.5} jam | K = ${drainageInput?.soilPermeabilityMPerHr ?? 0.06} m/jam`, `Volume Andil Banjir Vab = ${formatNum(drainage.srahFloodVolumeM3, 2)} m3`],
      ["Dimensi & Kapasitas 1 Unit SRAH", `Diameter ${drainageInput?.srahDiameterM ?? 1.2} m x Kedalaman ${drainageInput?.srahDepthM ?? 2.5} m`, `Tampungan ${formatNum(drainage.srahSingleUnitVolumeM3, 2)} m3 + Resapan ${formatNum(drainage.srahSingleUnitInfiltrationM3, 2)} m3`],
      ["Kebutuhan Jumlah Sumur Resapan (SRAH)", `${drainage.srahRequiredUnits} Unit SRAH`, "Metode Hidrolika Sunjoto SNI 03-2453-2002"],
    ],
    ACCENT_BLUE,
    { 0: { cellWidth: 58, fontStyle: "bold" } }
  );
  y = renderSectionStepsTable(sdpCtx, y, "7.1.", "Rumus & Substitusi Metode Sunjoto SRAH (L-08)", drainage.steps.slice(2));

  // LAMPIRAN 8: STP / AIR BUANGAN (PERSIS HALAMAN 112)
  y = drawAppendixBadgeHeader(sdpCtx, "LAMPIRAN 8", "PERHITUNGAN AIR BUANGAN / STP PER HARI (L-06)");
  y = drawBodyParagraph(
    sdpCtx,
    y,
    `Dasar Perhitungan: Limbah domestik sebesar ${sanitationInput?.wastewaterRatioPercent ?? 80}% dari total kebutuhan air bersih dengan waktu tinggal (detention time) ${sanitationInput?.detentionTimeDays ?? 1.5} hari mengacu SNI 2398:2017 & baku mutu Permen LHK P.68/2016. Dimensi rekomendasi tangki pengolahan: ${sanitation.recLengthM} m x ${sanitation.recWidthM} m x ${sanitation.recDepthM} m.`,
    18
  );
  y = renderReportTable(
    doc,
    y,
    ["PARAMETER & HASIL PENGOLAHAN AIR LIMBAH (STP)", "NILAI HITUNGAN", "SPESIFIKASI SNI 2398:2017"],
    [
      ["Jenis Sistem & Populasi", `${sanitationInput?.systemType ?? "BIO_STP"} (${sanitationInput?.soilType ?? "SANDY_LOAM"}) · ${formatInt(sanitationInput?.occupantsCount ?? occupants)} Org`, `Debit Air Limbah = ${formatNum(sanitation.wastewaterFlowM3Day, 2)} m3/hari (${formatInt(sanitation.wastewaterFlowLDays)} L/hr)`],
      ["Rincian Volume Tangki (Va + Vl + Freeboard)", `Va = ${formatNum(sanitation.detentionVolumeVaM3, 2)} m3 · Vl = ${formatNum(sanitation.sludgeVolumeVlM3, 2)} m3 · Basah = ${formatNum(sanitation.wetVolumeM3, 2)} m3`, `Freeboard = ${formatNum(sanitation.freeboardVolumeM3, 2)} m3 -> Total ${formatNum(sanitation.totalTankVolumeM3, 2)} m3`],
      ["Dimensi Tangki & Sumur/Bidang Resapan", `${sanitation.recLengthM} x ${sanitation.recWidthM} x ${sanitation.recDepthM} m`, `Resapan ${formatNum(sanitation.absorptionFieldLengthM, 1)} m | ${sanitation.infiltrationWellUnits} Unit Sumur Resapan`],
    ],
    ACCENT_BLUE,
    { 0: { cellWidth: 58, fontStyle: "bold" } }
  );
  y = renderSectionStepsTable(sdpCtx, y, "8.1.", "Rumus & Kapasitas Unit Pengolahan Air Limbah / STP (L-06)", sanitation.steps);

  // =========================================================================
  // BAGIAN 3: INSTALASI ARUS KUAT (LAK), PENERANGAN, PETIR & KEBAKARAN
  // =========================================================================
  drawSubReportCover(
    doc,
    global.projectName,
    pdfCoverLocation,
    "ARUS KUAT",
    consultantName,
    monthYearLabel
  );

  doc.addPage();
  const lakTocPage = doc.getNumberOfPages();
  const lakToc: TocEntry[] = [
    { label: "1. UMUM", level: 0 },
    { label: "1.1. Data Proyek", level: 1 },
    { label: "1.2. Fungsi Bangunan", level: 1 },
    { label: "1.3. Data Bangunan", level: 1 },
    { label: "2. DASAR PERENCANAAN", level: 0 },
    { label: "2.1. T.O.R (Term of Reference)", level: 1 },
    { label: "2.2. Referensi", level: 1 },
    { label: "2.3. Konsep Desain", level: 1 },
    { label: "2.4. Konsep Pencahayaan Buatan", level: 1 },
    { label: "2.5. Konsep Pembumian", level: 1 },
    { label: "2.6. Konsep Proteksi", level: 1 },
    { label: "3. SUMBER DAYA", level: 0 },
    { label: "3.1. Sumber Daya Utama", level: 1 },
    { label: "3.2. Sumber Daya Cadangan", level: 1 },
    { label: "4. SISTEM INSTALASI LISTRIK", level: 0 },
    { label: "4.1. Lingkup Pekerjaan", level: 1 },
    { label: "4.2. Panel Utama Tegangan Rendah", level: 1 },
    { label: "4.3. Sistem Distribusi", level: 1 },
    { label: "4.4. Beban", level: 1 },
    { label: "4.5. Pada Waktu Kebakaran", level: 1 },
    { label: "4.9. Penentuan Power Factor Compensator Capasitor Bank", level: 1 },
    { label: "5. PERHITUNGAN INSTALASI", level: 0 },
    { label: "5.1. Penerangan, Petir & Kebakaran", level: 1 },
    { label: "5.2. Perhitungan Berdasarkan Kuat Hantar Arus Kabel", level: 1 },
    { label: "5.3. Jatuh Tegangan", level: 1 },
  ];

  doc.addPage();
  const lakCtx: ReportContext = {
    doc,
    projectName: global.projectName,
    projectLocation: pdfLocation,
    buildingTypeLabel: global.buildingTypeLabel,
    typologyLabel: typology?.label ?? "Bangunan Gedung",
    consultantName,
    monthYearLabel,
    sectionLabel: "LAK",
    contentStartPdfPage: doc.getNumberOfPages(),
    maxFloorCount: stats.maxFloorCount,
    totalBuildingAreaM2: stats.totalBuildingAreaM2,
    totalPopulation: stats.totalPopulation,
    massSummaryRows: dataBangunanRows,
  };
  drawFooterNumber(doc, 1);

  y = renderGeneralChapter1(lakCtx, "LISTRIK ARUS KUAT", lakToc);

  y = drawMainSectionHeading(lakCtx, y, "2.", "DASAR PERENCANAAN", lakToc);
  y = drawSubSectionHeading(lakCtx, y, "2.1.", "T.O.R (Term of Reference)", lakToc);
  y = drawBodyParagraph(
    lakCtx,
    y,
    "Penentuan sistem instalasi listrik didasarkan pada T.O.R pemberi tugas, mencakup penerangan dalam/luar, kotak kontak, penggerak mekanikal/pompa/AC, proteksi petir, serta sistem pemadam kebakaran.",
    30
  );

  y = drawSubSectionHeading(lakCtx, y, "2.2.", "Referensi", lakToc);
  y = drawLetteredList(lakCtx, y, [
    { prefix: "a.", body: "UU No. 30 Tahun 2009 (Ketenagalistrikan), PP No. 70 Tahun 2009 (Konservasi Energi), Permen ESDM No. 5 & No. 10 Tahun 2021." },
    { prefix: "b.", body: "SNI 0225:2020 — Persyaratan Umum Instalasi Listrik (PUIL 2020, pembaruan PUIL 2011) mengenai sistem proteksi, GPAS/RCCB, pemilihan KHA kabel, dan susut tegangan <= 4%." },
    { prefix: "c.", body: "SNI 6197:2020 (Konservasi Energi Sistem Pencahayaan pada Bangunan Gedung — menggantikan edisi 2000), SNI 03-6575-2001 (Tata Cara Perancangan Sistem Pencahayaan Buatan), dan SNI 03-6574-2001 (Pencahayaan Darurat >= 2 jam)." },
    { prefix: "d.", body: "SNI 03-7015-2004 & IEC 62305 (Proteksi Bangunan Terhadap Sambaran Petir)." },
    { prefix: "e.", body: "SNI 3989:2024 (Sistem Springkler Otomatik terbaru — revisi SNI 03-3989-2000), SNI 03-1745-2000 (Hydrant), SNI 03-6570-2001 (Pompa Kebakaran), serta PerMenPU No. 26/PRT/M/2008." },
  ]);

  y = drawSubSectionHeading(lakCtx, y, "2.3.", "Konsep Desain", lakToc);
  y = drawBodyParagraph(
    lakCtx,
    y,
    `Bangunan ${global.projectName} dengan total luas ${formatInt(stats.totalBuildingAreaM2)} m2 disuplai daya utama PLN melalui Transformator ${electrical.recommendedTrafoKva} kVA dan cadangan 1 (satu) unit Diesel Generator Set Silent Type berkapasitas ${electrical.recommendedGensetKva} kVA.`,
    30
  );

  y = drawSubSectionHeading(lakCtx, y, "2.4.", "Konsep Pencahayaan Buatan", lakToc);
  y = drawBodyParagraph(
    lakCtx,
    y,
    `Pencahayaan menggunakan armatur hemat energi LED yang disesuaikan secara otomatis dengan luasan tiap ruang dan tingkat iluminansi standar SNI 6197:2020 (${formatInt(lighting.totalLampCount)} titik lampu, LPD ${formatNum(lighting.lpdWattPerM2, 2)} W/m2 -> ${lighting.sniStatus}). Lampu darurat & EXIT >= 2 jam dipasang pada jalur evakuasi sesuai SNI 03-6574-2001.`,
    30
  );

  y = drawSubSectionHeading(lakCtx, y, "2.5.", "Konsep Pembumian", lakToc);
  y = drawLetteredList(lakCtx, y, [
    { prefix: "1.", body: "Pentanahan Tegangan Rendah: Netral genset, body genset, dan busbar pembumian PHBTR/MDB/PKG dibumikan terpisah menuju bak kontrol pentanahan dengan nilai tahanan maksimal R <= 2 Ohm." },
    { prefix: "2.", body: `Pentanahan Petir: Sistem proteksi petir (${lightningProtection.protectionLevelLabel}, bola bergulir & air terminal) dibumikan terpisah berjarak >= 20 m dari bak kontrol TR dengan tahanan maksimal R <= 1 Ohm menggunakan BC ${lightningProtection.recommendedBcCableMm2} mm2. Pada MDB dipasang arrester (SPD).` },
  ]);

  // Skema vektor pembumian Genset & PHBTR (mirip Page 117)
  y = ensureSpace(lakCtx, y, 24);
  doc.setDrawColor(...DARK_INK);
  doc.setLineWidth(0.35);
  doc.circle(46, y + 6, 4.5);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("G", 46, y + 7.2, { align: "center" });
  doc.line(50.5, y + 6, 70, y + 6);
  doc.line(70, y + 6, 70, y + 12);
  doc.line(66, y + 12, 74, y + 12);
  doc.line(67.5, y + 13.5, 72.5, y + 13.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text("Netral Genset <= 2 Ohm", 76, y + 12);
  doc.rect(126, y + 2, 22, 9);
  doc.setFont("helvetica", "bold");
  doc.text("PHBTR", 137, y + 7.5, { align: "center" });
  doc.line(137, y + 11, 137, y + 15);
  doc.line(133, y + 15, 141, y + 15);
  doc.setFont("helvetica", "normal");
  doc.text("Bak Kontrol >= 20 m (<= 2 Ohm / Petir <= 1 Ohm)", 144, y + 14);
  y += 20;

  y = drawSubSectionHeading(lakCtx, y, "2.6.", "Konsep Proteksi", lakToc);
  y = drawBodyParagraph(
    lakCtx,
    y,
    "Panel Tegangan Rendah diproteksi MCB/MCCB/ACB dengan trip unit over-current, short-circuit, earth-fault, serta Gawai Proteksi Arus Sisa (GPAS/RCCB) pada sirkit stop kontak sesuai PUIL 2020.",
    30
  );

  y = drawMainSectionHeading(lakCtx, y, "3.", "SUMBER DAYA", lakToc);
  y = drawSubSectionHeading(lakCtx, y, "3.1.", "Sumber Daya Utama", lakToc);
  y = drawBodyParagraph(
    lakCtx,
    y,
    `Sumber utama PLN sistem ${electricalInput?.systemPhase === "1-PHASE" ? "1 Fasa 220V" : "3 Fasa 380/220V 50 Hz"} melalui Gardu/Trafo ${electrical.recommendedTrafoKva} kVA menuju Panel Utama Tegangan Rendah (PUTR/MDB).`,
    30
  );
  y = drawSubSectionHeading(lakCtx, y, "3.2.", "Sumber Daya Cadangan", lakToc);
  y = drawBodyParagraph(
    lakCtx,
    y,
    `1 (satu) unit Diesel Generator Set kapasitas ${electrical.recommendedGensetKva} kVA bekerja otomatis melalui panel AMF/ATS (Automatic Main Failure) ketika suplai PLN terputus.`,
    30
  );

  y = drawMainSectionHeading(lakCtx, y, "4.", "SISTEM INSTALASI LISTRIK", lakToc);
  y = drawSubSectionHeading(lakCtx, y, "4.1.", "Lingkup Pekerjaan", lakToc);
  y = drawBodyParagraph(
    lakCtx,
    y,
    "Meliputi pengadaan & pemasangan PUTR/MDB, panel distribusi tiap lantai (SDP/DB/MCC), instalasi feeder NYY/NYFGBY/FRC, pemasangan kapasitor bank pada MDB, instalasi penerangan, stop kontak, petir, serta proteksi kebakaran.",
    30
  );
  y = drawSubSectionHeading(lakCtx, y, "4.2.", "Panel Utama Tegangan Rendah", lakToc);
  y = drawBodyParagraph(
    lakCtx,
    y,
    `Panel tipe metal enclosed indoor 380/220V 50Hz dengan pengaman utama ${electrical.breakerType} ${electrical.recommendedBreakerA} A dan instrumen metering lengkap.`,
    30
  );
  y = drawSubSectionHeading(lakCtx, y, "4.3.", "Sistem Distribusi", lakToc);
  y = drawBodyParagraph(
    lakCtx,
    y,
    "Penentuan luas penampang kabel didasarkan pada KHA kabel (PUIL 2020 / SPLN) dikali faktor koreksi temperatur ambien dan grouping, serta batas jatuh tegangan maksimum 4% pada titik terjauh.",
    30
  );
  y = drawSubSectionHeading(lakCtx, y, "4.4.", "Beban", lakToc);
  y = drawBodyParagraph(
    lakCtx,
    y,
    `Total daya terpasang = ${formatNum(electrical.totalConnectedKw, 2)} kW; dengan faktor kebutuhan ${demandFactor} didapat daya terpakai (demand) = ${formatNum(electrical.totalDemandKw, 2)} kW (${formatNum(electrical.totalApparentKva, 2)} kVA).`,
    30
  );
  y = drawSubSectionHeading(lakCtx, y, "4.5.", "Pada Waktu Kebakaran", lakToc);
  y = drawBodyParagraph(
    lakCtx,
    y,
    "Saat kebakaran terjadi, MCFA memutus beban non-esensial/AC dan mengaktifkan pompa pemadam, pressurized fan, smoke extract fan, dan lampu darurat memakai kabel tahan api FRC.",
    30
  );

  y = drawSubSectionHeading(lakCtx, y, "4.9.", "Penentuan Power Factor Compensator Capacitor Bank", lakToc);
  y = drawBodyParagraph(
    lakCtx,
    y,
    `Untuk memperbaiki faktor daya dari asumsi cos phi1 = 0,75 (tan phi1 = 0,882) menuju target cos phi2 = 0,95 (tan phi2 = 0,329) pada daya aktif P = ${formatNum(electrical.totalDemandKw, 2)} kW: Qc = P x (tan phi1 - tan phi2) -> Ditetapkan Kapasitor Bank = ${electrical.capacitorBankKvar ?? 25} kVAR.`,
    30
  );
  // Diagram segitiga daya vektor (persis Page 120)
  y = ensureSpace(lakCtx, y, 22);
  doc.setDrawColor(...DARK_INK);
  doc.setLineWidth(0.35);
  doc.line(55, y + 16, 125, y + 16);
  doc.line(125, y + 16, 125, y + 2);
  doc.line(55, y + 16, 125, y + 2);
  doc.line(55, y + 16, 125, y + 10);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text(`P = ${formatNum(electrical.totalDemandKw, 1)} kW`, 85, y + 19.5);
  doc.text(`Qc = ${electrical.capacitorBankKvar ?? 25} kVAR`, 127, y + 7);
  doc.text("Q2", 127, y + 14);
  doc.text("S1 / S2", 82, y + 8);
  y += 22;

  y = drawMainSectionHeading(lakCtx, y, "5.", "PERHITUNGAN INSTALASI", lakToc);
  y = drawSubSectionHeading(lakCtx, y, "5.1.", "Penerangan, Petir & Kebakaran", lakToc);
  y = drawBodyParagraph(
    lakCtx,
    y,
    `Penerangan metode Lumen (L-10), proteksi petir SNI 03-7015-2004 (L-11), serta Hydrant/Sprinkler SNI 3989:2024 (L-13) dirinci pada Lampiran 2 & Lampiran 5.`,
    30
  );
  y = drawSubSectionHeading(lakCtx, y, "5.2.", "Perhitungan Berdasarkan Kuat Hantar Arus Kabel", lakToc);
  y = drawBodyParagraph(
    lakCtx,
    y,
    `Arus nominal In = ${formatNum(electrical.nominalCurrentA, 1)} A; sesuai PUIL 2020 minimum KHA = 1,25 x In = ${formatNum(electrical.nominalCurrentA * 1.25, 1)} A -> Direkomendasikan ${electrical.cableType} ${electrical.recommendedCableMm2}.`,
    30
  );
  y = drawSubSectionHeading(lakCtx, y, "5.3.", "Jatuh Tegangan", lakToc);
  y = drawBodyParagraph(
    lakCtx,
    y,
    `Susut tegangan 3-fasa Vd = (akar 3 x ZI x L x Imaks) / (N x 1000). Pada panjang feeder terjauh L = ${electrical.maxFeederLengthM ?? 45} m diperoleh %Delta V = ${formatNum(electrical.voltageDropPercent ?? 0, 2)}% (${(electrical.voltageDropPercent ?? 0) <= 4 ? "MEMENUHI" : "PERLU PENYESUAIAN"} batas maks <= 4% sesuai PUIL 2020). Rincian multi-panel pada Lampiran 3.`,
    30
  );

  renderTocPage(doc, lakTocPage, lakToc, [
    { code: "LAMPIRAN 1", desc: "TABEL BEBAN LISTRIK (L-12) & Rincian Langkah Hitung" },
    { code: "LAMPIRAN 2", desc: "PERHITUNGAN ARUS HUBUNG SINGKAT, PETIR (L-11) & KEBAKARAN (L-13)" },
    { code: "LAMPIRAN 3", desc: "TABEL PERHITUNGAN DROP VOLTAGE MULTI-PANEL" },
    { code: "LAMPIRAN 4", desc: "TABEL KARAKTERISTIK KABEL NYY MULTI CORE (SPLN / SUPREME)" },
    { code: "LAMPIRAN 5", desc: "PERHITUNGAN TATA CAHAYA & AUDIT LPD PER RUANGAN (L-10)" },
  ]);

  // LAMPIRAN 1 LAK: TABEL BEBAN LISTRIK (PERSIS HALAMAN 124)
  y = drawAppendixBadgeHeader(
    lakCtx,
    "LAMPIRAN 1",
    "PERHITUNGAN BEBAN LISTRIK (L-12)",
    "Rekapitulasi Daya Terpasang, Demand Factor & Pemilihan Trafo / Genset (SNI 0225:2020)"
  );
  const elecTableRows = electrical.breakdown.map((b, idx) => [
    idx + 1,
    b.name,
    formatNum(b.connectedKw, 2),
    b.connectedKw > 0 ? formatNum(b.demandKw / b.connectedKw, 2) : "-",
    formatNum(b.demandKw, 2),
  ]);
  elecTableRows.push(["-", "GRAND TOTAL BEBAN LISTRIK GEDUNG", `${formatNum(electrical.totalConnectedKw, 2)} kW`, String(demandFactor), `${formatNum(electrical.totalDemandKw, 2)} kW`]);
  elecTableRows.push(["1", "Daya Semu & Arus Nominal (In)", "-", `cos phi ${powerFactor}`, `${formatNum(electrical.totalApparentKva, 2)} kVA (${formatNum(electrical.nominalCurrentA, 1)} A)`]);
  elecTableRows.push(["2", "Pengaman Utama MDB & Kabel Feeder", "-", `${electrical.breakerType} ${electrical.recommendedBreakerA} A`, `${electrical.cableType} ${electrical.recommendedCableMm2}`]);
  elecTableRows.push(["3", "Kapasitas Trafo PLN & Genset Cadangan", "-", `Load ${formatNum(electrical.trafoLoadingPercent, 1)}%`, `Trafo ${electrical.recommendedTrafoKva} kVA / Genset ${electrical.recommendedGensetKva} kVA`]);
  y = renderReportTable(
    doc,
    y,
    ["NO", "KELOMPOK BEBAN / PANEL", "TERPASANG (kW)", "FAKTOR BEBAN", "TERPAKAI / DEMAND"],
    elecTableRows,
    HEADER_RULE,
    { 0: { halign: "center", cellWidth: 10 }, 2: { halign: "right" }, 3: { halign: "center" }, 4: { halign: "right" } }
  );
  y = renderSectionStepsTable(lakCtx, y, "1.1.", "Rumus & Substitusi Perhitungan Arus Kuat (L-12)", electrical.steps);

  // LAMPIRAN 2 LAK: ARUS HUBUNG SINGKAT + PETIR (L-11) + KEBAKARAN (L-13)
  y = drawAppendixBadgeHeader(
    lakCtx,
    "LAMPIRAN 2",
    "ARUS HUBUNG SINGKAT, PROTEKSI PETIR (L-11) & KEBAKARAN (L-13)"
  );
  const sCBaseKva = electrical.recommendedTrafoKva;
  const iscMdbKa = Number(((sCBaseKva * 1000) / (Math.sqrt(3) * 380 * 0.04 * 1000)).toFixed(1));
  y = renderReportTable(
    doc,
    y,
    ["TITIK GANGGUAN / MODUL", "PARAMETER INPUT & RUMUS REFERENSI", "HASIL PERHITUNGAN & SPESIFIKASI"],
    [
      ["Arus Hubung Singkat Busbar PUTR/MDB", `Trafo ${sCBaseKva} kVA (Uk = 4%), Isc = S / (akar 3 x 0,38 x Zpu)`, `Isc Busbar MDB ~= ${formatNum(iscMdbKa, 1)} kA (Breaking Capacity MCCB/ACB >= ${Math.ceil(iscMdbKa / 5) * 5} kA)`],
      ["Proteksi Petir Eksternal (L-11)", `P x L x T = ${lightningInput?.buildingLengthM ?? "-"} x ${lightningInput?.buildingWidthM ?? "-"} x ${lightningInput?.buildingHeightM ?? "-"} m · Td=${lightningInput?.thunderstormDaysTd ?? "-"} hr/th · Ae=${formatInt(lightningProtection.equivalentAreaAeM2)} m2`, `Nd = ${formatNum(lightningProtection.annualStrikeFrequencyNd, 4)}/th (Nc ${formatNum(lightningInput?.allowableFrequencyNc ?? 0.1, 4)}) | ${lightningProtection.protectionLevelLabel} (Rs=${formatNum(lightningProtection.strikingDistanceRsM, 1)}m) | ${lightningProtection.airTerminalCount} Air Term. | BC ${lightningProtection.recommendedBcCableMm2} mm2`],
      ["APAR, IHB & Hydrant (L-13)", `Kelas Bahaya ${fireInput?.hazardClass ?? "RINGAN"} [SNI 03-1745-2000 & Permenaker 04/1980]`, `${fire.totalAparUnits} APAR (${fire.aparSpec}) | ${fire.totalIhbUnits} IHB | ${fire.pillarHydrantUnits} Pilar Hydrant (${fire.hydrantFlowLpm} LPM / ${fire.hydrantFlowGpm} GPM) | Cadangan Hydrant ${formatNum(fire.fireReserveHydrantM3, 1)} m3`],
      ["Sprinkler Otomatis & Fire Pump (L-13)", `Cakupan ${fire.sprinklerCoveragePerHeadM2} m2/head [SNI 3989:2024 & SNI 03-6570-2001]`, `${fire.totalSprinklerHeads} Head Sprinkler (${fire.sprinklerFlowLpm} LPM / ${fire.sprinklerFlowGpm} GPM, Cadangan ${formatNum(fire.fireReserveSprinklerM3, 1)} m3) | Total Fire Reserve ${formatNum(fire.totalFireReserveM3, 1)} m3 | ${fire.firePumpSpec}`],
    ],
    HEADER_RULE,
    { 0: { cellWidth: 46, fontStyle: "bold" } }
  );
  y = renderSectionStepsTable(
    lakCtx,
    y,
    "2.1.",
    "Rumus & Substitusi Proteksi Petir (L-11) & Kebakaran (L-13)",
    [...(lightningProtection.steps ?? []), ...(fire.steps ?? [])]
  );

  // LAMPIRAN 3 LAK: VOLTAGE DROP MULTI-PANEL (PERSIS HALAMAN 126-127)
  y = drawAppendixBadgeHeader(
    lakCtx,
    "LAMPIRAN 3",
    "TABEL PERHITUNGAN VOLTAGE DROP (SUSUT TEGANGAN)",
    "Batas Susut Tegangan Maksimum pada Titik Terjauh <= 4,0% (PUIL 2020)"
  );
  const feederDist = electrical.maxFeederLengthM ?? 45;
  const subPanels = electrical.breakdown.slice(0, 6).map((b, idx) => {
    const kvaPanel = Math.max(1, b.demandKw / powerFactor);
    const iMaks = (kvaPanel * 1000 * 1.25) / (Math.sqrt(3) * 380);
    const lenM = Math.max(15, Math.round(feederDist * (0.45 + idx * 0.11)));
    const kabel = iMaks <= 25 ? "NYY 4 x 2,5 mm2" : iMaks <= 34 ? "NYY 4 x 4 mm2" : iMaks <= 44 ? "NYY 4 x 6 mm2" : iMaks <= 60 ? "NYY 4 x 10 mm2" : "NYY 4 x 16 mm2";
    const zi = iMaks <= 25 ? 7.28 : iMaks <= 34 ? 4.56 : iMaks <= 44 ? 3.03 : iMaks <= 60 ? 1.81 : 1.14;
    const dvVolt = (Math.sqrt(3) * zi * lenM * iMaks) / 1000;
    const dvPct = (dvVolt / 380) * 100;
    return [
      idx + 1,
      `MDB -> Panel ${b.name}`,
      formatNum(b.demandKw, 2),
      formatNum(iMaks, 1),
      kabel,
      lenM,
      formatNum(zi, 2),
      formatNum(dvVolt, 2),
      `${formatNum(dvPct, 2)}% (${dvPct <= 4 ? "OK" : ">4%"})`,
    ];
  });
  y = renderReportTable(
    doc,
    y,
    ["NO", "RUTE FEEDER PANEL", "DEMAND (kW)", "I maks (A)", "KABEL", "PANJANG (m)", "ZI (Ohm/km)", "Delta V (V)", "% DROP"],
    subPanels,
    HEADER_RULE,
    {
      0: { halign: "center", cellWidth: 9 },
      2: { halign: "right" },
      3: { halign: "right" },
      5: { halign: "right" },
      6: { halign: "right" },
      7: { halign: "right" },
      8: { halign: "right" },
    }
  );

  // LAMPIRAN 4 LAK: TABEL KARAKTERISTIK KABEL NYY (PERSIS HALAMAN 128)
  y = drawAppendixBadgeHeader(
    lakCtx,
    "LAMPIRAN 4",
    "TABEL KARAKTERISTIK KABEL TEGANGAN RENDAH NYY MULTI CORE",
    "Referensi Data Teknis Kabel NYY 0,6/1 kV (SPLN 43-1 / Supreme)"
  );
  y = renderReportTable(
    doc,
    y,
    ["CORE", "UKURAN (mm2)", "RESISTANCE (Ohm/km)", "KHA TANAH 30C (A)", "KHA UDARA 30C (A)", "REACTANCE (Ohm/km)", "Isc 1 det (kA)"],
    [
      ["4", "1,5", "12,1", "24", "18", "0,115", "0,17"],
      ["4", "2,5", "7,28", "32", "25", "0,110", "0,29"],
      ["4", "4", "4,56", "41", "34", "0,107", "0,46"],
      ["4", "6", "3,03", "52", "44", "0,100", "0,70"],
      ["4", "10", "1,81", "69", "60", "0,094", "1,16"],
      ["4", "16", "1,14", "89", "80", "0,090", "1,86"],
      ["4", "25", "0,74", "116", "105", "0,086", "2,91"],
      ["4", "35", "0,542", "138", "130", "0,083", "4,07"],
      ["4", "50", "0,387", "165", "160", "0,083", "5,81"],
      ["4", "70", "0,268", "205", "200", "0,082", "8,14"],
      ["4", "95", "0,193", "245", "245", "0,082", "11,05"],
      ["4", "120", "0,153", "280", "285", "0,080", "13,95"],
      ["4", "150", "0,124", "315", "325", "0,080", "17,44"],
    ],
    HEADER_RULE,
    { 0: { halign: "center" }, 1: { halign: "center", fontStyle: "bold" }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" }, 6: { halign: "right" } }
  );

  // LAMPIRAN 5 LAK: DIALUX / METODE LUMEN PENCAHAYAAN PER RUANGAN (L-10)
  y = drawAppendixBadgeHeader(
    lakCtx,
    "LAMPIRAN 5",
    "PERHITUNGAN PENCAHAYAAN & AUDIT LPD PER RUANGAN (L-10)",
    "Metode Lumen & Pemilihan Watt Armatur Otomatis per Luasan (SNI 6197:2020 & SNI 03-6575-2001)"
  );
  y = renderReportTable(
    doc,
    y,
    ["PARAMETER REKAPITULASI TATA CAHAYA (L-10)", "NILAI TERHITUNG", "STATUS / STANDAR SNI 6197:2020"],
    [
      ["Mode & Pilihan Armatur", `${lighting.mode} (${lighting.selectedLampSummary ?? "-"})`, `Luas Total ${formatInt(lighting.areaM2)} m2 · h = ${formatNum(lighting.mountingHeightM, 2)} m · k = ${formatNum(lighting.roomIndexK, 2)}`],
      ["Jumlah Titik Lampu & Tata Letak", `${formatInt(lighting.totalLampCount)} Titik (${lighting.lampCountPerRoom}/ruang)`, `Saran Grid: ${lighting.gridSuggestion} · Plafon ${lightingInput?.ceilingHeightM ?? 2.8} m`],
      ["Total Daya & Iluminansi Rata-rata", `${formatInt(lighting.totalBuildingLightingW)} W (${formatNum(lighting.totalBuildingLightingKw, 2)} kW)`, `Iluminansi E = ${formatInt(lighting.actualLux)} Lux`],
      ["Audit LPD (Watt/m2)", `${formatNum(lighting.lpdWattPerM2, 2)} W/m2 (Batas Maks ${lighting.maxLpdLimit} W/m2)`, `Margin ${formatNum(lighting.lpdMarginPercent, 1)}% -> Status ${lighting.sniStatus}`],
    ],
    ACCENT_BLUE,
    { 0: { cellWidth: 58, fontStyle: "bold" } }
  );
  y = renderSectionStepsTable(lakCtx, y, "5.1.", "Rumus & Substitusi Tata Cahaya Gedung (L-10)", lighting.steps);
  if (lighting.photometricSummary) {
    const ps = lighting.photometricSummary;
    y = renderReportTable(
      doc,
      y,
      ["SIMULASI FOTOMETRIK (MODE DIALUX)", "TATA LETAK GRID & SHR", "ILUMINANSI (Eavg / Emin / Emax)", "UNIFORMITY U0"],
      [
        [
          ps.sourceLabel,
          `Grid ${ps.gridCols} x ${ps.gridRows} (${ps.spacingXM}m x ${ps.spacingYM}m) | SHR = ${ps.shrRatio}`,
          `${formatInt(ps.eAvgLux)} / ${formatInt(ps.eMinLux)} / ${formatInt(ps.eMaxLux)} Lux`,
          `U0 = ${formatNum(ps.uniformityU0, 2)} (${ps.uniformityStatus})`,
        ],
      ],
      HEADER_RULE,
      { 3: { halign: "center", fontStyle: "bold" } }
    );
  }
  if (lighting.roomResults && lighting.roomResults.length > 0) {
    y = renderReportTable(
      doc,
      y,
      ["NO", "MASSA / LANTAI", "NAMA RUANGAN", "LUAS (m2)", "ARMATUR (SNI)", "LUX", "TITIK", "WATT TOT", "LPD", "SNI"],
      lighting.roomResults.map((r, idx) => [
        r.roomNumber ?? idx + 1,
        `${r.massName} / ${r.floorLabel}`,
        r.roomName,
        formatNum(r.areaM2, 1),
        r.lampLabel ?? `${r.wattPerLamp ?? "-"}W`,
        `${formatInt(r.actualLux)}/${r.targetLux}`,
        r.totalLampCount,
        formatInt(r.totalPowerAllQtyW),
        `${formatNum(r.lpdWattPerM2, 2)}/${r.maxLpdLimit}`,
        r.sniStatus,
      ]),
      ACCENT_BLUE,
      { 0: { halign: "center", cellWidth: 8 }, 3: { halign: "right" }, 5: { halign: "right" }, 6: { halign: "right" }, 7: { halign: "right" }, 8: { halign: "right" }, 9: { halign: "center" } }
    );
  }

  if (elevator) {
    y = drawAppendixBadgeHeader(
      lakCtx,
      "LAMPIRAN 6",
      "PERHITUNGAN KEBUTUHAN LIFT, KAPASITAS ANGKUT & DAYA (L-15)",
      "Sistem Transportasi Vertikal dalam Gedung (SNI 03-6573-2001 & PUIL 2020)"
    );
    y = renderReportTable(
      doc,
      y,
      ["PARAMETER LIFT", "NILAI / SPESIFIKASI", "KETERANGAN SNI 03-6573-2001"],
      [
        ["Mode & Jumlah Unit Lift", `${elevator.finalUnitCount} Unit (${elevator.isManualCount ? "Input Manual Pengguna" : "Otomatis SNI"})`, `Kapasitas butuh ${elevator.unitsByCapacity} unit · Tunggu butuh ${elevator.unitsByWaitingTime} unit -> Rec ${elevator.recommendedUnitCount} unit`],
        ["Kapasitas Kabin, Lantai & Kecepatan", `${formatInt(elevatorInput?.carCapacityKg ?? 1000)} kg (${elevator.nominalPersonsPerCar} org) @ ${elevatorInput?.ratedSpeedMps ?? 1.5} m/s · Travel ${formatNum(elevator.travelHeightM, 1)} m`, `Muatan efektif = ${elevator.effectivePersonsPerCar} org/trip | S=${elevator.probableStopsS} · Hrev=${elevator.highestReversalFloorHrev} | ${elevatorInput?.driveType ?? "GEARLESS_VVVF"}`],
        ["Trafik 5-Menit & Waktu Tunggu", `HC5 Aktual = ${elevator.actualGhcPersons} org (${elevator.actualHc5Percent}% vs req ${elevator.requiredHc5Persons} org) | Tunggu ${elevator.waitingIntervalSec} dtk`, `UHC/unit = ${elevator.unitHandlingCapacity5Min} org | RTT = ${elevator.roundTripTimeSec} dtk | Status SNI: ${elevator.sniStatus}`],
        ["Daya Mekanik, Motor, Demand & Proteksi", `Mekanik ${elevator.unitMechanicalKw} kW | Motor ${elevator.unitMotorKw} kW | Rated ${elevator.unitRatedKw} kW/unit`, `Installed ${elevator.totalInstalledKw} kW · DF ${elevator.diversityFactor} -> Demand ${elevator.totalDemandKw} kW (${elevator.totalApparentKva} kVA) | In ${elevator.nominalCurrentA} A | MCCB ${elevator.recommendedBreakerA} A`],
      ],
      ACCENT_BLUE,
      { 0: { cellWidth: 46, fontStyle: "bold" } }
    );
    y = renderSectionStepsTable(
      lakCtx,
      y,
      "6.1.",
      "Rumus & Substitusi Kebutuhan Lift & Daya Motor (L-15)",
      elevator.steps
    );
  }

  // =========================================================================
  // BAGIAN 4: INSTALASI ARUS LEMAH (LAL) — PERSIS HALAMAN 155-173
  // =========================================================================
  if (lowCurrent) {
    drawSubReportCover(
      doc,
      global.projectName,
      pdfCoverLocation,
      "ARUS LEMAH",
      consultantName,
      monthYearLabel
    );

    doc.addPage();
    const lalTocPage = doc.getNumberOfPages();
    const lalToc: TocEntry[] = [
      { label: "1. UMUM", level: 0 },
      { label: "1.1. Data Proyek", level: 1 },
      { label: "1.2. Fungsi Bangunan", level: 1 },
      { label: "1.3. Data Bangunan", level: 1 },
      { label: "2. INSTALASI PENGINDERAAN KEBAKARAN", level: 0 },
      { label: "2.1. Umum & Kriteria Perancangan", level: 1 },
      { label: "2.4. Perhitungan Instalasi Detektor", level: 1 },
      { label: "2.5. Uraian Cara Kerja Sistem", level: 1 },
      { label: "3. INSTALASI TATA SUARA", level: 0 },
      { label: "3.1. Umum & Kriteria Perancangan", level: 1 },
      { label: "3.4. Perhitungan Tata Suara & Noise Level SPL", level: 1 },
      { label: "3.5. Uraian Cara Kerja Sistem EVAC", level: 1 },
      { label: "4. INSTALASI TELEPON & PABX", level: 0 },
      { label: "4.1.4. Perhitungan Telepon & Trafik Erlang", level: 1 },
      { label: "5. INSTALASI CCTV & NVR", level: 0 },
      { label: "5.1.3. Perhitungan CCTV, NVR & Data Teknis", level: 1 },
    ];

    doc.addPage();
    const lalCtx: ReportContext = {
      doc,
      projectName: global.projectName,
      projectLocation: pdfLocation,
      buildingTypeLabel: global.buildingTypeLabel,
      typologyLabel: typology?.label ?? "Bangunan Gedung",
      consultantName,
      monthYearLabel,
      sectionLabel: "LAL",
      contentStartPdfPage: doc.getNumberOfPages(),
      maxFloorCount: stats.maxFloorCount,
      totalBuildingAreaM2: stats.totalBuildingAreaM2,
      totalPopulation: stats.totalPopulation,
      massSummaryRows: dataBangunanRows,
    };
    drawFooterNumber(doc, 1);

    y = renderGeneralChapter1(lalCtx, "ARUS LEMAH", lalToc);

    y = drawMainSectionHeading(lalCtx, y, "2.", "INSTALASI PENGINDERAAN KEBAKARAN", lalToc);
    y = drawSubSectionHeading(lalCtx, y, "2.1.", "Umum & Standar (SNI 03-3985-2000, NFPA 72, SNI 0225:2020)", lalToc);
    y = drawBodyParagraph(
      lalCtx,
      y,
      "Sistem penginderaan kebakaran otomatis dirancang memberikan peringatan dini kepada penghuni serta mengidentifikasi zona titik api pada panel MCFA. Mengacu pada SNI 03-3985-2000 (Bab 5 Tabel 3 faktor koreksi ketinggian langit-langit & Bab 11), NFPA 72 edisi terbaru, SNI 04-7018/7019 (pasokan daya darurat), dan PerMenPU No. 26/PRT/M/2008. Cakupan smoke detector 92 m2 dan heat detector 46 m2; setiap zone maks 20 smoke / 40 heat; jarak maksimum TPM <= 30 m (maks 900 m2); bel >= 75 dB pada jarak 3 m; kabel instalasi FRC 2x1,5 mm2 dan pentanahan R <= 1 Ohm.",
      30
    );
    y = renderReportTable(
      lalCtx.doc,
      y,
      ["TINGGI PLAFON (m)", "0 - 3,0", "3,0 - 3,6", "3,6 - 4,2", "4,2 - 4,8", "4,8 - 5,4", "5,4 - 6,0", "6,0 - 6,7", "6,7 - 7,3"],
      [["FAKTOR PENGALI (%) [SNI 03-3985]", "100%", "91%", "84%", "77%", "71%", "64%", "58%", "52%"]],
      HEADER_RULE,
      { 0: { fontStyle: "bold", cellWidth: 44 } }
    );

    y = drawSubSectionHeading(lalCtx, y, "2.4.", "Perhitungan Instalasi Detektor", lalToc);
    y = renderReportTable(
      lalCtx.doc,
      y,
      ["PARAMETER PENGINDERAAN KEBAKARAN", "HASIL PERHITUNGAN & SPESIFIKASI"],
      [
        ["Tinggi Plafon & Faktor Koreksi SNI 03-3985", `${formatNum(lowCurrent.ceilingHeightM, 1)} m -> Faktor pengali ${lowCurrent.heightMultiplierPct}%`],
        ["Jumlah Detektor Asap, Panas & Spare 20%", `${lowCurrent.smokeDetectors} Smoke + ${lowCurrent.heatDetectors} Heat -> Total ${lowCurrent.totalDetectorsWithSpare} Detektor`],
        ["Titik Panggil Manual (TPM), Bell & MCFA", `${lowCurrent.manualCallPoints} TPM & Alarm Bell | MCFA ${lowCurrent.mcfaZones} Zona + UPS ${lowCurrent.fireAlarmUpsKva} kVA`],
      ],
      ACCENT_BLUE,
      { 0: { cellWidth: 68, fontStyle: "bold" } }
    );

    y = drawSubSectionHeading(lalCtx, y, "2.5.", "Uraian Cara Kerja Sistem", lalToc);
    y = drawBodyParagraph(
      lalCtx,
      y,
      "Saat detektor atau TPM aktif, bel lantai bersangkutan berbunyi dan MCFA menampilkan indikasi zona kebakaran. Jika alarm eskalasi (general alarm), MCFA mengaktifkan EVAC pada tata suara, autodial PABX ke Dinas Pemadam Kebakaran, mengaktifkan pressurized fan, serta memutus AC normal.",
      30
    );

    y = drawMainSectionHeading(lalCtx, y, "3.", "INSTALASI TATA SUARA", lalToc);
    y = drawSubSectionHeading(lalCtx, y, "3.1.", "Umum, Standar & Kriteria Perancangan", lalToc);
    y = drawBodyParagraph(
      lalCtx,
      y,
      "Sistem tata suara mendukung fungsi Paging, Back Ground Music (BGM), Car Call, dan Emergency EVAC menggunakan jaringan 100 VDC high-impedance line dengan kabel tahan api (FRC), pasokan darurat UPS 1 kVA, surge arrester, dan pentanahan maksimal 1 Ohm (SNI 03-3985-2000 Ps. 12.2.8.3).",
      30
    );

    y = drawSubSectionHeading(lalCtx, y, "3.4.", "Perhitungan Tata Suara & Noise Level (SPL)", lalToc);
    y = renderReportTable(
      lalCtx.doc,
      y,
      ["KOMPONEN SPEAKER / PARAMETER SPL", "RINCIAN HITUNGAN", "KAPASITAS"],
      [
        ["Ceiling Speaker (3W) + Box Speaker (6W) + Horn (15W)", `${lowCurrent.ceilingSpeakers} Ceiling + ${lowCurrent.boxSpeakers} Box + ${lowCurrent.hornSpeakers} Horn`, `${lowCurrent.soundTotalWatt} W (+20% spare -> Amplifier ${lowCurrent.recommendedAmplifierW} W)`],
        ["Perhitungan Noise Level & SPL @ 3 meter", `SPL = (91 + 10 log 3) - 20 log 3 (> ambien 70 dB)`, `SPL = ${lowCurrent.splAt3mDb} dB (Memenuhi > 70 dB) | UPS ${lowCurrent.soundUpsKva} kVA`],
      ],
      HEADER_RULE,
      { 0: { cellWidth: 58, fontStyle: "bold" } }
    );
    y = drawSubSectionHeading(lalCtx, y, "3.5.", "Uraian Cara Kerja Sistem EVAC", lalToc);
    y = drawBodyParagraph(
      lalCtx,
      y,
      "Dalam kondisi normal, suara BGM/Paging disalurkan lewat Voice Alarm Controller ke Speaker Selector tiap zona. Pada saat general alarm, sinyal MCFA memerintah Change Over Switch (COS) memutus BGM dan menyiarkan arahan evakuasi EVAC ke seluruh lantai.",
      30
    );

    y = drawMainSectionHeading(lalCtx, y, "4.", "INSTALASI TELEPON & PABX", lalToc);
    y = drawSubSectionHeading(lalCtx, y, "4.1.4.", "Perhitungan Telepon & Trafik Erlang", lalToc);
    y = drawBodyParagraph(
      lalCtx,
      y,
      `Mengacu UU No. 32/1999 & PP No. 52/2000, distribusi menggunakan kabel UTP CAT.6 (IP PBX) / ITC 2x2x0,6 mm2 dari MDF. Jumlah ekstensi aktif = ${lowCurrent.telephoneExtensions} Ext + 20% spare = ${lowCurrent.telephoneWithSpare} Ext. Rumus trafik Erlang: E = (n x h) / T = ${lowCurrent.erlangTrafficE} Erlang -> Dari Tabel Erlang-B didapat ${lowCurrent.recommendedTrunkLines} Line CO/PTT, kapasitas terpasang ${lowCurrent.pabxSpec} + Autodial MCFA & UPS 1 kVA.`,
      30
    );

    y = drawMainSectionHeading(lalCtx, y, "5.", "INSTALASI CCTV & NVR", lalToc);
    y = drawSubSectionHeading(lalCtx, y, "5.1.3.", "Perhitungan CCTV, NVR & Data Teknis", lalToc);
    y = drawBodyParagraph(
      lalCtx,
      y,
      `Mengacu Perkap Metro Jaya No. 01/2005 & PUIL 2020: Kamera terpasang terdiri atas ${lowCurrent.indoorCameras} Dome Indoor IP + ${lowCurrent.outdoorCameras} Fixed Outdoor IP (+ 20% spare = ${lowCurrent.totalCamerasWithSpare} unit kamera IP dengan kabel UTP CAT.6) terhubung ke ${lowCurrent.nvr16ChUnits} unit NVR 16-Channel (kapasitas rekam 30 hari, 24 jam) serta backup UPS.`,
      30
    );
    y = renderSectionStepsTable(lalCtx, y, "5.2.", "Rincian Langkah Perhitungan Arus Lemah (L-14)", lowCurrent.steps);

    renderTocPage(doc, lalTocPage, lalToc, [
      { code: "LAMPIRAN 1", desc: "ERLANG B TRAFFIC TABLE, EQUIPMENT SCHEDULE & PENGESAHAN" },
    ]);

    // LAMPIRAN 1 LAL: ERLANG-B TRAFFIC TABLE (PERSIS HALAMAN 173)
    drawAppendixDividerPage(lalCtx);
    y = drawAppendixBadgeHeader(
      lalCtx,
      "LAMPIRAN 1",
      "ERLANG B TRAFFIC TABLE (MAXIMUM OFFERED LOAD VERSUS B AND N)",
      "Referensi Perhitungan Kebutuhan Saluran Trunk CO/PTT PABX (B dalam %)"
    );
    y = renderReportTable(
      doc,
      y,
      ["N \\ B(%)", "0.01", "0.05", "0.1", "0.5", "1.0", "2", "5", "10", "15", "20", "30"],
      [
        [1, ".0001", ".0005", ".0010", ".0050", ".0101", ".0204", ".0526", ".1111", ".1765", ".2500", ".4286"],
        [2, ".0142", ".0321", ".0458", ".1054", ".1526", ".2235", ".3813", ".5954", ".7962", "1.000", "1.449"],
        [3, ".0868", ".1517", ".1938", ".3490", ".4555", ".6022", ".8994", "1.271", "1.603", "1.930", "2.633"],
        [4, ".2347", ".3624", ".4393", ".7012", ".8694", "1.092", "1.525", "2.045", "2.501", "2.945", "3.891"],
        [5, ".4520", ".6486", ".7621", "1.132", "1.361", "1.657", "2.219", "2.881", "3.454", "4.010", "5.189"],
        [6, ".7282", ".9957", "1.146", "1.622", "1.909", "2.276", "2.960", "3.758", "4.445", "5.109", "6.514"],
        [8, "1.422", "1.830", "2.051", "2.730", "3.128", "3.627", "4.543", "5.597", "6.498", "7.369", "9.213"],
        [10, "2.260", "2.803", "3.092", "3.961", "4.461", "5.084", "6.216", "7.511", "8.616", "9.685", "11.95"],
        [12, "3.207", "3.878", "4.231", "5.279", "5.876", "6.615", "7.950", "9.474", "10.78", "12.04", "14.72"],
        [15, "4.781", "5.634", "6.077", "7.376", "8.108", "9.010", "10.63", "12.48", "14.07", "15.61", "18.90"],
        [20, "7.701", "8.831", "9.412", "11.09", "12.03", "13.18", "15.25", "17.61", "19.65", "21.64", "25.92"],
        [25, "10.88", "12.26", "12.97", "15.00", "16.13", "17.51", "19.99", "22.83", "25.30", "27.72", "32.97"],
        [30, "14.25", "15.86", "16.68", "19.03", "20.34", "21.93", "24.80", "28.11", "31.00", "33.84", "40.05"],
      ],
      HEADER_RULE,
      { 0: { halign: "center", fontStyle: "bold" } }
    );
  }

  // =========================================================================
  // BAGIAN 5: SISTEM PENILAIAN & PERENCANAAN BGH (L-17 · PERMEN PUPR 21/2021)
  // =========================================================================
  {
    const { state: bghSt, assessment: bghRes, rksNarrative: bghRks } = resolvedBgh;
    drawSubReportCover(
      doc,
      global.projectName,
      pdfCoverLocation,
      "BANGUNAN GEDUNG HIJAU (BGH)",
      consultantName,
      monthYearLabel
    );

    doc.addPage();
    const bghTocPage = doc.getNumberOfPages();
    const bghToc: TocEntry[] = [
      { label: "1. UMUM & RINGKASAN PROYEK BGH", level: 0 },
      { label: "2. REKAPITULASI CAPAIAN 5 KATEGORI BGH MEP", level: 0 },
      { label: "3. AUDIT 31 KRITERIA CHECKLIST BGH MEP", level: 0 },
      { label: "4. REKOMENDASI NARASI RKS & DED BGH OTOMATIS", level: 0 },
    ];

    doc.addPage();
    const bghCtx: ReportContext = {
      doc,
      projectName: global.projectName,
      projectLocation: pdfLocation,
      buildingTypeLabel: global.buildingTypeLabel,
      typologyLabel: typology?.label ?? "Bangunan Gedung",
      consultantName,
      monthYearLabel,
      sectionLabel: "BGH L-17",
      contentStartPdfPage: doc.getNumberOfPages(),
      maxFloorCount: stats.maxFloorCount,
      totalBuildingAreaM2: stats.totalBuildingAreaM2,
      totalPopulation: stats.totalPopulation,
      massSummaryRows: dataBangunanRows,
    };
    drawFooterNumber(doc, 1);

    y = drawMainSectionHeading(
      bghCtx,
      20,
      "1.",
      "UMUM & RINGKASAN KEPATUHAN BGH BIDANG MEP (L-17)",
      bghToc
    );
    y = drawBodyParagraph(
      bghCtx,
      y,
      "Penilaian dan perencanaan Bangunan Gedung Hijau (BGH) Bidang Mekanikal, Elektrikal, dan Plambing (MEP) disusun berdasarkan Peraturan Menteri PUPR No. 21 Tahun 2021 serta Standar Nasional Indonesia (SNI) terkait (SNI 6389:2020, SNI 6390:2020, SNI 6197:2020, SNI 8153:2015, SNI 03-2453-2002, SNI 03-6572-2001, SNI 03-6573-2001, dan SNI 2398:2017).",
      18
    );
    y = renderReportTable(
      doc,
      y,
      ["PARAMETER PROYEK & SKOR BGH (L-17)", "NILAI / STATUS PENILAIAN"],
      [
        ["Mode Sumber Data BGH", (bghSt.inputMode ?? "AUTO") === "AUTO" ? "Otomatis Sinkron Modul L-01 s.d. L-16" : "Input Manual Pengguna"],
        ["Proyek & Lokasi", `${bghSt.project.projectName} — ${bghSt.project.location}`],
        ["Luas Lantai Total & Lantai", `${formatInt(bghSt.project.totalFloorAreaM2)} m2 (${bghSt.project.floorCount} Lantai)`],
        ["Kapasitas Daya Listrik Utama", `${formatInt(bghSt.project.mainElectricalKva)} kVA (${bghSt.project.mainElectricalKva > 100 ? "Wajib Submeter > 100 kVA" : "<= 100 kVA"})`],
        ["Pemenuhan Kriteria Wajib BGH", `${bghRes.mandatoryPassed} / ${bghRes.mandatoryTotal} Item (${bghRes.mandatoryCompliancePct}%) · Tidak Memenuhi: ${bghRes.mandatoryFailed} · Belum Diisi: ${bghRes.mandatoryUnfilled}`],
        ["Total Poin Bonus BGH", `+${bghRes.totalBonusPoints} / ${bghRes.maxBonusPoints} Poin (Hemat Energi + Meter Grey/Black Water)`],
        ["Status Kelayakan BGH MEP", bghRes.eligibilityLabel],
      ],
      ACCENT_BLUE,
      { 0: { cellWidth: 64, fontStyle: "bold" } },
      18
    );

    y = drawMainSectionHeading(
      bghCtx,
      y,
      "2.",
      "REKAPITULASI CAPAIAN PER 5 KATEGORI BGH MEP",
      bghToc
    );
    y = renderReportTable(
      doc,
      y,
      ["KODE", "KATEGORI BGH MEP", "ITEM", "MEMENUHI", "TDK MEMENUHI", "BLM DIISI", "CAPAIAN", "BONUS"],
      bghRes.categories.map((c) => [
        `Kat. ${c.id}`,
        c.shortTitle,
        c.totalItems,
        c.memenuhiCount,
        c.tidakMemenuhiCount,
        c.belumDiisiCount,
        `${c.compliancePct}%`,
        `${c.bonusPointsEarned}/${c.maxBonusPoints}`,
      ]),
      HEADER_RULE,
      {
        0: { halign: "center", fontStyle: "bold" },
        2: { halign: "center" },
        3: { halign: "center" },
        4: { halign: "center" },
        5: { halign: "center" },
        6: { halign: "right", fontStyle: "bold" },
        7: { halign: "center" },
      },
      18
    );

    y = drawMainSectionHeading(
      bghCtx,
      y,
      "3.",
      "AUDIT LENGKAP 31 KRITERIA CHECKLIST BGH BIDANG MEP",
      bghToc
    );
    y = renderReportTable(
      doc,
      y,
      ["NO", "ID", "KATEGORI & SUB-KATEGORI", "KRITERIA TEKNIS & SNI", "NILAI TERUKUR", "STATUS & VALIDASI", "PTS"],
      bghRes.evaluations.map((ev) => [
        ev.def.number,
        ev.def.id,
        `[${ev.def.category}] ${ev.def.subCategory}`,
        `${ev.def.title} (${ev.def.sniReference})`,
        ev.measuredSummary,
        `${ev.status}: ${ev.statusReason}`,
        ev.bonusPoints > 0 ? `+${ev.bonusPoints}` : "-",
      ]),
      ACCENT_BLUE,
      {
        0: { halign: "center", cellWidth: 8 },
        1: { halign: "center", cellWidth: 16, fontStyle: "bold" },
        6: { halign: "center", cellWidth: 10 },
      },
      18
    );

    y = drawMainSectionHeading(
      bghCtx,
      y,
      "4.",
      "REKOMENDASI NARASI RKS & CATATAN DED BGH OTOMATIS",
      bghToc
    );
    const passedEvaluations = bghRes.evaluations.filter((ev) => ev.status === "MEMENUHI");
    if (passedEvaluations.length > 0) {
      y = renderReportTable(
        doc,
        y,
        ["ID", "SUB-KATEGORI", "NARASI SPESIFIKASI TEKNIS (RKS / DED)", "STANDAR ACUAN"],
        passedEvaluations.map((ev) => [
          ev.def.id,
          ev.def.subCategory,
          ev.generatedRksLine,
          ev.def.sniReference,
        ]),
        HEADER_RULE,
        { 0: { halign: "center", cellWidth: 16, fontStyle: "bold" } },
        18
      );
    } else {
      y = drawBodyParagraph(bghCtx, y, bghRks, 18);
    }

    renderTocPage(doc, bghTocPage, bghToc, [
      { code: "L-17", desc: "Checklist Lengkap 31 Kriteria BGH MEP & Rekomendasi RKS/DED" },
    ]);
  }

  // =========================================================================
  // HALAMAN PENUTUP: EQUIPMENT SCHEDULE UTAMA & PENGESAHAN KONSULTAN MEP
  // =========================================================================
  doc.addPage();
  y = 22;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...DARK_INK);
  doc.text("REKAPITULASI PERALATAN UTAMA (EQUIPMENT SCHEDULE) & PENGESAHAN", 18, y);
  y += 4;
  doc.setDrawColor(...DARK_INK);
  doc.setLineWidth(0.6);
  doc.line(18, y, pageWidth - 16, y);
  y += 6;

  y = renderReportTable(
    doc,
    y,
    ["SISTEM", "TAG", "DESKRIPSI PERALATAN UTAMA", "QTY", "KAPASITAS / SPESIFIKASI", "STANDAR SNI"],
    schedule.map((item) => [
      item.system,
      item.tag,
      item.description,
      item.qty,
      item.capacity,
      item.standardRef,
    ]),
    HEADER_RULE,
    {
      0: { cellWidth: 28, fontStyle: "bold" },
      1: { cellWidth: 18 },
      3: { cellWidth: 16, halign: "center" },
    },
    18
  );

  const pageH = doc.internal.pageSize.getHeight();
  if (y + 46 > pageH - 16) {
    doc.addPage();
    y = 24;
  } else {
    y += 4;
  }

  const sigBoxX = pageWidth - 96;
  doc.setDrawColor(...BORDER_GRAY);
  doc.setFillColor(...TABLE_GRAY_BG);
  doc.roundedRect(sigBoxX, y, 80, 40, 1.5, 1.5, "FD");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...DARK_INK);
  doc.text(toPdfSafeText(pdfApprovalPlaceDate), sigBoxX + 40, y + 7, { align: "center" });
  doc.text("Konsultan Perencana Mekanikal & Elektrikal,", sigBoxX + 40, y + 12.5, {
    align: "center",
  });
  doc.setDrawColor(...DARK_INK);
  doc.setLineWidth(0.4);
  doc.line(sigBoxX + 10, y + 29, sigBoxX + 70, y + 29);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text(toPdfSafeText(consultantName), sigBoxX + 40, y + 34.5, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...TEXT_MUTED);
  doc.text("Ahli / Konsultan MEP", sigBoxX + 40, y + 38.5, { align: "center" });

  // Stempel footer identifikasi konsultan di seluruh halaman lampiran/akhir
  const totalPages = doc.getNumberOfPages();
  for (let p = 2; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.2);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(
      toPdfSafeText(`Konsultan MEP: ${consultantName} — ${global.projectName} (${p}/${totalPages})`),
      18,
      pageHeight - 10
    );
  }

  const safeName = (global.projectCode || "MEP-SNI")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .toLowerCase();
  doc.save(`laporan-mep-${safeName}.pdf`);
}
