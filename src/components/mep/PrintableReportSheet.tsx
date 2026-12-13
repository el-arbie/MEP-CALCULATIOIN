"use client";

import { forwardRef, type ReactNode } from "react";
import { resolveBghReportPayload } from "@/lib/sni/exportPdf";
import type { BghAssessmentResult, BghState } from "@/lib/sni/bgh";
import { PATENTED_MEP_CONSULTANT, summarizeBuildingMasses } from "@/lib/sni/defaults";
import { BUILDING_TYPOLOGIES, INDONESIAN_CITIES } from "@/lib/sni/presets";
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
} from "@/lib/sni/types";
import { formatInt, formatNum } from "@/lib/utils";

interface PrintableReportSheetProps {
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
}

function PrintSectionBlock({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <section className="mb-4 break-inside-avoid-page">
      <div className="mb-1.5 border-b border-slate-300 pb-0.5 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-900">
          {title}
        </h2>
        {subtitle && (
          <span className="text-[9.5px] font-mono text-slate-600">{subtitle}</span>
        )}
      </div>
      {children}
    </section>
  );
}

function PrintSimpleTable({
  headers,
  rows,
  rightCols = [],
  centerCols = [],
}: {
  headers: string[];
  rows: (string | number)[][];
  rightCols?: number[];
  centerCols?: number[];
}) {
  return (
    <table className="w-full border-collapse border border-slate-300 text-[9.5px] mb-2">
      <thead>
        <tr className="bg-slate-900 text-white">
          {headers.map((h, i) => (
            <th
              key={h + i}
              className={`border border-slate-300 px-1.5 py-1 ${
                centerCols.includes(i)
                  ? "text-center"
                  : rightCols.includes(i)
                  ? "text-right"
                  : "text-left"
              }`}
            >
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, rIdx) => (
          <tr key={rIdx} className={rIdx % 2 === 1 ? "bg-slate-50" : "bg-white"}>
            {r.map((cell, cIdx) => (
              <td
                key={cIdx}
                className={`border border-slate-300 px-1.5 py-1 ${
                  centerCols.includes(cIdx)
                    ? "text-center font-mono"
                    : rightCols.includes(cIdx)
                    ? "text-right font-mono"
                    : ""
                }`}
              >
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export const PrintableReportSheet = forwardRef<HTMLDivElement, PrintableReportSheetProps>(
  function PrintableReportSheet(props, ref) {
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
    } = props;

    const typology = BUILDING_TYPOLOGIES[global.typology];
    const city = INDONESIAN_CITIES.find((c) => c.id === global.cityId) ?? INDONESIAN_CITIES[0];
    const stats = summarizeBuildingMasses(global.buildingMasses);
    const resolvedBgh = resolveBghReportPayload({
      ...props,
    });
    const bghRes = resolvedBgh.assessment;
    const bghSt = resolvedBgh.state;

    const daftarPerhitungan = [
      { no: 1, kode: "L-01", judul: "DATA BANGUNAN & CURAH HUJAN", hasil: `${stats.massCount} Massa | ${formatInt(stats.totalBuildingAreaM2)} m² | ${formatInt(global.populationCount)} org | Hujan ${global.rainfallIntensityMmHr} mm/jam` },
      { no: 2, kode: "L-02", judul: "PERHITUNGAN AIR BERSIH", hasil: `Qd = ${formatNum(water.totalDailyDemandQdM3)} m³/hari (${formatInt(water.totalDailyDemandQdLiters)} L/hari)` },
      { no: 3, kode: "L-03", judul: "PERHITUNGAN GROUND WATER TANK DAN ROOFTANK", hasil: `GWT ${formatNum(water.gwtTotalWithFireM3)} m³ | Roof Tank ${formatNum(water.roofTankVeM3)} m³` },
      { no: 4, kode: "L-04", judul: "PERHITUNGAN DAYA POMPA TRANSFER", hasil: `${formatNum(pump.flowRateM3Hr)} m³/jam | Motor ${pump.recommendedMotorKw} kW` },
      { no: 5, kode: "L-05", judul: "PERHITUNGAN KAPASITAS POMPA BOOSTER", hasil: `${pump.boosterFlowLpm} L/mnt | Head ${pump.boosterHeadM} m | Motor ${pump.boosterMotorKw} kW` },
      { no: 6, kode: "L-06", judul: "PERHITUNGAN HEAD PUMP DAN POWER", hasil: `TDH = ${formatNum(pump.totalDynamicHeadM, 1)} m | DN${pump.dischargePipeMm} mm | v = ${formatNum(pump.velocityMs)} m/s` },
      { no: 7, kode: "L-07", judul: "PERHITUNGAN AIR LIMBAH (STP)", hasil: `${formatNum(sanitation.wastewaterFlowM3Day)} m³/hari | Tangki ${formatNum(sanitation.totalTankVolumeM3)} m³ (${sanitation.recLengthM}×${sanitation.recWidthM}×${sanitation.recDepthM} m)` },
      { no: 8, kode: "L-08", judul: "PERHITUNGAN BEBAN AIR HUJAN DAN SUMUR RESAPAN", hasil: `Q = ${formatNum(drainage.totalRunoffLps)} L/det | Pipa DN${drainage.recommendedDownspoutMm} | ${drainage.srahRequiredUnits} Unit SRAH` },
      { no: 9, kode: "L-09", judul: "PERHITUNGAN BEBAN PENDINGINAN (HVAC)", hasil: `${formatNum(hvac.totalCoolingTr, 1)} TR (${formatNum(hvac.totalCoolingPk, 1)} PK) | ${formatInt(hvac.totalCoolingBtuHr)} BTU/jam` },
      { no: 10, kode: "L-10", judul: "PERHITUNGAN BEBAN PENERANGAN & LPD", hasil: `${formatInt(lighting.totalLampCount)} titik | ${formatNum(lighting.totalBuildingLightingKw)} kW | LPD ${formatNum(lighting.lpdWattPerM2)} W/m² (${lighting.sniStatus})` },
      { no: 11, kode: "L-11", judul: "PERHITUNGAN PENANGKAL PETIR EKSTERNAL", hasil: `Ae = ${formatNum(lightningProtection.equivalentAreaAeM2, 1)} m² | Nd = ${formatNum(lightningProtection.annualStrikeFrequencyNd, 4)}/th | BC ${lightningProtection.recommendedBcCableMm2} mm²` },
      { no: 12, kode: "L-12", judul: "SKEDUL BEBAN LISTRIK, KHA, CAP BANK & TRAFO", hasil: `Demand ${formatNum(electrical.totalDemandKw, 1)} kW (${formatNum(electrical.totalApparentKva, 1)} kVA) | Trafo ${electrical.recommendedTrafoKva} kVA | Genset ${electrical.recommendedGensetKva} kVA` },
      { no: 13, kode: "L-13", judul: "PROTEKSI KEBAKARAN (APAR, HYDRANT, SPRINKLER)", hasil: `${fire.totalAparUnits} APAR | ${fire.totalIhbUnits} IHB | ${formatInt(fire.totalSprinklerHeads)} Sprinkler | Tank ${formatNum(fire.totalFireReserveM3, 1)} m³` },
      ...(lowCurrent
        ? [
            {
              no: 14,
              kode: "L-14",
              judul: "INSTALASI ARUS LEMAH (FA, TATA SUARA, PABX, CCTV)",
              hasil: `${lowCurrent.totalDetectorsWithSpare} Detektor | Amp ${lowCurrent.recommendedAmplifierW}W | ${lowCurrent.pabxSpec} | ${lowCurrent.totalCamerasWithSpare} Cam`,
            },
          ]
        : []),
      ...(elevator
        ? [
            {
              no: 15,
              kode: "L-15",
              judul: "PERHITUNGAN KEBUTUHAN LIFT (TRANSPORTASI VERTIKAL)",
              hasil: `${elevator.finalUnitCount} Unit (${elevator.isManualCount ? "Manual" : "Otomatis SNI"}) | ${elevator.nominalPersonsPerCar} Org | Tunggu ${elevator.waitingIntervalSec}s | Daya ${elevator.totalDemandKw} kW`,
            },
          ]
        : []),
      ...(ottv
        ? [
            {
              no: 16,
              kode: "L-16",
              judul: "PERHITUNGAN OTTV SELUBUNG BANGUNAN (SNI 6389:2020)",
              hasil: `OTTV ${formatNum(ottv.overallOttvWm2, 2)} W/m² (Batas ≤ ${ottv.maxLimitWm2} W/m² · ${ottv.sniStatus}) | WWR ${formatNum(ottv.averageWwrPercent, 1)}% | Fasad ${formatInt(ottv.totalFacadeAreaM2)} m²`,
            },
          ]
        : []),
      {
        no: 17,
        kode: "L-17",
        judul: "AUDIT BANGUNAN GEDUNG HIJAU / BGH (PERMEN PUPR 21/2021)",
        hasil: `${bghRes.mandatoryPassed}/${bghRes.mandatoryTotal} Wajib (${bghRes.mandatoryCompliancePct}%) | Bonus +${bghRes.totalBonusPoints}/${bghRes.maxBonusPoints} | ${bghRes.eligibilityLabel}`,
      },
    ];

    const drainAreaAuto = drainageInput ? (drainageInput.syncCatchmentArea ?? drainageInput.syncFromGlobal) : true;
    const drainRainAuto = drainageInput ? (drainageInput.syncRainfallIntensity ?? drainageInput.syncFromGlobal) : true;

    return (
      <div ref={ref} className="p-8 bg-white text-slate-900 font-sans text-xs">
        {/* Kop Laporan */}
        <div className="border-b-2 border-slate-900 pb-3 mb-4 flex justify-between items-start">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              LEMBAR PENGESAHAN & LAPORAN PERHITUNGAN MEP (L-01 s/d L-17)
            </h1>
            <p className="text-[11px] text-slate-600">
              Perhitungan Rekayasa Mekanikal, Elektrikal, Plambing, OTTV &amp; Bangunan Gedung Hijau (BGH) Sesuai SNI &amp; Permen PUPR No. 21/2021
            </p>
          </div>
          <div className="text-right font-mono text-[11px]">
            <div className="font-bold">{global.projectCode}</div>
            <div>Tahun {global.projectYear}</div>
          </div>
        </div>

        {/* Lembar Pengesahan */}
        <table className="w-full border-collapse border border-slate-300 mb-3 text-[11px]">
          <tbody>
            <tr>
              <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold w-1/5">PROYEK</td>
              <td className="border border-slate-300 px-2.5 py-1.5 w-3/10">{global.projectName}</td>
              <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold w-1/5">KOTA / HUJAN</td>
              <td className="border border-slate-300 px-2.5 py-1.5 w-3/10">{city.name} ({global.rainfallIntensityMmHr} mm/jam)</td>
            </tr>
            <tr>
              <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold">BANGUNAN</td>
              <td className="border border-slate-300 px-2.5 py-1.5">{global.buildingTypeLabel} ({typology.shortLabel})</td>
              <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold">LOKASI</td>
              <td className="border border-slate-300 px-2.5 py-1.5">{global.projectLocation}</td>
            </tr>
            <tr>
              <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold">LUAS / MASSA</td>
              <td className="border border-slate-300 px-2.5 py-1.5">
                {formatInt(stats.totalBuildingAreaM2)} m² ({stats.massCount} Massa, Maks {stats.maxFloorCount} Lt)
              </td>
              <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold">POPULASI</td>
              <td className="border border-slate-300 px-2.5 py-1.5">
                {formatInt(global.populationCount)} {global.typology === "hospital" ? "Bed" : "Orang"}
              </td>
            </tr>
          </tbody>
        </table>

        <p className="text-[11px] text-slate-700 mb-3 leading-relaxed">
          Laporan ini disusun berdasarkan data bangunan dan hasil perhitungan rekayasa Mechanical, Electrical, Plumbing (MEP), Selubung Termal (OTTV), serta Audit Bangunan Gedung Hijau (BGH) sesuai DED dan standar SNI yang berlaku.
        </p>

        <div className="flex justify-end mb-5 text-[11px]">
          <div className="text-center min-w-[200px]">
            <div>{global.approvalPlaceDate}</div>
            <div className="mb-8">Mengetahui,</div>
            <div className="font-bold underline">{PATENTED_MEP_CONSULTANT}</div>
          </div>
        </div>

        {/* Daftar Perhitungan L-01 s/d L-17 */}
        <PrintSectionBlock title="DAFTAR PERHITUNGAN & AUDIT (LAMPIRAN L-01 s/d L-17)">
          <PrintSimpleTable
            headers={["NO.", "KODE", "JUDUL LAMPIRAN", "RINGKASAN HASIL PERHITUNGAN"]}
            rows={daftarPerhitungan.map((r) => [r.no, r.kode, r.judul, r.hasil])}
            centerCols={[0, 1]}
          />
        </PrintSectionBlock>

        {/* L-01 Data Massa Bangunan */}
        <PrintSectionBlock title="L-01 · DATA MASSA BANGUNAN & POPULASI">
          <PrintSimpleTable
            headers={["NO", "NAMA MASSA", "LUAS/LT (m²)", "LANTAI", "LUAS TOTAL (m²)", "ATAP (m²)", "POPULASI"]}
            rows={global.buildingMasses.map((m, idx) => [
              idx + 1,
              m.name,
              formatInt(m.floorAreaM2),
              m.floorCount,
              formatInt(m.floorAreaM2 * m.floorCount),
              formatInt(m.roofAreaM2),
              formatInt(m.populationCount),
            ])}
            centerCols={[0, 3]}
            rightCols={[2, 4, 5, 6]}
          />
        </PrintSectionBlock>

        {/* L-02 s/d L-08 Plambing, Sanitasi & Drainase */}
        <PrintSectionBlock title="L-02 s/d L-08 · REKAPITULASI PLAMBING, POMPA, STP & DRAINASE / SRAH" subtitle="SNI 8153:2015 · SNI 2398:2017 · SNI 03-2453-2002">
          <PrintSimpleTable
            headers={["MODUL", "PARAMETER UTAMA", "HASIL PERHITUNGAN"]}
            rows={[
              ["L-02/03 Air Bersih & Tangki", `Populasi ${formatInt(waterInput?.occupantsCount ?? global.populationCount)} org · ${waterInput?.unitConsumptionLiters ?? 50} L/hr (+${waterInput?.lossFactorPercent ?? 20}%)`, `Qd ${formatNum(water.totalDailyDemandQdM3, 2)} m³/hr | Qs PDAM ${formatNum(water.pdamSupplyQsM3, 2)} m³/hr | GWT ${formatNum(water.gwtTotalWithFireM3, 2)} m³ | Roof Tank ${formatNum(water.roofTankVeM3, 2)} m³`],
              ["L-04/05 Pompa Transfer & Booster", `Debit ${pumpInput?.flowRateLpm ?? Math.round((pump.flowRateM3Hr * 1000) / 60)} LPM · C=${pump.hazenWilliamsC}`, `TDH ${formatNum(pump.totalDynamicHeadM, 1)} mka · v=${formatNum(pump.velocityMs, 2)} m/s · DN ${pump.dischargePipeMm} mm · Motor ${pump.recommendedMotorKw} kW | Booster ${pump.boosterFlowLpm} LPM (${pump.boosterMotorKw} kW)`],
              ["L-07 Air Limbah / STP", `Sistem ${sanitationInput?.systemType ?? "BIO_STP"} (${sanitationInput?.wastewaterRatioPercent ?? 80}%)`, `Q limbah ${formatNum(sanitation.wastewaterFlowM3Day, 2)} m³/hr | Vol. ${formatNum(sanitation.totalTankVolumeM3, 2)} m³ (${sanitation.recLengthM}×${sanitation.recWidthM}×${sanitation.recDepthM} m)`],
              ["L-08 Drainase & SRAH", `A=${formatInt(drainageInput?.catchmentAreaM2 ?? stats.totalRoofAreaM2)} m² (${drainAreaAuto ? "Auto" : "Manual"}) · I=${drainageInput?.rainfallIntensityMmHr ?? global.rainfallIntensityMmHr} mm/j (${drainRainAuto ? "Auto" : "Manual"})`, `Q=${formatNum(drainage.totalRunoffLps, 2)} L/dtk | Pipa Tegak DN ${drainage.recommendedDownspoutMm} mm | Vab ${formatNum(drainage.srahFloodVolumeM3, 2)} m³ → ${drainage.srahRequiredUnits} Unit SRAH`],
            ]}
          />
        </PrintSectionBlock>

        {/* L-09 HVAC & L-10 Pencahayaan */}
        <PrintSectionBlock title="L-09 · BEBAN PENDINGINAN (HVAC) & L-10 · TATA CAHAYA (LPD)" subtitle="SNI 6390:2020 · SNI 6197:2020">
          <PrintSimpleTable
            headers={["KOMPONEN BEBAN HVAC (L-09)", "BTU/JAM", "PORSI (%)"]}
            rows={[
              ...(hvac.loadBreakdown ?? []).map((b) => [b.category, formatInt(b.btuHr), `${formatNum(b.sharePct, 1)}%`]),
              ["TOTAL PEAK COOLING & SISTEM", `${formatInt(hvac.totalCoolingBtuHr)} BTU/j (${formatNum(hvac.totalCoolingTr, 2)} TR / ${formatNum(hvac.totalCoolingPk, 1)} PK)`, `${hvac.recommendedSystem} · FA ${formatInt(hvac.totalFreshAirCmh)} CMH`],
            ]}
            rightCols={[1, 2]}
          />
          {lighting.roomResults && lighting.roomResults.length > 0 && (
            <PrintSimpleTable
              headers={["NO", "RUANGAN (L-10)", "LUAS (m²)", "ARMATUR", "LUX", "TITIK", "WATT", "LPD (W/m²)", "SNI"]}
              rows={lighting.roomResults.map((r, idx) => [
                r.roomNumber ?? idx + 1,
                `${r.massName} — ${r.roomName}`,
                formatNum(r.areaM2, 1),
                r.lampLabel ?? `${r.wattPerLamp ?? "-"}W`,
                `${formatInt(r.actualLux)}/${r.targetLux}`,
                r.totalLampCount,
                formatInt(r.totalPowerAllQtyW),
                `${formatNum(r.lpdWattPerM2, 2)}/${r.maxLpdLimit}`,
                r.sniStatus,
              ])}
              centerCols={[0, 8]}
              rightCols={[2, 4, 5, 6, 7]}
            />
          )}
        </PrintSectionBlock>

        {/* L-11 Petir, L-12 Listrik, L-13 Kebakaran */}
        <PrintSectionBlock title="L-12 · SKEDUL BEBAN LISTRIK, L-11 · PETIR & L-13 · KEBAKARAN" subtitle="PUIL 2020 · SNI 03-7015 · SNI 3989:2024">
          <PrintSimpleTable
            headers={["NO", "KELOMPOK BEBAN LISTRIK (L-12)", "TERPASANG (kW)", "DEMAND (kW)"]}
            rows={[
              ...electrical.breakdown.map((b, i) => [i + 1, b.name, formatNum(b.connectedKw, 2), formatNum(b.demandKw, 2)]),
              ["-", `TOTAL (DF ${electricalInput?.demandFactor ?? 0.78}, cos φ ${electricalInput?.powerFactor ?? 0.85})`, `${formatNum(electrical.totalConnectedKw, 2)} kW`, `${formatNum(electrical.totalDemandKw, 2)} kW (${formatNum(electrical.totalApparentKva, 1)} kVA)`],
              ["-", "Trafo · Genset · Kabel · Drop", `Trafo ${electrical.recommendedTrafoKva} kVA / Genset ${electrical.recommendedGensetKva} kVA`, `${electrical.cableType} ${electrical.recommendedCableMm2} (ΔV ${formatNum(electrical.voltageDropPercent ?? 0, 2)}%)`],
            ]}
            centerCols={[0]}
            rightCols={[2, 3]}
          />
          <p className="text-[10.5px] text-slate-700 mb-2">
            <strong>Proteksi Petir (L-11):</strong> Ae = {formatInt(lightningProtection.equivalentAreaAeM2)} m² · Td = {lightningInput?.thunderstormDaysTd ?? "-"} hr/th · Nd = {formatNum(lightningProtection.annualStrikeFrequencyNd, 4)}/th · {lightningProtection.protectionLevelLabel} ({lightningProtection.airTerminalCount} Air Terminal, BC {lightningProtection.recommendedBcCableMm2} mm²).{" "}
            <strong>Proteksi Kebakaran (L-13 · {fireInput?.hazardClass ?? "RINGAN"}):</strong> {fire.totalAparUnits} APAR · {fire.totalIhbUnits} IHB · {fire.pillarHydrantUnits} Pilar ({fire.hydrantFlowGpm} GPM) · {formatInt(fire.totalSprinklerHeads)} Head Sprinkler ({fire.sprinklerFlowGpm} GPM) · Fire Reserve {formatNum(fire.totalFireReserveM3, 1)} m³.
          </p>
        </PrintSectionBlock>

        {/* L-14 Arus Lemah & L-15 Lift */}
        {(lowCurrent || elevator) && (
          <PrintSectionBlock title="L-14 · INSTALASI ARUS LEMAH & L-15 · KEBUTUHAN LIFT">
            <PrintSimpleTable
              headers={["MODUL", "SPESIFIKASI & PARAMETER", "HASIL PERHITUNGAN"]}
              rows={[
                ...(lowCurrent
                  ? [
                      ["L-14 Fire Alarm & Tata Suara", `Plafon ${formatNum(lowCurrent.ceilingHeightM, 1)} m (${lowCurrent.heightMultiplierPct}%) · ${lowCurrent.mcfaZones} Zona`, `${lowCurrent.totalDetectorsWithSpare} Detektor · ${lowCurrent.manualCallPoints} TPM · Amp ${lowCurrent.recommendedAmplifierW} W (SPL ${lowCurrent.splAt3mDb} dB)`],
                      ["L-14 Telepon PABX & CCTV", `Erlang E = ${lowCurrent.erlangTrafficE} → ${lowCurrent.recommendedTrunkLines} Trunk`, `${lowCurrent.pabxSpec} (${lowCurrent.telephoneWithSpare} Ext) | ${lowCurrent.totalCamerasWithSpare} Cam IP (${lowCurrent.nvr16ChUnits} NVR 16-Ch)`],
                    ]
                  : []),
                ...(elevator
                  ? [
                      ["L-15 Transportasi Vertikal (Lift)", `Mode ${elevator.isManualCount ? "Manual" : "Auto SNI"} · Kabin ${formatInt(elevatorInput?.carCapacityKg ?? 1000)} kg (${elevator.nominalPersonsPerCar} org) @ ${elevatorInput?.ratedSpeedMps ?? 1.5} m/s`, `${elevator.finalUnitCount} Unit (Rec ${elevator.recommendedUnitCount}) | HC5 ${elevator.actualHc5Percent}% | Tunggu ${elevator.waitingIntervalSec}s | ${elevator.totalDemandKw} kW (${elevator.recommendedBreakerA} A)`],
                    ]
                  : []),
              ]}
            />
          </PrintSectionBlock>
        )}

        {/* L-16 OTTV Selubung Bangunan */}
        {ottv && (
          <PrintSectionBlock title="L-16 · AUDIT OTTV SELUBUNG BANGUNAN (SNI 6389:2020)" subtitle={`OTTV = ${formatNum(ottv.overallOttvWm2, 2)} W/m² (${ottv.sniStatus})`}>
            <PrintSimpleTable
              headers={["ORIENTASI", "SF", "Ao (m²)", "KACA (m²)", "WWR", "Qw", "Qf", "Qs", "OTTV (W/m²)"]}
              rows={[
                ...ottv.facades.map((f) => [
                  f.orientationLabel,
                  f.solarFactorSf,
                  formatInt(f.grossWallAreaM2),
                  formatInt(f.windowAreaM2),
                  `${formatNum(f.wwr * 100, 1)}%`,
                  formatNum(f.wallConductionWm2, 2),
                  formatNum(f.fenConductionWm2, 2),
                  formatNum(f.solarRadiationWm2, 2),
                  formatNum(f.ottvWm2, 2),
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
              ]}
              rightCols={[1, 2, 3, 4, 5, 6, 7, 8]}
            />
          </PrintSectionBlock>
        )}

        {/* L-17 Audit Bangunan Gedung Hijau (BGH) */}
        <PrintSectionBlock
          title="L-17 · AUDIT & PERENCANAAN BANGUNAN GEDUNG HIJAU / BGH (PERMEN PUPR 21/2021)"
          subtitle={`Mode: ${(bghSt.inputMode ?? "AUTO") === "AUTO" ? "Otomatis L-01..L-16" : "Input Manual"} · Wajib: ${bghRes.mandatoryCompliancePct}% · Bonus: +${bghRes.totalBonusPoints}/${bghRes.maxBonusPoints}`}
        >
          <PrintSimpleTable
            headers={["KATEGORI BGH MEP", "ITEM", "MEMENUHI", "TDK MEMENUHI", "BLM DIISI", "CAPAIAN", "BONUS"]}
            rows={bghRes.categories.map((c) => [
              c.title,
              c.totalItems,
              c.memenuhiCount,
              c.tidakMemenuhiCount,
              c.belumDiisiCount,
              `${c.compliancePct}%`,
              `${c.bonusPointsEarned}/${c.maxBonusPoints}`,
            ])}
            centerCols={[1, 2, 3, 4, 6]}
            rightCols={[5]}
          />
          <PrintSimpleTable
            headers={["NO", "ID", "SUB-KATEGORI & KRITERIA TEKNIS", "NILAI TERUKUR", "STATUS & VALIDASI", "PTS"]}
            rows={bghRes.evaluations.map((ev) => [
              ev.def.number,
              ev.def.id,
              `${ev.def.subCategory}: ${ev.def.title}`,
              ev.measuredSummary,
              `${ev.status} (${ev.statusReason})`,
              ev.bonusPoints > 0 ? `+${ev.bonusPoints}` : "-",
            ])}
            centerCols={[0, 1, 5]}
          />
        </PrintSectionBlock>

        {/* Jadwal Peralatan Utama */}
        <PrintSectionBlock title="JADWAL PERALATAN UTAMA (EQUIPMENT SCHEDULE)">
          <PrintSimpleTable
            headers={["Sistem", "Tag", "Deskripsi Peralatan", "Qty", "Kapasitas / Spesifikasi", "Standar"]}
            rows={schedule.map((row) => [
              row.system,
              row.tag,
              row.description,
              row.qty,
              row.capacity,
              row.standardRef,
            ])}
            centerCols={[3]}
          />
        </PrintSectionBlock>

        <div className="border-t border-slate-300 pt-2 text-[10px] text-slate-500 flex justify-between">
          <span>Dihasilkan oleh MEP-Calc SNI Engineering Suite (L-01 s/d L-17)</span>
          <span>Acuan: SNI 8153 · SNI 2398 · SNI 03-2453 · SNI 6389/6390 · SNI 6197 · PUIL 2020 · SNI 03-6573 · Permen PUPR 21/2021</span>
        </div>
      </div>
    );
  }
);
