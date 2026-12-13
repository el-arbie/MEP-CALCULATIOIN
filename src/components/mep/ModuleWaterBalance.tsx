"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import {
  Award,
  CheckCircle2,
  CloudRain,
  Download,
  Droplets,
  Link2,
  Printer,
  Recycle,
  RotateCcw,
  Waves,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { BuildingTypologyId } from "@/lib/sni/types";
import {
  calculateWaterBalance,
  createDefaultWaterBalanceInput,
  exportWaterBalanceToCsv,
  mapTypologyToWaterPreset,
  WATER_BALANCE_PRESETS,
  WATER_BALANCE_STORAGE_KEY,
  type WaterBalanceBuildingPresetId,
  type WaterBalanceInput,
  type WaterBalanceResult,
} from "@/lib/sni/waterBalance";
import { formatInt, formatNum } from "@/lib/utils";
import { FormulaStepsAccordion } from "./FormulaStepsAccordion";
import { FreeNumberInput } from "./FreeNumberInput";
import { WaterBalancePrintableReport } from "./WaterBalancePrintableReport";

interface ModuleWaterBalanceProps {
  projectName?: string;
  projectLocation?: string;
  typology?: BuildingTypologyId;
  populationCount?: number;
  totalFloorAreaM2?: number;
  roofAreaM2?: number;
  dailyRainfallMmDay?: number;
}

