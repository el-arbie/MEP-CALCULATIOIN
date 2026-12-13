"use client";

import { forwardRef } from "react";
import {
  WATER_BALANCE_PRESETS,
  type WaterBalanceInput,
  type WaterBalanceResult,
} from "@/lib/sni/waterBalance";
import { formatInt, formatNum } from "@/lib/utils";

interface WaterBalancePrintableReportProps {
  input: WaterBalanceInput;
  result: WaterBalanceResult;
}

export const WaterBalancePrintableReport = forwardRef<
  HTMLDivElement,
  WaterBalancePrintableReportProps
>(function WaterBalancePrintableReport({ input, result }, ref) {
  const preset =
    WATER_BALANCE_PRESETS.find((p) => p.id === input.buildingPresetId) ??
    WATER_BALANCE_PRESETS[0];

  return (
    <div ref={ref} className="p-8 bg-white text-slate-900 font-sans text-xs">
      <div className="border-b-2 border-slate-900 pb-3 mb-4 flex justify-between items-start gap-4">
        <div>
          <h1 className="text-base font-bold tracking-tight text-slate-900 uppercase">
            LAPORAN PERHITUNGAN NERACA AIR (WATER BALANCE) &amp; KONSERVASI AIR BGH
          </h1>
          <p className="text-[11px] text-slate-600">
            Mengacu pada SNI 8153:2015 (Sistem Plambing) &amp; Permen PUPR No. 21 Tahun 2021 (Bangunan Gedung Hijau)
          </p>
        </div>
        <div className="text-right font-mono text-[10px] text-slate-600 shrink-0">
          <div>Neraca Air BGH</div>
          <div>Penghematan: {formatNum(result.waterSavingsPct, 1)}%</div>
        </div>
      </div>

      {/* Ringkasan Proyek */}
      <table className="w-full border-collapse border border-slate-300 mb-4 text-[10.5px]">
        <tbody>
          <tr>
            <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold w-1/5">NAMA PROYEK</td>
            <td className="border border-slate-300 px-2.5 py-1.5 w-3/10">{input.projectName}</td>
            <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold w-1/5">TOTAL KEBUTUHAN HARIAN</td>
            <td className="border border-slate-300 px-2.5 py-1.5 font-mono w-3/10">
              {formatNum(result.totalDemandM3Day, 2)} m³/hr ({formatNum(result.totalDemandM3Day * 30, 1)} m³/bln)
            </td>
          </tr>
          <tr>
            <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold">LOKASI / FUNGSI</td>
            <td className="border border-slate-300 px-2.5 py-1.5">
              {input.location} · {preset.label} ({formatInt(input.capacityCount)} {preset.capacityUnitLabel})
            </td>
            <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold">PASOKAN PRIMER (PDAM)</td>
            <td className="border border-slate-300 px-2.5 py-1.5 font-mono">
              {formatNum(result.primarySupplyM3Day, 2)} m³/hr ({formatNum(result.primarySupplyM3Day * 30, 1)} m³/bln)
            </td>
          </tr>
          <tr>
            <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold">REKOMENDASI TANGKI</td>
            <td className="border border-slate-300 px-2.5 py-1.5 font-mono">
              GWT Min: {result.recommendedGwtMinM3} m³ · STP (1.5 hr): {result.recommendedStpMinM3} m³
            </td>
            <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold">AIR ALTERNATIF &amp; HEMAT</td>
            <td className="border border-slate-300 px-2.5 py-1.5 font-mono font-bold">
              {formatNum(result.alternativeUsedM3Day, 2)} m³/hr · {formatNum(result.waterSavingsPct, 1)}% ({result.bghSavingsLabel})
            </td>
          </tr>
        </tbody>
      </table>

      {/* Tabel Kesetimbangan Neraca Air */}
      <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-800 mb-1.5">
        TABEL REKAPITULASI KESETIMBANGAN NERACA AIR (INFLOW = OUTFLOW)
      </h2>
      <table className="w-full border-collapse border border-slate-300 mb-4 text-[9.5px]">
        <thead>
          <tr className="bg-slate-900 text-white">
            <th className="border border-slate-300 px-2 py-1 text-left">KOMPONEN ALIRAN NERACA AIR</th>
            <th className="border border-slate-300 px-2 py-1 text-right">HARIAN (m³/hari)</th>
            <th className="border border-slate-300 px-2 py-1 text-right">BULANAN (m³/bln · ×30)</th>
            <th className="border border-slate-300 px-2 py-1 text-left">KETERANGAN / ALOKASI</th>
          </tr>
        </thead>
        <tbody>
          <tr className="bg-sky-50 font-semibold">
            <td className="border border-slate-300 px-2 py-1" colSpan={4}>
              A. SUMBER MASUK SISTEM (EXTERNAL INFLOW &amp; INTERNAL LOOP)
            </td>
          </tr>
          <tr>
            <td className="border border-slate-300 px-2 py-1">1. Pasokan Air Bersih Primer (PDAM / Deep Well)</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.primarySupplyM3Day, 2)}</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.primarySupplyM3Day * 30, 1)}</td>
            <td className="border border-slate-300 px-2 py-1">Memenuhi potable &amp; kekurangan non-potable</td>
          </tr>
          <tr>
            <td className="border border-slate-300 px-2 py-1">2. Pemanenan Air Hujan (Rainwater Harvesting)</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.potentialRainwaterM3Day, 2)}</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.potentialRainwaterM3Day * 30, 1)}</td>
            <td className="border border-slate-300 px-2 py-1">
              {input.rainwaterEnabled
                ? `Atap ${formatInt(input.roofAreaM2)} m² · ${input.dailyRainfallMmDay} mm/hr · C=${input.runoffCoeff} · Eff ${input.tankEfficiencyPct}%`
                : "Nonaktif"}
            </td>
          </tr>
          <tr className="bg-slate-100 font-bold">
            <td className="border border-slate-300 px-2 py-1">TOTAL INFLOW EKSTERNAL (PDAM + AIR HUJAN)</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.externalInflowM3Day, 2)}</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.externalInflowM3Day * 30, 1)}</td>
            <td className="border border-slate-300 px-2 py-1">Dasar kesetimbangan massa batas bangunan</td>
          </tr>
          <tr>
            <td className="border border-slate-300 px-2 py-1">3. Daur Ulang Greywater (Sirkulasi Internal WTP/STP)</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.potentialGreywaterM3Day, 2)}</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.potentialGreywaterM3Day * 30, 1)}</td>
            <td className="border border-slate-300 px-2 py-1">
              {input.greywaterEnabled
                ? `Terkumpul ${input.greywaterCollectionPct}% × Eff ${input.greywaterTreatmentEffPct}% dari Non-Flushing`
                : "Nonaktif"}
            </td>
          </tr>

          <tr className="bg-sky-50 font-semibold">
            <td className="border border-slate-300 px-2 py-1" colSpan={4}>
              B. DISTRIBUSI PEMAKAIAN GEDUNG (DEMAND ALLOCATION)
            </td>
          </tr>
          <tr>
            <td className="border border-slate-300 px-2 py-1">1. Domestik Non-Flushing (Wastafel, Shower, Wudu, Pantri)</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.demandNonFlushingM3Day, 2)}</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.demandNonFlushingM3Day * 30, 1)}</td>
            <td className="border border-slate-300 px-2 py-1">{input.nonFlushingPct}% domestik (wajib air bersih primer)</td>
          </tr>
          <tr>
            <td className="border border-slate-300 px-2 py-1">2. Domestik Flushing Kloset &amp; Urinal</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.demandFlushingM3Day, 2)}</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.demandFlushingM3Day * 30, 1)}</td>
            <td className="border border-slate-300 px-2 py-1">
              Alternatif: {formatNum(result.altForFlushingM3Day, 2)} · Primer: {formatNum(result.primaryForFlushingM3Day, 2)} m³/hr
            </td>
          </tr>
          <tr>
            <td className="border border-slate-300 px-2 py-1">3. Penyiraman Taman / Lanskap</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.gardenM3Day, 2)}</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.gardenM3Day * 30, 1)}</td>
            <td className="border border-slate-300 px-2 py-1">
              Alternatif: {formatNum(result.altForGardenM3Day, 2)} · Primer: {formatNum(result.primaryForGardenM3Day, 2)} m³/hr
            </td>
          </tr>
          <tr>
            <td className="border border-slate-300 px-2 py-1">4. Make-up Water Cooling Tower HVAC</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.coolingTowerM3Day, 2)}</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.coolingTowerM3Day * 30, 1)}</td>
            <td className="border border-slate-300 px-2 py-1">
              Alternatif: {formatNum(result.altForCoolingM3Day, 2)} · Primer: {formatNum(result.primaryForCoolingM3Day, 2)} m³/hr
            </td>
          </tr>
          <tr>
            <td className="border border-slate-300 px-2 py-1">5. Pencucian Area / Cleaning &amp; Cadangan</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.cleaningM3Day, 2)}</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.cleaningM3Day * 30, 1)}</td>
            <td className="border border-slate-300 px-2 py-1">Pasokan air primer</td>
          </tr>
          <tr className="bg-slate-100 font-bold">
            <td className="border border-slate-300 px-2 py-1">TOTAL KEBUTUHAN AIR GEDUNG (TOTAL DEMAND)</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.totalDemandM3Day, 2)}</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.totalDemandM3Day * 30, 1)}</td>
            <td className="border border-slate-300 px-2 py-1">Dihemat air alternatif {formatNum(result.alternativeUsedM3Day, 2)} m³/hr</td>
          </tr>

          <tr className="bg-sky-50 font-semibold">
            <td className="border border-slate-300 px-2 py-1" colSpan={4}>
              C. KELUARAN AKHIR SISTEM (EXTERNAL OUTFLOW → STP, EVAPORASI &amp; RESAPAN)
            </td>
          </tr>
          <tr>
            <td className="border border-slate-300 px-2 py-1">1. Beban Inlet STP (Blackwater + Sisa Greywater Tidak Daur Ulang)</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.totalStpInletM3Day, 2)}</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.totalStpInletM3Day * 30, 1)}</td>
            <td className="border border-slate-300 px-2 py-1">
              Blackwater {formatNum(result.blackwaterToStpM3Day, 2)} + Sisa Grey {formatNum(result.uncollectedGreywaterToStpM3Day, 2)} m³/hr
            </td>
          </tr>
          <tr>
            <td className="border border-slate-300 px-2 py-1">2. Susut / Reject Pengolahan Greywater (Sludge &amp; Backwash WTP)</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.greywaterTreatmentLossM3Day, 2)}</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.greywaterTreatmentLossM3Day * 30, 1)}</td>
            <td className="border border-slate-300 px-2 py-1">Kehilangan proses olah daur ulang</td>
          </tr>
          <tr>
            <td className="border border-slate-300 px-2 py-1">3. Konsumsi Taman, Evaporasi Cooling Tower &amp; Cleaning</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.nonStpConsumptionM3Day, 2)}</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.nonStpConsumptionM3Day * 30, 1)}</td>
            <td className="border border-slate-300 px-2 py-1">Evapotranspirasi &amp; drainase non-STP</td>
          </tr>
          <tr>
            <td className="border border-slate-300 px-2 py-1">4. Surplus / Overflow Air Alternatif ke Resapan / Saluran</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.alternativeSurplusM3Day, 2)}</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.alternativeSurplusM3Day * 30, 1)}</td>
            <td className="border border-slate-300 px-2 py-1">Kelebihan air daur ulang &amp; hujan</td>
          </tr>
          <tr className="bg-emerald-50 font-bold">
            <td className="border border-slate-300 px-2 py-1">TOTAL OUTFLOW AKHIR (= TOTAL INFLOW EKSTERNAL)</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.finalOutflowM3Day, 2)}</td>
            <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(result.finalOutflowM3Day * 30, 1)}</td>
            <td className="border border-slate-300 px-2 py-1">
              Selisih Kesetimbangan = {formatNum(result.massBalanceDiffM3Day, 3)} m³/hr (SETIMBANG)
            </td>
          </tr>
        </tbody>
      </table>

      <div className="border-t border-slate-300 pt-2 text-[9.5px] text-slate-500 flex justify-between">
        <span>MEP-Calc SNI Engineering Suite — Kalkulator Neraca Air (Water Balance) &amp; BGH</span>
        <span>SNI 8153:2015 · Permen PUPR No. 21/2021</span>
      </div>
    </div>
  );
});
