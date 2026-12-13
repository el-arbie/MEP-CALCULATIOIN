import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { PATENTED_MEP_CONSULTANT, summarizeBuildingMasses } from "./defaults";
import { resolveBghReportPayload, type PdfExportPayload } from "./exportPdf";
import { BUILDING_TYPOLOGIES, INDONESIAN_CITIES, PIPE_MATERIALS } from "./presets";
import type { FormulaStep } from "./types";
import { formatInt, formatNum } from "../utils";

const INK_HEX = "0F172A";
const HEADER_NAVY_HEX = "0F2642";
const ACCENT_BLUE_HEX = "1D4ED8";
const MUTED_HEX = "475569";
const ZEBRA_BG_HEX = "F8FAFC";
const BOX_BG_HEX = "F3F4F6";
const BORDER_HEX = "CBD5E1";
const FONT_FAMILY = "Calibri";

type DocBlock = Paragraph | Table;

function dataUrlToUint8Array(dataUrl: string): Uint8Array | null {
  try {
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx === -1) return null;
    const base64 = dataUrl.slice(commaIdx + 1);
    if (typeof atob === "function") {
      const bin = atob(base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      return bytes;
    }
    if (typeof Buffer !== "undefined") {
      return new Uint8Array(Buffer.from(base64, "base64"));
    }
    return null;
  } catch {
    return null;
  }
}

function pBreak(): Paragraph {
  return new Paragraph({ children: [new PageBreak()] });
}

function pSpacer(afterPt = 6): Paragraph {
  return new Paragraph({
    spacing: { before: 0, after: afterPt * 20 },
    children: [],
  });
}

function pCenter(
  text: string,
  opts?: { bold?: boolean; italic?: boolean; sizePt?: number; color?: string; afterPt?: number; beforePt?: number }
): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: {
      before: (opts?.beforePt ?? 0) * 20,
      after: (opts?.afterPt ?? 4) * 20,
    },
    children: [
      new TextRun({
        text,
        bold: opts?.bold ?? false,
        italics: opts?.italic ?? false,
        size: (opts?.sizePt ?? 10.5) * 2,
        color: opts?.color ?? INK_HEX,
        font: FONT_FAMILY,
      }),
    ],
  });
}

function pBody(text: string, opts?: { bold?: boolean; indentPt?: number; afterPt?: number; sizePt?: number }): Paragraph {
  return new Paragraph({
    spacing: { before: 0, after: (opts?.afterPt ?? 5) * 20, line: 276 },
    indent: opts?.indentPt ? { left: opts.indentPt * 20 } : undefined,
    children: [
      new TextRun({
        text,
        bold: opts?.bold ?? false,
        size: (opts?.sizePt ?? 10) * 2,
        color: INK_HEX,
        font: FONT_FAMILY,
      }),
    ],
  });
}

function pMainHeading(num: string, title: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    keepNext: true,
    spacing: { before: 200, after: 100 },
    border: {
      bottom: { color: HEADER_NAVY_HEX, size: 8, style: BorderStyle.SINGLE },
    },
    children: [
      new TextRun({
        text: `${num} ${title.toUpperCase()}`,
        bold: true,
        size: 24,
        color: HEADER_NAVY_HEX,
        font: FONT_FAMILY,
      }),
    ],
  });
}

function pSubHeading(code: string, title: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    keepNext: true,
    spacing: { before: 140, after: 80 },
    children: [
      new TextRun({
        text: `${code} ${title}`,
        bold: true,
        size: 21,
        color: INK_HEX,
        font: FONT_FAMILY,
      }),
    ],
  });
}

function pPartBanner(partTitle: string, projectName: string, location: string): DocBlock[] {
  return [
    pCenter("LAPORAN PERENCANAAN", { bold: true, sizePt: 11, afterPt: 2 }),
    pCenter(partTitle.toUpperCase(), { bold: true, sizePt: 12, color: HEADER_NAVY_HEX, afterPt: 2 }),
    pCenter(projectName.toUpperCase(), { bold: true, sizePt: 11.5, afterPt: 2 }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 140 },
      border: {
        bottom: { color: INK_HEX, size: 12, style: BorderStyle.SINGLE },
      },
      children: [
        new TextRun({
          text: location.toUpperCase(),
          bold: true,
          size: 21,
          color: INK_HEX,
          font: FONT_FAMILY,
        }),
      ],
    }),
  ];
}

function pSubCover(
  projectName: string,
  coverLocation: string,
  sectionTitle: string,
  consultantName: string,
  monthYearLabel: string
): DocBlock[] {
  return [
    pBreak(),
    pSpacer(36),
    pCenter("PROYEK", { bold: true, sizePt: 14, afterPt: 6 }),
    pCenter(projectName.toUpperCase(), { bold: true, sizePt: 15, color: HEADER_NAVY_HEX, afterPt: 4 }),
    pCenter(coverLocation.toUpperCase(), { bold: true, sizePt: 13, afterPt: 48 }),
    pCenter("Laporan Perencanaan", { sizePt: 12, afterPt: 3 }),
    pCenter("Pekerjaan Instalasi", { bold: true, sizePt: 13, afterPt: 4 }),
    pCenter(sectionTitle.toUpperCase(), { bold: true, sizePt: 14, color: ACCENT_BLUE_HEX, afterPt: 72 }),
    pCenter(consultantName, { bold: true, sizePt: 11, afterPt: 2 }),
    pCenter("Konsultan Perencana Mekanikal & Elektrikal (MEP)", { sizePt: 9.5, color: MUTED_HEX, afterPt: 24 }),
    pCenter(monthYearLabel.toUpperCase(), { bold: true, sizePt: 10.5, afterPt: 0 }),
    pBreak(),
  ];
}

function pAppendixHeader(badge: string, title: string, subtitle?: string): DocBlock[] {
  const blocks: DocBlock[] = [
    pBreak(),
    pCenter(`[ ${badge.toUpperCase()} ]`, {
      bold: true,
      sizePt: 11,
      color: HEADER_NAVY_HEX,
      afterPt: 3,
    }),
    pCenter(title.toUpperCase(), {
      bold: true,
      sizePt: 12,
      color: INK_HEX,
      afterPt: subtitle ? 2 : 8,
    }),
  ];
  if (subtitle) {
    blocks.push(
      pCenter(subtitle, {
        italic: true,
        sizePt: 9.5,
        color: MUTED_HEX,
        afterPt: 8,
      })
    );
  }
  return blocks;
}

function buildLetteredItems(
  items: { prefix: string; title?: string; body: string }[],
  indentPt = 16
): Paragraph[] {
  return items.map(
    (item) =>
      new Paragraph({
        spacing: { before: 0, after: 60, line: 264 },
        indent: { left: indentPt * 20, hanging: 18 * 20 },
        children: [
          new TextRun({
            text: `${item.prefix}  `,
            bold: true,
            size: 19,
            color: INK_HEX,
            font: FONT_FAMILY,
          }),
          ...(item.title
            ? [
                new TextRun({
                  text: `${item.title}: `,
                  bold: true,
                  size: 19,
                  color: INK_HEX,
                  font: FONT_FAMILY,
                }),
              ]
            : []),
          new TextRun({
            text: item.body,
            size: 19,
            color: INK_HEX,
            font: FONT_FAMILY,
          }),
        ],
      })
  );
}

function buildStyledTable(
  headers: string[],
  rows: (string | number)[][],
  opts?: {
    headerFillHex?: string;
    colWidthsPct?: number[];
    alignments?: (typeof AlignmentType)[keyof typeof AlignmentType][];
  }
): Table {
  const headerFill = opts?.headerFillHex ?? HEADER_NAVY_HEX;
  const colCount = headers.length;
  const defaultWidth = Math.floor(100 / colCount);

  const cellBorders = {
    top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_HEX },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_HEX },
    left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_HEX },
    right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_HEX },
  };

  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map((h, idx) => {
      const widthPct = opts?.colWidthsPct?.[idx] ?? defaultWidth;
      return new TableCell({
        width: { size: widthPct, type: WidthType.PERCENTAGE },
        shading: { fill: headerFill, type: ShadingType.CLEAR, color: "auto" },
        borders: cellBorders,
        margins: { top: 80, bottom: 80, left: 100, right: 100 },
        children: [
          new Paragraph({
            alignment: opts?.alignments?.[idx] ?? AlignmentType.LEFT,
            spacing: { before: 0, after: 0 },
            children: [
              new TextRun({
                text: String(h),
                bold: true,
                size: 17,
                color: "FFFFFF",
                font: FONT_FAMILY,
              }),
            ],
          }),
        ],
      });
    }),
  });

  const bodyRows = rows.map(
    (row, rIdx) =>
      new TableRow({
        cantSplit: true,
        children: row.map((cellVal, cIdx) => {
          const widthPct = opts?.colWidthsPct?.[cIdx] ?? defaultWidth;
          const lines = String(cellVal ?? "-").split("\n");
          return new TableCell({
            width: { size: widthPct, type: WidthType.PERCENTAGE },
            shading:
              rIdx % 2 === 1
                ? { fill: ZEBRA_BG_HEX, type: ShadingType.CLEAR, color: "auto" }
                : undefined,
            borders: cellBorders,
            margins: { top: 65, bottom: 65, left: 100, right: 100 },
            children: lines.map(
              (line, lIdx) =>
                new Paragraph({
                  alignment: opts?.alignments?.[cIdx] ?? AlignmentType.LEFT,
                  spacing: { before: 0, after: lIdx < lines.length - 1 ? 30 : 0 },
                  children: [
                    new TextRun({
                      text: line,
                      bold: cIdx === 0 && line.length <= 4 ? true : false,
                      size: 17,
                      color: INK_HEX,
                      font: FONT_FAMILY,
                    }),
                  ],
                })
            ),
          });
        }),
      })
  );

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.AUTOFIT,
    rows: [headerRow, ...bodyRows],
  });
}

function buildStepsBlock(code: string, title: string, steps?: FormulaStep[]): DocBlock[] {
  if (!steps || steps.length === 0) return [];
  const rows = steps.map((s, idx) => [
    idx + 1,
    s.label,
    `${s.formula}\nSubstitusi: ${s.substitution}`,
    `${s.result}${s.reference ? `\n[${s.reference}]` : ""}`,
  ]);
  return [
    pSubHeading(code, title),
    buildStyledTable(
      ["NO", "TAHAPAN PERHITUNGAN", "RUMUS & SUBSTITUSI NILAI", "HASIL & STANDAR ACUAN"],
      rows,
      {
        headerFillHex: ACCENT_BLUE_HEX,
        colWidthsPct: [7, 24, 41, 28],
        alignments: [AlignmentType.CENTER, AlignmentType.LEFT, AlignmentType.LEFT, AlignmentType.LEFT],
      }
    ),
    pSpacer(5),
  ];
}