function WaterFlowSankeySvg({ result }: { result: WaterBalanceResult }) {
  const maxRef = Math.max(1, result.totalDemandM3Day + result.alternativeSurplusM3Day);
  const strokeFor = (flow: number) =>
    flow <= 0.001 ? 1.5 : Math.min(18, Math.max(2.5, (flow / maxRef) * 20));

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox="0 0 940 350"
        className="w-full min-w-[760px] h-auto select-none"
        role="img"
        aria-label="Diagram Alir Neraca Air Bangunan Gedung"
      >
        <defs>
          <marker id="arrow-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#0284c7" />
          </marker>
          <marker id="arrow-emerald" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#059669" />
          </marker>
          <marker id="arrow-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#d97706" />
          </marker>
          <marker id="arrow-slate" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
          </marker>
        </defs>

        {/* Column Titles */}
        <text x="115" y="18" textAnchor="middle" className="fill-slate-500 text-[10px] font-bold uppercase">
          1. Sumber Pasokan Masuk
        </text>
        <text x="465" y="18" textAnchor="middle" className="fill-slate-500 text-[10px] font-bold uppercase">
          2. Distribusi Pemakaian Gedung
        </text>
        <text x="815" y="18" textAnchor="middle" className="fill-slate-500 text-[10px] font-bold uppercase">
          3. Pembuangan, Daur Ulang &amp; Resapan
        </text>

        {/* FLOW CURVES: Column 1 -> Column 2 */}
        {/* PDAM -> Non-Flushing */}
        <path
          d="M 220 75 C 295 75, 290 65, 360 65"
          fill="none"
          stroke="#0284c7"
          strokeOpacity={0.55}
          strokeWidth={strokeFor(result.primaryForNonFlushingM3Day)}
          markerEnd="url(#arrow-blue)"
        />
        {/* PDAM -> Flushing/Cooling/Cleaning if any */}
        {result.primarySupplyM3Day - result.primaryForNonFlushingM3Day > 0.05 && (
          <path
            d="M 220 92 C 295 92, 285 150, 360 150"
            fill="none"
            stroke="#0284c7"
            strokeOpacity={0.4}
            strokeWidth={strokeFor(result.primarySupplyM3Day - result.primaryForNonFlushingM3Day)}
            markerEnd="url(#arrow-blue)"
          />
        )}
        {/* Rainwater -> Non-potable / Hub */}
        {result.potentialRainwaterM3Day > 0 && (
          <path
            d="M 220 175 C 295 175, 290 155, 360 155"
            fill="none"
            stroke="#059669"
            strokeOpacity={0.6}
            strokeWidth={strokeFor(result.potentialRainwaterM3Day)}
            markerEnd="url(#arrow-emerald)"
          />
        )}
        {/* Greywater Recycle -> Flushing / Taman / CT */}
        {result.potentialGreywaterM3Day > 0 && (
          <>
            <path
              d="M 220 272 C 295 272, 290 165, 360 165"
              fill="none"
              stroke="#10b981"
              strokeOpacity={0.65}
              strokeWidth={strokeFor(result.altForFlushingM3Day)}
              markerEnd="url(#arrow-emerald)"
            />
            {result.altForGardenM3Day + result.altForCoolingM3Day > 0 && (
              <path
                d="M 220 282 C 295 282, 290 235, 360 235"
                fill="none"
                stroke="#10b981"
                strokeOpacity={0.55}
                strokeWidth={strokeFor(result.altForGardenM3Day + result.altForCoolingM3Day)}
                markerEnd="url(#arrow-emerald)"
              />
            )}
          </>
        )}

        {/* FLOW CURVES: Column 2 -> Column 3 */}
        {/* Non-Flushing -> WTP Greywater Loop */}
        {result.collectedRawGreywaterM3Day > 0 && (
          <path
            d="M 570 72 C 635 72, 645 175, 710 175"
            fill="none"
            stroke="#10b981"
            strokeOpacity={0.6}
            strokeWidth={strokeFor(result.collectedRawGreywaterM3Day)}
            markerEnd="url(#arrow-emerald)"
          />
        )}
        {/* Non-Flushing Sisa -> STP */}
        {result.uncollectedGreywaterToStpM3Day > 0 && (
          <path
            d="M 570 58 C 640 58, 640 65, 710 65"
            fill="none"
            stroke="#475569"
            strokeOpacity={0.5}
            strokeWidth={strokeFor(result.uncollectedGreywaterToStpM3Day)}
            markerEnd="url(#arrow-slate)"
          />
        )}
        {/* Flushing (Blackwater) -> STP */}
        <path
          d="M 570 155 C 645 155, 640 85, 710 85"
          fill="none"
          stroke="#475569"
          strokeOpacity={0.65}
          strokeWidth={strokeFor(result.blackwaterToStpM3Day)}
          markerEnd="url(#arrow-slate)"
        />
        {/* Taman / CT / Cleaning -> Evapotranspirasi & Drainase */}
        <path
          d="M 570 250 C 640 250, 645 275, 710 275"
          fill="none"
          stroke="#d97706"
          strokeOpacity={0.55}
          strokeWidth={strokeFor(result.nonStpConsumptionM3Day + result.alternativeSurplusM3Day)}
          markerEnd="url(#arrow-amber)"
        />

        {/* COLUMN 1 NODES */}
        {/* Node 1A: PDAM / Primer */}
        <rect x="15" y="38" width="205" height="72" rx="8" fill="#f0f9ff" stroke="#0284c7" strokeWidth="1.5" />
        <text x="27" y="57" className="fill-sky-900 text-[11px] font-bold">
          Pasokan Primer (PDAM/Sumur)
        </text>
        <text x="27" y="77" className="fill-sky-700 text-[15px] font-bold font-mono">
          {formatNum(result.primarySupplyM3Day, 2)} m³/hr
        </text>
        <text x="27" y="95" className="fill-slate-600 text-[9.5px]">
          Non-Flushing + sisa kebutuhan gedung
        </text>

        {/* Node 1B: Rainwater */}
        <rect x="15" y="138" width="205" height="72" rx="8" fill="#ecfdf5" stroke="#059669" strokeWidth="1.5" />
        <text x="27" y="157" className="fill-emerald-900 text-[11px] font-bold">
          Pemanenan Air Hujan (RWH)
        </text>
        <text x="27" y="177" className="fill-emerald-700 text-[15px] font-bold font-mono">
          {formatNum(result.potentialRainwaterM3Day, 2)} m³/hr
        </text>
        <text x="27" y="195" className="fill-slate-600 text-[9.5px]">
          Sumber alami atap bangunan
        </text>

        {/* Node 1C: Greywater Recycle */}
        <rect x="15" y="238" width="205" height="72" rx="8" fill="#ecfdf5" stroke="#10b981" strokeWidth="1.5" />
        <text x="27" y="257" className="fill-emerald-950 text-[11px] font-bold">
          Daur Ulang Greywater (WTP)
        </text>
        <text x="27" y="277" className="fill-emerald-700 text-[15px] font-bold font-mono">
          {formatNum(result.potentialGreywaterM3Day, 2)} m³/hr
        </text>
        <text x="27" y="295" className="fill-slate-600 text-[9.5px]">
          Pulih dari Non-Flushing (loop BGH)
        </text>

        {/* COLUMN 2 NODES */}
        {/* Node 2A: Non-Flushing */}
        <rect x="360" y="34" width="210" height="66" rx="8" fill="#ffffff" stroke="#0284c7" strokeWidth="1.5" />
        <text x="372" y="52" className="fill-slate-900 text-[11px] font-bold">
          Domestik Non-Flushing
        </text>
        <text x="372" y="71" className="fill-sky-800 text-[14px] font-bold font-mono">
          {formatNum(result.demandNonFlushingM3Day, 2)} m³/hr
        </text>
        <text x="372" y="88" className="fill-slate-500 text-[9px]">
          Wastafel, Shower, Wudu, Pantri
        </text>

        {/* Node 2B: Flushing */}
        <rect x="360" y="118" width="210" height="68" rx="8" fill="#ffffff" stroke="#0f172a" strokeWidth="1.5" />
        <text x="372" y="136" className="fill-slate-900 text-[11px] font-bold">
          Domestik Flushing Kloset
        </text>
        <text x="372" y="155" className="fill-slate-900 text-[14px] font-bold font-mono">
          {formatNum(result.demandFlushingM3Day, 2)} m³/hr
        </text>
        <text x="372" y="173" className="fill-emerald-700 text-[9px] font-semibold">
          Alt: {formatNum(result.altForFlushingM3Day, 2)} · PDAM: {formatNum(result.primaryForFlushingM3Day, 2)} m³/hr
        </text>

        {/* Node 2C: Taman, Cooling Tower & Cleaning */}
        <rect x="360" y="204" width="210" height="92" rx="8" fill="#ffffff" stroke="#d97706" strokeWidth="1.5" />
        <text x="372" y="222" className="fill-slate-900 text-[11px] font-bold">
          Non-Domestik (Taman, CT, Cleaning)
        </text>
        <text x="372" y="241" className="fill-amber-800 text-[14px] font-bold font-mono">
          {formatNum(result.totalNonDomesticM3Day, 2)} m³/hr
        </text>
        <text x="372" y="259" className="fill-slate-600 text-[9px]">
          Taman {formatNum(result.gardenM3Day, 2)} · CT {formatNum(result.coolingTowerM3Day, 2)} · Clean {formatNum(result.cleaningM3Day, 2)}
        </text>
        <text x="372" y="276" className="fill-emerald-700 text-[9px] font-semibold">
          Alt: {formatNum(result.altForGardenM3Day + result.altForCoolingM3Day, 2)} · PDAM: {formatNum(result.primaryForGardenM3Day + result.primaryForCoolingM3Day + result.primaryForCleaningM3Day, 2)} m³/hr
        </text>

        {/* COLUMN 3 NODES */}
        {/* Node 3A: STP */}
        <rect x="710" y="38" width="215" height="76" rx="8" fill="#f8fafc" stroke="#334155" strokeWidth="1.5" />
        <text x="722" y="57" className="fill-slate-900 text-[11px] font-bold">
          Beban Inlet STP / IPAL
        </text>
        <text x="722" y="77" className="fill-slate-900 text-[15px] font-bold font-mono">
          {formatNum(result.totalStpInletM3Day, 2)} m³/hr
        </text>
        <text x="722" y="96" className="fill-slate-600 text-[9px]">
          Black {formatNum(result.blackwaterToStpM3Day, 2)} + Sisa Grey {formatNum(result.uncollectedGreywaterToStpM3Day, 2)}
        </text>

        {/* Node 3B: WTP Greywater Recovery & Loss */}
        <rect x="710" y="138" width="215" height="76" rx="8" fill="#ecfdf5" stroke="#059669" strokeWidth="1.5" />
        <text x="722" y="157" className="fill-emerald-950 text-[11px] font-bold">
          Unit Daur Ulang Greywater
        </text>
        <text x="722" y="177" className="fill-emerald-700 text-[14px] font-bold font-mono">
          Olah: {formatNum(result.potentialGreywaterM3Day, 2)} m³/hr
        </text>
        <text x="722" y="196" className="fill-slate-600 text-[9px]">
          Susut/Reject WTP: {formatNum(result.greywaterTreatmentLossM3Day, 2)} m³/hr
        </text>

        {/* Node 3C: Evaporasi, Resapan & Surplus */}
        <rect x="710" y="238" width="215" height="76" rx="8" fill="#fffbeb" stroke="#d97706" strokeWidth="1.5" />
        <text x="722" y="257" className="fill-amber-950 text-[11px] font-bold">
          Evaporasi, Resapan &amp; Surplus
        </text>
        <text x="722" y="277" className="fill-amber-800 text-[14px] font-bold font-mono">
          {formatNum(result.nonStpConsumptionM3Day + result.alternativeSurplusM3Day, 2)} m³/hr
        </text>
        <text x="722" y="296" className="fill-slate-600 text-[9px]">
          Pakai {formatNum(result.nonStpConsumptionM3Day, 2)} · Surplus Alt {formatNum(result.alternativeSurplusM3Day, 2)}
        </text>
      </svg>
    </div>
  );
}

