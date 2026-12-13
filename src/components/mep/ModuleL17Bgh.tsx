"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import {
  AlertTriangle,
  ArrowDownRight,
  Award,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Droplets,
  FileSpreadsheet,
  FileText,
  Info,
  Leaf,
  Link2,
  Printer,
  RotateCcw,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Wind,
  Zap,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
import {
  AC_EFFICIENCY_STANDARDS,
  applyBghAutoSync,
  BGH_CATEGORY_META,
  BGH_STORAGE_KEY,
  buildBghBaselineComparison,
  createDefaultBghState,
  evaluateBghAssessment,
  exportBghToCsv,
  exportBghToExcel,
  generateBghRksNarrative,
  REFRIGERANT_OPTIONS,
  WATER_RECYCLE_FUNCTION_OPTIONS,
  type AcSystemKind,
  type BghBaselineRowStatus,
  type BghCategoryId,
  type BghChecklistInputs,
  type BghInputMode,
  type BghItemEvaluation,
  type BghItemStatus,
  type BghMepSyncSnapshot,
  type BghProjectInfo,
  type BghState,
  type RefrigerantKind,
} from "@/lib/sni/bgh";
import {
  CO2_STORAGE_KEY,
  evaluateCo2Ventilation,
  type Co2ProjectConfig,
} from "@/lib/sni/co2Ventilation";
import {
  calculateRttv,
  RTTV_STORAGE_KEY,
  type RttvProjectConfig,
} from "@/lib/sni/rttv";
import {
  calculateWaterBalance,
  WATER_BALANCE_STORAGE_KEY,
  type WaterBalanceInput,
} from "@/lib/sni/waterBalance";
import { formatInt, formatNum } from "@/lib/utils";
import { BghPrintableReport } from "./BghPrintableReport";
import { FreeNumberInput } from "./FreeNumberInput";

export type { BghMepSyncSnapshot } from "@/lib/sni/bgh";

interface ModuleL17BghProps {
  syncSnapshot?: BghMepSyncSnapshot;
}

