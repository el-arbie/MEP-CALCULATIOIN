"use client";

import { forwardRef } from "react";
import type { RttvAssessmentResult, RttvProjectConfig } from "@/lib/sni/rttv";
import { formatInt, formatNum } from "@/lib/utils";

interface RttvPrintableReportProps {
  config: RttvProjectConfig;
  result: RttvAssessmentResult;
}

export const RttvPrintableReport = forwardRef<HTMLDivElement, RttvPrintableReportProps>(
  function RttvPrintableReport({ config, result }, ref) {
    return (
      <div ref={ref} className="p-8 bg-white text-slate-900 font-sans text-xs">
        <div className="border-b-2 border-slate-900 pb-3 mb-4 flex justify-between items-start gap-4">
          <div>
            <h1 className="text-base font-bold tracking-tight text-slate-900 uppercase">
              LAPORAN PERHITUNGAN RTTV (ROOF THERMAL TRANSFER VALUE)
            </h1>
            <p className="text-[11px] text-slate-600">
              Mengacu pada SNI 6389:2011 / SNI 6389:2020 &amp; Permen PUPR No. 21 Tahun 2021 (Bangunan Gedung Hijau)
            </p>
          </div>
          <div className="text-right font-mono text-[10px] text-slate-600 shrink-0">
            <div>RTTV Selubung Atap</div>
            <div>Batas Maks: ≤ {result.maxLimitWm2} W/m²</div>
          </div>
        </div>

        {/* Ringkasan Proyek */}
        <table className="w-full border-collapse border border-slate-300 mb-4 text-[10.5px]">
          <tbody>
            <tr>
              <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold w-1/5">NAMA PROYEK</td>
              <td className="border border-slate-300 px-2.5 py-1.5 w-3/10">{config.projectName}</td>
              <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold w-1/5">TOTAL LUAS ATAP (ΣAo)</td>
              <td className="border border-slate-300 px-2.5 py-1.5 font-mono w-3/10">
                {formatNum(result.totalAoM2, 1)} m² (Ar: {formatNum(result.totalArM2, 1)} | As: {formatNum(result.totalAsM2, 1)} m²)
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold">LOKASI</td>
              <td className="border border-slate-300 px-2.5 py-1.5">{config.location}</td>
              <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold">SKYLIGHT RATIO (SR)</td>
              <td className="border border-slate-300 px-2.5 py-1.5 font-mono">
                {formatNum(result.overallSkylightRatioPct, 2)}% ({result.zones.length} Zona Atap)
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold">TOTAL KALOR ATAP</td>
              <td className="border border-slate-300 px-2.5 py-1.5 font-mono">
                {formatInt(result.totalHeatGainWatt)} W ({formatNum(result.totalHeatGainWatt / 1000, 2)} kW)
              </td>
              <td className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 font-semibold">RTTV TOTAL &amp; STATUS</td>
              <td className="border border-slate-300 px-2.5 py-1.5 font-mono font-bold">
                {formatNum(result.overallRttvWm2, 2)} W/m² — {result.sniStatus === "PASS" ? "MEMENUHI (≤ 35 W/m²)" : "MELEBIHI (> 35 W/m²)"}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Rumus SNI */}
        <div className="mb-4 rounded border border-slate-300 bg-slate-50 p-2.5 text-[10px] leading-relaxed">
          <div className="font-bold text-slate-900 mb-1">
            RUMUS PERHITUNGAN RTTV (SNI 6389:2011 / SNI 6389:2020):
          </div>
          <ul className="list-disc pl-4 space-y-0.5 text-slate-700 font-mono text-[9.5px]">
            <li>Qr (Konduksi Atap Masif) = Ar × α × Ur × TDEk [Watt]</li>
            <li>Qs_kond (Konduksi Skylight) = As × Us × ΔT [Watt] · Qs_rad (Radiasi Skylight) = As × SC × SF [Watt]</li>
            <li>RTTV Zona = (Qr + Qs_kond + Qs_rad) / Ao [W/m²] · Skylight Ratio (SR) = (As / Ao) × 100%</li>
          </ul>
        </div>

        {/* Tabel Rekapitulasi Zona Atap */}
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-800 mb-1.5">
          TABEL HASIL PERHITUNGAN RTTV MULTI-ZONA ATAP
        </h2>
        <table className="w-full border-collapse border border-slate-300 mb-4 text-[9px]">
          <thead>
            <tr className="bg-slate-900 text-white">
              <th className="border border-slate-300 px-1.5 py-1 text-center">NO</th>
              <th className="border border-slate-300 px-1.5 py-1 text-left">ZONA ATAP</th>
              <th className="border border-slate-300 px-1.5 py-1 text-right">Ao (m²)</th>
              <th className="border border-slate-300 px-1.5 py-1 text-right">As (m²)</th>
              <th className="border border-slate-300 px-1.5 py-1 text-right">Ar (m²)</th>
              <th className="border border-slate-300 px-1.5 py-1 text-right">SR (%)</th>
              <th className="border border-slate-300 px-1.5 py-1 text-right">α / Ur / TDEk</th>
              <th className="border border-slate-300 px-1.5 py-1 text-right">Qr (W)</th>
              <th className="border border-slate-300 px-1.5 py-1 text-right">Qs_kond (W)</th>
              <th className="border border-slate-300 px-1.5 py-1 text-right">Qs_rad (W)</th>
              <th className="border border-slate-300 px-1.5 py-1 text-right">RTTV (W/m²)</th>
              <th className="border border-slate-300 px-1.5 py-1 text-center">STATUS</th>
            </tr>
          </thead>
          <tbody>
            {result.zones.map((z, idx) => (
              <tr key={z.zone.id} className={idx % 2 === 1 ? "bg-slate-50" : "bg-white"}>
                <td className="border border-slate-300 px-1.5 py-1 text-center font-mono">{idx + 1}</td>
                <td className="border border-slate-300 px-1.5 py-1 font-semibold">{z.zone.zoneName}</td>
                <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">{formatNum(z.totalAoM2, 1)}</td>
                <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">{formatNum(z.skylightAsM2, 1)}</td>
                <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">{formatNum(z.opaqueArM2, 1)}</td>
                <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">{formatNum(z.skylightRatioPct, 1)}%</td>
                <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">
                  {z.zone.alpha} / {z.zone.roofUrWm2K} / {z.zone.tdEkK}
                </td>
                <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">{formatInt(z.qrWatt)}</td>
                <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">{formatInt(z.qsKondWatt)}</td>
                <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">{formatInt(z.qsRadWatt)}</td>
                <td className="border border-slate-300 px-1.5 py-1 text-right font-mono font-bold">{formatNum(z.rttvWm2, 2)}</td>
                <td className="border border-slate-300 px-1.5 py-1 text-center font-bold">{z.sniStatus}</td>
              </tr>
            ))}
            <tr className="bg-slate-100 font-bold">
              <td className="border border-slate-300 px-1.5 py-1 text-center">-</td>
              <td className="border border-slate-300 px-1.5 py-1">TOTAL TERTIMBANG BANGUNAN</td>
              <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">{formatNum(result.totalAoM2, 1)}</td>
              <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">{formatNum(result.totalAsM2, 1)}</td>
              <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">{formatNum(result.totalArM2, 1)}</td>
              <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">{formatNum(result.overallSkylightRatioPct, 1)}%</td>
              <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">-</td>
              <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">{formatInt(result.totalQrWatt)}</td>
              <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">{formatInt(result.totalQsKondWatt)}</td>
              <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">{formatInt(result.totalQsRadWatt)}</td>
              <td className="border border-slate-300 px-1.5 py-1 text-right font-mono">{formatNum(result.overallRttvWm2, 2)}</td>
              <td className="border border-slate-300 px-1.5 py-1 text-center">{result.sniStatus}</td>
            </tr>
          </tbody>
        </table>

        <div className="border-t border-slate-300 pt-2 text-[9.5px] text-slate-500 flex justify-between">
          <span>MEP-Calc SNI Engineering Suite — Kalkulator RTTV Atap</span>
          <span>SNI 6389:2011 / SNI 6389:2020 · Permen PUPR No. 21/2021</span>
        </div>
      </div>
    );
  }
);