function buildGeneralChapter1(
  partHeaderTitle: string,
  projectName: string,
  projectLocation: string,
  buildingTypeLabel: string,
  typologyLabel: string,
  maxFloorCount: number,
  totalBuildingAreaM2: number,
  totalPopulation: number,
  massSummaryRows: (string | number)[][]
): DocBlock[] {
  return [
    ...pPartBanner(partHeaderTitle, projectName, projectLocation),
    pMainHeading("1.", "UMUM"),
    pSubHeading("1.1.", "DATA PROYEK"),
    pBody(`Nama Proyek : ${projectName}`),
    pBody(`Lokasi : ${projectLocation}`),
    pSubHeading("1.2.", "FUNGSI BANGUNAN"),
    pBody(
      `Bangunan ini secara umum difungsikan sebagai ${buildingTypeLabel} (${typologyLabel}) terdiri atas ${Math.max(1, massSummaryRows.length - 1)} massa bangunan dengan ketinggian maksimum ${maxFloorCount} lantai (total luas lantai ${formatInt(totalBuildingAreaM2)} m² dan populasi desain ${formatInt(totalPopulation)} orang).`
    ),
    pSubHeading("1.3.", "DATA BANGUNAN"),
    buildStyledTable(
      ["No", "Massa / Lantai", "Fungsi / Rincian Ruang", "Luas Lantai (m²)", "Populasi (Org)", "Ketinggian Peil"],
      massSummaryRows,
      {
        colWidthsPct: [6, 22, 28, 15, 13, 16],
        alignments: [
          AlignmentType.CENTER,
          AlignmentType.LEFT,
          AlignmentType.LEFT,
          AlignmentType.RIGHT,
          AlignmentType.RIGHT,
          AlignmentType.CENTER,
        ],
      }
    ),
    pSpacer(6),
  ];
}

