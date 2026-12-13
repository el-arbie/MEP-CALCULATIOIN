"use client";

import { forwardRef } from "react";
import type {
  BghAssessmentResult,
  BghBaselineComparisonResult,
  BghState,
} from "@/lib/sni/bgh";
import { PATENTED_MEP_CONSULTANT } from "@/lib/sni/defaults";
import { formatInt } from "@/lib/utils";

interface BghPrintableReportProps {
  state: BghState;
  assessment: BghAssessmentResult;
  rksNarrative: string;
  baselineComparison?: BghBaselineComparisonResult;
}

export const BghPrintableReport = forwardRef<HTMLDivElement, BghPrintableReportProps>(
  function BghPrintableReport({ state, assessment, rksNarrative, baselineComparison }, ref) {
    const { project } = state;

    return (
      <div ref={ref} className="p-8 bg-white text-slate-900 font-sans text-xs">
        <div className="border-b-2 border-emerald-800 pb-3 mb-4 flex justify-between items-start">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-emerald-950">
              LAPORAN PENILAIAN &amp; PERENCANAAN BANGUNAN GEDUNG HIJAU (BGH) — BIDANG MEP
            </h1>
            <p className="text-[11px] text-slate-600">
              Berdasarkan Permen PUPR No. 21 Tahun 2021 &amp; Standar Nasional Indonesia (SNI) Terkait
            </p>
          </div>
          <div className="text-right font-mono text-[10px] text-slate-600">
            <div>Tanggal Audit: {new Date().toLocaleDateString("id-ID")}</div>
            <div>Konsultan: {PATENTED_MEP_CONSULTANT}</div>
          </div>
        </div>

        {/* Ringkasan Proyek & Skor */}
        <table className="w-full border-collapse border border-slate-300 mb-4 text-[11px]">
          <tbody>
            <tr>
              <td className="border border-slate-300 bg-emerald-50 px-2.5 py-1.5 font-semibold w-1/5">NAMA PROYEK</td>
              <td className="border border-slate-300 px-2.5 py-1.5 w-3/10 font-semibold">{project.projectName}</td>
              <td className="border border-slate-300 bg-emerald-50 px-2.5 py-1.5 font-semibold w-1/5">KEPATUHAN WAJIB</td>
              <td className="border border-slate-300 px-2.5 py-1.5 w-3/10 font-mono font-bold text-emerald-800">
                {assessment.mandatoryPassed}/{assessment.mandatoryTotal} ({assessment.mandatoryCompliancePct}%)
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 bg-emerald-50 px-2.5 py-1.5 font-semibold">LOKASI</td>
              <td className="border border-slate-300 px-2.5 py-1.5">{project.location}</td>
              <td className="border border-slate-300 bg-emerald-50 px-2.5 py-1.5 font-semibold">POIN BONUS BGH</td>
              <td className="border border-slate-300 px-2.5 py-1.5 font-mono font-bold">
                {assessment.totalBonusPoints} / {assessment.maxBonusPoints} Poin
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 bg-emerald-50 px-2.5 py-1.5 font-semibold">LUAS / LANTAI / DAYA</td>
              <td className="border border-slate-300 px-2.5 py-1.5 font-mono">
                {formatInt(project.totalFloorAreaM2)} m² · {project.floorCount} Lt · {formatInt(project.mainElectricalKva)} kVA
              </td>
              <td className="border border-slate-300 bg-emerald-50 px-2.5 py-1.5 font-semibold">STATUS KELAYAKAN</td>
              <td className="border border-slate-300 px-2.5 py-1.5 font-bold">
                {assessment.eligibilityLabel}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Tabel Rekap 5 Kategori */}
        <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-900 mb-1.5">
          Rekapitulasi Penilaian per Kategori BGH MEP
        </h2>
        <table className="w-full border-collapse border border-slate-300 mb-4 text-[10px]">
          <thead>
            <tr className="bg-emerald-900 text-white">
              <th className="border border-emerald-800 px-2 py-1 text-left">Kategori</th>
              <th className="border border-emerald-800 px-2 py-1 text-center">Memenuhi</th>
              <th className="border border-emerald-800 px-2 py-1 text-center">Tidak Memenuhi</th>
              <th className="border border-emerald-800 px-2 py-1 text-center">Belum Diisi</th>
              <th className="border border-emerald-800 px-2 py-1 text-right">% Wajib</th>
              <th className="border border-emerald-800 px-2 py-1 text-right">Bonus Poin</th>
            </tr>
          </thead>
          <tbody>
            {assessment.categories.map((cat) => (
              <tr key={cat.id}>
                <td className="border border-slate-300 px-2 py-1 font-medium">{cat.title}</td>
                <td className="border border-slate-300 px-2 py-1 text-center font-mono">{cat.memenuhiCount}</td>
                <td className="border border-slate-300 px-2 py-1 text-center font-mono">{cat.tidakMemenuhiCount}</td>
                <td className="border border-slate-300 px-2 py-1 text-center font-mono">{cat.belumDiisiCount}</td>
                <td className="border border-slate-300 px-2 py-1 text-right font-mono font-bold">{cat.compliancePct}%</td>
                <td className="border border-slate-300 px-2 py-1 text-right font-mono">
                  {cat.bonusPointsEarned}/{cat.maxBonusPoints}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {baselineComparison && (
          <>
            <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-900 mb-1.5">
              Perbandingan Baseline SNI / Konvensional vs Hasil Desain BGH ({baselineComparison.summary.overallVerdictLabel})
            </h2>
            <table className="w-full border-collapse border border-slate-300 mb-4 text-[9.5px]">
              <thead>
                <tr className="bg-slate-800 text-white">
                  <th className="border border-slate-700 px-1.5 py-1 text-left">Parameter MEP</th>
                  <th className="border border-slate-700 px-1.5 py-1 text-left">Acuan</th>
                  <th className="border border-slate-700 px-1.5 py-1 text-left">Baseline SNI / Konvensional</th>
                  <th className="border border-slate-700 px-1.5 py-1 text-left">Desain BGH</th>
                  <th className="border border-slate-700 px-1.5 py-1 text-left">Selisih / Penghematan</th>
                  <th className="border border-slate-700 px-1.5 py-1 text-center">Evaluasi</th>
                </tr>
              </thead>
              <tbody>
                {baselineComparison.rows.map((row) => (
                  <tr key={row.id}>
                    <td className="border border-slate-300 px-1.5 py-1 font-semibold">{row.parameter}</td>
                    <td className="border border-slate-300 px-1.5 py-1 text-slate-600">{row.standardRef}</td>
                    <td className="border border-slate-300 px-1.5 py-1 font-mono">{row.baselineLabel}</td>
                    <td className="border border-slate-300 px-1.5 py-1 font-mono font-semibold text-emerald-900">{row.bghLabel}</td>
                    <td className="border border-slate-300 px-1.5 py-1">{row.deltaLabel}</td>
                    <td className="border border-slate-300 px-1.5 py-1 text-center font-bold">
                      {row.status === "LEBIH_HEMAT"
                        ? "LEBIH HEMAT"
                        : row.status === "SESUAI_BASELINE"
                        ? "SESUAI"
                        : row.status === "BOROS"
                        ? "OPTIMASI"
                        : "BELUM ISI"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {/* Tabel Detail 31 Item */}
        <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-900 mb-1.5">
          Rincian 31 Parameter Checklist BGH Bidang MEP
        </h2>
        <table className="w-full border-collapse border border-slate-300 mb-4 text-[9.5px]">
          <thead>
            <tr className="bg-slate-800 text-white">
              <th className="border border-slate-700 px-1.5 py-1 text-center">No</th>
              <th className="border border-slate-700 px-1.5 py-1 text-left">ID / Sub-Kategori</th>
              <th className="border border-slate-700 px-1.5 py-1 text-left">Kriteria Teknis &amp; Acuan</th>
              <th className="border border-slate-700 px-1.5 py-1 text-left">Nilai / Data</th>
              <th className="border border-slate-700 px-1.5 py-1 text-center">Status</th>
            </tr>
          </thead>
          <tbody>
            {assessment.evaluations.map((ev) => (
              <tr key={ev.def.id}>
                <td className="border border-slate-300 px-1.5 py-1 text-center font-mono">{ev.def.number}</td>
                <td className="border border-slate-300 px-1.5 py-1">
                  <div className="font-mono font-bold">{ev.def.id}</div>
                  <div>{ev.def.subCategory}</div>
                </td>
                <td className="border border-slate-300 px-1.5 py-1">
                  <div className="font-semibold">{ev.def.title}</div>
                  <div className="text-[8.5px] text-slate-600">{ev.def.sniReference}</div>
                </td>
                <td className="border border-slate-300 px-1.5 py-1 font-mono">
                  <div>{ev.measuredSummary}</div>
                  <div className="text-[8.5px] text-slate-600 font-sans">{ev.statusReason}</div>
                </td>
                <td className="border border-slate-300 px-1.5 py-1 text-center font-bold">
                  {ev.status === "MEMENUHI"
                    ? "MEMENUHI"
                    : ev.status === "TIDAK_MEMENUHI"
                    ? "TIDAK MEMENUHI"
                    : "BELUM DIISI"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Narasi RKS Otomatis */}
        <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-900 mb-1.5">
          Narasi Spesifikasi Teknis (RKS) &amp; Catatan DED BGH MEP
        </h2>
        <pre className="whitespace-pre-wrap rounded border border-slate-300 bg-slate-50 p-3 font-sans text-[9.5px] leading-relaxed">
          {rksNarrative}
        </pre>
      </div>
    );
  }
);
