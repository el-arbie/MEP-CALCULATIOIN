"use client";

import { BellRing, Camera, PhoneCall, Radio, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { LowCurrentResult } from "@/lib/sni/types";
import { formatInt, formatNum } from "@/lib/utils";
import { FormulaStepsAccordion } from "./FormulaStepsAccordion";
import { MetricBox } from "./MetricBox";

interface ModuleL14LowCurrentProps {
  result: LowCurrentResult;
  cadCeilingHeightM?: number;
  cadEnabled?: boolean;
}

export function ModuleL14LowCurrent({
  result,
  cadCeilingHeightM,
  cadEnabled,
}: ModuleL14LowCurrentProps) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200">
                <Radio className="h-4 w-4" />
              </div>
              <div>
                <CardTitle>Sistem Arus Lemah Gedung (LAL) — Fire Alarm, Tata Suara, PABX & CCTV</CardTitle>
                <CardDescription>
                  Perhitungan otomatis berdasarkan luas lantai {formatInt(result.totalAreaM2)} m² ({result.floorCount}{" "}
                  lantai, tinggi plafon {formatNum(cadCeilingHeightM ?? result.ceilingHeightM, 1)} m)
                </CardDescription>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {cadEnabled && (
                <Badge variant="success" className="font-mono text-[10px]">
                  Tersinkron CAD/BIM
                </Badge>
              )}
              <Badge variant="outline" className="font-mono text-[10px]">
                SNI 03-3985-2000 & PUIL 2020
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MetricBox
              label="Detektor Kebakaran (+20%)"
              value={`${formatInt(result.totalDetectorsWithSpare)}`}
              unit="Unit"
              subtext={`${result.smokeDetectors} Smoke + ${result.heatDetectors} Heat | MCFA ${result.mcfaZones} Zona`}
              highlight
            />
            <MetricBox
              label="Tata Suara & EVAC"
              value={`${formatInt(result.recommendedAmplifierW)}`}
              unit="Watt"
              subtext={`${result.ceilingSpeakers + result.boxSpeakers + result.hornSpeakers} Speaker | SPL ${result.splAt3mDb} dB`}
            />
            <MetricBox
              label="Telepon & PABX (Erlang-B)"
              value={`${result.recommendedTrunkLines} / ${formatInt(result.telephoneWithSpare)}`}
              unit="Line/Ext"
              subtext={`Trafik E = ${result.erlangTrafficE} Erlang | UPS 1 kVA`}
            />
            <MetricBox
              label="Kamera CCTV & NVR"
              value={`${formatInt(result.totalCamerasWithSpare)}`}
              unit="Cam"
              subtext={`${result.indoorCameras} Indoor + ${result.outdoorCameras} Site | ${result.nvr16ChUnits} NVR 16-Ch`}
            />
          </div>

          {/* Rincian 4 Sub-sistem Arus Lemah */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1.5 text-xs">
              <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                <BellRing className="h-3.5 w-3.5 text-rose-600" />
                <span>2. Penginderaan Kebakaran (Fire Alarm)</span>
              </div>
              <div className="text-[11px] text-slate-600 space-y-0.5 font-mono">
                <div>• Smoke Detector: {result.smokeDetectors} bh (Cakupan 92 m² × Fk {result.heightMultiplierPct}%)</div>
                <div>• Heat Detector (ROR/Fixed): {result.heatDetectors} bh (Cakupan 46 m² area servis)</div>
                <div>• Total dgn Cadangan 20%: {result.totalDetectorsWithSpare} detektor</div>
                <div>• Manual Call Point (TPM) & Alarm Bell: {result.manualCallPoints} set</div>
                <div>• MCFA {result.mcfaZones} Zona + Surge Arrester + UPS {result.fireAlarmUpsKva} kVA</div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1.5 text-xs">
              <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                <Radio className="h-3.5 w-3.5 text-sky-600" />
                <span>3. Tata Suara & Evakuasi Darurat (EVAC)</span>
              </div>
              <div className="text-[11px] text-slate-600 space-y-0.5 font-mono">
                <div>• Ceiling Speaker (3W): {result.ceilingSpeakers} bh | Box Speaker (6W): {result.boxSpeakers} bh</div>
                <div>• Horn Speaker Outdoor (15W): {result.hornSpeakers} bh</div>
                <div>• Total Beban + Margin 20%: {result.soundTotalWatt} W → Amp {result.recommendedAmplifierW} W</div>
                <div>• Verifikasi SPL (R=3m): {result.splAt3mDb} dB (Syarat ≥ 70 dB)</div>
                <div>• Kabel EVAC Tahan Api (FRC) + UPS {result.soundUpsKva} kVA</div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1.5 text-xs">
              <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                <PhoneCall className="h-3.5 w-3.5 text-emerald-600" />
                <span>4. Telepon, Data & PABX</span>
              </div>
              <div className="text-[11px] text-slate-600 space-y-0.5 font-mono">
                <div>• Extension Aktif: {result.telephoneExtensions} ext (+20% Spare = {result.telephoneWithSpare} ext)</div>
                <div>• Trafik Puncak Erlang-B: E = {result.erlangTrafficE} Erlang</div>
                <div>• Rekomendasi Sentral: {result.pabxSpec}</div>
                <div>• Koneksi Autodial MCFA (Kabel FRC 2×1.5 mm²) + MDF CAT.6</div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1.5 text-xs">
              <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                <Camera className="h-3.5 w-3.5 text-indigo-600" />
                <span>5. Pengawasan CCTV & Pentanahan Terpisah</span>
              </div>
              <div className="text-[11px] text-slate-600 space-y-0.5 font-mono">
                <div>• Dome Camera IP Indoor: {result.indoorCameras} unit | Fixed Outdoor: {result.outdoorCameras} unit</div>
                <div>• Total Kamera (+20% Spare): {result.totalCamerasWithSpare} Kamera IP (UTP CAT.6)</div>
                <div>• Perekam NVR 16-Channel (Storage 30 hari): {result.nvr16ChUnits} unit</div>
                <div>• Pentanahan Arus Lemah Terpisah (R ≤ 1 Ohm) & Surge Arrester</div>
              </div>
            </div>
          </div>

          <div className="rounded-md border border-indigo-200 bg-indigo-50/60 px-3 py-2 text-[11px] text-indigo-950 flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 text-indigo-700 shrink-0 mt-0.5" />
            <span>
              <strong>Dasar Referensi Hukum & Buku:</strong> SNI 03-3985-2000 (Bab 5 Tabel 3 Faktor Ketinggian, Bab 11 &amp; Ps. 12.2.8.3), SNI 04-0225 / PUIL 2020, UU No. 32/1999 &amp; PP 52/2000, NFPA 72 (National Fire Alarm Code), NEC/2011, Tabel Trafik Erlang-B, serta Perkap Metro Jaya No. 01/2005.
            </span>
          </div>

          <FormulaStepsAccordion
            title="Lihat Detail Rumus SNI & Langkah Perhitungan Arus Lemah (LAL)"
            sniRefs={["SNI 03-3985-2000", "NFPA 72", "Erlang-B", "PUIL 2020"]}
            steps={result.steps}
          />
        </CardContent>
      </Card>
    </div>
  );
}