export function ModuleWaterBalance({
  projectName,
  projectLocation,
  typology,
  populationCount,
  totalFloorAreaM2,
  roofAreaM2,
  dailyRainfallMmDay,
}: ModuleWaterBalanceProps) {
  const [input, setInput] = useState<WaterBalanceInput>(() =>
    createDefaultWaterBalanceInput({
      projectName,
      location: projectLocation,
      typology,
      populationCount,
      totalFloorAreaM2,
      roofAreaM2,
      dailyRainfallMmDay,
    })
  );
  const [hydrated, setHydrated] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const printRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Neraca-Air-BGH_${input.projectName}`,
  });

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(WATER_BALANCE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as WaterBalanceInput;
        if (parsed && typeof parsed.capacityCount === "number") {
          setInput(parsed);
        }
      }
    } catch {
      // Abaikan localStorage error
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(WATER_BALANCE_STORAGE_KEY, JSON.stringify(input));
    } catch {
      // Ignore quota exceeded
    }
  }, [input, hydrated]);

  const result = useMemo(() => calculateWaterBalance(input), [input]);
  const activePreset =
    WATER_BALANCE_PRESETS.find((p) => p.id === input.buildingPresetId) ??
    WATER_BALANCE_PRESETS[0];

  const update = (patch: Partial<WaterBalanceInput>) => {
    setInput((prev) => ({
      ...prev,
      ...patch,
      updatedAtIso: new Date().toISOString(),
    }));
  };

  const handleSelectBuildingPreset = (nextId: WaterBalanceBuildingPresetId) => {
    const found = WATER_BALANCE_PRESETS.find((p) => p.id === nextId);
    if (!found) return;
    update({
      buildingPresetId: nextId,
      unitDemandLPerUnitDay:
        nextId === "custom" ? input.unitDemandLPerUnitDay : found.unitDemandLPerUnitDay,
    });
  };

  const handleSyncFromProject = () => {
    const nextPresetId = mapTypologyToWaterPreset(typology);
    const preset =
      WATER_BALANCE_PRESETS.find((p) => p.id === nextPresetId) ?? WATER_BALANCE_PRESETS[0];
    const nextCap =
      nextPresetId === "retail"
        ? Math.max(50, totalFloorAreaM2 ?? input.capacityCount)
        : Math.max(1, populationCount ?? input.capacityCount);

    update({
      projectName: projectName ?? input.projectName,
      location: projectLocation ?? input.location,
      buildingPresetId: nextPresetId,
      unitDemandLPerUnitDay: preset.unitDemandLPerUnitDay,
      capacityCount: nextCap,
      roofAreaM2: roofAreaM2 && roofAreaM2 > 0 ? roofAreaM2 : input.roofAreaM2,
      dailyRainfallMmDay:
        dailyRainfallMmDay && dailyRainfallMmDay > 0
          ? Number(dailyRainfallMmDay.toFixed(1))
          : input.dailyRainfallMmDay,
    });
    setNotice(
      "Kapasitas proyek, fungsi gedung, luas atap (L-01), dan rata-rata hujan harian berhasil disinkronkan ke Neraca Air."
    );
  };

  const handleReset = () => {
    setInput(
      createDefaultWaterBalanceInput({
        projectName,
        location: projectLocation,
        typology,
        populationCount,
        totalFloorAreaM2,
        roofAreaM2,
        dailyRainfallMmDay,
      })
    );
    setNotice("Input Neraca Air dikembalikan ke standar SNI 8153:2015.");
  };

  return (
    <div className="space-y-4">
      {/* Header & Aksi */}
      <Card className="border-slate-200 bg-gradient-to-br from-white via-cyan-50/40 to-slate-50 shadow-sm">
        <CardHeader className="border-b border-slate-200/80 pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-sky-700 text-white shadow-xs">
                  <Droplets className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base sm:text-lg text-slate-900">
                      Kalkulator Neraca Air (Water Balance) &amp; Konservasi Air BGH
                    </CardTitle>
                    <Badge className="bg-sky-700 text-white font-mono text-[10px]">
                      SNI 8153:2015
                    </Badge>
                    <Badge variant="outline" className="bg-white font-mono text-[10px] border-emerald-300 text-emerald-800">
                      Permen PUPR 21/2021 (BGH)
                    </Badge>
                  </div>
                  <CardDescription className="text-xs mt-0.5">
                    Simulasi keseimbangan kebutuhan air domestik/utilitas, daur ulang greywater, pemanenan air hujan (RWH), pasokan primer PDAM, serta beban inlet STP.
                  </CardDescription>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleSyncFromProject}
                className="h-8 text-xs border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100"
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>Tarik Data L-01 / L-08</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => exportWaterBalanceToCsv(input, result)}
                className="h-8 text-xs bg-white border-slate-300 text-slate-800"
              >
                <Download className="h-3.5 w-3.5 text-sky-700" />
                <span>Export CSV</span>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => handlePrint()}
                className="h-8 text-xs bg-slate-900 hover:bg-slate-800 text-white"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print Laporan PDF</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={handleReset}
                title="Reset default"
                className="h-8 px-2 text-xs text-slate-500 hover:text-rose-600"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 space-y-3">
          {notice && (
            <div className="flex items-center justify-between gap-2 rounded border border-sky-300 bg-sky-50 px-3 py-2 text-xs text-sky-950">
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-[11px] font-semibold text-sky-700"
              >
                Tutup
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Nama Proyek
              </label>
              <Input
                className="h-8 text-xs bg-white"
                value={input.projectName}
                onChange={(e) => update({ projectName: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Lokasi Proyek
              </label>
              <Input
                className="h-8 text-xs bg-white"
                value={input.location}
                onChange={(e) => update({ location: e.target.value })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 4 Kartu Ringkasan Utama */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-slate-200 bg-white shadow-xs">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <span>Total Kebutuhan Air</span>
              <Droplets className="h-4 w-4 text-sky-600" />
            </div>
            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatNum(result.totalDemandM3Day, 2)}{" "}
              <span className="text-xs font-medium text-slate-500">m³/hr</span>
            </div>
            <p className="text-[11px] text-slate-500">
              {formatNum(result.totalDemandM3Day * 30, 1)} m³/bulan · Dom {formatNum(result.totalDomesticM3Day, 2)} + Non-Dom {formatNum(result.totalNonDomesticM3Day, 2)}
            </p>
          </CardContent>
        </Card>

        <Card className="border-sky-200 bg-sky-50/50 shadow-xs">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-sky-900">
              <span>Pasokan Primer (PDAM/Sumur)</span>
              <Waves className="h-4 w-4 text-sky-700" />
            </div>
            <div className="font-mono text-2xl font-bold text-sky-950 tabular-nums">
              {formatNum(result.primarySupplyM3Day, 2)}{" "}
              <span className="text-xs font-medium text-sky-700">m³/hr</span>
            </div>
            <p className="text-[11px] text-sky-800">
              Rekomendasi GWT Min: <strong>{result.recommendedGwtMinM3} m³</strong> · STP: <strong>{result.recommendedStpMinM3} m³</strong>
            </p>
          </CardContent>
        </Card>

        <Card className="border-emerald-200 bg-emerald-50/40 shadow-xs">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-emerald-900">
              <span>Kontribusi Air Alternatif</span>
              <Recycle className="h-4 w-4 text-emerald-700" />
            </div>
            <div className="font-mono text-2xl font-bold text-emerald-900 tabular-nums">
              {formatNum(result.alternativeUsedM3Day, 2)}{" "}
              <span className="text-xs font-medium text-emerald-700">m³/hr</span>
            </div>
            <p className="text-[11px] text-emerald-800">
              Greywater {formatNum(result.potentialGreywaterM3Day, 2)} + Hujan {formatNum(result.potentialRainwaterM3Day, 2)} m³/hr
            </p>
          </CardContent>
        </Card>

        <Card
          className={
            result.bghSavingsBadge === "MEMENUHI_BGH"
              ? "border-emerald-300 bg-emerald-50/70 shadow-xs"
              : result.bghSavingsBadge === "CUKUP"
              ? "border-amber-300 bg-amber-50/60 shadow-xs"
              : "border-slate-200 bg-white shadow-xs"
          }
        >
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              <span>Efisiensi Penghematan</span>
              <Award className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatNum(result.waterSavingsPct, 1)}
              <span className="text-sm font-medium text-slate-600">%</span>
            </div>
            <Badge
              className={`text-[10px] font-bold ${
                result.bghSavingsBadge === "MEMENUHI_BGH"
                  ? "bg-emerald-600 text-white"
                  : result.bghSavingsBadge === "CUKUP"
                  ? "bg-amber-600 text-white"
                  : "bg-slate-600 text-white"
              }`}
            >
              {result.bghSavingsLabel}
            </Badge>
          </CardContent>
        </Card>
      </div>

      {/* Form Input: Demand (Kiri) + Sumber Alternatif BGH (Kanan) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Card 1: Input Kebutuhan Air */}
        <Card className="lg:col-span-6 border-slate-200 bg-white shadow-sm">
          <CardHeader className="border-b border-slate-100 pb-3">
            <CardTitle className="text-sm flex items-center gap-2 text-slate-900">
              <Droplets className="h-4 w-4 text-sky-600" />
              1. Input Data Kebutuhan Air Gedung (SNI 8153:2015)
            </CardTitle>
            <CardDescription className="text-[11px]">
              Pilih tipologi bangunan, kapasitas penghuni/luas, rasio flushing, serta kebutuhan non-domestik.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 space-y-3.5 text-xs">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Fungsi Gedung (Preset Standar Pemakaian Air SNI 8153:2015)
              </label>
              <Select
                value={input.buildingPresetId}
                onValueChange={(v) =>
                  handleSelectBuildingPreset(v as WaterBalanceBuildingPresetId)
                }
              >
                <SelectTrigger className="h-9 bg-white text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WATER_BALANCE_PRESETS.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[10px] text-slate-500 mt-1">{activePreset.referenceNote}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Jumlah Penghuni / Kapasitas ({activePreset.capacityUnitLabel})
                </label>
                <FreeNumberInput
                  min={0}
                  max={1000000}
                  integer={activePreset.id !== "retail"}
                  className="h-8 text-right font-mono text-xs bg-white"
                  value={input.capacityCount}
                  onCommit={(v) => update({ capacityCount: v })}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Standar Pemakaian (Liter/{activePreset.capacityUnitLabel}/hr)
                </label>
                <FreeNumberInput
                  min={0}
                  max={5000}
                  className="h-8 text-right font-mono text-xs bg-white"
                  value={input.unitDemandLPerUnitDay}
                  onCommit={(v) =>
                    update({ unitDemandLPerUnitDay: v, buildingPresetId: "custom" })
                  }
                />
              </div>
            </div>

            {/* Rasio Domestik */}
            <div className="rounded-md border border-slate-200 bg-slate-50/80 p-2.5 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-800">
                <span>Rasio Pemakaian Domestik (Total Domestik: {formatNum(result.totalDomesticM3Day, 2)} m³/hr)</span>
                <span className="font-mono text-sky-700">{input.flushingPct + input.nonFlushingPct}%</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] text-slate-600 mb-1">
                    Flushing Kloset &amp; Urinal (%)
                  </label>
                  <FreeNumberInput
                    min={0}
                    max={100}
                    className="h-8 text-right font-mono text-xs bg-white"
                    value={input.flushingPct}
                    onCommit={(v) => {
                      const flush = Math.min(100, Math.max(0, v));
                      update({ flushingPct: flush, nonFlushingPct: Number((100 - flush).toFixed(1)) });
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-600 mb-1">
                    Non-Flushing (Wastafel, Shower, Wudu) (%)
                  </label>
                  <FreeNumberInput
                    min={0}
                    max={100}
                    className="h-8 text-right font-mono text-xs bg-white"
                    value={input.nonFlushingPct}
                    onCommit={(v) => {
                      const nonFlush = Math.min(100, Math.max(0, v));
                      update({ nonFlushingPct: nonFlush, flushingPct: Number((100 - nonFlush).toFixed(1)) });
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Utilitas / Non-Domestik */}
            <div className="space-y-2.5">
              <div className="rounded-md border border-slate-200 bg-white p-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[11px] text-slate-800">
                    Penyiraman Taman / Lanskap ({formatNum(result.gardenM3Day, 2)} m³/hr)
                  </span>
                  <button
                    type="button"
                    onClick={() => update({ gardenAutoMode: !input.gardenAutoMode })}
                    className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-200"
                  >
                    {input.gardenAutoMode ? "Mode: Auto Luas Taman" : "Mode: Input Manual m³"}
                  </button>
                </div>
                {input.gardenAutoMode ? (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-600 mb-1">Luas Taman (m²)</label>
                      <FreeNumberInput
                        min={0}
                        className="h-8 text-right font-mono text-xs bg-white"
                        value={input.gardenAreaM2}
                        onCommit={(v) => update({ gardenAreaM2: v })}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-600 mb-1">
                        Kebutuhan (2–5 L/m²/hr)
                      </label>
                      <FreeNumberInput
                        min={0}
                        max={20}
                        className="h-8 text-right font-mono text-xs bg-white"
                        value={input.gardenRateLPerM2Day}
                        onCommit={(v) => update({ gardenRateLPerM2Day: v })}
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[10px] text-slate-600 mb-1">
                      Debit Siram Taman (m³/hari)
                    </label>
                    <FreeNumberInput
                      min={0}
                      className="h-8 text-right font-mono text-xs bg-white"
                      value={input.gardenManualM3Day}
                      onCommit={(v) => update({ gardenManualM3Day: v })}
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-md border border-slate-200 bg-white p-2.5 space-y-1">
                  <label className="block text-[11px] font-semibold text-slate-800">
                    Make-up Water Cooling Tower (m³/hr)
                  </label>
                  <FreeNumberInput
                    min={0}
                    className="h-8 text-right font-mono text-xs bg-white"
                    value={input.coolingTowerM3Day}
                    onCommit={(v) => update({ coolingTowerM3Day: v })}
                  />
                </div>

                <div className="rounded-md border border-slate-200 bg-white p-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <label className="block text-[11px] font-semibold text-slate-800">
                      Cleaning &amp; Cadangan
                    </label>
                    <button
                      type="button"
                      onClick={() => update({ cleaningAutoMode: !input.cleaningAutoMode })}
                      className="text-[10px] font-semibold text-sky-700 hover:underline"
                    >
                      {input.cleaningAutoMode ? `${input.cleaningPctOfDomestic}% Dom` : "Manual m³"}
                    </button>
                  </div>
                  {input.cleaningAutoMode ? (
                    <div className="flex items-center gap-1.5">
                      <FreeNumberInput
                        min={0}
                        max={100}
                        className="h-8 text-right font-mono text-xs bg-white"
                        value={input.cleaningPctOfDomestic}
                        onCommit={(v) => update({ cleaningPctOfDomestic: v })}
                      />
                      <span className="text-[10px] font-mono text-slate-500 shrink-0">
                        % ({formatNum(result.cleaningM3Day, 2)} m³)
                      </span>
                    </div>
                  ) : (
                    <FreeNumberInput
                      min={0}
                      className="h-8 text-right font-mono text-xs bg-white"
                      value={input.cleaningManualM3Day}
                      onCommit={(v) => update({ cleaningManualM3Day: v })}
                    />
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Sumber Air Alternatif & Daur Ulang */}
        <Card className="lg:col-span-6 border-emerald-200 bg-white shadow-sm">
          <CardHeader className="border-b border-emerald-100 pb-3">
            <CardTitle className="text-sm flex items-center gap-2 text-slate-900">
              <Recycle className="h-4 w-4 text-emerald-600" />
              2. Sumber Air Alternatif &amp; Konservasi Air (BGH)
            </CardTitle>
            <CardDescription className="text-[11px]">
              Air alternatif diprioritaskan untuk Flushing, Siram Taman, dan Make-up Cooling Tower.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 space-y-3.5 text-xs">
            {/* Daur Ulang Greywater */}
            <div
              className={`rounded-lg border p-3 space-y-2.5 ${
                input.greywaterEnabled
                  ? "border-emerald-300 bg-emerald-50/40"
                  : "border-slate-200 bg-slate-50/60 opacity-80"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                    <Recycle className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Sistem Daur Ulang Greywater</span>
                  </div>
                  <p className="text-[10.5px] text-slate-600">
                    Air bekas wastafel, shower, wudu &amp; kondensat AC → Potensi:{" "}
                    <strong className="font-mono text-emerald-800">
                      {formatNum(result.potentialGreywaterM3Day, 2)} m³/hr
                    </strong>
                  </p>
                </div>
                <Switch
                  checked={input.greywaterEnabled}
                  onCheckedChange={(checked) => update({ greywaterEnabled: checked })}
                />
              </div>

              {input.greywaterEnabled && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[10px] font-medium text-slate-700 mb-1">
                      Greywater Terkumpul dari Non-Flushing (%)
                    </label>
                    <FreeNumberInput
                      min={0}
                      max={100}
                      className="h-8 text-right font-mono text-xs bg-white"
                      value={input.greywaterCollectionPct}
                      onCommit={(v) => update({ greywaterCollectionPct: Math.min(100, v) })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-slate-700 mb-1">
                      Efisiensi Pengolahan WTP/STP (%)
                    </label>
                    <FreeNumberInput
                      min={0}
                      max={100}
                      className="h-8 text-right font-mono text-xs bg-white"
                      value={input.greywaterTreatmentEffPct}
                      onCommit={(v) => update({ greywaterTreatmentEffPct: Math.min(100, v) })}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Rainwater Harvesting */}
            <div
              className={`rounded-lg border p-3 space-y-2.5 ${
                input.rainwaterEnabled
                  ? "border-sky-300 bg-sky-50/40"
                  : "border-slate-200 bg-slate-50/60 opacity-80"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                    <CloudRain className="h-3.5 w-3.5 text-sky-600" />
                    <span>Pemanenan Air Hujan (Rainwater Harvesting)</span>
                  </div>
                  <p className="text-[10.5px] text-slate-600">
                    Potensi panen atap rata-rata harian:{" "}
                    <strong className="font-mono text-sky-900">
                      {formatNum(result.potentialRainwaterM3Day, 2)} m³/hr
                    </strong>
                  </p>
                </div>
                <Switch
                  checked={input.rainwaterEnabled}
                  onCheckedChange={(checked) => update({ rainwaterEnabled: checked })}
                />
              </div>

              {input.rainwaterEnabled && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[10px] font-medium text-slate-700 mb-1">
                      Luas Tangkapan Atap (m²)
                    </label>
                    <FreeNumberInput
                      min={0}
                      max={200000}
                      className="h-8 text-right font-mono text-xs bg-white"
                      value={input.roofAreaM2}
                      onCommit={(v) => update({ roofAreaM2: v })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-slate-700 mb-1">
                      Hujan Rata-rata Harian (mm/hr)
                    </label>
                    <FreeNumberInput
                      min={0}
                      max={100}
                      className="h-8 text-right font-mono text-xs bg-white"
                      value={input.dailyRainfallMmDay}
                      onCommit={(v) => update({ dailyRainfallMmDay: v })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-slate-700 mb-1">
                      Koefisien Limpasan Atap (C)
                    </label>
                    <FreeNumberInput
                      min={0.1}
                      max={1.0}
                      className="h-8 text-right font-mono text-xs bg-white"
                      value={input.runoffCoeff}
                      onCommit={(v) => update({ runoffCoeff: Math.min(1, Math.max(0.1, v)) })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-slate-700 mb-1">
                      Efisiensi Pemanfaatan Tangki (%)
                    </label>
                    <FreeNumberInput
                      min={0}
                      max={100}
                      className="h-8 text-right font-mono text-xs bg-white"
                      value={input.tankEfficiencyPct}
                      onCommit={(v) => update({ tankEfficiencyPct: Math.min(100, v) })}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Ringkasan Alokasi Air Alternatif & Surplus */}
            <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-700">
                Target Non-Potable (Flush + Taman + CT):{" "}
                <strong className="font-mono">{formatNum(result.nonPotableTargetM3Day, 2)} m³/hr</strong>
              </span>
              <span className="font-mono text-emerald-800 font-semibold">
                Terpakai: {formatNum(result.alternativeUsedM3Day, 2)} · Surplus Resapan: {formatNum(result.alternativeSurplusM3Day, 2)} m³/hr
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Visualisasi Diagram Alir Neraca Air */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader className="border-b border-slate-100 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm sm:text-base text-slate-900">
                3. Diagram Alir Neraca Air Bangunan Gedung (Flow Diagram)
              </CardTitle>
              <CardDescription className="text-xs">
                Aliran pasokan masuk (PDAM, Rainwater, Daur Ulang Greywater) → Distribusi pemakaian → Pembuangan STP, Susut WTP &amp; Resapan.
              </CardDescription>
            </div>
            <Badge className="bg-emerald-600 text-white font-mono text-[10px]">
              <CheckCircle2 className="h-3 w-3 mr-1" />
              Setimbang (Selisih {formatNum(result.massBalanceDiffM3Day, 3)} m³/hr)
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-4">
          <WaterFlowSankeySvg result={result} />
        </CardContent>
      </Card>

      {/* Tabel Rekapitulasi Kesetimbangan Massa (Inflow = Outflow) + Rumus */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader className="border-b border-slate-100 pb-3">
          <CardTitle className="text-sm sm:text-base text-slate-900">
            4. Tabel Rekapitulasi Kesetimbangan Neraca Air (m³/hari &amp; m³/bulan) untuk DED / GWT / STP
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-slate-900 text-white text-[11px]">
                  <th className="px-3 py-2 text-left">Komponen Neraca Air</th>
                  <th className="px-3 py-2 text-right">Harian (m³/hari)</th>
                  <th className="px-3 py-2 text-right">Bulanan (m³/bln · ×30)</th>
                  <th className="px-3 py-2 text-left">Keterangan Teknis DED</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr className="bg-sky-50/70 font-semibold text-sky-950">
                  <td colSpan={4} className="px-3 py-1.5 text-[11px]">
                    A. SUMBER AIR MASUK EKSTERNAL &amp; LOOP DAUR ULANG
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2">Pasokan Air Bersih Primer (PDAM / Sumur Dalam)</td>
                  <td className="px-3 py-2 text-right font-mono">{formatNum(result.primarySupplyM3Day, 2)}</td>
                  <td className="px-3 py-2 text-right font-mono">{formatNum(result.primarySupplyM3Day * 30, 1)}</td>
                  <td className="px-3 py-2 text-slate-600">Basis ukuran Ground Water Tank (GWT Min: {result.recommendedGwtMinM3} m³)</td>
                </tr>
                <tr>
                  <td className="px-3 py-2">Pemanenan Air Hujan (Rainwater Harvesting)</td>
                  <td className="px-3 py-2 text-right font-mono">{formatNum(result.potentialRainwaterM3Day, 2)}</td>
                  <td className="px-3 py-2 text-right font-mono">{formatNum(result.potentialRainwaterM3Day * 30, 1)}</td>
                  <td className="px-3 py-2 text-slate-600">Tangki tampung air hujan BGH</td>
                </tr>
                <tr className="bg-slate-100 font-bold text-slate-900">
                  <td className="px-3 py-2">TOTAL INFLOW EKSTERNAL (PDAM + AIR HUJAN)</td>
                  <td className="px-3 py-2 text-right font-mono">{formatNum(result.externalInflowM3Day, 2)}</td>
                  <td className="px-3 py-2 text-right font-mono">{formatNum(result.externalInflowM3Day * 30, 1)}</td>
                  <td className="px-3 py-2">Total aliran masuk batas bangunan</td>
                </tr>
                <tr>
                  <td className="px-3 py-2">Sirkulasi Internal: Daur Ulang Greywater Terolah</td>
                  <td className="px-3 py-2 text-right font-mono text-emerald-700">
                    +{formatNum(result.potentialGreywaterM3Day, 2)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-emerald-700">
                    +{formatNum(result.potentialGreywaterM3Day * 30, 1)}
                  </td>
                  <td className="px-3 py-2 text-slate-600">Mengurangi beban air bersih primer &amp; outlet STP</td>
                </tr>

                <tr className="bg-sky-50/70 font-semibold text-sky-950">
                  <td colSpan={4} className="px-3 py-1.5 text-[11px]">
                    B. KELUARAN AKHIR SISTEM (OUTFLOW KE STP, EVAPORASI &amp; RESAPAN)
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2">Beban Inlet STP (Blackwater + Sisa Greywater)</td>
                  <td className="px-3 py-2 text-right font-mono">{formatNum(result.totalStpInletM3Day, 2)}</td>
                  <td className="px-3 py-2 text-right font-mono">{formatNum(result.totalStpInletM3Day * 30, 1)}</td>
                  <td className="px-3 py-2 text-slate-600">
                    Blackwater {formatNum(result.blackwaterToStpM3Day, 2)} + Sisa Greywater {formatNum(result.uncollectedGreywaterToStpM3Day, 2)} m³/hr (STP 1.5 hr: {result.recommendedStpMinM3} m³)
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2">Susut / Reject Pengolahan WTP Greywater</td>
                  <td className="px-3 py-2 text-right font-mono">{formatNum(result.greywaterTreatmentLossM3Day, 2)}</td>
                  <td className="px-3 py-2 text-right font-mono">{formatNum(result.greywaterTreatmentLossM3Day * 30, 1)}</td>
                  <td className="px-3 py-2 text-slate-600">Kehilangan lumpur &amp; backwash pengolahan</td>
                </tr>
                <tr>
                  <td className="px-3 py-2">Konsumsi Taman, Evaporasi Cooling Tower &amp; Cleaning</td>
                  <td className="px-3 py-2 text-right font-mono">{formatNum(result.nonStpConsumptionM3Day, 2)}</td>
                  <td className="px-3 py-2 text-right font-mono">{formatNum(result.nonStpConsumptionM3Day * 30, 1)}</td>
                  <td className="px-3 py-2 text-slate-600">Evapotranspirasi, drift loss CT &amp; drainase non-STP</td>
                </tr>
                <tr>
                  <td className="px-3 py-2">Surplus / Overflow Air Alternatif ke Resapan / Saluran</td>
                  <td className="px-3 py-2 text-right font-mono">{formatNum(result.alternativeSurplusM3Day, 2)}</td>
                  <td className="px-3 py-2 text-right font-mono">{formatNum(result.alternativeSurplusM3Day * 30, 1)}</td>
                  <td className="px-3 py-2 text-slate-600">Kelebihan air hujan / daur ulang setelah non-potable terpenuhi</td>
                </tr>
                <tr className="bg-emerald-50 font-bold text-emerald-950">
                  <td className="px-3 py-2">TOTAL OUTFLOW AKHIR (= TOTAL INFLOW EKSTERNAL)</td>
                  <td className="px-3 py-2 text-right font-mono">{formatNum(result.finalOutflowM3Day, 2)}</td>
                  <td className="px-3 py-2 text-right font-mono">{formatNum(result.finalOutflowM3Day * 30, 1)}</td>
                  <td className="px-3 py-2">Selisih Kesetimbangan = {formatNum(result.massBalanceDiffM3Day, 3)} m³/hr (SETIMBANG)</td>
                </tr>
              </tbody>
            </table>
          </div>

          <FormulaStepsAccordion
            sniRefs={["SNI 8153:2015", "Permen PUPR No. 21/2021"]}
            steps={result.steps}
          />
        </CardContent>
      </Card>

      {/* Hidden Printable Report */}
      <div className="hidden print:block">
        <WaterBalancePrintableReport ref={printRef} input={input} result={result} />
      </div>
    </div>
  );
}
