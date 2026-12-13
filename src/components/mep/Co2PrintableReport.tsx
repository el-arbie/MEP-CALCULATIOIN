"use client";

import { forwardRef } from "react";
import {
  CO2_HVAC_OPTIONS,
  type Co2AssessmentSummary,
  type Co2ProjectConfig,
} from "@/lib/sni/co2Ventilation";
import { formatInt, formatNum } from "@/lib/utils";

interface Co2PrintableReportProps {
  config: Co2ProjectConfig;
  summary: Co2AssessmentSummary;
}

export const Co2PrintableReport = forwardRef<HTMLDivElement, Co2PrintableReportProps>(
  function Co2PrintableReport({ config, summary }, ref) {
    return (
      <div ref={ref} className="p-8 bg-white text-slate-900 font-sans text-xs">
        <div className="border-b-2 border-slate-900 pb-3 mb-4 flex justify-between items-start gap-4">
          <div>
            <h1 className="text-base font-bold tracking-tight text-slate-900 uppercase">
              LAPORAN PERHITUNGAN KEBUTUHAN SENSOR CO₂ &amp; KONTROL VENTILASI (DCV)
            </h1>
            <p className="text-[11px] text-slate-600">
              Mengacu pada Permen PUPR No. 21 Tahun 2021 (Bangunan Gedung Hijau) · SNI 6390:2020 · ASHRAE Standard 62.1
            </p>
          </div>
          <div className="text-right font-mono text-[10px] text-slate-600 shrink-0">
            <div>L-18 · BGH CO₂ &amp; DCV</div>
            <div>Set Point Maks: 1.000 ppm</div>
          </div>
        </div>

        {/* Ringkasan Proyek & KPI */}
        <table className="w-full border-collapse border border-slate-300 mb-4 text-[10.5px]">
          <tbody>
            <tr>
              <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold w-1/5">NAMA PROYEK</td>
              <td className="border border-slate-300 px-2.5 py-1.5 w-3/10">{config.projectName}</td>
              <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold w-1/5">TOTAL LUAS DIEVALUASI</td>
              <td className="border border-slate-300 px-2.5 py-1.5 font-mono w-3/10">
                {formatInt(summary.totalAreaM2)} m² ({summary.evaluatedZonesCount} zona)
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold">LOKASI</td>
              <td className="border border-slate-300 px-2.5 py-1.5">{config.location}</td>
              <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold">ZONA WAJIB SENSOR CO₂</td>
              <td className="border border-slate-300 px-2.5 py-1.5 font-mono font-bold">
                {summary.mandatoryZonesCount} / {summary.evaluatedZonesCount} Zona Wajib BGH
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold">ESTIMASI FRESH AIR</td>
              <td className="border border-slate-300 px-2.5 py-1.5 font-mono">
                {formatInt(summary.totalEstimatedFreshAirCmh)} CMH ({formatInt(summary.totalOccupants)} org)
              </td>
              <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold">TOTAL KEBUTUHAN SENSOR</td>
              <td className="border border-slate-300 px-2.5 py-1.5 font-mono font-bold text-sky-800">
                {summary.totalRequiredSensors} Unit Sensor CO₂
              </td>
            </tr>
          </tbody>
        </table>

        {/* Kriteria & Rumus Regulasi */}
        <div className="mb-4 rounded border border-slate-300 bg-slate-50 p-2.5 text-[10px] leading-relaxed">
          <div className="font-bold text-slate-900 mb-1">
            DASAR PERHITUNGAN &amp; KRITERIA WAJIB (PERMEN PUPR NO. 21/2021 &amp; SNI 6390:2020):
          </div>
          <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
            <li>
              <strong>Kepadatan Penghuni</strong> = (Jumlah Penghuni / Luas Lantai) × 100 [org/100 m²];{" "}
              <strong>Rasio Area/Orang</strong> = Luas Lantai / Jumlah Penghuni [m²/org].
            </li>
            <li>
              <strong>Kriteria Wajib BGH:</strong> Status <strong>WAJIB</strong> bila Kepadatan &gt; 25 org/100 m² atau Rasio Area &lt; 4 m²/orang. Ruangan ≤ 25 org/100 m² berstatus Opsional / Tidak Wajib BGH.
            </li>
            <li>
              <strong>Jumlah Minimal Sensor:</strong> 0 unit bila Tidak Wajib; atau <code>ceil(Luas Lantai / Cakupan Efektif)</code> minimal 1 unit per ruangan tertutup wajib (cakupan standar 250–500 m²). Set point alarm &amp; aktuator DCV pada <strong>1.000 ppm</strong>.
            </li>
          </ul>
        </div>

        {/* Tabel Rekapitulasi Evaluasi */}
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-800 mb-1.5">
          TABEL REKAPITULASI KEBUTUHAN SENSOR CO₂ &amp; KONTROL VENTILASI PER ZONA
        </h2>
        <table className="w-full border-collapse border border-slate-300 mb-4 text-[9.5px]">
          <thead>
            <tr className="bg-slate-900 text-white">
              <th className="border border-slate-300 px-1.5 py-1 text-center">NO</th>
              <th className="border border-slate-300 px-1.5 py-1 text-left">NAMA ZONA / RUANGAN</th>
              <th className="border border-slate-300 px-1.5 py-1 text-right">LUAS (m²)</th>
              <th className="border border-slate-300 px-1.5 py-1 text-center">ORG</th>
              <th className="border border-slate-300 px-1.5 py-1 text-right">KEPADATAN</th>
              <th className="border border-slate-300 px-1.5 py-1 text-left">SISTEM HVAC</th>
              <th className="border border-slate-300 px-1.5 py-1 text-center">STATUS BGH</th>
              <th className="border border-slate-300 px-1.5 py-1 text-center">SENSOR</th>
              <th className="border border-slate-300 px-1.5 py-1 text-left">REKOMENDASI PEMASANGAN &amp; DCV</th>
            </tr>
          </thead>
          <tbody>
            {summary.evaluations.map((ev, idx) => (
              <tr key={ev.zone.id} className={idx % 2 === 1 ? "bg-slate-50" : "bg-white"}>
                <td className="border border-slate-300 px-1.5 py-1 text-center font-mono">{idx + 1}</td>
                <td className="border border-slate-300 px-1.5 py-1">
                  <div className="font-semibold text-slate-900">{ev.zone.roomName}</div>
                  <div className="text-[8.5px] text-slate-500">{ev.preset.label}</div>
                </td>
                <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">
                  {formatNum(ev.zone.areaM2, 1)}
                </td>
                <td className="border border-slate-300 px-1.5 py-1 text-center font-mono">
                  {formatInt(ev.zone.occupantsCount)}
                </td>
                <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">
                  <div>{formatNum(ev.densityPer100M2, 1)} org/100m²</div>
                  <div className="text-[8.5px] text-slate-500">
                    {Number.isFinite(ev.areaPerPersonM2) ? `${formatNum(ev.areaPerPersonM2, 2)} m²/org` : "-"}
                  </div>
                </td>
                <td className="border border-slate-300 px-1.5 py-1">
                  {CO2_HVAC_OPTIONS.find((o) => o.value === ev.zone.hvacSystemType)?.shortLabel ?? "-"}
                </td>
                <td className="border border-slate-300 px-1.5 py-1 text-center font-bold">
                  {ev.statusLabel}
                </td>
                <td className="border border-slate-300 px-1.5 py-1 text-center font-mono font-bold">
                  {ev.requiredSensorUnits} unit
                </td>
                <td className="border border-slate-300 px-1.5 py-1 text-[8.5px] leading-snug">
                  <div>{ev.installationRecommendation}</div>
                  <div className="text-slate-600 mt-0.5">{ev.dcvControlRecommendation}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="border-t border-slate-300 pt-2 text-[9.5px] text-slate-500 flex justify-between">
          <span>MEP-Calc SNI Engineering Suite — L-18 Sensor CO₂ &amp; Kontrol Ventilasi (DCV)</span>
          <span>Permen PUPR No. 21/2021 · SNI 6390:2020 · ASHRAE 62.1</span>
        </div>
      </div>
    );
  }
);