export function createEngineeringReportDocument(payload: PdfExportPayload): Document {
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
  const reportLocation = replaceDkiJakarta(global.projectLocation);
  const reportProvince = replaceDkiJakarta(city?.province ?? "GORONTALO");
  const coverLocation =
    reportLocation.toUpperCase() === reportProvince.toUpperCase()
      ? reportLocation.toUpperCase()
      : `${reportLocation.toUpperCase()} — ${reportProvince.toUpperCase()}`;
  const approvalPlaceDate = replaceDkiJakarta(global.approvalPlaceDate);
  const monthYearLabel = approvalPlaceDate || `Tahun ${global.projectYear}`;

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
    `${global.buildingTypeLabel} — ${formatInt(m.floorAreaM2)} m²/lt`,
    formatInt(m.floorAreaM2 * m.floorCount),
    formatInt(m.populationCount),
    `± 0.000 s/d +${(m.floorCount * 4).toFixed(3)} m`,
  ]);
  dataBangunanRows.push([
    "-",
    "TOTAL",
    `${stats.massCount} Massa Bangunan (Maks ${stats.maxFloorCount} Lantai)`,
    formatInt(stats.totalBuildingAreaM2),
    formatInt(stats.totalPopulation),
    "-",
  ]);

  const typologyLabel = typology?.label ?? "Bangunan Gedung";

  const children: DocBlock[] = [
    // =========================================================================
    // HALAMAN 1: COVER UTAMA
    // =========================================================================
    pSpacer(28),
    pCenter("PROYEK", { bold: true, sizePt: 15, afterPt: 6 }),
    pCenter(global.projectName.toUpperCase(), { bold: true, sizePt: 16, color: HEADER_NAVY_HEX, afterPt: 4 }),
    pCenter(coverLocation, { bold: true, sizePt: 13.5, afterPt: 44 }),
    pCenter("LAPORAN PERENCANAAN", { bold: true, sizePt: 13.5, afterPt: 2 }),
    pCenter("MEKANIKAL DAN ELEKTRIKAL:", { bold: true, sizePt: 13.5, afterPt: 10 }),
    ...buildLetteredItems(
      [
        { prefix: "•", body: "TATA UDARA DALAM GEDUNG (TUG)" },
        { prefix: "•", body: "PLAMBING, DRAINASE & SANITASI (SDP)" },
        { prefix: "•", body: "ARUS KUAT (LAK)" },
        { prefix: "•", body: "ARUS LEMAH (LAL)" },
        { prefix: "•", body: "BANGUNAN GEDUNG HIJAU (BGH)" },
      ],
      68
    ),
    pSpacer(28),
    pCenter(`Kode Dokumen: ${global.projectCode} | Tahun DED: ${global.projectYear}`, {
      sizePt: 9.5,
      color: MUTED_HEX,
      afterPt: 20,
    }),
    pCenter(consultantName, { bold: true, sizePt: 11, afterPt: 2 }),
    pCenter("Konsultan Perencana Mekanikal & Elektrikal (MEP)", { sizePt: 9.5, color: MUTED_HEX, afterPt: 20 }),
    pCenter(monthYearLabel.toUpperCase(), { bold: true, sizePt: 11, afterPt: 0 }),

    // =========================================================================
    // HALAMAN 2: RINGKASAN EKSEKUTIF & INDEKS LAMPIRAN (L-01 s/d L-17)
    // =========================================================================
    pBreak(),
    pMainHeading("", "RINGKASAN EKSEKUTIF, INDEKS LAMPIRAN (L-01 s/d L-17) & STANDAR SNI"),
    buildStyledTable(
      ["KODE", "MODUL PERHITUNGAN MEP", "ACUAN STANDAR SNI & REFERENSI", "HASIL PERENCANAAN UTAMA"],
      [
        ["L-01", "Data Bangunan, Massa & Populasi", "PP No. 16/2021; Permen PUPR 21/2021 (BGH)", `${stats.massCount} Massa | ${formatInt(stats.totalBuildingAreaM2)} m² | ${formatInt(stats.totalPopulation)} Org`],
        ["L-02", "Kebutuhan Air Bersih Per Hari (Qd)", "SNI 8153:2015; SNI 03-7065-2005; Soufyan-Morimura", `${formatNum(water.totalDailyDemandQdM3, 2)} m³/hr | Qh-max ${formatNum(water.peakHourQhMaxM3, 2)} m³/j`],
        ["L-03", "Kapasitas Tangki Bawah (GWT) & Atas", "SNI 8153:2015; SNI 03-7065-2005; Tyler G. Hicks", `GWT ${formatNum(water.gwtTotalWithFireM3, 1)} m³ | Roof Tank ${formatNum(water.roofTankVeM3, 1)} m³`],
        ["L-04", "Pompa Angkat / Transfer & Head Loss", "SNI 8153:2015; Hazen-Williams; Sularso & Tahara", `${formatNum(pump.flowRateM3Hr, 2)} m³/j | TDH ${formatNum(pump.totalDynamicHeadM, 1)} m (${pump.recommendedMotorKw} kW)`],
        ["L-05", "Kapasitas & Tekanan Pompa Booster", "SNI 8153:2015; Soufyan & Morimura (hal. 50)", `${formatNum(pump.boosterFlowLpm, 0)} LPM | Head ${formatNum(pump.boosterHeadM, 1)} m (${pump.boosterMotorKw} kW)`],
        ["L-06", "Air Limbah & Tangki Septik / STP (80%)", "SNI 2398:2017; SNI 8153:2015; Permen LHK P.68/2016", `${formatNum(sanitation.wastewaterFlowM3Day, 2)} m³/hr | Vol. ${formatNum(sanitation.totalTankVolumeM3, 2)} m³`],
        ["L-07", "Sistem Air Hujan & Talang Atap", "SNI 8153:2015; SNI 03-6481-2000 Tbl 7.33.5", `${formatNum(drainage.totalRunoffLps, 2)} L/dtk | Tegak DN ${drainage.recommendedDownspoutMm} mm`],
        ["L-08", "Sumur Resapan Air Hujan (SRAH)", "SNI 03-2453-2002 (Metode Hidrolika Sunjoto)", `Vab ${formatNum(drainage.srahFloodVolumeM3, 2)} m³ → ${drainage.srahRequiredUnits} Unit SRAH`],
        ["L-09", "Tata Udara Gedung (Cooling Load / TUG)", "SNI 6390:2020; SNI 6389:2020; SNI 03-6572-2001; ASHRAE", `${formatInt(hvac.totalCoolingBtuHr)} BTU/j (${formatNum(hvac.totalCoolingTr, 1)} TR / ${formatNum(hvac.totalCoolingPk, 0)} PK)`],
        ["L-10", "Tata Cahaya & Titik Lampu (LAK)", "SNI 6197:2020; SNI 03-6575-2001; SNI 03-6574-2001", `${formatInt(lighting.totalLampCount)} Lampu | ${formatNum(lighting.totalBuildingLightingKw, 2)} kW | LPD ${formatNum(lighting.lpdWattPerM2, 2)} (${lighting.sniStatus})`],
        ["L-11", "Proteksi Petir Eksternal", "SNI 03-7015-2004; IEC 62305 (Bola Bergulir)", `${lightningProtection.protectionLevelLabel} | BC ${lightningProtection.recommendedBcCableMm2} mm² (${lightningProtection.airTerminalCount} Air Term.)`],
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
                "SNI 6389:2020 (Batas Maks ≤ 35 W/m²)",
                `OTTV ${formatNum(ottv.overallOttvWm2, 2)} W/m² (${ottv.sniStatus}) | WWR ${formatNum(ottv.averageWwrPercent, 1)}% | Fasad ${formatInt(ottv.totalFacadeAreaM2)} m²`,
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
      { colWidthsPct: [9, 27, 34, 30] }
    ),
    pSpacer(6),
    ...(global.historicalClimate
      ? [
          buildStyledTable(
            ["PARAMETER CURAH HUJAN & IKLIM (L-01)", "SUMBER & RENTANG DATA", "NILAI TERPASANG PADA HITUNGAN"],
            [
              [
                global.historicalClimate.sourceKind === "BMKG_FILE"
                  ? `BMKG (${global.historicalClimate.uploadedFileName ?? "CSV/Excel"})`
                  : "Satelit Open-Meteo Archive (ERA5)",
                global.historicalClimate.startYear && global.historicalClimate.endYear
                  ? `${global.historicalClimate.startYear}–${global.historicalClimate.endYear} (${global.historicalClimate.selectedYears?.length ?? 10} thn dipilih)`
                  : `Tahun ${global.historicalClimate.year}`,
                `I Desain = ${global.rainfallIntensityMmHr} mm/jam | R24 = ${formatNum(global.historicalClimate.maxDailyRainfallMm, 1)} mm/hr | T luar = ${formatNum(outdoorTempC, 1)} °C`,
              ],
            ],
            { headerFillHex: ACCENT_BLUE_HEX, colWidthsPct: [30, 32, 38] }
          ),
          pSpacer(4),
        ]
      : []),
  ];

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

    children.push(
      buildStyledTable(
        ["EKSTRAKSI INPUT CAD / BIM", "NILAI GEOMETRI & METADATA", "DAMPAK PADA PERHITUNGAN"],
        [
          ["Format & Nama File", `${cadBim.sourceFormat} — ${cadBim.fileName ?? "-"}`, `Status: ${cadBim.parseStatus} (Unit: ${cadBim.cadUnitScale})`],
          ...extraMetaRows,
          ["Geometri Gedung", `Luas ${formatInt(cadBim.metrics.totalAreaM2)} m² | Tinggi ${cadBim.metrics.buildingHeightM} m | Plafon ${cadBim.metrics.ceilingHeightM} m`, "Menentukan tinggi h (L-10), static head (L-04) & faktor detektor (L-14)"],
          ["Bukaan Kaca (WWR) & Feeder", `WWR ${cadBim.metrics.windowWallRatioPct}% | Feeder Terjauh ${cadBim.metrics.maxFeederLengthM} m`, "Beban radiasi HVAC (L-09) & susut tegangan PUIL 2020 ≤ 4% (L-12)"],
        ],
        { headerFillHex: ACCENT_BLUE_HEX, colWidthsPct: [26, 36, 38] }
      ),
      pSpacer(4)
    );

    if (cadBim.previewImageDataUrl) {
      const imgBytes = dataUrlToUint8Array(cadBim.previewImageDataUrl);
      if (imgBytes) {
        children.push(
          pBody("Pratinjau Model CAD/BIM Terekstrak:", { bold: true }),
          new Paragraph({
            spacing: { after: 120 },
            children: [
              new ImageRun({
                type: "png",
                data: imgBytes,
                transformation: { width: 220, height: 145 },
              }),
            ],
          })
        );
      }
    }
  }

  // =========================================================================
  // BAGIAN 1: TATA UDARA GEDUNG (TUG)
  // =========================================================================
  children.push(
    ...pSubCover(global.projectName, coverLocation, "TATA UDARA GEDUNG", consultantName, monthYearLabel),
    ...buildGeneralChapter1(
      "TATA UDARA GEDUNG",
      global.projectName,
      reportLocation,
      global.buildingTypeLabel,
      typologyLabel,
      stats.maxFloorCount,
      stats.totalBuildingAreaM2,
      stats.totalPopulation,
      dataBangunanRows
    ),
    pMainHeading("2.", "MAKSUD DAN TUJUAN"),
    pBody(
      "Sistem pengkondisian udara (Air Conditioning) direncanakan bertujuan untuk mengkondisikan udara di dalam ruangan sesuai dengan suhu temperatur yang diinginkan penghuni ataupun keperluan pengkondisian peralatan yang ada di ruangan."
    ),
    ...buildLetteredItems([
      { prefix: "a.", body: "Menjaga dan mengatur temperatur udara di dalam ruangan pada harga yang relatif konstan sesuai kriteria kenyamanan penghuni maupun peralatan." },
      { prefix: "b.", body: "Menjaga dan mengatur kelembaban relatif udara di ruangan pada batas standar kenyamanan." },
      { prefix: "c.", body: "Menambahkan udara luar yang segar (Fresh Air) sesuai kebutuhan standar SNI." },
      { prefix: "d.", body: "Sistem ventilasi mekanis mengatur penambahan O2, pembuangan CO2/bau, serta menjaga temperatur ruangan di bawah batas maksimum." },
    ]),
    pMainHeading("3.", "STANDAR PERATURAN DAN REFERENSI"),
    pSubHeading("3.1.", "Standar dan Peraturan yang Berlaku"),
    ...buildLetteredItems([
      { prefix: "a.", body: "SNI 6390:2020 (Konservasi Energi Sistem Tata Udara pada Bangunan Gedung) dan SNI 6389:2020 (Konservasi Energi Selubung Bangunan)." },
      { prefix: "b.", body: "SNI 03-6572-2001 (Tata Cara Perancangan Sistem Ventilasi dan Pengkondisian Udara pada Bangunan Gedung)." },
      { prefix: "c.", body: "SNI 03-6571-2001 (Sistem Pengendalian Asap Kebakaran pada Bangunan Gedung)." },
      { prefix: "d.", body: "SNI 19-6470-2000, SNI 03-6420-2000, SNI 03-6769-2000, SNI 0225:2020 (PUIL 2020), PP No. 16/2021, serta Permen PUPR No. 21/2021 (BGH)." },
    ]),
    pSubHeading("3.2.", "Referensi"),
    ...buildLetteredItems([
      { prefix: "a.", body: "Handbook of Air Conditioning System Design (Carrier) & SMACNA Duct Construction Standard." },
      { prefix: "b.", body: "ASHRAE Handbook Fundamentals, ASHRAE Standard 62.1, serta Mechanical & Electrical Equipment for Buildings (Stein & McGuinness)." },
    ]),
    pMainHeading("4.", "KRITERIA PERANCANGAN"),
    pSubHeading("4.1.", "Dasar Pemilihan Sistem"),
    pBody("Pemilihan sistem didasarkan pada bentuk/luas bangunan, hasil perhitungan Cooling Load, efisiensi COP SNI 6390:2020, serta kemudahan pemeliharaan."),
    pSubHeading("4.2.", "Kondisi Udara Luar & Dalam Ruangan"),
    pBody(
      `Lokasi Proyek: ${reportLocation}. Kondisi udara luar desain: Dry Bulb ${formatNum(outdoorTempC, 1)} °C, RH 80–90%. Kondisi dalam ruangan kerja utama: ${formatNum(indoorTempC, 1)} °C ± 2 °C dan kelembaban relatif 50–60% RH.`
    ),
    pSubHeading("4.3.", "Ventilasi, Darurat & Selubung Bangunan"),
    pBody(
      `Kebutuhan Fresh Air = ${freshAirPerPerson} CFM/orang (Total ${formatInt(hvac.totalFreshAirCmh)} CMH). Panas lampu dihitung dari modul L-10 (${formatNum(lighting.totalBuildingLightingKw, 2)} kW). Nilai U dinding bata 2,76 W/m².K, atap beton 1,136 W/m².K, dan kaca 4,8 W/m².K (SNI 6389:2020).`
    ),
    pMainHeading("5.", "PERHITUNGAN & URAIAN SISTEM"),
    pBody(
      `Total beban pendingin desain bangunan sebesar ${formatInt(hvac.totalCoolingBtuHr)} BTU/jam (${formatNum(hvac.totalCoolingTr, 2)} TR atau setara ${formatNum(hvac.totalCoolingPk, 1)} PK). Sistem yang direkomendasikan: ${hvac.recommendedSystem} dengan estimasi daya kompresor ${formatNum(hvac.estimatedCompressorElecKw, 2)} kW dan total exhaust ${formatInt(hvac.exhaustAirCmh)} CMH.`
    ),
    ...pAppendixHeader(
      "LAMPIRAN 1 (TUG)",
      "PERHITUNGAN AIR CONDITIONING & COOLING LOAD (L-09)",
      "Ringkasan Peak Load, Rumus Matematis & Jadwal Unit AC per Ruangan"
    ),
    buildStyledTable(
      ["PARAMETER REKAPITULASI HVAC (L-09)", "HASIL PERHITUNGAN", "KETERANGAN / SISTEM"],
      [
        ["Suhu Udara Luar / Dalam Desain", `${formatNum(outdoorTempC, 1)} °C (Luar) / ${formatNum(indoorTempC, 1)} °C (Dalam)`, "Parameter input tata udara (L-09)"],
        ["Total Beban Pendingin (Peak Load)", `${formatInt(hvac.totalCoolingBtuHr)} BTU/jam (${formatNum(hvac.totalCoolingKwThermal, 1)} kWt)`, `${formatNum(hvac.totalCoolingTr, 2)} TR | ${formatNum(hvac.totalCoolingPk, 1)} PK`],
        ["Efisiensi Mesin AC (COP & kW/TR)", `COP ${formatNum(hvac.designCop ?? 3.4, 2)} | ${formatNum(hvac.kwPerTr ?? 1.03, 2)} kW/TR | EER ${formatNum(hvac.eer ?? 11.6, 1)}`, `SNI 6390:2020 (Min COP ${formatNum(hvac.sniMinCop ?? 2.9, 2)}): ${hvac.copSniStatus ?? "PASS"}`],
        ["Estimasi Daya Listrik Kompresor", `${formatNum(hvac.estimatedCompressorElecKw, 2)} kW`, `Rekomendasi Sistem: ${hvac.recommendedSystem}`],
        ["Kebutuhan Fresh Air & Exhaust", `${formatInt(hvac.totalFreshAirCmh)} CMH (${formatInt(hvac.totalFreshAirCfm)} CFM)`, `Exhaust Toilet/ME: ${formatInt(hvac.exhaustAirCmh)} CMH`],
      ],
      { headerFillHex: ACCENT_BLUE_HEX, colWidthsPct: [34, 34, 32] }
    ),
    pSpacer(4),
    buildStyledTable(
      ["KOMPONEN BEBAN PENDINGIN (SNI 6390:2020 / CARRIER)", "BEBAN (BTU/JAM)", "PORSI"],
      [
        ...(hvac.loadBreakdown ?? []).map((b) => [b.category, formatInt(b.btuHr), `${formatNum(b.sharePct, 1)}%`]),
        ["Subtotal + Safety Factor 10%", `${formatInt(hvac.subtotalBtuHr)} + ${formatInt(hvac.safetyFactorBtuHr)}`, "-"],
        ["TOTAL BEBAN PENDINGIN DESAIN", `${formatInt(hvac.totalCoolingBtuHr)} BTU/jam (${formatNum(hvac.totalCoolingTr, 2)} TR / ${formatNum(hvac.totalCoolingPk, 1)} PK)`, "100.0%"],
      ],
      { colWidthsPct: [52, 34, 14], alignments: [AlignmentType.LEFT, AlignmentType.RIGHT, AlignmentType.RIGHT] }
    ),
    pSpacer(4),
    ...buildStepsBlock("1.1.", "Rincian Rumus & Substitusi Perhitungan Beban Pendingin (L-09)", hvac.steps)
  );

  if (hvac.roomResults && hvac.roomResults.length > 0) {
    children.push(
      pSubHeading("1.2.", "Room List & Peak Load per Ruangan (L-09)"),
      buildStyledTable(
        ["NO", "MASSA / LANTAI", "NAMA RUANGAN", "LUAS (m²)", "ORG", "QTY", "FRESH AIR", "BTU/JAM", "PK", "REKOMENDASI UNIT AC"],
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
        {
          headerFillHex: ACCENT_BLUE_HEX,
          colWidthsPct: [5, 13, 18, 8, 6, 6, 10, 10, 7, 17],
          alignments: [
            AlignmentType.CENTER,
            AlignmentType.LEFT,
            AlignmentType.LEFT,
            AlignmentType.RIGHT,
            AlignmentType.CENTER,
            AlignmentType.CENTER,
            AlignmentType.RIGHT,
            AlignmentType.RIGHT,
            AlignmentType.RIGHT,
            AlignmentType.LEFT,
          ],
        }
      ),
      pSpacer(5)
    );
  }

  if (ottv) {
    children.push(
      ...pAppendixHeader(
        "LAMPIRAN 2 (TUG)",
        "AUDIT OTTV SELUBUNG BANGUNAN (L-16 · SNI 6389:2020)",
        "Overall Thermal Transfer Value (Batas Maksimum Konservasi Energi ≤ 35,0 W/m²)"
      ),
      pBody(
        `Parameter material: α = ${formatNum(ottvInput?.wallAbsorptanceAlpha ?? 0.3, 2)}, Uw = ${formatNum(ottvInput?.wallUValueWm2K ?? 2.76, 2)} W/m²K (TDEk = ${formatNum(ottvInput?.tdEkK ?? 12, 0)} K), Uf = ${formatNum(ottvInput?.windowUValueWm2K ?? 3.8, 2)} W/m²K (ΔT = ${formatNum(ottvInput?.deltaTK ?? 5, 1)} K), SHF = ${formatNum(ottvInput?.externalShadingFactor ?? 0.85, 2)}. Total luas selubung = ${formatInt(ottv.totalFacadeAreaM2)} m² (WWR ${formatNum(ottv.averageWwrPercent, 1)}%) → OTTV Total = ${formatNum(ottv.overallOttvWm2, 2)} W/m² (${ottv.sniStatus === "PASS" ? "MEMENUHI ≤ 35 W/m²" : "MELEBIHI > 35 W/m²"}).`
      ),
      buildStyledTable(
        ["ORIENTASI", "SF (W/m²)", "Ao (m²)", "KACA (m²)", "WWR", "Qw (W/m²)", "Qf (W/m²)", "Qs (W/m²)", "OTTV SISI"],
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
            `${formatNum(f.ottvWm2, 2)} W/m²`,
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
        {
          headerFillHex: ACCENT_BLUE_HEX,
          colWidthsPct: [16, 9, 10, 10, 9, 10, 10, 11, 15],
          alignments: [
            AlignmentType.LEFT,
            AlignmentType.RIGHT,
            AlignmentType.RIGHT,
            AlignmentType.RIGHT,
            AlignmentType.RIGHT,
            AlignmentType.RIGHT,
            AlignmentType.RIGHT,
            AlignmentType.RIGHT,
            AlignmentType.RIGHT,
          ],
        }
      ),
      pSpacer(4),
      ...buildStepsBlock("2.1.", "Rumus & Substitusi Perhitungan OTTV Selubung (SNI 6389:2020)", ottv.steps)
    );
  }

  // =========================================================================
  // BAGIAN 2: PLAMBING, DRAINASE & SANITASI (SDP)
  // =========================================================================
  const occupants = waterInput?.occupantsCount ?? stats.totalPopulation;
  const unitL = waterInput?.unitConsumptionLiters ?? typology?.waterDemandLPerCapita ?? 50;
  const lossPct = waterInput?.lossFactorPercent ?? 20;
  const hc = global.historicalClimate;
  const rainSourceLabel =
    hc?.sourceKind === "BMKG_FILE"
      ? `file BMKG (${hc.uploadedFileName ?? "CSV/Excel"})${hc.stationName ? ` Stasiun ${hc.stationName}` : ""}`
      : "citra satelit Open-Meteo ERA5";
  const rainSourceNote =
    hc && hc.useRainfallData !== false
      ? ` (sumber ${rainSourceLabel} ${
          hc.startYear && hc.endYear && hc.startYear !== hc.endYear
            ? `${hc.startYear}–${hc.endYear}, ${hc.selectedYears?.length ?? 10} thn dipilih`
            : `tahun ${hc.year}`
        }: rerata tahunan ${formatNum(hc.annualRainfallMm, 1)} mm/thn, R24 ${
          hc.statBasis === "ANNUAL_AVG" ? "rerata" : "maks"
        } ${formatNum(hc.maxDailyRainfallMm, 1)} mm/hr)`
      : "";

  children.push(
    ...pSubCover(global.projectName, coverLocation, "PLAMBING, DRAINASE & SANITASI", consultantName, monthYearLabel),
    ...buildGeneralChapter1(
      "PLAMBING, DRAINASE DAN SANITASI",
      global.projectName,
      reportLocation,
      global.buildingTypeLabel,
      typologyLabel,
      stats.maxFloorCount,
      stats.totalBuildingAreaM2,
      stats.totalPopulation,
      dataBangunanRows
    ),
    pMainHeading("2.", "INSTALASI PLAMBING, DRAINASE & SANITASI"),
    pSubHeading("2.1.", "Umum, Standar Peraturan & Referensi"),
    pBody(
      "Sistem plambing mencakup sistem air bersih, air kotor/limbah, ven, serta drainase air hujan berdasarkan SNI 8153:2015, SNI 03-7065-2005, SNI 03-2453-2002 (SRAH), SNI 2398:2017 (STP), serta Permen LHK P.68/2016."
    ),
    pSubHeading("2.2.", "Kriteria Perancangan Utama"),
    ...buildLetteredItems([
      { prefix: "a.", title: "Air Bersih", body: `Kebutuhan ${unitL} L/org/hr untuk ${formatInt(occupants)} org (faktor kehilangan ${lossPct}%). Kecepatan pipa 0,9–2,0 m/s; material pipa ${pipeMaterialLabel}.` },
      { prefix: "b.", title: "Air Kotor & Ven", body: "Kecepatan self-cleansing 0,6–1,2 m/s, kemiringan min 1/50 (≤ DN80) dan 1/100 (≥ DN100), dilengkapi Grease Trap dan STP." },
      { prefix: "c.", title: "Air Hujan", body: `Curah hujan rencana ${drainageInput?.rainfallIntensityMmHr ?? global.rainfallIntensityMmHr} mm/jam${rainSourceNote} pada bidang tangkapan ${formatInt(drainageInput?.catchmentAreaM2 ?? stats.totalRoofAreaM2)} m² menuju SRAH.` },
    ]),
    pSubHeading("2.3.", "Rekapitulasi Perhitungan Plambing (SDP)"),
    pBody(
      `Qd = ${formatNum(water.totalDailyDemandQdM3, 2)} m³/hr; GWT total = ${formatNum(water.gwtTotalWithFireM3, 2)} m³; Roof Tank = ${formatNum(water.roofTankVeM3, 2)} m³; Pompa Transfer = ${formatNum(pump.flowRateM3Hr, 2)} m³/j (TDH ${formatNum(pump.totalDynamicHeadM, 1)} m); Pompa Booster = ${formatNum(pump.boosterFlowLpm, 0)} LPM; Limbah STP = ${formatNum(sanitation.wastewaterFlowM3Day, 2)} m³/hr; Limpasan Hujan = ${formatNum(drainage.totalRunoffLps, 2)} L/dtk → ${drainage.srahRequiredUnits} unit SRAH.`
    ),

    ...pAppendixHeader("LAMPIRAN 1 (SDP)", "KEBUTUHAN AIR BERSIH PER HARI (L-02)"),
    buildStyledTable(
      ["PARAMETER & HASIL AIR BERSIH & TANGKI (L-02 / L-03)", "NILAI HITUNGAN", "KETERANGAN SNI"],
      [
        ["Populasi & Kebutuhan Satuan", `${formatInt(occupants)} Org × ${unitL} L/org/hr (+${lossPct}% losses)`, `Bersih ${formatInt(water.netDailyDemandLiters)} L/hr`],
        ["Kebutuhan Total Harian (Qd)", `${formatNum(water.totalDailyDemandQdM3, 2)} m³/hari (${formatInt(water.totalDailyDemandQdLiters)} L/hr)`, `Rerata Qh = ${formatNum(water.averageHourlyQhM3, 2)} m³/jam`],
        ["Debit Puncak Jam & Menit", `Qh-max = ${formatNum(water.peakHourQhMaxM3, 2)} m³/jam`, `Qm-max = ${formatNum(water.peakMinuteQmMaxLpm, 1)} LPM`],
        ["Suplai PDAM & Ground Water Tank", `Qs PDAM = ${formatNum(water.pdamSupplyQsM3, 2)} m³/hari | GWT Domestik = ${formatNum(water.gwtDomesticM3, 2)} m³`, `Total GWT (+Fire) = ${formatNum(water.gwtTotalWithFireM3, 2)} m³`],
        ["Tangki Air Atas (Roof Tank / TAA)", `VE = ${formatNum(water.roofTankVeM3, 2)} m³`, `Pompa Pengisi Qpu = ${formatNum(water.transferPumpFlowLpm, 1)} LPM`],
      ],
      { headerFillHex: ACCENT_BLUE_HEX, colWidthsPct: [34, 34, 32] }
    ),
    pSpacer(4),
    ...(water.hourlyProfile && water.hourlyProfile.length > 0
      ? [
          buildStyledTable(
            ["JAM", "DEMAND (m³)", "PDAM (m³)", "JAM", "DEMAND (m³)", "PDAM (m³)"],
            Array.from({ length: Math.ceil(water.hourlyProfile.length / 2) }, (_, i) => {
              const half = Math.ceil(water.hourlyProfile.length / 2);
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
            }),
            {
              colWidthsPct: [14, 18, 18, 14, 18, 18],
              alignments: [
                AlignmentType.CENTER,
                AlignmentType.RIGHT,
                AlignmentType.RIGHT,
                AlignmentType.CENTER,
                AlignmentType.RIGHT,
                AlignmentType.RIGHT,
              ],
            }
          ),
          pSpacer(4),
        ]
      : []),
    ...buildStepsBlock("1.1.", "Rumus & Substitusi Kebutuhan Air Bersih Harian (L-02)", water.steps),

    ...pAppendixHeader("LAMPIRAN 2 (SDP)", "KAPASITAS TANGKI AIR BAWAH (GWT) & ATAS (L-03)"),
    pBody(
      `Suplai PDAM Qs = ${formatNum(water.pdamSupplyQsM3, 2)} m³/hari; GWT Domestik = ${formatNum(water.gwtDomesticM3, 2)} m³; Total GWT dengan Cadangan Kebakaran = ${formatNum(water.gwtTotalWithFireM3, 2)} m³; Kapasitas Roof Tank VE = ${formatNum(water.roofTankVeM3, 2)} m³ (Pompa pengisi Qpu = ${formatNum(water.transferPumpFlowLpm, 1)} LPM).`
    ),

    ...pAppendixHeader("LAMPIRAN 3 (SDP)", "PERHITUNGAN POMPA ANGKAT LP-1, 2 & HEAD LOSS (L-04)"),
    buildStyledTable(
      ["NO", "URAIAN KOMPONEN / PARAMETER POMPA TRANSFER (L-04)", "DN / QTY", "FLOW", "KECEPATAN / K", "HASIL / HEAD"],
      [
        ["1", `Pipa Lurus (${pipeMaterialLabel}, C = ${pump.hazenWilliamsC})`, `Suction DN ${pump.suctionPipeMm} / Disch. DN ${pump.dischargePipeMm} mm`, `${formatNum(pumpInput?.flowRateLpm ?? Math.round((pump.flowRateM3Hr * 1000) / 60), 0)} LPM (${formatNum(pump.flowRateM3Hr, 2)} m³/j)`, `v = ${formatNum(pump.velocityMs, 2)} m/dtk (${pump.velocityStatus})`, `hf = ${formatNum(pump.frictionLossM, 3)} mka`],
        ["2", "Aksesoris (Elbow 90°, Gate/Check Valve & Tee)", `${pumpInput?.elbow90Count ?? 8} Elbow · ${pumpInput?.gateValveCount ?? 2} GV · ${pumpInput?.checkValveCount ?? 1} CV`, `${formatNum(pumpInput?.flowRateLpm ?? Math.round((pump.flowRateM3Hr * 1000) / 60), 0)} LPM`, "Minor Loss K·v²/2g", `hm = ${formatNum(pump.minorLossM, 3)} mka`],
        ["3", "Total Dynamic Head (TDH) & Header Pipa", `Static ${pumpInput?.staticHeadM ?? "-"}m + Sisa ${pumpInput?.residualHeadM ?? "-"}m (Header DN ${pump.headerPipeMm})`, `${formatNum(pump.flowRateM3Hr, 2)} m³/jam`, `P hidr = ${formatNum(pump.hydraulicPowerKw, 2)} kW | P poros = ${formatNum(pump.shaftPowerKw, 2)} kW`, `TDH = ${formatNum(pump.totalDynamicHeadM, 1)} mka`],
        ["4", "Rekomendasi Motor & Konfigurasi Pompa", pump.pumpConfigLabel, "-", "-", `Motor ${pump.recommendedMotorKw} kW`],
      ],
      { colWidthsPct: [6, 28, 18, 16, 17, 15], alignments: [AlignmentType.CENTER, AlignmentType.LEFT, AlignmentType.LEFT, AlignmentType.RIGHT, AlignmentType.LEFT, AlignmentType.RIGHT] }
    ),
    pSpacer(4),
    ...buildStepsBlock("3.1.", "Rumus Hazen-Williams & Daya Motor Pompa Angkat (L-04)", pump.steps),

    ...pAppendixHeader("LAMPIRAN 4 (SDP)", "KAPASITAS & TEKANAN POMPA BOOSTER BP-1, 2 (L-05)"),
    buildStyledTable(
      ["PARAMETER POMPA BOOSTER (L-05)", "NILAI HITUNGAN", "KONFIGURASI / SPESIFIKASI"],
      [
        ["Kapasitas Aliran & Head Tekan Booster", `${formatNum(pump.boosterFlowLpm, 0)} LPM | Head ${formatNum(pump.boosterHeadM, 1)} mka`, `${pumpInput?.boosterUpperFloorsCount ?? 2} lt atas · sisa ${pumpInput?.boosterResidualBar ?? 1.5} bar`],
        ["Daya Motor & Sistem Konfigurasi", `${pump.boosterMotorKw} kW`, pump.boosterConfigLabel],
      ],
      { headerFillHex: ACCENT_BLUE_HEX, colWidthsPct: [34, 32, 34] }
    ),
    pSpacer(4),
    ...buildStepsBlock("4.1.", "Kapasitas Puncak, Head & Daya Motor Pompa Booster (L-05)", pump.boosterSteps),

    ...pAppendixHeader("LAMPIRAN 5 (SDP)", "SISTEM AIR HUJAN ATAP & DIMENSI PIPA (L-07)"),
    buildStyledTable(
      ["PARAMETER & HASIL DRAINASE ATAP (L-07)", "NILAI / MODE INPUT", "HASIL PERHITUNGAN SNI 8153:2015"],
      [
        ["Luas Tangkapan Atap (A)", `${formatInt(drainageInput?.catchmentAreaM2 ?? stats.totalRoofAreaM2)} m² (${(drainageInput ? (drainageInput.syncCatchmentArea ?? drainageInput.syncFromGlobal) : true) ? "Auto Global" : "Input Manual"})`, `Debit Limpasan Q = ${formatNum(drainage.totalRunoffLps, 2)} L/dtk (${formatNum(drainage.totalRunoffM3Hr, 2)} m³/j)`],
        ["Intensitas Hujan (I) & Koef. C", `I = ${drainageInput?.rainfallIntensityMmHr ?? global.rainfallIntensityMmHr} mm/jam (${(drainageInput ? (drainageInput.syncRainfallIntensity ?? drainageInput.syncFromGlobal) : true) ? "Auto" : "Input Manual"}) · C = ${drainageInput?.runoffCoeffC ?? 0.95}`, `${drainageInput?.downspoutCount ?? "-"} Pipa Tegak @ ${formatNum(drainage.flowPerDownspoutLps, 2)} L/dtk → DN ${drainage.recommendedDownspoutMm} mm`],
        ["Kemiringan Talang & Kolektor Horizontal", `Kemiringan ${drainageInput?.gutterSlopePercent ?? 1}%`, `Kolektor Horizontal Utama: DN ${drainage.recommendedHorizontalPipeMm} mm`],
      ],
      { headerFillHex: ACCENT_BLUE_HEX, colWidthsPct: [32, 34, 34] }
    ),
    pSpacer(4),
    ...buildStepsBlock("5.1.", "Perhitungan Debit Limpasan Rasional & Dimensi Talang (L-07)", drainage.steps.slice(0, 2)),

    ...pAppendixHeader(
      "LAMPIRAN 6 (SDP)",
      "TABEL BEBAN MAKSIMUM TALANG ATAP (m² LUAS ATAP)",
      "Referensi: SNI 8153:2015 / SNI 03-6481-2000 Tabel 7.33.5 (Basis Curah Hujan 300 mm/jam)"
    ),
    buildStyledTable(
      ["DN PIPA (mm)", "PIPA TEGAK (m²)", "DATAR 1% (m²)", "DATAR 2% (m²)", "DATAR 4% (m²)", "TALANG 1% (m²)", "TALANG 2% (m²)"],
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
      { alignments: [AlignmentType.CENTER, AlignmentType.RIGHT, AlignmentType.RIGHT, AlignmentType.RIGHT, AlignmentType.RIGHT, AlignmentType.RIGHT, AlignmentType.RIGHT] }
    ),

    ...pAppendixHeader("LAMPIRAN 7 (SDP)", "PERHITUNGAN KOLAM SUMUR RESAPAN AIR HUJAN / SRAH (L-08)", "Referensi: SNI 03-2453-2002 (Metode Sunjoto)"),
    buildStyledTable(
      ["PARAMETER & HASIL SRAH (L-08)", "NILAI DESAIN", "KETERANGAN / KAPASITAS"],
      [
        ["Durasi Hujan & Permeabilitas Tanah (K)", `t = ${drainageInput?.rainDurationHr ?? 1.5} jam | K = ${drainageInput?.soilPermeabilityMPerHr ?? 0.06} m/jam`, `Volume Andil Banjir Vab = ${formatNum(drainage.srahFloodVolumeM3, 2)} m³`],
        ["Dimensi & Kapasitas 1 Unit SRAH", `Diameter ${drainageInput?.srahDiameterM ?? 1.2} m × Kedalaman ${drainageInput?.srahDepthM ?? 2.5} m`, `Tampungan ${formatNum(drainage.srahSingleUnitVolumeM3, 2)} m³ + Resapan ${formatNum(drainage.srahSingleUnitInfiltrationM3, 2)} m³`],
        ["Kebutuhan Jumlah Sumur Resapan (SRAH)", `${drainage.srahRequiredUnits} Unit SRAH`, "Metode Hidrolika Sunjoto SNI 03-2453-2002"],
      ],
      { headerFillHex: ACCENT_BLUE_HEX, colWidthsPct: [34, 32, 34] }
    ),
    pSpacer(4),
    ...buildStepsBlock("7.1.", "Rumus & Substitusi Metode Sunjoto SRAH (L-08)", drainage.steps.slice(2)),

    ...pAppendixHeader("LAMPIRAN 8 (SDP)", "PERHITUNGAN AIR BUANGAN / STP PER HARI (L-06)"),
    pBody(
      `Dasar Perhitungan: Limbah domestik sebesar ${sanitationInput?.wastewaterRatioPercent ?? 80}% dari kebutuhan air bersih dengan waktu tinggal ${sanitationInput?.detentionTimeDays ?? 1.5} hari (SNI 2398:2017 & Permen LHK P.68/2016). Rekomendasi dimensi tangki: ${sanitation.recLengthM} m × ${sanitation.recWidthM} m × ${sanitation.recDepthM} m.`
    ),
    buildStyledTable(
      ["PARAMETER & HASIL PENGOLAHAN AIR LIMBAH (STP)", "NILAI HITUNGAN", "SPESIFIKASI SNI 2398:2017"],
      [
        ["Jenis Sistem & Populasi", `${sanitationInput?.systemType ?? "BIO_STP"} (${sanitationInput?.soilType ?? "SANDY_LOAM"}) · ${formatInt(sanitationInput?.occupantsCount ?? occupants)} Org`, `Debit Air Limbah = ${formatNum(sanitation.wastewaterFlowM3Day, 2)} m³/hari (${formatInt(sanitation.wastewaterFlowLDays)} L/hr)`],
        ["Rincian Volume Tangki (Va + Vl + Freeboard)", `Va = ${formatNum(sanitation.detentionVolumeVaM3, 2)} m³ · Vl = ${formatNum(sanitation.sludgeVolumeVlM3, 2)} m³ · Basah = ${formatNum(sanitation.wetVolumeM3, 2)} m³`, `Freeboard = ${formatNum(sanitation.freeboardVolumeM3, 2)} m³ → Total ${formatNum(sanitation.totalTankVolumeM3, 2)} m³`],
        ["Dimensi Tangki & Sumur/Bidang Resapan", `${sanitation.recLengthM} × ${sanitation.recWidthM} × ${sanitation.recDepthM} m`, `Resapan ${formatNum(sanitation.absorptionFieldLengthM, 1)} m | ${sanitation.infiltrationWellUnits} Unit Sumur Resapan`],
      ],
      { headerFillHex: ACCENT_BLUE_HEX, colWidthsPct: [32, 34, 34] }
    ),
    pSpacer(4),
    ...buildStepsBlock("8.1.", "Rumus & Kapasitas Unit Pengolahan Air Limbah / STP (L-06)", sanitation.steps)
  );

  // =========================================================================
  // BAGIAN 3: INSTALASI ARUS KUAT (LAK), PENERANGAN, PETIR, KEBAKARAN & LIFT
  // =========================================================================
  const sCBaseKva = electrical.recommendedTrafoKva;
  const iscMdbKa = Number(((sCBaseKva * 1000) / (Math.sqrt(3) * 380 * 0.04 * 1000)).toFixed(1));
  const feederDist = electrical.maxFeederLengthM ?? 45;
  const subPanels = electrical.breakdown.slice(0, 6).map((b, idx) => {
    const kvaPanel = Math.max(1, b.demandKw / powerFactor);
    const iMaks = (kvaPanel * 1000 * 1.25) / (Math.sqrt(3) * 380);
    const lenM = Math.max(15, Math.round(feederDist * (0.45 + idx * 0.11)));
    const kabel = iMaks <= 25 ? "NYY 4 × 2,5 mm²" : iMaks <= 34 ? "NYY 4 × 4 mm²" : iMaks <= 44 ? "NYY 4 × 6 mm²" : iMaks <= 60 ? "NYY 4 × 10 mm²" : "NYY 4 × 16 mm²";
    const zi = iMaks <= 25 ? 7.28 : iMaks <= 34 ? 4.56 : iMaks <= 44 ? 3.03 : iMaks <= 60 ? 1.81 : 1.14;
    const dvVolt = (Math.sqrt(3) * zi * lenM * iMaks) / 1000;
    const dvPct = (dvVolt / 380) * 100;
    return [
      idx + 1,
      `MDB → Panel ${b.name}`,
      formatNum(b.demandKw, 2),
      formatNum(iMaks, 1),
      kabel,
      lenM,
      formatNum(zi, 2),
      formatNum(dvVolt, 2),
      `${formatNum(dvPct, 2)}% (${dvPct <= 4 ? "OK" : ">4%"})`,
    ];
  });

  const elecTableRows = electrical.breakdown.map((b, idx) => [
    idx + 1,
    b.name,
    formatNum(b.connectedKw, 2),
    b.connectedKw > 0 ? formatNum(b.demandKw / b.connectedKw, 2) : "-",
    formatNum(b.demandKw, 2),
  ]);
  elecTableRows.push(["-", "GRAND TOTAL BEBAN LISTRIK GEDUNG", `${formatNum(electrical.totalConnectedKw, 2)} kW`, String(demandFactor), `${formatNum(electrical.totalDemandKw, 2)} kW`]);
  elecTableRows.push(["1", "Daya Semu & Arus Nominal (In)", "-", `cos φ ${powerFactor}`, `${formatNum(electrical.totalApparentKva, 2)} kVA (${formatNum(electrical.nominalCurrentA, 1)} A)`]);
  elecTableRows.push(["2", "Pengaman Utama MDB & Kabel Feeder", "-", `${electrical.breakerType} ${electrical.recommendedBreakerA} A`, `${electrical.cableType} ${electrical.recommendedCableMm2}`]);
  elecTableRows.push(["3", "Kapasitas Trafo PLN & Genset Cadangan", "-", `Load ${formatNum(electrical.trafoLoadingPercent, 1)}%`, `Trafo ${electrical.recommendedTrafoKva} kVA / Genset ${electrical.recommendedGensetKva} kVA`]);

  children.push(
    ...pSubCover(global.projectName, coverLocation, "ARUS KUAT", consultantName, monthYearLabel),
    ...buildGeneralChapter1(
      "LISTRIK ARUS KUAT",
      global.projectName,
      reportLocation,
      global.buildingTypeLabel,
      typologyLabel,
      stats.maxFloorCount,
      stats.totalBuildingAreaM2,
      stats.totalPopulation,
      dataBangunanRows
    ),
    pMainHeading("2.", "DASAR PERENCANAAN, SUMBER DAYA & DISTRIBUSI"),
    ...buildLetteredItems([
      { prefix: "2.1", title: "Standar & Referensi", body: "SNI 0225:2020 (PUIL 2020), SNI 6197:2020 & SNI 03-6575-2001 (Pencahayaan), SNI 03-7015-2004 (Petir), SNI 3989:2024 & SNI 03-1745-2000 (Kebakaran), serta SNI 03-6573-2001 (Lift)." },
      { prefix: "2.2", title: "Konsep Sumber Daya", body: `Suplai PLN ${electricalInput?.systemPhase === "1-PHASE" ? "1 Fasa 220V" : "3 Fasa 380/220V"} melalui Trafo ${electrical.recommendedTrafoKva} kVA dan cadangan Genset ${electrical.recommendedGensetKva} kVA (AMF/ATS).` },
      { prefix: "2.3", title: "Pembumian & Proteksi", body: `Pentanahan TR ≤ 2 Ω, pentanahan petir terpisah ≥ 20 m (≤ 1 Ω) memakai BC ${lightningProtection.recommendedBcCableMm2} mm², proteksi GPAS/RCCB, dan Kapasitor Bank ${electrical.capacitorBankKvar ?? 25} kVAR.` },
      { prefix: "2.4", title: "KHA Kabel & Jatuh Tegangan", body: `In = ${formatNum(electrical.nominalCurrentA, 1)} A; min KHA = ${formatNum(electrical.nominalCurrentA * 1.25, 1)} A → ${electrical.cableType} ${electrical.recommendedCableMm2}; jatuh tegangan terjauh ${formatNum(electrical.voltageDropPercent ?? 0, 2)}% (${(electrical.voltageDropPercent ?? 0) <= 4 ? "Memenuhi ≤ 4% PUIL 2020" : "> 4% PUIL 2020"}).` },
    ]),

    ...pAppendixHeader("LAMPIRAN 1 (LAK)", "PERHITUNGAN BEBAN LISTRIK (L-12)", "Rekapitulasi Daya Terpasang, Demand Factor & Pemilihan Trafo / Genset (SNI 0225:2020)"),
    buildStyledTable(
      ["NO", "KELOMPOK BEBAN / PANEL", "TERPASANG (kW)", "FAKTOR BEBAN", "TERPAKAI / DEMAND"],
      elecTableRows,
      { colWidthsPct: [7, 37, 18, 16, 22], alignments: [AlignmentType.CENTER, AlignmentType.LEFT, AlignmentType.RIGHT, AlignmentType.CENTER, AlignmentType.RIGHT] }
    ),
    pSpacer(4),
    ...buildStepsBlock("1.1.", "Rumus & Substitusi Perhitungan Arus Kuat (L-12)", electrical.steps),

    ...pAppendixHeader("LAMPIRAN 2 (LAK)", "ARUS HUBUNG SINGKAT, PROTEKSI PETIR (L-11) & KEBAKARAN (L-13)"),
    buildStyledTable(
      ["TITIK GANGGUAN / MODUL", "PARAMETER INPUT & RUMUS REFERENSI", "HASIL PERHITUNGAN & SPESIFIKASI"],
      [
        ["Arus Hubung Singkat Busbar PUTR/MDB", `Trafo ${sCBaseKva} kVA (Uk = 4%), Isc = S / (√3 × 0,38 × Zpu)`, `Isc Busbar MDB ≈ ${formatNum(iscMdbKa, 1)} kA (Breaking Capacity ≥ ${Math.ceil(iscMdbKa / 5) * 5} kA)`],
        ["Proteksi Petir Eksternal (L-11)", `P×L×T = ${lightningInput?.buildingLengthM ?? "-"}×${lightningInput?.buildingWidthM ?? "-"}×${lightningInput?.buildingHeightM ?? "-"} m · Td=${lightningInput?.thunderstormDaysTd ?? "-"} · Ae=${formatInt(lightningProtection.equivalentAreaAeM2)} m²`, `Nd = ${formatNum(lightningProtection.annualStrikeFrequencyNd, 4)}/th (Nc ${formatNum(lightningInput?.allowableFrequencyNc ?? 0.1, 4)}) | ${lightningProtection.protectionLevelLabel} (Rs=${formatNum(lightningProtection.strikingDistanceRsM, 1)}m) | ${lightningProtection.airTerminalCount} Air Term. | BC ${lightningProtection.recommendedBcCableMm2} mm²`],
        ["APAR, IHB & Hydrant (L-13)", `Kelas Bahaya ${fireInput?.hazardClass ?? "RINGAN"} [SNI 03-1745-2000 & Permenaker 04/1980]`, `${fire.totalAparUnits} APAR (${fire.aparSpec}) | ${fire.totalIhbUnits} IHB | ${fire.pillarHydrantUnits} Pilar Hydrant (${fire.hydrantFlowLpm} LPM / ${fire.hydrantFlowGpm} GPM) | Cadangan Hydrant ${formatNum(fire.fireReserveHydrantM3, 1)} m³`],
        ["Sprinkler Otomatis & Fire Pump (L-13)", `Cakupan ${fire.sprinklerCoveragePerHeadM2} m²/head [SNI 3989:2024 & SNI 03-6570-2001]`, `${fire.totalSprinklerHeads} Head Sprinkler (${fire.sprinklerFlowLpm} LPM / ${fire.sprinklerFlowGpm} GPM, Cadangan ${formatNum(fire.fireReserveSprinklerM3, 1)} m³) | Total Fire Reserve ${formatNum(fire.totalFireReserveM3, 1)} m³ | ${fire.firePumpSpec}`],
      ],
      { colWidthsPct: [26, 36, 38] }
    ),
    pSpacer(4),
    ...buildStepsBlock("2.1.", "Rumus & Substitusi Proteksi Petir (L-11) & Kebakaran (L-13)", [...(lightningProtection.steps ?? []), ...(fire.steps ?? [])]),

    ...pAppendixHeader("LAMPIRAN 3 (LAK)", "TABEL PERHITUNGAN VOLTAGE DROP (SUSUT TEGANGAN)", "Batas Susut Tegangan Maksimum pada Titik Terjauh ≤ 4,0% (PUIL 2020)"),
    buildStyledTable(
      ["NO", "RUTE FEEDER PANEL", "DEMAND (kW)", "I maks (A)", "KABEL", "PANJANG (m)", "ZI (Ω/km)", "ΔV (V)", "% DROP"],
      subPanels,
      {
        colWidthsPct: [5, 22, 10, 10, 16, 9, 9, 8, 11],
        alignments: [
          AlignmentType.CENTER,
          AlignmentType.LEFT,
          AlignmentType.RIGHT,
          AlignmentType.RIGHT,
          AlignmentType.LEFT,
          AlignmentType.RIGHT,
          AlignmentType.RIGHT,
          AlignmentType.RIGHT,
          AlignmentType.RIGHT,
        ],
      }
    ),

    ...pAppendixHeader("LAMPIRAN 4 (LAK)", "TABEL KARAKTERISTIK KABEL TEGANGAN RENDAH NYY MULTI CORE", "Referensi Data Teknis Kabel NYY 0,6/1 kV (SPLN 43-1 / Supreme)"),
    buildStyledTable(
      ["CORE", "UKURAN (mm²)", "RESISTANCE (Ω/km)", "KHA TANAH 30°C (A)", "KHA UDARA 30°C (A)", "REACTANCE (Ω/km)", "Isc 1 det (kA)"],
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
      { alignments: [AlignmentType.CENTER, AlignmentType.CENTER, AlignmentType.RIGHT, AlignmentType.RIGHT, AlignmentType.RIGHT, AlignmentType.RIGHT, AlignmentType.RIGHT] }
    ),

    ...pAppendixHeader("LAMPIRAN 5 (LAK)", "PERHITUNGAN PENCAHAYAAN & AUDIT LPD PER RUANGAN (L-10)", "Metode Lumen & Pemilihan Armatur Otomatis per Luasan (SNI 6197:2020 & SNI 03-6575-2001)"),
    buildStyledTable(
      ["PARAMETER REKAPITULASI TATA CAHAYA (L-10)", "NILAI TERHITUNG", "STATUS / STANDAR SNI 6197:2020"],
      [
        ["Mode & Pilihan Armatur", `${lighting.mode} (${lighting.selectedLampSummary ?? "-"})`, `Luas Total ${formatInt(lighting.areaM2)} m² · h = ${formatNum(lighting.mountingHeightM, 2)} m · k = ${formatNum(lighting.roomIndexK, 2)}`],
        ["Jumlah Titik Lampu & Tata Letak", `${formatInt(lighting.totalLampCount)} Titik (${lighting.lampCountPerRoom}/ruang)`, `Saran Grid: ${lighting.gridSuggestion} · Plafon ${lightingInput?.ceilingHeightM ?? 2.8} m`],
        ["Total Daya & Iluminansi Rata-rata", `${formatInt(lighting.totalBuildingLightingW)} W (${formatNum(lighting.totalBuildingLightingKw, 2)} kW)`, `Iluminansi E = ${formatInt(lighting.actualLux)} Lux`],
        ["Audit LPD (Watt/m²)", `${formatNum(lighting.lpdWattPerM2, 2)} W/m² (Batas Maks ${lighting.maxLpdLimit} W/m²)`, `Margin ${formatNum(lighting.lpdMarginPercent, 1)}% → Status ${lighting.sniStatus}`],
      ],
      { headerFillHex: ACCENT_BLUE_HEX, colWidthsPct: [34, 32, 34] }
    ),
    pSpacer(4),
    ...buildStepsBlock("5.1.", "Rumus & Substitusi Tata Cahaya Gedung (L-10)", lighting.steps),
    ...(lighting.photometricSummary
      ? [
          buildStyledTable(
            ["SIMULASI FOTOMETRIK (MODE DIALUX)", "TATA LETAK GRID & SHR", "ILUMINANSI (Eavg / Emin / Emax)", "UNIFORMITY U₀"],
            [
              [
                lighting.photometricSummary.sourceLabel,
                `Grid ${lighting.photometricSummary.gridCols} × ${lighting.photometricSummary.gridRows} (${lighting.photometricSummary.spacingXM}m × ${lighting.photometricSummary.spacingYM}m) | SHR = ${lighting.photometricSummary.shrRatio}`,
                `${formatInt(lighting.photometricSummary.eAvgLux)} / ${formatInt(lighting.photometricSummary.eMinLux)} / ${formatInt(lighting.photometricSummary.eMaxLux)} Lux`,
                `U₀ = ${formatNum(lighting.photometricSummary.uniformityU0, 2)} (${lighting.photometricSummary.uniformityStatus})`,
              ],
            ],
            { colWidthsPct: [28, 30, 26, 16], alignments: [AlignmentType.LEFT, AlignmentType.LEFT, AlignmentType.RIGHT, AlignmentType.CENTER] }
          ),
          pSpacer(4),
        ]
      : [])
  );

  if (lighting.roomResults && lighting.roomResults.length > 0) {
    children.push(
      buildStyledTable(
        ["NO", "MASSA / LANTAI", "NAMA RUANGAN", "LUAS (m²)", "ARMATUR (SNI)", "LUX", "TITIK", "WATT TOT", "LPD", "SNI"],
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
        {
          headerFillHex: ACCENT_BLUE_HEX,
          colWidthsPct: [5, 13, 18, 8, 16, 9, 7, 8, 9, 7],
          alignments: [
            AlignmentType.CENTER,
            AlignmentType.LEFT,
            AlignmentType.LEFT,
            AlignmentType.RIGHT,
            AlignmentType.LEFT,
            AlignmentType.RIGHT,
            AlignmentType.RIGHT,
            AlignmentType.RIGHT,
            AlignmentType.RIGHT,
            AlignmentType.CENTER,
          ],
        }
      ),
      pSpacer(4)
    );
  }

  if (elevator) {
    children.push(
      ...pAppendixHeader("LAMPIRAN 6 (LAK)", "PERHITUNGAN KEBUTUHAN LIFT, KAPASITAS ANGKUT & DAYA (L-15)", "Sistem Transportasi Vertikal dalam Gedung (SNI 03-6573-2001 & PUIL 2020)"),
      buildStyledTable(
        ["PARAMETER LIFT", "NILAI / SPESIFIKASI", "KETERANGAN SNI 03-6573-2001"],
        [
          ["Mode & Jumlah Unit Lift", `${elevator.finalUnitCount} Unit (${elevator.isManualCount ? "Input Manual Pengguna" : "Otomatis SNI"})`, `Kapasitas butuh ${elevator.unitsByCapacity} unit · Tunggu butuh ${elevator.unitsByWaitingTime} unit → Rec ${elevator.recommendedUnitCount} unit`],
          ["Kapasitas Kabin, Lantai & Kecepatan", `${formatInt(elevatorInput?.carCapacityKg ?? 1000)} kg (${elevator.nominalPersonsPerCar} org) @ ${elevatorInput?.ratedSpeedMps ?? 1.5} m/s · Travel ${formatNum(elevator.travelHeightM, 1)} m`, `Muatan efektif = ${elevator.effectivePersonsPerCar} org/trip | S=${elevator.probableStopsS} · Hrev=${elevator.highestReversalFloorHrev} | ${elevatorInput?.driveType ?? "GEARLESS_VVVF"}`],
          ["Trafik 5-Menit & Waktu Tunggu", `HC5 Aktual = ${elevator.actualGhcPersons} org (${elevator.actualHc5Percent}% vs req ${elevator.requiredHc5Persons} org) | Tunggu ${elevator.waitingIntervalSec} dtk`, `UHC/unit = ${elevator.unitHandlingCapacity5Min} org | RTT = ${elevator.roundTripTimeSec} dtk | Status SNI: ${elevator.sniStatus}`],
          ["Daya Mekanik, Motor, Demand & Proteksi", `Mekanik ${elevator.unitMechanicalKw} kW | Motor ${elevator.unitMotorKw} kW | Rated ${elevator.unitRatedKw} kW/unit`, `Installed ${elevator.totalInstalledKw} kW · DF ${elevator.diversityFactor} → Demand ${elevator.totalDemandKw} kW (${elevator.totalApparentKva} kVA) | In ${elevator.nominalCurrentA} A | MCCB ${elevator.recommendedBreakerA} A`],
        ],
        { headerFillHex: ACCENT_BLUE_HEX, colWidthsPct: [26, 37, 37] }
      ),
      pSpacer(4),
      ...buildStepsBlock("6.1.", "Rumus & Substitusi Kebutuhan Lift & Daya Motor (L-15)", elevator.steps)
    );
  }

  // =========================================================================
  // BAGIAN 4: INSTALASI ARUS LEMAH (LAL)
  // =========================================================================
  if (lowCurrent) {
    children.push(
      ...pSubCover(global.projectName, coverLocation, "ARUS LEMAH", consultantName, monthYearLabel),
      ...buildGeneralChapter1(
        "ARUS LEMAH",
        global.projectName,
        reportLocation,
        global.buildingTypeLabel,
        typologyLabel,
        stats.maxFloorCount,
        stats.totalBuildingAreaM2,
        stats.totalPopulation,
        dataBangunanRows
      ),
      pMainHeading("2.", "INSTALASI PENGINDERAAN KEBAKARAN (FIRE ALARM)"),
      pBody(
        "Mengacu SNI 03-3985-2000 (cakupan smoke detector 92 m², heat detector 46 m², maks 20 smoke / 40 heat per zona), NFPA 72, dan kabel FRC 2×1,5 mm² (pentanahan ≤ 1 Ω)."
      ),
      buildStyledTable(
        ["TINGGI PLAFON (m)", "0 - 3,0", "3,0 - 3,6", "3,6 - 4,2", "4,2 - 4,8", "4,8 - 5,4", "5,4 - 6,0", "6,0 - 6,7", "6,7 - 7,3"],
        [["FAKTOR PENGALI (%) [SNI 03-3985]", "100%", "91%", "84%", "77%", "71%", "64%", "58%", "52%"]],
        { alignments: [AlignmentType.LEFT, AlignmentType.CENTER, AlignmentType.CENTER, AlignmentType.CENTER, AlignmentType.CENTER, AlignmentType.CENTER, AlignmentType.CENTER, AlignmentType.CENTER, AlignmentType.CENTER] }
      ),
      pSpacer(4),
      buildStyledTable(
        ["PARAMETER PENGINDERAAN KEBAKARAN", "HASIL PERHITUNGAN & SPESIFIKASI"],
        [
          ["Tinggi Plafon & Faktor Koreksi SNI 03-3985", `${formatNum(lowCurrent.ceilingHeightM, 1)} m → Faktor pengali ${lowCurrent.heightMultiplierPct}%`],
          ["Jumlah Detektor Asap, Panas & Spare 20%", `${lowCurrent.smokeDetectors} Smoke + ${lowCurrent.heatDetectors} Heat → Total ${lowCurrent.totalDetectorsWithSpare} Detektor`],
          ["Titik Panggil Manual (TPM), Bell & MCFA", `${lowCurrent.manualCallPoints} TPM & Alarm Bell | MCFA ${lowCurrent.mcfaZones} Zona + UPS ${lowCurrent.fireAlarmUpsKva} kVA`],
        ],
        { headerFillHex: ACCENT_BLUE_HEX, colWidthsPct: [42, 58] }
      ),
      pMainHeading("3.", "INSTALASI TATA SUARA (SOUND SYSTEM & EVAC)"),
      buildStyledTable(
        ["KOMPONEN SPEAKER / PARAMETER SPL", "RINCIAN HITUNGAN", "KAPASITAS"],
        [
          ["Ceiling Speaker (3W) + Box (6W) + Horn (15W)", `${lowCurrent.ceilingSpeakers} Ceiling + ${lowCurrent.boxSpeakers} Box + ${lowCurrent.hornSpeakers} Horn`, `${lowCurrent.soundTotalWatt} W (+20% spare → Amplifier ${lowCurrent.recommendedAmplifierW} W)`],
          ["Perhitungan Noise Level & SPL @ 3 meter", "SPL = (91 + 10 log 3) - 20 log 3 (> ambien 70 dB)", `SPL = ${lowCurrent.splAt3mDb} dB (Memenuhi > 70 dB) | UPS ${lowCurrent.soundUpsKva} kVA`],
        ],
        { colWidthsPct: [34, 34, 32] }
      ),
      pMainHeading("4.", "INSTALASI TELEPON & PABX + CCTV & NVR"),
      pBody(
        `Telepon & PABX (UU 32/1999 & PP 52/2000): ${lowCurrent.telephoneExtensions} Ext aktif + 20% spare = ${lowCurrent.telephoneWithSpare} Ext; trafik ${lowCurrent.erlangTrafficE} Erlang → ${lowCurrent.recommendedTrunkLines} Line CO/PTT, kapasitas ${lowCurrent.pabxSpec}.`
      ),
      pBody(
        `CCTV & NVR (Perkap 01/2005 & PUIL 2020): ${lowCurrent.indoorCameras} Dome Indoor IP + ${lowCurrent.outdoorCameras} Fixed Outdoor IP (+ 20% spare = ${lowCurrent.totalCamerasWithSpare} unit kamera IP) ke ${lowCurrent.nvr16ChUnits} unit NVR 16-Channel (kapasitas rekam 30 hari, 24 jam).`
      ),
      ...buildStepsBlock("4.1.", "Rincian Langkah Perhitungan Arus Lemah (L-14)", lowCurrent.steps),
      ...pAppendixHeader("LAMPIRAN 1 (LAL)", "ERLANG B TRAFFIC TABLE (MAXIMUM OFFERED LOAD VERSUS B AND N)", "Referensi Perhitungan Kebutuhan Saluran Trunk CO/PTT PABX (B dalam %)"),
      buildStyledTable(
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
        { alignments: [AlignmentType.CENTER, AlignmentType.RIGHT, AlignmentType.RIGHT, AlignmentType.RIGHT, AlignmentType.RIGHT, AlignmentType.RIGHT, AlignmentType.RIGHT, AlignmentType.RIGHT, AlignmentType.RIGHT, AlignmentType.RIGHT, AlignmentType.RIGHT, AlignmentType.RIGHT] }
      )
    );
  }

  // =========================================================================
  // BAGIAN 5: AUDIT & PERENCANAAN BANGUNAN GEDUNG HIJAU / BGH (L-17)
  // =========================================================================
  {
    const { state: bghSt, assessment: bghRes, rksNarrative: bghRks } = resolvedBgh;
    const passedEvaluations = bghRes.evaluations.filter((ev) => ev.status === "MEMENUHI");

    children.push(
      ...pSubCover(global.projectName, coverLocation, "BANGUNAN GEDUNG HIJAU (BGH)", consultantName, monthYearLabel),
      pMainHeading("1.", "UMUM & RINGKASAN KEPATUHAN BGH BIDANG MEP (L-17)"),
      pBody(
        "Penilaian dan perencanaan Bangunan Gedung Hijau (BGH) Bidang Mekanikal, Elektrikal, dan Plambing (MEP) disusun berdasarkan Peraturan Menteri PUPR No. 21 Tahun 2021 serta Standar Nasional Indonesia (SNI) terkait (SNI 6389:2020, SNI 6390:2020, SNI 6197:2020, SNI 8153:2015, SNI 03-2453-2002, SNI 03-6572-2001, SNI 03-6573-2001, dan SNI 2398:2017)."
      ),
      buildStyledTable(
        ["PARAMETER PROYEK & SKOR BGH (L-17)", "NILAI / STATUS PENILAIAN"],
        [
          ["Mode Sumber Data BGH", (bghSt.inputMode ?? "AUTO") === "AUTO" ? "Otomatis Sinkron Modul L-01 s.d. L-16" : "Input Manual Pengguna"],
          ["Proyek & Lokasi", `${bghSt.project.projectName} — ${bghSt.project.location}`],
          ["Luas Lantai Total & Lantai", `${formatInt(bghSt.project.totalFloorAreaM2)} m² (${bghSt.project.floorCount} Lantai)`],
          ["Kapasitas Daya Listrik Utama", `${formatInt(bghSt.project.mainElectricalKva)} kVA (${bghSt.project.mainElectricalKva > 100 ? "Wajib Submeter > 100 kVA" : "≤ 100 kVA"})`],
          ["Pemenuhan Kriteria Wajib BGH", `${bghRes.mandatoryPassed} / ${bghRes.mandatoryTotal} Item (${bghRes.mandatoryCompliancePct}%) · Tidak Memenuhi: ${bghRes.mandatoryFailed} · Belum Diisi: ${bghRes.mandatoryUnfilled}`],
          ["Total Poin Bonus BGH", `+${bghRes.totalBonusPoints} / ${bghRes.maxBonusPoints} Poin (Hemat Energi + Meter Grey/Black Water)`],
          ["Status Kelayakan BGH MEP", bghRes.eligibilityLabel],
        ],
        { headerFillHex: ACCENT_BLUE_HEX, colWidthsPct: [38, 62] }
      ),
      pSpacer(6),
      pMainHeading("2.", "REKAPITULASI CAPAIAN PER 5 KATEGORI BGH MEP"),
      buildStyledTable(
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
        {
          colWidthsPct: [10, 26, 9, 11, 13, 11, 10, 10],
          alignments: [
            AlignmentType.CENTER,
            AlignmentType.LEFT,
            AlignmentType.CENTER,
            AlignmentType.CENTER,
            AlignmentType.CENTER,
            AlignmentType.CENTER,
            AlignmentType.RIGHT,
            AlignmentType.CENTER,
          ],
        }
      ),
      pSpacer(6),
      pMainHeading("3.", "AUDIT LENGKAP 31 KRITERIA CHECKLIST BGH BIDANG MEP"),
      buildStyledTable(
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
        {
          headerFillHex: ACCENT_BLUE_HEX,
          colWidthsPct: [5, 10, 17, 27, 14, 21, 6],
          alignments: [
            AlignmentType.CENTER,
            AlignmentType.CENTER,
            AlignmentType.LEFT,
            AlignmentType.LEFT,
            AlignmentType.LEFT,
            AlignmentType.LEFT,
            AlignmentType.CENTER,
          ],
        }
      ),
      pSpacer(6),
      pMainHeading("4.", "REKOMENDASI NARASI RKS & CATATAN DED BGH OTOMATIS"),
      ...(passedEvaluations.length > 0
        ? [
            buildStyledTable(
              ["ID", "SUB-KATEGORI", "NARASI SPESIFIKASI TEKNIS (RKS / DED)", "STANDAR ACUAN"],
              passedEvaluations.map((ev) => [
                ev.def.id,
                ev.def.subCategory,
                ev.generatedRksLine,
                ev.def.sniReference,
              ]),
              { colWidthsPct: [12, 22, 46, 20] }
            ),
          ]
        : [pBody(bghRks)])
    );
  }

  // =========================================================================
  // HALAMAN PENUTUP: EQUIPMENT SCHEDULE UTAMA & PENGESAHAN KONSULTAN MEP
  // =========================================================================
  children.push(
    pBreak(),
    pMainHeading("", "REKAPITULASI PERALATAN UTAMA (EQUIPMENT SCHEDULE) & PENGESAHAN"),
    buildStyledTable(
      ["SISTEM", "TAG", "DESKRIPSI PERALATAN UTAMA", "QTY", "KAPASITAS / SPESIFIKASI", "STANDAR SNI"],
      schedule.map((item) => [
        item.system,
        item.tag,
        item.description,
        item.qty,
        item.capacity,
        item.standardRef,
      ]),
      {
        colWidthsPct: [14, 10, 26, 8, 24, 18],
        alignments: [AlignmentType.LEFT, AlignmentType.LEFT, AlignmentType.LEFT, AlignmentType.CENTER, AlignmentType.LEFT, AlignmentType.LEFT],
      }
    ),
    pSpacer(14),
    new Table({
      width: { size: 42, type: WidthType.PERCENTAGE },
      alignment: AlignmentType.RIGHT,
      rows: [
        new TableRow({
          children: [
            new TableCell({
              shading: { fill: BOX_BG_HEX, type: ShadingType.CLEAR, color: "auto" },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 6, color: BORDER_HEX },
                bottom: { style: BorderStyle.SINGLE, size: 6, color: BORDER_HEX },
                left: { style: BorderStyle.SINGLE, size: 6, color: BORDER_HEX },
                right: { style: BorderStyle.SINGLE, size: 6, color: BORDER_HEX },
              },
              margins: { top: 140, bottom: 140, left: 160, right: 160 },
              children: [
                pCenter(approvalPlaceDate, { sizePt: 9.5, afterPt: 2 }),
                pCenter("Konsultan Perencana Mekanikal & Elektrikal,", { sizePt: 9, afterPt: 28 }),
                pCenter(consultantName, { bold: true, sizePt: 10.5, afterPt: 1 }),
                pCenter("Ahli / Konsultan MEP", { sizePt: 8.5, color: MUTED_HEX, afterPt: 0 }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  return new Document({
    creator: consultantName,
    title: `Laporan Perencanaan MEP — ${global.projectName}`,
    description: "Laporan Perhitungan Rekayasa Dasar MEP Gedung Sesuai SNI",
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1020, right: 900, bottom: 1020, left: 1020 },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `${global.projectName} — Laporan MEP SNI`,
                    size: 15,
                    color: MUTED_HEX,
                    font: FONT_FAMILY,
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `Konsultan MEP: ${consultantName} | Halaman `,
                    size: 15,
                    color: MUTED_HEX,
                    font: FONT_FAMILY,
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 15,
                    bold: true,
                    color: INK_HEX,
                    font: FONT_FAMILY,
                  }),
                  new TextRun({
                    text: " / ",
                    size: 15,
                    color: MUTED_HEX,
                    font: FONT_FAMILY,
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    size: 15,
                    color: INK_HEX,
                    font: FONT_FAMILY,
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });
}

export async function exportEngineeringReportWord(payload: PdfExportPayload): Promise<void> {
  const doc = createEngineeringReportDocument(payload);
  const blob = await Packer.toBlob(doc);
  const safeName = (payload.global.projectCode || "MEP-SNI")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .toLowerCase();
  const filename = `laporan-mep-${safeName}.docx`;

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