function StatusBadgePill({ status }: { status: BghItemStatus }) {
  if (status === "MEMENUHI") {
    return (
      <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white text-[10px] font-semibold px-2 py-0.5">
        MEMENUHI
      </Badge>
    );
  }
  if (status === "TIDAK_MEMENUHI") {
    return (
      <Badge className="bg-rose-600 hover:bg-rose-600 text-white text-[10px] font-semibold px-2 py-0.5">
        TIDAK MEMENUHI
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="bg-slate-100 text-slate-600 border-slate-300 text-[10px] font-semibold px-2 py-0.5"
    >
      BELUM DIISI
    </Badge>
  );
}

function SyncableNumberInput({
  isLocked,
  value,
  min,
  max,
  integer,
  className,
  onCommit,
}: {
  isLocked: boolean;
  value: number;
  min?: number;
  max?: number;
  integer?: boolean;
  className?: string;
  onCommit: (next: number) => void;
}) {
  if (isLocked) {
    return (
      <Input
        readOnly
        disabled
        value={value}
        className={`h-8 text-right font-mono text-xs bg-slate-50 text-slate-600 ${className ?? ""}`}
      />
    );
  }
  return (
    <FreeNumberInput
      min={min}
      max={max}
      integer={integer}
      className={`h-8 text-right font-mono text-xs bg-white ${className ?? ""}`}
      value={value}
      onCommit={onCommit}
    />
  );
}

function AutoSyncBanner({
  sourceLabel,
  detail,
  onSwitchManual,
}: {
  sourceLabel: string;
  detail?: string;
  onSwitchManual: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-sky-200 bg-sky-50/80 px-2.5 py-1 text-[10px] text-sky-900">
      <span className="inline-flex items-center gap-1.5">
        <Link2 className="h-3 w-3 text-sky-600 shrink-0" />
        <span>
          <strong>Auto · {sourceLabel}</strong>
          {detail ? ` — ${detail}` : ""}
        </span>
      </span>
      <button
        type="button"
        onClick={onSwitchManual}
        className="font-semibold text-amber-700 hover:text-amber-900 underline-offset-2 hover:underline"
      >
        Ubah ke Manual
      </button>
    </div>
  );
}

function TriStateChecklistControl({
  value,
  label,
  disabled = false,
  onChange,
}: {
  value: boolean | undefined;
  label: string;
  disabled?: boolean;
  onChange: (next: boolean | undefined) => void;
}) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 ${
        disabled
          ? "border-sky-200 bg-sky-50/40 text-slate-700"
          : "border-slate-200 bg-slate-50/80"
      }`}
    >
      <label
        className={`flex items-center gap-2 select-none text-xs font-medium text-slate-800 ${
          disabled ? "cursor-default" : "cursor-pointer"
        }`}
      >
        <input
          type="checkbox"
          disabled={disabled}
          checked={value === true}
          onChange={(e) => onChange(e.target.checked ? true : undefined)}
          className="h-4 w-4 rounded border-slate-300 accent-emerald-600 cursor-pointer disabled:cursor-not-allowed"
        />
        <span>{label}</span>
      </label>
      <div className="flex items-center gap-1 text-[10px]">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(true)}
          className={`rounded px-2 py-0.5 font-semibold border transition-colors disabled:opacity-75 disabled:cursor-not-allowed ${
            value === true
              ? "bg-emerald-600 text-white border-emerald-600"
              : "bg-white text-slate-600 border-slate-300 hover:bg-emerald-50"
          }`}
        >
          Ya
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(false)}
          className={`rounded px-2 py-0.5 font-semibold border transition-colors disabled:opacity-75 disabled:cursor-not-allowed ${
            value === false
              ? "bg-rose-600 text-white border-rose-600"
              : "bg-white text-slate-600 border-slate-300 hover:bg-rose-50"
          }`}
        >
          Tidak
        </button>
        {value !== undefined && !disabled && (
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className="rounded px-1.5 py-0.5 text-slate-500 hover:bg-slate-200"
            title="Reset ke Belum Diisi"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        )}
      </div>
    </div>
  );
}

export function ModuleL17Bgh({ syncSnapshot }: ModuleL17BghProps) {
  const [state, setState] = useState<BghState>(() =>
    createDefaultBghState(
      syncSnapshot
        ? {
            projectName: syncSnapshot.projectName,
            location: syncSnapshot.location,
            totalFloorAreaM2: syncSnapshot.totalFloorAreaM2,
            mainElectricalKva: Math.round(syncSnapshot.mainElectricalKva),
            floorCount: syncSnapshot.floorCount,
          }
        : undefined
    )
  );
  const [hydrated, setHydrated] = useState(false);
  const [activeCategory, setActiveCategory] = useState<BghCategoryId>("A");
  const [chartType, setChartType] = useState<"BAR" | "RADAR">("BAR");
  const [showRksPanel, setShowRksPanel] = useState(false);
  const [copiedRks, setCopiedRks] = useState(false);
  const [openTooltipId, setOpenTooltipId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [localExtraMetrics, setLocalExtraMetrics] = useState<
    Pick<
      BghMepSyncSnapshot,
      | "waterDemandM3Day"
      | "waterPrimaryM3Day"
      | "waterSavingsPct"
      | "waterRainHarvestActive"
      | "waterGreyWaterActive"
      | "waterRecycleFunctions"
      | "co2MandatoryZonesCount"
      | "co2RequiredSensorsCount"
      | "rttvWm2"
    >
  >({});

  const inputMode: BghInputMode = state.inputMode ?? "AUTO";
  const isAutoSynced = inputMode === "AUTO" && Boolean(syncSnapshot);

  const printRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Audit-BGH-MEP_${
      isAutoSynced && syncSnapshot ? syncSnapshot.projectName : state.project.projectName
    }`,
  });

  // Muat dari localStorage saat pertama kali dibuka
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(BGH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as BghState;
        if (parsed && parsed.project && parsed.items) {
          setState({
            ...parsed,
            inputMode: parsed.inputMode ?? "AUTO",
          });
        }
      }
    } catch {
      // Abaikan localStorage korup
    }

    // Muat ringkasan Neraca Air, CO2 & RTTV dari modul kalkulator jika tersimpan
    const extra: Pick<
      BghMepSyncSnapshot,
      | "waterDemandM3Day"
      | "waterPrimaryM3Day"
      | "waterSavingsPct"
      | "waterRainHarvestActive"
      | "waterGreyWaterActive"
      | "waterRecycleFunctions"
      | "co2MandatoryZonesCount"
      | "co2RequiredSensorsCount"
      | "rttvWm2"
    > = {};
    try {
      const wbRaw = window.localStorage.getItem(WATER_BALANCE_STORAGE_KEY);
      if (wbRaw) {
        const wbParsed = JSON.parse(wbRaw) as WaterBalanceInput;
        if (wbParsed && typeof wbParsed.capacityCount === "number") {
          const wbRes = calculateWaterBalance(wbParsed);
          const funcs: string[] = [];
          if (wbRes.demandFlushingM3Day > 0) funcs.push("flushing_toilet");
          if (wbRes.gardenM3Day > 0) funcs.push("irigasi_lanskap");
          if (wbRes.coolingTowerM3Day > 0) funcs.push("cooling_tower");
          if (wbRes.cleaningM3Day > 0) funcs.push("cuci_kendaraan_jalan");
          extra.waterDemandM3Day = wbRes.totalDemandM3Day;
          extra.waterPrimaryM3Day = wbRes.primarySupplyM3Day;
          extra.waterSavingsPct = Number(wbRes.waterSavingsPct.toFixed(1));
          extra.waterRainHarvestActive = wbParsed.rainwaterEnabled;
          extra.waterGreyWaterActive = wbParsed.greywaterEnabled;
          if (funcs.length > 0) extra.waterRecycleFunctions = funcs;
        }
      }
    } catch {
      // Abaikan error parsing water balance
    }
    try {
      const co2Raw = window.localStorage.getItem(CO2_STORAGE_KEY);
      if (co2Raw) {
        const co2Parsed = JSON.parse(co2Raw) as Co2ProjectConfig;
        if (co2Parsed && Array.isArray(co2Parsed.zones) && co2Parsed.zones.length > 0) {
          const co2Summary = evaluateCo2Ventilation(co2Parsed.zones);
          extra.co2MandatoryZonesCount = co2Summary.mandatoryZonesCount;
          extra.co2RequiredSensorsCount = co2Summary.totalRequiredSensors;
        }
      }
    } catch {
      // Abaikan error parsing co2
    }
    try {
      const rttvRaw = window.localStorage.getItem(RTTV_STORAGE_KEY);
      if (rttvRaw) {
        const rttvParsed = JSON.parse(rttvRaw) as RttvProjectConfig;
        if (rttvParsed && Array.isArray(rttvParsed.zones) && rttvParsed.zones.length > 0) {
          const rttvRes = calculateRttv(rttvParsed.zones);
          extra.rttvWm2 = Number(rttvRes.overallRttvWm2.toFixed(2));
        }
      }
    } catch {
      // Abaikan error parsing rttv
    }
    setLocalExtraMetrics(extra);
    setHydrated(true);
  }, []);

  // Auto-save ke localStorage tiap perubahan
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(BGH_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota exceeded
    }
  }, [state, hydrated]);

  const enrichedSnapshot = useMemo<BghMepSyncSnapshot | undefined>(
    () =>
      syncSnapshot
        ? {
            ...syncSnapshot,
            ...localExtraMetrics,
          }
        : Object.keys(localExtraMetrics).length > 0
          ? {
              projectName: state.project.projectName,
              location: state.project.location,
              totalFloorAreaM2: state.project.totalFloorAreaM2,
              floorCount: state.project.floorCount,
              mainElectricalKva: state.project.mainElectricalKva,
              ...localExtraMetrics,
            }
          : undefined,
    [syncSnapshot, localExtraMetrics, state.project]
  );

  const effectiveState = useMemo(
    () =>
      isAutoSynced && enrichedSnapshot
        ? applyBghAutoSync(state, enrichedSnapshot)
        : state,
    [state, isAutoSynced, enrichedSnapshot]
  );

  const assessment = useMemo(() => evaluateBghAssessment(effectiveState), [effectiveState]);
  const rksNarrative = useMemo(
    () => generateBghRksNarrative(effectiveState, assessment),
    [effectiveState, assessment]
  );
  const baselineComparison = useMemo(
    () => buildBghBaselineComparison(effectiveState, assessment, enrichedSnapshot),
    [effectiveState, assessment, enrichedSnapshot]
  );

  const updateProject = (patch: Partial<BghProjectInfo>) => {
    setState((prev) => ({
      ...prev,
      project: { ...prev.project, ...patch },
      updatedAtIso: new Date().toISOString(),
    }));
  };

  const updateItems = (patch: Partial<BghChecklistInputs>) => {
    setState((prev) => ({
      ...prev,
      items: { ...prev.items, ...patch },
      updatedAtIso: new Date().toISOString(),
    }));
  };

  const handleChangeInputMode = (nextMode: BghInputMode) => {
    if (nextMode === inputMode) return;
    if (nextMode === "MANUAL") {
      setState({
        ...effectiveState,
        inputMode: "MANUAL",
        updatedAtIso: new Date().toISOString(),
      });
      setStatusNotice(
        "Mode Input Manual aktif — seluruh data proyek & 31 item BGH dapat diedit bebas tanpa tertimpa L-01 s.d. L-16."
      );
    } else {
      setState((prev) => ({
        ...prev,
        inputMode: "AUTO",
        updatedAtIso: new Date().toISOString(),
      }));
      setStatusNotice(
        "Mode Otomatis (L-01 s.d. L-16) aktif — data BGH tersinkronisasi langsung dengan hasil hitung modul MEP."
      );
    }
  };

  const handleSyncFromMepModules = () => {
    if (!syncSnapshot) return;
    setState((prev) => ({
      ...applyBghAutoSync(prev, syncSnapshot),
      updatedAtIso: new Date().toISOString(),
    }));
    setStatusNotice(
      "Parameter proyek & hasil hitung L-01 s.d. L-16 berhasil disalin ke form BGH."
    );
  };

  const handleResetAllBgh = () => {
    const fresh = createDefaultBghState(
      syncSnapshot
        ? {
            projectName: syncSnapshot.projectName,
            location: syncSnapshot.location,
            totalFloorAreaM2: syncSnapshot.totalFloorAreaM2,
            mainElectricalKva: Math.round(syncSnapshot.mainElectricalKva),
            floorCount: syncSnapshot.floorCount,
          }
        : undefined
    );
    setState(fresh);
    setStatusNotice("Form checklist BGH direset ke kondisi awal.");
  };

  const handleCopyRks = async () => {
    try {
      await navigator.clipboard.writeText(rksNarrative);
      setCopiedRks(true);
      setTimeout(() => setCopiedRks(false), 2000);
    } catch {
      setCopiedRks(false);
    }
  };

  const categoryIcons: Record<BghCategoryId, typeof Leaf> = {
    A: Leaf,
    B: Zap,
    C: Droplets,
    D: Wind,
    E: ShieldCheck,
  };

  const chartData = assessment.categories.map((c) => ({
    kode: `Kat. ${c.id}`,
    nama: c.shortTitle,
    "Capaian (%)": c.compliancePct,
    Memenuhi: c.memenuhiCount,
  }));

  const activeCategoryEvals = assessment.evaluations.filter(
    (e) => e.def.category === activeCategory
  );

  const renderItemControl = (ev: BghItemEvaluation) => {
    const { items, project } = effectiveState;
    const switchToManual = () => handleChangeInputMode("MANUAL");
    switch (ev.def.id) {
      case "BGH-A01":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-08 Air Hujan & Resapan"
                detail={
                  syncSnapshot?.rainDurationHr !== undefined
                    ? `Durasi hujan desain L-08 = ${syncSnapshot.rainDurationHr} jam (syarat BGH ≥ 2 jam)`
                    : undefined
                }
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="100% air hujan area tapak & bangunan terkelola min. 2 jam (curah hujan 10 tahun)"
              value={items.a01_rainwaterSiteChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ a01_rainwaterSiteChecked: v })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-600 shrink-0">Luas Tangkapan (m²):</span>
                <SyncableNumberInput
                  isLocked={isAutoSynced}
                  min={0}
                  value={items.a01_catchmentAreaM2 ?? 0}
                  onCommit={(v) => updateItems({ a01_catchmentAreaM2: v > 0 ? v : null })}
                />
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-600 shrink-0">Vol. Tampungan SRAH/Kolam (m³):</span>
                <SyncableNumberInput
                  isLocked={isAutoSynced}
                  min={0}
                  value={items.a01_retentionVolumeM3 ?? 0}
                  onCommit={(v) => updateItems({ a01_retentionVolumeM3: v > 0 ? v : null })}
                />
              </div>
            </div>
          </div>
        );

      case "BGH-A02":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-10 & L-12 Panel Penerangan"
                detail="Kontrol otomatis Timer / Photocell dijadwalkan pada SDP Penerangan Luar"
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Penerangan ruang luar dilengkapi saklar otomatis (timer) atau sensor cahaya (photocell)"
              value={items.a02_outdoorAutoLight}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ a02_outdoorAutoLight: v })}
            />
          </div>
        );

      case "BGH-A03":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-16 OTTV Selubung"
                detail="Nilai akumulasi OTTV otomatis dari hasil L-16"
                onSwitchManual={switchToManual}
              />
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
              <div className="text-xs text-slate-700">
                Nilai Akumulasi OTTV &amp; RTTV (Batas Maks: <strong>≤ 35,0 W/m²</strong>)
              </div>
              <div className="flex items-center gap-2">
                <SyncableNumberInput
                  isLocked={isAutoSynced}
                  min={0}
                  max={250}
                  value={items.a03_ottvRttvWm2 ?? 0}
                  onCommit={(v) => updateItems({ a03_ottvRttvWm2: v })}
                />
                <span className="text-xs text-slate-500 shrink-0">W/m²</span>
                {!isAutoSynced && items.a03_ottvRttvWm2 !== null && (
                  <button
                    type="button"
                    onClick={() => updateItems({ a03_ottvRttvWm2: null })}
                    className="text-[10px] text-slate-500 hover:text-slate-800"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
          </div>
        );

      case "BGH-A04":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-16 OTTV / L-01 CAD"
                detail="Rasio bukaan kaca WWR otomatis dari L-16"
                onSwitchManual={switchToManual}
              />
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
              <div className="text-xs text-slate-700">
                Rasio Jendela terhadap Dinding / WWR (Syarat: <strong>&lt; 30%</strong>)
              </div>
              <div className="flex items-center gap-2">
                <SyncableNumberInput
                  isLocked={isAutoSynced}
                  min={0}
                  max={100}
                  value={items.a04_wwrPercent ?? 0}
                  onCommit={(v) => updateItems({ a04_wwrPercent: v })}
                />
                <span className="text-xs text-slate-500 shrink-0">%</span>
                {!isAutoSynced && items.a04_wwrPercent !== null && (
                  <button
                    type="button"
                    onClick={() => updateItems({ a04_wwrPercent: null })}
                    className="text-[10px] text-slate-500 hover:text-slate-800"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
          </div>
        );

      case "BGH-A05": {
        const autoPassive =
          isAutoSynced && syncSnapshot?.hasPassiveVentilationRooms !== undefined;
        return (
          <div className="space-y-2">
            {autoPassive && (
              <AutoSyncBanner
                sourceLabel="L-09 Daftar Ruang Non-AC / Exhaust"
                detail="Terdeteksi ruang pasif berventilasi mekanis/alami"
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Koridor, lobby lift & toilet tidak ber-AC dan dilengkapi ventilasi alami atau mekanis"
              value={items.a05_passiveSpaceVentilation}
              disabled={autoPassive}
              onChange={(v) => updateItems({ a05_passiveSpaceVentilation: v })}
            />
          </div>
        );
      }

      case "BGH-A06":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-09 Beban Pendinginan (HVAC)"
                detail="Suhu AC otomatis dari L-09 · Kelembapan RH dapat diisi langsung"
                onSwitchManual={switchToManual}
              />
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-700 shrink-0">Suhu AC (24–26°C):</span>
                <SyncableNumberInput
                  isLocked={isAutoSynced}
                  min={16}
                  max={35}
                  value={items.a06_acTempC ?? 25}
                  onCommit={(v) => updateItems({ a06_acTempC: v })}
                />
                <span className="text-slate-500">°C</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-700 shrink-0">Kelembapan RH (50–70%):</span>
                <SyncableNumberInput
                  isLocked={isAutoSynced}
                  min={20}
                  max={95}
                  value={items.a06_acRhPercent ?? 60}
                  onCommit={(v) => updateItems({ a06_acRhPercent: v })}
                />
                <span className="text-slate-500">%</span>
              </div>
            </div>
          </div>
        );

      case "BGH-A07": {
        const acStd = AC_EFFICIENCY_STANDARDS[items.a07_acType];
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-09 Beban Pendinginan (HVAC)"
                detail={`Jenis sistem & COP otomatis dari beban ${formatNum(enrichedSnapshot?.hvacTotalTr ?? 0, 1)} TR (${formatNum(enrichedSnapshot?.hvacCompressorKw ?? 0, 1)} kW)`}
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Efisiensi mesin AC (COP / kW per TR) memenuhi standar SNI 6390:2020"
              value={items.a07_acEfficiencyChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ a07_acEfficiencyChecked: v })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
              <div className="sm:col-span-7">
                <Select
                  disabled={isAutoSynced}
                  value={items.a07_acType}
                  onValueChange={(v) => updateItems({ a07_acType: v as AcSystemKind })}
                >
                  <SelectTrigger className="h-8 bg-white text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(AC_EFFICIENCY_STANDARDS).map(([k, info]) => (
                      <SelectItem key={k} value={k}>
                        {info.label} (Min COP {info.minCop})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-5 flex items-center gap-2 text-xs">
                <span className="text-slate-600 shrink-0">COP (min {acStd.minCop}):</span>
                <SyncableNumberInput
                  isLocked={isAutoSynced}
                  min={1}
                  max={10}
                  value={items.a07_acCop ?? acStd.minCop}
                  onCommit={(v) => updateItems({ a07_acCop: v })}
                />
              </div>
            </div>
          </div>
        );
      }

      case "BGH-A08":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-10 Beban Penerangan"
                detail="Status kelayakan LPD & Lux otomatis dari L-10"
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Daya pencahayaan maksimum (W/m²) & tingkat pencahayaan (Lux) sesuai SNI 6197:2020"
              value={items.a08_lightingLpdChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ a08_lightingLpdChecked: v })}
            />
          </div>
        );

      case "BGH-A09":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-10 Tata Cahaya"
                detail={`Terpetakan ${formatInt(enrichedSnapshot?.lightingTotalRoomsCount ?? 0)} ruang (${formatInt(enrichedSnapshot?.lightingSmallRoomsCount ?? 0)} ruang < 30 m²) dengan saklar independen`}
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Terdapat minimal 1 saklar terpisah untuk ruangan dengan luas < 30 m²"
              value={items.a09_switchPer30m2Checked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ a09_switchPer30m2Checked: v })}
            />
          </div>
        );

      case "BGH-A10":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-10 & L-18 Sensor Ruang"
                detail="Kontrol occupancy/motion sensor dijadwalkan untuk ruang rapat, toilet, & gudang"
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Ruang fungsi tertentu (toilet, rapat, gudang) menggunakan occupancy / motion sensor"
              value={items.a10_occupancySensorChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ a10_occupancySensorChecked: v })}
            />
          </div>
        );

      case "BGH-A11":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-16 WWR & L-10 Pencahayaan"
                detail={`Pemisahan grup saklar zona perimeter (WWR ${formatNum(enrichedSnapshot?.wwrPercent ?? 0, 1)}%) dan area dalam (core)`}
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Grouping/zonasi saklar lampu dipisah antara area cahaya alami dan area tanpa cahaya alami"
              value={items.a11_daylightGroupingChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ a11_daylightGroupingChecked: v })}
            />
          </div>
        );

      case "BGH-A12":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-16 WWR & L-10 Pencahayaan"
                detail="Daylight harvesting (sensor lux) otomatis di zona perimeter berjendela"
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Area cahaya alami dilengkapi sensor intensitas cahaya (lux sensor / daylight harvesting)"
              value={items.a12_luxSensorDaylightChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ a12_luxSensorDaylightChecked: v })}
            />
          </div>
        );

      case "BGH-A13":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-15 Kebutuhan Lift"
                detail="Analisis traffic lift otomatis dari L-15"
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Sudah dilakukan perhitungan traffic analysis lift sesuai SNI 03-6573-2001"
              value={items.a13_liftTrafficChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ a13_liftTrafficChecked: v })}
            />
          </div>
        );

      case "BGH-A14":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-15 Kebutuhan Lift"
                detail="Jenis penggerak VVVF otomatis dari konfigurasi lift L-15"
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Unit elevator menggunakan penggerak hemat energi Variable Voltage Variable Frequency (VVVF)"
              value={items.a14_liftVvvfChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ a14_liftVvvfChecked: v })}
            />
          </div>
        );

      case "BGH-A15": {
        const pct = items.a15_energySavingsPercent ?? 0;
        const pts = Math.min(5, Math.floor(Math.max(0, pct) / 2));
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="Kombinasi L-09, L-10, L-12, L-15 & L-16"
                detail="Dihitung otomatis dari efisiensi LPD lampu, setpoint AC, selubung OTTV, & lift VVVF terhadap total beban listrik"
                onSwitchManual={switchToManual}
              />
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-200 bg-emerald-50/60 p-2.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-medium text-emerald-950">Penghematan Energi vs Baseline SNI:</span>
                <SyncableNumberInput
                  isLocked={isAutoSynced}
                  min={0}
                  max={100}
                  className="w-24"
                  value={pct}
                  onCommit={(v) => updateItems({ a15_energySavingsPercent: v })}
                />
                <span className="text-slate-600">%</span>
              </div>
              <Badge className="bg-emerald-700 text-white font-mono text-xs">
                Poin Otomatis: +{pts} / 5 Poin
              </Badge>
            </div>
          </div>
        );
      }

      case "BGH-B16":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-12 Skedul Beban Listrik"
                detail={`Terkelompok ${enrichedSnapshot?.electricalBreakdownCount ?? 5} panel/jenis beban + submeter kWh terpisah`}
                onSwitchManual={switchToManual}
              />
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs rounded border border-slate-200 bg-white px-2.5 py-1.5">
              <span className="text-slate-700">
                Kapasitas Daya Utama Proyek:{" "}
                <strong className="font-mono text-slate-900">
                  {formatNum(project.mainElectricalKva, 0)} kVA
                </strong>
              </span>
              <Badge
                variant="outline"
                className={`text-[10px] ${
                  project.mainElectricalKva > 100
                    ? "border-amber-400 bg-amber-50 text-amber-900"
                    : "border-slate-300 bg-slate-50 text-slate-700"
                }`}
              >
                {project.mainElectricalKva > 100
                  ? "> 100 kVA → Submeter WAJIB"
                  : "≤ 100 kVA → Pemisahan kWh Meter"}
              </Badge>
            </div>
            <TriStateChecklistControl
              label="Tersedia pengelompokan beban listrik & submeter energi terpisah"
              value={items.b16_submeterChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ b16_submeterChecked: v })}
            />
          </div>
        );

      case "BGH-B17":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-01 Luas Atap & L-12 Daya Listrik"
                detail={`Rekomendasi PLTS Atap ${formatNum(items.b17_solarKwp ?? 0, 1)} kWp (berdasarkan luas atap efektif 35% & daya utama)`}
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Terdapat rencana pemanfaatan energi terbarukan (PLTS Atap / Solar PV)"
              value={items.b17_renewableChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ b17_renewableChecked: v })}
            />
            {items.b17_renewableChecked && (
              <div className="flex items-center gap-2 text-xs pl-1">
                <span className="text-slate-700">Kapasitas Rencana PLTS (kWp):</span>
                <SyncableNumberInput
                  isLocked={isAutoSynced}
                  min={0}
                  max={50000}
                  className="w-28"
                  value={items.b17_solarKwp ?? 0}
                  onCommit={(v) => updateItems({ b17_solarKwp: v > 0 ? v : null })}
                />
                <span className="text-slate-500">kWp</span>
              </div>
            )}
          </div>
        );

      case "BGH-C18":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-02 Air Bersih"
                detail="Proporsi suplai air bersih PDAM otomatis dari L-02"
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Menggunakan sumber air bersih PDAM atau perusahaan air minum berizin"
              value={items.c18_pdamChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ c18_pdamChecked: v })}
            />
          </div>
        );

      case "BGH-C19":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="Neraca Air BGH & L-08 Drainase"
                detail="Pemanenan air hujan otomatis tersinkronisasi dari konfigurasi Neraca Air & atap L-08"
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Terdapat sistem pemanenan & pengolahan air hujan (Rainwater Harvesting)"
              value={items.c19_rainwaterHarvestChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ c19_rainwaterHarvestChecked: v })}
            />
          </div>
        );

      case "BGH-C20":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="Neraca Air BGH"
                detail="Daur ulang grey water & meter air terpisah otomatis mengikuti status modul Neraca Air"
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Memanfaatkan air daur ulang dari air bekas (Grey Water)"
              value={items.c20_greyWaterChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ c20_greyWaterChecked: v })}
            />
            <label
              className={`flex items-center justify-between rounded border px-3 py-1.5 text-xs ${
                isAutoSynced || !items.c20_greyWaterChecked
                  ? "border-slate-200 bg-slate-100 text-slate-600 cursor-default"
                  : "border-emerald-300 bg-emerald-50/70 text-emerald-950 cursor-pointer"
              }`}
            >
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  disabled={isAutoSynced || !items.c20_greyWaterChecked}
                  checked={Boolean(items.c20_greyWaterMeterChecked)}
                  onChange={(e) => updateItems({ c20_greyWaterMeterChecked: e.target.checked })}
                  className="h-4 w-4 accent-emerald-600"
                />
                <span>Dilengkapi meter air terpisah pada jalur daur ulang Grey Water</span>
              </span>
              <Badge variant="outline" className="bg-white font-mono text-[10px] border-emerald-300 text-emerald-800">
                +1 Poin Bonus
              </Badge>
            </label>
          </div>
        );

      case "BGH-C21":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-07 Sanitasi (Bio-STP)"
                detail="Daur ulang efluen STP & meter air terpisah otomatis mengikuti tipe Bio-STP di L-07"
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Memanfaatkan air daur ulang dari air kotor (Black Water)"
              value={items.c21_blackWaterChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ c21_blackWaterChecked: v })}
            />
            <label
              className={`flex items-center justify-between rounded border px-3 py-1.5 text-xs ${
                isAutoSynced || !items.c21_blackWaterChecked
                  ? "border-slate-200 bg-slate-100 text-slate-600 cursor-default"
                  : "border-emerald-300 bg-emerald-50/70 text-emerald-950 cursor-pointer"
              }`}
            >
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  disabled={isAutoSynced || !items.c21_blackWaterChecked}
                  checked={Boolean(items.c21_blackWaterMeterChecked)}
                  onChange={(e) => updateItems({ c21_blackWaterMeterChecked: e.target.checked })}
                  className="h-4 w-4 accent-emerald-600"
                />
                <span>Dilengkapi meter air terpisah pada jalur daur ulang Black Water</span>
              </span>
              <Badge variant="outline" className="bg-white font-mono text-[10px] border-emerald-300 text-emerald-800">
                +1 Poin Bonus
              </Badge>
            </label>
          </div>
        );

      case "BGH-C22":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-02 Air Bersih & Neraca Air"
                detail="Pemasangan meter air di setiap jalur keluaran cadangan air tanah dijadwalkan otomatis"
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Terpasang meter air di setiap titik keluaran sistem air tanah"
              value={items.c22_groundwaterMeterChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ c22_groundwaterMeterChecked: v })}
            />
          </div>
        );

      case "BGH-C23":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="Neraca Air BGH"
                detail={`Neraca air terhitung otomatis: Demand ${formatNum(enrichedSnapshot?.waterDemandM3Day ?? 0, 2)} m³/hr · PDAM ${formatNum(enrichedSnapshot?.waterPrimaryM3Day ?? 0, 2)} m³/hr (Hemat ${formatNum(enrichedSnapshot?.waterSavingsPct ?? 0, 1)}%)`}
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Terdapat perhitungan penghematan konsumsi air dalam bentuk Neraca Air (Water Balance)"
              value={items.c23_waterBalanceChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ c23_waterBalanceChecked: v })}
            />
          </div>
        );

      case "BGH-C24": {
        const tot = items.c24_totalFixtures ?? 0;
        const eff = items.c24_efficientFixtures ?? 0;
        const pct = tot > 0 ? (Math.min(eff, tot) / tot) * 100 : 0;
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-02 Populasi & L-01 Lantai"
                detail={`Estimasi kebutuhan ${formatInt(tot)} unit saniter dari populasi (${formatInt(enrichedSnapshot?.occupantsCount ?? 0)} org) dengan ${formatInt(eff)} unit hemat air`}
                onSwitchManual={switchToManual}
              />
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center rounded border border-slate-200 bg-slate-50/70 p-2.5 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-600 shrink-0">Total Fixture:</span>
                <SyncableNumberInput
                  isLocked={isAutoSynced}
                  min={0}
                  integer
                  value={tot}
                  onCommit={(v) => updateItems({ c24_totalFixtures: v > 0 ? v : null })}
                />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-600 shrink-0">Hemat Air:</span>
                <SyncableNumberInput
                  isLocked={isAutoSynced}
                  min={0}
                  integer
                  value={eff}
                  onCommit={(v) => updateItems({ c24_efficientFixtures: v })}
                />
              </div>
              <div className="text-right font-mono font-bold text-emerald-800">
                {tot > 0 ? `${formatNum(pct, 1)}% (Syarat ≥ 25%)` : "Belum dihitung"}
              </div>
            </div>
          </div>
        );
      }

      case "BGH-D25":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-09 Beban Pendinginan (HVAC)"
                detail="Perhitungan suplai udara segar (Fresh Air CFM/CMH) otomatis dari L-09"
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Setiap ruangan dirancang memiliki ventilasi & suplai fresh air sesuai SNI 03-6572-2001"
              value={items.d25_freshAirChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ d25_freshAirChecked: v })}
            />
          </div>
        );

      case "BGH-D26":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="Kalkulator Sensor CO2 & DCV"
                detail={`Terhitung ${formatInt(enrichedSnapshot?.co2RequiredSensorsCount ?? 0)} unit sensor CO2 di ${formatInt(enrichedSnapshot?.co2MandatoryZonesCount ?? 0)} zona padat wajib (≤ 1000 ppm)`}
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Ruang padat tertutup dilengkapi sensor CO2 + alarm & ventilasi mekanis (≤ 1000 ppm)"
              value={items.d26_co2SensorDenseChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ d26_co2SensorDenseChecked: v })}
            />
          </div>
        );

      case "BGH-D27":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-01 Massa Bangunan & L-09 Ventilasi"
                detail="Area parkir/servis tertutup dijadwalkan sensor CO + jet fan otomatis (≤ 25 ppm)"
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Area parkir tertutup (bukaan < 3 sisi) dilengkapi sensor CO + alarm & jet fan (≤ 25 ppm)"
              value={items.d27_coSensorParkingChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ d27_coSensorParkingChecked: v })}
            />
          </div>
        );

      case "BGH-D28":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-09 Tipe Mesin AC"
                detail={`Pemilihan refrigeran ODP = 0 disesuaikan otomatis dengan jenis mesin AC (${items.a07_acType})`}
                onSwitchManual={switchToManual}
              />
            )}
            <Select
              disabled={isAutoSynced}
              value={items.d28_refrigerant || "NONE"}
              onValueChange={(v) =>
                updateItems({ d28_refrigerant: (v === "NONE" ? "" : v) as RefrigerantKind })
              }
            >
              <SelectTrigger className="h-9 bg-white text-xs">
                <SelectValue placeholder="Pilih jenis refrigeran..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="NONE">-- Pilih Jenis Refrigeran --</SelectItem>
                {REFRIGERANT_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        );

      case "BGH-E29":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-07 Jaringan Air Limbah"
                detail={`Pra-pengolahan (bak kontrol, grease trap, bar screen) otomatis terintegrasi ke unit STP (${formatNum(enrichedSnapshot?.stpVolumeM3 ?? 0, 1)} m³)`}
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Saluran ke jaringan kota/komunal dilengkapi bak kontrol, grease trap & bar screen"
              value={items.e29_preTreatmentChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ e29_preTreatmentChecked: v })}
            />
          </div>
        );

      case "BGH-E30":
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-07 Air Limbah (STP)"
                detail={
                  syncSnapshot?.hasBioStp
                    ? "Tipe sistem di L-07: BIO_STP (IPAL lengkap)"
                    : "Tipe sistem di L-07: Tangki Septik Konvensional (ubah ke BIO_STP atau mode Manual)"
                }
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Bangunan memiliki fasilitas IPAL / STP lengkap (pra-pengolahan, biologi/kimia & lumpur)"
              value={items.e30_fullStpChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ e30_fullStpChecked: v })}
            />
          </div>
        );

      case "BGH-E31": {
        const selectedFuncs = items.e31_recycleFunctions ?? [];
        const toggleFunc = (id: string) => {
          if (isAutoSynced) return;
          const exists = selectedFuncs.includes(id);
          const next = exists
            ? selectedFuncs.filter((x) => x !== id)
            : [...selectedFuncs, id];
          updateItems({ e31_recycleFunctions: next });
        };
        return (
          <div className="space-y-2">
            {isAutoSynced && (
              <AutoSyncBanner
                sourceLabel="L-07 Bio-STP & Neraca Air"
                detail={`Baku mutu P.68/2016 & ${selectedFuncs.length} fungsi pemanfaatan daur ulang tersinkronisasi dari Neraca Air`}
                onSwitchManual={switchToManual}
              />
            )}
            <TriStateChecklistControl
              label="Kualitas efluen IPAL memenuhi baku mutu peraturan perundang-undangan"
              value={items.e31_effluentStandardChecked}
              disabled={isAutoSynced}
              onChange={(v) => updateItems({ e31_effluentStandardChecked: v })}
            />
            <div className="rounded border border-slate-200 bg-slate-50/70 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-800">
                  Pilih Fungsi Pemanfaatan Air Daur Ulang (Wajib ≥ 2 fungsi):
                </span>
                <span className="font-mono text-emerald-800 font-bold">
                  {selectedFuncs.length} / 2+ dipilih
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {WATER_RECYCLE_FUNCTION_OPTIONS.map((opt) => {
                  const active = selectedFuncs.includes(opt.id);
                  return (
                    <label
                      key={opt.id}
                      className={`flex items-center gap-2 rounded border px-2.5 py-1.5 text-xs transition-colors ${
                        isAutoSynced ? "cursor-default" : "cursor-pointer"
                      } ${
                        active
                          ? "border-emerald-500 bg-emerald-50 text-emerald-950 font-medium"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={isAutoSynced}
                        checked={active}
                        onChange={() => toggleFunc(opt.id)}
                        className="h-3.5 w-3.5 accent-emerald-600"
                      />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        );
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Project Info */}
      <Card className="border-emerald-200 bg-gradient-to-br from-white via-emerald-50/30 to-slate-50 shadow-sm">
        <CardHeader className="border-b border-emerald-100 pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Leaf className="h-5 w-5 text-emerald-600" />
                <CardTitle className="text-base sm:text-lg text-slate-900">
                  Sistem Penilaian &amp; Perencanaan BGH (Bangunan Gedung Hijau) — Bidang MEP
                </CardTitle>
                <Badge className="bg-emerald-700 text-white text-[10px] font-mono">
                  Permen PUPR No. 21/2021
                </Badge>
              </div>
              <CardDescription className="text-xs mt-1">
                Audit 31 kriteria MEP pada 5 kategori BGH (tersimpan otomatis di browser) beserta kalkulator poin, narasi RKS/DED, dan ekspor laporan.
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {syncSnapshot && inputMode === "MANUAL" && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleSyncFromMepModules}
                  className="h-8 text-xs border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>Salin Data L-01..L-16</span>
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => exportBghToCsv(effectiveState, assessment)}
                className="h-8 text-xs bg-white"
              >
                <Download className="h-3.5 w-3.5" />
                <span>CSV</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => exportBghToExcel(effectiveState, assessment)}
                className="h-8 text-xs bg-white border-emerald-300 text-emerald-800 hover:bg-emerald-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>Excel</span>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => handlePrint()}
                className="h-8 text-xs bg-slate-900 hover:bg-slate-800 text-white"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print / Save PDF</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={handleResetAllBgh}
                title="Reset form BGH"
                className="h-8 px-2 text-xs text-slate-500 hover:text-red-600"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 space-y-3">
          {statusNotice && (
            <div className="flex items-center justify-between gap-2 rounded border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-950">
              <span>{statusNotice}</span>
              <button
                type="button"
                onClick={() => setStatusNotice(null)}
                className="text-emerald-700 font-semibold text-[11px]"
              >
                Tutup
              </button>
            </div>
          )}

          {/* Pilihan Mode Input L-17 BGH: Otomatis (L-01..L-16) vs Manual */}
          <div className="rounded-lg border border-emerald-200 bg-white p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Pilihan Sumber &amp; Mode Input Data BGH (L-17)</span>
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {isAutoSynced
                    ? "Mode Otomatis aktif: Data proyek & parameter BGH (SRAH L-08, OTTV/WWR L-16, HVAC L-09, Lampu L-10, Listrik L-12, Lift L-15, PDAM L-02, STP L-07) otomatis mengikuti hasil hitung L-01 s.d. L-16."
                    : "Mode Input Manual aktif: Seluruh data proyek dan 31 parameter checklist BGH dapat diketik & diubah secara bebas tanpa tertimpa L-01 s.d. L-16."}
                </p>
              </div>
              <div
                role="group"
                aria-label="Pilih mode input data BGH"
                className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold shrink-0"
              >
                <button
                  type="button"
                  onClick={() => handleChangeInputMode("AUTO")}
                  disabled={!syncSnapshot}
                  className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 transition-colors disabled:opacity-50 ${
                    isAutoSynced
                      ? "bg-emerald-700 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>Otomatis (L-01 s.d. L-16)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleChangeInputMode("MANUAL")}
                  className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 transition-colors ${
                    !isAutoSynced
                      ? "bg-amber-600 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Input Manual</span>
                </button>
              </div>
            </div>
          </div>

          {/* Input Data Proyek */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-slate-700">Nama Proyek</label>
                {isAutoSynced && (
                  <span className="text-[9px] font-mono text-sky-700 bg-sky-50 border border-sky-200 rounded px-1">
                    Auto L-01
                  </span>
                )}
              </div>
              <Input
                disabled={isAutoSynced}
                className={`h-8 text-xs ${isAutoSynced ? "bg-slate-50 text-slate-600" : "bg-white"}`}
                value={effectiveState.project.projectName}
                onChange={(e) => updateProject({ projectName: e.target.value })}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-slate-700">
                  Lokasi Kota / Provinsi
                </label>
                {isAutoSynced && (
                  <span className="text-[9px] font-mono text-sky-700 bg-sky-50 border border-sky-200 rounded px-1">
                    Auto L-01
                  </span>
                )}
              </div>
              <Input
                disabled={isAutoSynced}
                className={`h-8 text-xs ${isAutoSynced ? "bg-slate-50 text-slate-600" : "bg-white"}`}
                value={effectiveState.project.location}
                onChange={(e) => updateProject({ location: e.target.value })}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-slate-700">
                  Luas Lantai Total (m²)
                </label>
                {isAutoSynced && (
                  <span className="text-[9px] font-mono text-sky-700 bg-sky-50 border border-sky-200 rounded px-1">
                    Auto L-01
                  </span>
                )}
              </div>
              <SyncableNumberInput
                isLocked={isAutoSynced}
                min={10}
                value={effectiveState.project.totalFloorAreaM2}
                onCommit={(v) => updateProject({ totalFloorAreaM2: v })}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-slate-700">
                  Kapasitas Listrik Utama (kVA)
                </label>
                {isAutoSynced && (
                  <span className="text-[9px] font-mono text-sky-700 bg-sky-50 border border-sky-200 rounded px-1">
                    Auto L-12
                  </span>
                )}
              </div>
              <SyncableNumberInput
                isLocked={isAutoSynced}
                min={1}
                value={effectiveState.project.mainElectricalKva}
                onCommit={(v) => updateProject({ mainElectricalKva: v })}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-slate-700">Jumlah Lantai</label>
                {isAutoSynced && (
                  <span className="text-[9px] font-mono text-sky-700 bg-sky-50 border border-sky-200 rounded px-1">
                    Auto L-01
                  </span>
                )}
              </div>
              <SyncableNumberInput
                isLocked={isAutoSynced}
                min={1}
                integer
                value={effectiveState.project.floorCount}
                onCommit={(v) => updateProject({ floorCount: v })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Dashboard Ringkasan Kepatuhan (Scorecards) + Grafik */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Scorecard 1: Mandatory Compliance */}
          <Card className="border-emerald-200 bg-white">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold uppercase tracking-wider">
                <span>Pemenuhan Wajib BGH</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-3xl font-bold text-emerald-700 tabular-nums">
                  {assessment.mandatoryCompliancePct}%
                </span>
                <span className="text-xs font-mono text-slate-500">
                  ({assessment.mandatoryPassed}/{assessment.mandatoryTotal} item)
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all"
                  style={{ width: `${Math.min(100, assessment.mandatoryCompliancePct)}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500">
                {assessment.mandatoryFailed} tidak memenuhi · {assessment.mandatoryUnfilled} belum diisi
              </p>
            </CardContent>
          </Card>

          {/* Scorecard 2: Total Bonus Points */}
          <Card className="border-emerald-200 bg-white">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold uppercase tracking-wider">
                <span>Total Poin Bonus BGH</span>
                <Award className="h-4 w-4 text-amber-500" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
                  +{assessment.totalBonusPoints}
                </span>
                <span className="text-xs font-mono text-slate-500">
                  / {assessment.maxBonusPoints} poin maks
                </span>
              </div>
              <div className="text-[11px] text-slate-600 leading-snug">
                Penghematan listrik (maks 5 pt) + meter air daur ulang grey &amp; black water (maks 2 pt).
              </div>
            </CardContent>
          </Card>

          {/* Scorecard 3: Status Kelayakan */}
          <Card
            className={`sm:col-span-2 ${
              assessment.eligibilityStatus === "MEMENUHI"
                ? "border-emerald-300 bg-emerald-50/70"
                : "border-amber-300 bg-amber-50/70"
            }`}
          >
            <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                {assessment.eligibilityStatus === "MEMENUHI" ? (
                  <ShieldCheck className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    Status Kelayakan BGH Bidang MEP
                  </div>
                  <div className="text-sm font-bold text-slate-900">
                    {assessment.eligibilityLabel}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Total {assessment.totalPassedAll} dari 31 parameter checklist berstatus MEMENUHI.
                  </div>
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => setShowRksPanel((p) => !p)}
                className="h-8 bg-emerald-700 hover:bg-emerald-600 text-white text-xs"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{showRksPanel ? "Sembunyikan Narasi RKS" : "Generate Narasi RKS & DED BGH"}</span>
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Grafik Perbandingan 5 Kategori */}
        <Card className="lg:col-span-6 border-slate-200 bg-white">
          <CardHeader className="pb-2 pt-3 px-4 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">Grafik Capaian 5 Kategori BGH MEP</CardTitle>
              <CardDescription className="text-[11px]">
                Persentase pemenuhan kriteria wajib per kategori (A–E)
              </CardDescription>
            </div>
            <div className="flex items-center gap-1 rounded border border-slate-200 p-0.5 bg-slate-50 text-[10px]">
              <button
                type="button"
                onClick={() => setChartType("BAR")}
                className={`rounded px-2 py-0.5 font-semibold ${
                  chartType === "BAR" ? "bg-emerald-600 text-white" : "text-slate-600"
                }`}
              >
                Batang
              </button>
              <button
                type="button"
                onClick={() => setChartType("RADAR")}
                className={`rounded px-2 py-0.5 font-semibold ${
                  chartType === "RADAR" ? "bg-emerald-600 text-white" : "text-slate-600"
                }`}
              >
                Radar
              </button>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-3">
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                {chartType === "BAR" ? (
                  <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="nama" tick={{ fontSize: 10 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                    <Tooltip
                      formatter={(v: unknown) => `${v}%`}
                      contentStyle={{ fontSize: "11px" }}
                    />
                    <Bar dataKey="Capaian (%)" fill="#059669" radius={[4, 4, 0, 0]} />
                  </BarChart>
                ) : (
                  <RadarChart data={chartData}>
                    <PolarGrid stroke="#cbd5e1" />
                    <PolarAngleAxis dataKey="nama" tick={{ fontSize: 10 }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 9 }} />
                    <Radar
                      name="Capaian (%)"
                      dataKey="Capaian (%)"
                      stroke="#059669"
                      fill="#10b981"
                      fillOpacity={0.38}
                    />
                    <Tooltip contentStyle={{ fontSize: "11px" }} />
                  </RadarChart>
                )}
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Perbandingan Baseline SNI / Konvensional vs Hasil Desain BGH */}
      <Card className="border-emerald-200 bg-white shadow-sm">
        <CardHeader className="border-b border-slate-100 bg-slate-50/70 pb-3 pt-3.5 px-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm sm:text-base flex items-center gap-2 text-slate-900">
                <Scale className="h-4 w-4 text-emerald-600" />
                <span>Perbandingan Baseline SNI / Konvensional vs Hasil Desain BGH</span>
              </CardTitle>
              <CardDescription className="text-[11px]">
                Evaluasi komparatif antara nilai patokan standar SNI / bangunan konvensional (Baseline = 100%) dengan capaian rancangan BGH aktual proyek ini.
              </CardDescription>
            </div>
            <Badge
              className={
                baselineComparison.summary.overallVerdict === "UNGGUL_BGH"
                  ? "bg-emerald-600 text-white text-[10px]"
                  : baselineComparison.summary.overallVerdict === "MEMENUHI_BASELINE"
                    ? "bg-cyan-600 text-white text-[10px]"
                    : "bg-amber-600 text-white text-[10px]"
              }
            >
              {baselineComparison.summary.overallVerdictLabel}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-4 space-y-4">
          {/* 4 Kartu Delta Utama */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-900">
                Parameter Lebih Hemat
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-bold text-emerald-800">
                  {baselineComparison.summary.betterThanBaselineCount}
                </span>
                <span className="text-xs font-mono text-slate-600">
                  / {baselineComparison.summary.evaluatedCount} terukur
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600">
                {baselineComparison.summary.compliantOrBetterCount} parameter lolos minimal baseline
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                Estimasi IKE (vs {formatInt(baselineComparison.summary.baselineIkeKwhM2Yr)})
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-bold text-slate-900">
                  {baselineComparison.summary.bghIkeKwhM2Yr !== null
                    ? `${formatNum(baselineComparison.summary.bghIkeKwhM2Yr, 1)}`
                    : "-"}
                </span>
                <span className="text-xs font-mono text-slate-500">kWh/m²/thn</span>
              </div>
              <p className="mt-1 text-[11px] text-emerald-700 font-medium flex items-center gap-1">
                <ArrowDownRight className="h-3.5 w-3.5" />
                {baselineComparison.summary.energySavingsPct !== null
                  ? `Hemat ${formatNum(baselineComparison.summary.energySavingsPct, 1)}% vs Baseline ${formatInt(baselineComparison.summary.baselineIkeKwhM2Yr)} kWh/m²/thn`
                  : "Isi BGH-A15 atau PLTS B17 untuk melihat proyeksi IKE"}
              </p>
            </div>

            <div className="rounded-lg border border-cyan-200 bg-cyan-50/60 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-900">
                Penghematan Air Primer
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-bold text-cyan-800">
                  {baselineComparison.summary.waterSavingsPct !== null
                    ? `${formatNum(baselineComparison.summary.waterSavingsPct, 1)}%`
                    : "-"}
                </span>
                <span className="text-xs font-mono text-slate-500">vs 100% PDAM</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600">
                {baselineComparison.summary.waterSavingsPct !== null
                  ? "Tersinkronisasi dari modul Neraca Air BGH"
                  : "Buka tab Neraca Air BGH untuk data m³/hari aktual"}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                Selisih Skor BGH (vs 80%)
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span
                  className={`font-mono text-2xl font-bold ${
                    baselineComparison.summary.complianceGapPct >= 0
                      ? "text-emerald-700"
                      : "text-amber-700"
                  }`}
                >
                  {baselineComparison.summary.complianceGapPct >= 0 ? "+" : ""}
                  {formatNum(baselineComparison.summary.complianceGapPct, 1)}%
                </span>
                <span className="text-xs font-mono text-slate-500">
                  ({formatNum(assessment.mandatoryCompliancePct, 1)}% aktual)
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600">
                Ambang minimal kelayakan wajib BGH adalah 80%
              </p>
            </div>
          </div>

          {/* Grafik Batang Komparasi Baseline (100%) vs Desain BGH */}
          {baselineComparison.chartData.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-slate-50/40 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div>
                  <div className="text-xs font-bold text-slate-800">
                    Indeks Konsumsi / Rasio Desain BGH terhadap Baseline SNI (Baseline = 100%)
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Nilai Desain BGH di bawah garis 100% menunjukkan penghematan beban energi, selubung, atau air dibandingkan patokan baseline.
                  </p>
                </div>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={baselineComparison.chartData}
                    margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, "auto"]} tick={{ fontSize: 10 }} unit="%" />
                    <ReferenceLine
                      y={100}
                      stroke="#64748b"
                      strokeDasharray="4 4"
                      label={{ value: "Baseline 100%", position: "insideTopRight", fontSize: 10, fill: "#475569" }}
                    />
                    <Tooltip
                      contentStyle={{ fontSize: "11px" }}
                      formatter={(value: unknown, name: unknown, item: { payload?: { baselineDisplay?: string; bghDisplay?: string } }) => {
                        const rawInfo =
                          name === "Baseline"
                            ? item?.payload?.baselineDisplay
                            : item?.payload?.bghDisplay;
                        return [`${formatNum(Number(value), 1)}% (${rawInfo ?? "-"})`, String(name)];
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Bar dataKey="Baseline" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Desain BGH" fill="#059669" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Tabel Perbandingan Baseline vs BGH */}
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-800 text-white text-[11px] uppercase tracking-wide">
                <tr>
                  <th className="px-3 py-2">Parameter MEP</th>
                  <th className="px-3 py-2">Acuan SNI / Regulasi</th>
                  <th className="px-3 py-2">Baseline SNI / Konvensional</th>
                  <th className="px-3 py-2">Hasil Desain BGH</th>
                  <th className="px-3 py-2">Selisih / Dampak Penghematan</th>
                  <th className="px-3 py-2 text-center">Evaluasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {baselineComparison.rows.map((row) => {
                  const statusBadgeMap: Record<
                    BghBaselineRowStatus,
                    { label: string; cls: string }
                  > = {
                    LEBIH_HEMAT: {
                      label: "LEBIH HEMAT",
                      cls: "bg-emerald-100 text-emerald-800 border-emerald-300",
                    },
                    SESUAI_BASELINE: {
                      label: "SESUAI BASELINE",
                      cls: "bg-cyan-100 text-cyan-800 border-cyan-300",
                    },
                    BOROS: {
                      label: "PERLU OPTIMASI",
                      cls: "bg-rose-100 text-rose-800 border-rose-300",
                    },
                    BELUM_TERISI: {
                      label: "BELUM TERISI",
                      cls: "bg-slate-100 text-slate-600 border-slate-300",
                    },
                  };
                  const badge = statusBadgeMap[row.status];
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2 align-top">
                        <div className="font-semibold text-slate-900">{row.parameter}</div>
                        <div className="text-[10px] text-slate-500">{row.note}</div>
                      </td>
                      <td className="px-3 py-2 align-top font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        {row.standardRef}
                      </td>
                      <td className="px-3 py-2 align-top font-mono text-[11px] text-slate-700">
                        {row.baselineLabel}
                      </td>
                      <td className="px-3 py-2 align-top font-mono text-[11px] font-bold text-emerald-800">
                        {row.bghLabel}
                      </td>
                      <td className="px-3 py-2 align-top text-[11px] text-slate-700">
                        {row.deltaLabel}
                      </td>
                      <td className="px-3 py-2 align-top text-center whitespace-nowrap">
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Panel Generator Narasi RKS & DED BGH */}
      {showRksPanel && (
        <Card className="border-emerald-300 bg-white shadow-sm">
          <CardHeader className="border-b border-emerald-100 bg-emerald-50/60 pb-3 flex flex-row flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm flex items-center gap-2 text-emerald-950">
                <FileText className="h-4 w-4 text-emerald-700" />
                Narasi Spesifikasi Teknis (RKS) &amp; Catatan DED Otomatis
              </CardTitle>
              <CardDescription className="text-xs">
                Merangkum seluruh item MEP berstatus <strong>MEMENUHI</strong> untuk disalin ke dokumen RKS / DED proyek.
              </CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={handleCopyRks}
              className="h-8 bg-emerald-700 hover:bg-emerald-600 text-white text-xs"
            >
              {copiedRks ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedRks ? "Tersalin ke Clipboard!" : "Salin Narasi RKS"}</span>
            </Button>
          </CardHeader>
          <CardContent className="p-4">
            <textarea
              readOnly
              rows={12}
              value={rksNarrative}
              className="w-full rounded-md border border-slate-300 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-900 focus:outline-none"
            />
          </CardContent>
        </Card>
      )}

      {/* 5 Tab Kategori Utama */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 bg-slate-50/70 p-2">
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-5">
            {assessment.categories.map((cat) => {
              const Icon = categoryIcons[cat.id];
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-left transition-all ${
                    isActive
                      ? "border-emerald-600 bg-emerald-700 text-white shadow-xs"
                      : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/50"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? "text-emerald-200" : "text-emerald-600"
                      }`}
                    />
                    <span className="min-w-0">
                      <span className="block text-[11px] font-bold truncate">
                        Kat. {cat.id} · {cat.shortTitle}
                      </span>
                      <span
                        className={`block text-[10px] font-mono ${
                          isActive ? "text-emerald-100" : "text-slate-500"
                        }`}
                      >
                        {cat.memenuhiCount}/{cat.totalItems} lolos ({cat.compliancePct}%)
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <CardHeader className="border-b border-slate-100 pb-3">
          <CardTitle className="text-sm sm:text-base text-slate-900">
            {BGH_CATEGORY_META[activeCategory].title}
          </CardTitle>
          <CardDescription className="text-xs">
            {BGH_CATEGORY_META[activeCategory].description}
          </CardDescription>
        </CardHeader>

        <CardContent className="p-4 space-y-3">
          {activeCategoryEvals.map((ev) => {
            const isTooltipOpen = openTooltipId === ev.def.id;
            return (
              <div
                key={ev.def.id}
                className={`rounded-lg border p-3.5 space-y-2.5 transition-colors ${
                  ev.status === "MEMENUHI"
                    ? "border-emerald-200 bg-emerald-50/25"
                    : ev.status === "TIDAK_MEMENUHI"
                    ? "border-rose-200 bg-rose-50/25"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant="outline"
                        className="font-mono text-[10px] bg-slate-900 text-white border-slate-900"
                      >
                        #{ev.def.number} · {ev.def.id}
                      </Badge>
                      <span className="text-[11px] font-semibold text-emerald-800">
                        {ev.def.subCategory}
                      </span>
                      {ev.def.isBonusItem && (
                        <Badge className="bg-amber-100 text-amber-900 border border-amber-300 text-[10px]">
                          Skor Bonus
                        </Badge>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setOpenTooltipId(isTooltipOpen ? null : ev.def.id)
                        }
                        title={`Standar Acuan: ${ev.def.sniReference}`}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-sky-700 bg-sky-50 border border-sky-200 hover:bg-sky-100"
                      >
                        <Info className="h-3 w-3" />
                        <span>Acuan SNI</span>
                      </button>
                    </div>
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                      {ev.def.title}
                    </h4>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      {ev.def.technicalCriteria}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <StatusBadgePill status={ev.status} />
                    {ev.bonusPoints > 0 && (
                      <span className="font-mono text-[10px] font-bold text-amber-700">
                        +{ev.bonusPoints} Poin Bonus
                      </span>
                    )}
                  </div>
                </div>

                {isTooltipOpen && (
                  <div className="rounded border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] text-sky-950 space-y-0.5">
                    <div>
                      <strong>Standar Acuan:</strong> {ev.def.sniReference}
                    </div>
                    <div>
                      <strong>Logika Validasi:</strong> {ev.def.validationLogic}
                    </div>
                  </div>
                )}

                {/* Form Input Khusus per Item */}
                <div>{renderItemControl(ev)}</div>

                {/* Footer Status & Rekomendasi RKS */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 text-[10px] text-slate-500">
                  <span>
                    Validasi:{" "}
                    <strong
                      className={
                        ev.status === "MEMENUHI"
                          ? "text-emerald-700"
                          : ev.status === "TIDAK_MEMENUHI"
                          ? "text-rose-700"
                          : "text-slate-600"
                      }
                    >
                      {ev.statusReason}
                    </strong>
                  </span>
                  <span className="font-mono">{ev.def.sniReference}</span>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Hidden Printable Audit Sheet */}
      <div className="hidden print:block">
        <BghPrintableReport
          ref={printRef}
          state={effectiveState}
          assessment={assessment}
          rksNarrative={rksNarrative}
          baselineComparison={baselineComparison}
        />
      </div>
    </div>
  );
}
