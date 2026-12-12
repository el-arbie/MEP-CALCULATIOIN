"use client";

import { forwardRef } from "react";
import { BUILDING_TYPOLOGIES, INDONESIAN_CITIES } from "@/lib/sni/presets";
import { PATENTED_MEP_CONSULTANT, summarizeBuildingMasses } from "@/lib/sni/defaults";
import type {
  DrainageResult,
  ElectricalResult,
  ElevatorResult,
  EquipmentScheduleItem,
  FireProtectionResult,
  GlobalProjectConfig,
  HvacResult,
  LightingResult,
  LightningProtectionResult,
  LowCurrentResult,
  OttvResult,
  PumpResult,
  SanitationResult,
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
}

export const PrintableReportSheet = forwardRef<HTMLDivElement, PrintableReportSheetProps>(
  function PrintableReportSheet(
    {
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
    },
    ref
  ) {
    const typology = BUILDING_TYPOLOGIES[global.typology];
    const city = INDONESIAN_CITIES.find((c) => c.id === global.cityId) ?? INDONESIAN_CITIES[0];
    const stats = summarizeBuildingMasses(global.buildingMasses);

    const daftarPerhitungan = [
      { no: 1, kode: "L-01", judul: "DATA BANGUNAN", hasil: `${stats.massCount} Massa, ${formatInt(stats.totalBuildingAreaM2)} m², ${formatInt(global.populationCount)} org` },
      { no: 2, kode: "L-02", judul: "PERHITUNGAN AIR BERSIH", hasil: `Qd = ${formatNum(water.totalDailyDemandQdM3)} m³/hari (${formatInt(water.totalDailyDemandQdLiters)} L/hari)` },
      { no: 3, kode: "L-03", judul: "PERHITUNGAN GROUND WATER TANK DAN ROOFTANK (PENAMPUNGAN AIR)", hasil: `GWT ${formatNum(water.gwtTotalWithFireM3)} m³ | Roof Tank ${formatNum(water.roofTankVeM3)} m³` },
      { no: 4, kode: "L-04", judul: "PERHITUNGAN DAYA POMPA", hasil: `${formatNum(pump.flowRateM3Hr)} m³/jam | Motor ${pump.recommendedMotorKw} kW` },
      { no: 5, kode: "L-05", judul: "PERHITUNGAN KAPASITAS POMPA BOOSTER", hasil: `${pump.boosterFlowLpm} L/mnt | Head ${pump.boosterHeadM} m | Motor ${pump.boosterMotorKw} kW` },
      { no: 6, kode: "L-06", judul: "PERHITUNGAN HEAD PUMP DAN POWER", hasil: `TDH = ${formatNum(pump.totalDynamicHeadM, 1)} m | DN${pump.dischargePipeMm} mm | v = ${formatNum(pump.velocityMs)} m/s` },
      { no: 7, kode: "L-07", judul: "PERHITUNGAN AIR LIMBAH", hasil: `${formatNum(sanitation.wastewaterFlowM3Day)} m³/hari | Tangki ${formatNum(sanitation.totalTankVolumeM3)} m³ (${sanitation.recLengthM}×${sanitation.recWidthM}×${sanitation.recDepthM} m)` },
      { no: 8, kode: "L-08", judul: "PERHITUNGAN BEBAN AIR HUJAN DAN SUMUR RESAPAN", hasil: `Q = ${formatNum(drainage.totalRunoffLps)} L/det | Pipa DN${drainage.recommendedDownspoutMm} | ${drainage.srahRequiredUnits} Unit SRAH` },
      { no: 9, kode: "L-09", judul: "PERHITUNGAN BEBAN PENDINGINAN", hasil: `${formatNum(hvac.totalCoolingTr, 1)} TR (${formatNum(hvac.totalCoolingPk, 1)} PK) | ${formatInt(hvac.totalCoolingBtuHr)} BTU/jam` },
      { no: 10, kode: "L-10", judul: "PERHITUNGAN BEBAN PENERANGAN", hasil: `${formatInt(lighting.totalLampCount)} titik | ${formatNum(lighting.totalBuildingLightingKw)} kW | LPD ${formatNum(lighting.lpdWattPerM2)} W/m² (${lighting.sniStatus})` },
      { no: 11, kode: "L-11", judul: "PERHITUNGAN PENANGKAL PETIR", hasil: `Ae = ${formatNum(lightningProtection.equivalentAreaAeM2, 1)} m² | Nd = ${formatNum(lightningProtection.annualStrikeFrequencyNd, 4)}/th | BC ${lightningProtection.recommendedBcCableMm2} mm²` },
      ...(elevator
        ? [
            {
              no: 12,
              kode: "L-15",
              judul: "PERHITUNGAN KEBUTUHAN LIFT (TRANSPORTASI VERTIKAL)",
              hasil: `${elevator.finalUnitCount} Unit (${elevator.isManualCount ? "Manual" : "Otomatis SNI"}) | ${elevator.nominalPersonsPerCar} Org/kabin | Tunggu ${elevator.waitingIntervalSec}s | Daya ${elevator.totalDemandKw} kW`,
            },
          ]
        : []),
      ...(ottv
        ? [
            {
              no: 13,
              kode: "L-16",
              judul: "PERHITUNGAN OTTV SELUBUNG BANGUNAN (SNI 6389:2020)",
              hasil: `OTTV ${formatNum(ottv.overallOttvWm2, 2)} W/m² (Batas ≤ ${ottv.maxLimitWm2} W/m² · ${ottv.sniStatus}) | WWR ${formatNum(ottv.averageWwrPercent, 1)}% | Fasad ${formatInt(ottv.totalFacadeAreaM2)} m²`,
            },
          ]
        : []),
    ];

    return (
      <div ref={ref} className="p-8 bg-white text-slate-900 font-sans text-xs">
        {/* Kop Laporan */}
        <div className="border-b-2 border-slate-900 pb-3 mb-4 flex justify-between items-start">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              LEMBAR PENGESAHAN & LAPORAN PERHITUNGAN MEP
            </h1>
            <p className="text-[11px] text-slate-600">
              Perhitungan Rekayasa Mekanikal, Elektrikal & Plambing (MEP) Sesuai Standar Nasional Indonesia (SNI)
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
          Laporan ini dibuat dengan tujuan untuk mengetahui kebutuhan pekerjaan Mechanical, Electrical, dan Plumbing (MEP). Proses perhitungan dilakukan berdasarkan data bangunan sesuai dengan DED (Detail Engineering Design) dengan kutipan dan referensi SNI yang berlaku.
        </p>

        <div className="flex justify-end mb-5 text-[11px]">
          <div className="text-center min-w-[200px]">
            <div>{global.approvalPlaceDate}</div>
            <div className="mb-8">Mengetahui,</div>
            <div className="font-bold underline">{PATENTED_MEP_CONSULTANT}</div>
          </div>
        </div>

        {/* Daftar Perhitungan L-01 s/d L-11 */}
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
          DAFTAR PERHITUNGAN (LAMPIRAN L-01 s/d L-11)
        </h2>
        <table className="w-full border-collapse border border-slate-300 mb-5 text-[10.5px]">
          <thead>
            <tr className="bg-slate-900 text-white">
              <th className="border border-slate-300 px-2 py-1.5 text-center w-10">NO.</th>
              <th className="border border-slate-300 px-2 py-1.5 text-center w-16">KODE</th>
              <th className="border border-slate-300 px-2 py-1.5 text-left">JUDUL LAMPIRAN</th>
              <th className="border border-slate-300 px-2 py-1.5 text-left">RINGKASAN HASIL</th>
            </tr>
          </thead>
          <tbody>
            {daftarPerhitungan.map((row) => (
              <tr key={row.kode}>
                <td className="border border-slate-300 px-2 py-1 text-center font-mono">{row.no}</td>
                <td className="border border-slate-300 px-2 py-1 text-center font-mono font-semibold">{row.kode}</td>
                <td className="border border-slate-300 px-2 py-1 font-medium">{row.judul}</td>
                <td className="border border-slate-300 px-2 py-1 font-mono">{row.hasil}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Jadwal Peralatan Utama */}
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
          JADWAL PERALATAN UTAMA & SKEDUL BEBAN LISTRIK / PROTEKSI KEBAKARAN
        </h2>
        <table className="w-full border-collapse border border-slate-300 mb-5 text-[10.5px]">
          <thead>
            <tr className="bg-slate-900 text-white">
              <th className="border border-slate-300 px-2 py-1.5 text-left">Sistem</th>
              <th className="border border-slate-300 px-2 py-1.5 text-left">Tag</th>
              <th className="border border-slate-300 px-2 py-1.5 text-left">Deskripsi Peralatan</th>
              <th className="border border-slate-300 px-2 py-1.5 text-left">Qty</th>
              <th className="border border-slate-300 px-2 py-1.5 text-left">Kapasitas</th>
              <th className="border border-slate-300 px-2 py-1.5 text-left">Standar</th>
            </tr>
          </thead>
          <tbody>
            {schedule.map((row) => (
              <tr key={row.tag}>
                <td className="border border-slate-300 px-2 py-1 font-medium">{row.system}</td>
                <td className="border border-slate-300 px-2 py-1 font-mono">{row.tag}</td>
                <td className="border border-slate-300 px-2 py-1">{row.description}</td>
                <td className="border border-slate-300 px-2 py-1 font-mono">{row.qty}</td>
                <td className="border border-slate-300 px-2 py-1 font-mono">{row.capacity}</td>
                <td className="border border-slate-300 px-2 py-1 font-mono">{row.standardRef}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Ringkasan Daya Listrik & Fire */}
        <p className="text-[11px] text-slate-700 mb-4">
          <strong>Skedul Daya Listrik (PUIL 2020):</strong> Terpasang {formatNum(electrical.totalConnectedKw)} kW · Demand {formatNum(electrical.totalApparentKva)} kVA · Trafo {electrical.recommendedTrafoKva} kVA · Genset {electrical.recommendedGensetKva} kVA.{" "}
          <strong>Proteksi Kebakaran (SNI 03-1745 & 3989):</strong> {fire.totalAparUnits} APAR · {fire.totalIhbUnits} IHB · {formatInt(fire.totalSprinklerHeads)} Sprinkler · Fire Reserve {formatNum(fire.totalFireReserveM3)} m³.
        </p>

        <div className="border-t border-slate-300 pt-2 text-[10px] text-slate-500 flex justify-between">
          <span>Dihasilkan oleh MEP-Calc SNI Engineering Suite</span>
          <span>Acuan: SNI 8153:2015 · SNI 03-7065 · SNI 2398:2017 · SNI 03-2453 · SNI 6390:2020 · SNI 6197:2020 · SNI 03-7015 · PUIL 2020</span>
        </div>
      </div>
    );
  }
);
