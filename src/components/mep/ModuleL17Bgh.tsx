"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import {
  AlertTriangle,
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
  ShieldCheck,
  Sparkles,
  Wind,
  Zap,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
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
  BGH_CATEGORY_META,
  createDefaultBghState,
  evaluateBghAssessment,
  exportBghToCsv,
  exportBghToExcel,
  generateBghRksNarrative,
  REFRIGERANT_OPTIONS,
  WATER_RECYCLE_FUNCTION_OPTIONS,
  type AcSystemKind,
  type BghCategoryId,
  type BghChecklistInputs,
  type BghItemEvaluation,
  type BghItemStatus,
  type BghProjectInfo,
  type BghState,
  type RefrigerantKind,
} from "@/lib/sni/bgh";
import { formatInt, formatNum } from "@/lib/utils";
import { BghPrintableReport } from "./BghPrintableReport";
import { FreeNumberInput } from "./FreeNumberInput";

const BGH_STORAGE_KEY = "mep-calc-sni-bgh-v1";

export interface BghMepSyncSnapshot {
  projectName: string;
  location: string;
  totalFloorAreaM2: number;
  floorCount: number;
  mainElectricalKva: number;
  ottvWm2?: number;
  wwrPercent?: number;
  rainCatchmentM2?: number;
  rainRetentionM3?: number;
  acTempC?: number;
  lightingPass?: boolean;
  hasElevatorAnalysis?: boolean;
  elevatorVvvf?: boolean;
  pdamActive?: boolean;
}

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

function TriStateChecklistControl({
  value,
  label,
  onChange,
}: {
  value: boolean | undefined;
  label: string;
  onChange: (next: boolean | undefined) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50/80 px-3 py-2">
      <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-medium text-slate-800">
        <input
          type="checkbox"
          checked={value === true}
          onChange={(e) => onChange(e.target.checked ? true : undefined)}
          className="h-4 w-4 rounded border-slate-300 accent-emerald-600 cursor-pointer"
        />
        <span>{label}</span>
      </label>
      <div className="flex items-center gap-1 text-[10px]">
        <button
          type="button"
          onClick={() => onChange(true)}
          className={`rounded px-2 py-0.5 font-semibold border transition-colors ${
            value === true
              ? "bg-emerald-600 text-white border-emerald-600"
              : "bg-white text-slate-600 border-slate-300 hover:bg-emerald-50"
          }`}
        >
          Ya
        </button>
        <button
          type="button"
          onClick={() => onChange(false)}
          className={`rounded px-2 py-0.5 font-semibold border transition-colors ${
            value === false
              ? "bg-rose-600 text-white border-rose-600"
              : "bg-white text-slate-600 border-slate-300 hover:bg-rose-50"
          }`}
        >
          Tidak
        </button>
        {value !== undefined && (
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

  const printRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Audit-BGH-MEP_${state.project.projectName}`,
  });

  // Muat dari localStorage saat pertama kali dibuka
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(BGH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as BghState;
        if (parsed && parsed.project && parsed.items) {
          setState(parsed);
        }
      }
    } catch {
      // Abaikan localStorage korup
    } finally {
      setHydrated(true);
    }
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

  const assessment = useMemo(() => evaluateBghAssessment(state), [state]);
  const rksNarrative = useMemo(
    () => generateBghRksNarrative(state, assessment),
    [state, assessment]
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

  const handleSyncFromMepModules = () => {
    if (!syncSnapshot) return;
    setState((prev) => ({
      ...prev,
      project: {
        projectName: syncSnapshot.projectName,
        location: syncSnapshot.location,
        totalFloorAreaM2: syncSnapshot.totalFloorAreaM2,
        floorCount: syncSnapshot.floorCount,
        mainElectricalKva: Number(syncSnapshot.mainElectricalKva.toFixed(1)),
      },
      items: {
        ...prev.items,
        a01_catchmentAreaM2: syncSnapshot.rainCatchmentM2 ?? prev.items.a01_catchmentAreaM2,
        a01_retentionVolumeM3: syncSnapshot.rainRetentionM3 ?? prev.items.a01_retentionVolumeM3,
        a03_ottvRttvWm2:
          syncSnapshot.ottvWm2 !== undefined ? syncSnapshot.ottvWm2 : prev.items.a03_ottvRttvWm2,
        a04_wwrPercent:
          syncSnapshot.wwrPercent !== undefined
            ? syncSnapshot.wwrPercent
            : prev.items.a04_wwrPercent,
        a06_acTempC: syncSnapshot.acTempC ?? prev.items.a06_acTempC,
        a08_lightingLpdChecked:
          syncSnapshot.lightingPass !== undefined
            ? syncSnapshot.lightingPass
            : prev.items.a08_lightingLpdChecked,
        a13_liftTrafficChecked:
          syncSnapshot.hasElevatorAnalysis !== undefined
            ? syncSnapshot.hasElevatorAnalysis
            : prev.items.a13_liftTrafficChecked,
        a14_liftVvvfChecked:
          syncSnapshot.elevatorVvvf !== undefined
            ? syncSnapshot.elevatorVvvf
            : prev.items.a14_liftVvvfChecked,
        c18_pdamChecked:
          syncSnapshot.pdamActive !== undefined
            ? syncSnapshot.pdamActive
            : prev.items.c18_pdamChecked,
      },
      updatedAtIso: new Date().toISOString(),
    }));
    setStatusNotice(
      "Parameter proyek & hasil hitung MEP (Listrik kVA, OTTV, WWR, Suhu AC, SRAH, LPD, Lift) berhasil disinkronkan ke BGH."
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
    const { items, project } = state;
    switch (ev.def.id) {
      case "BGH-A01":
        return (
          <div className="space-y-2">
            <TriStateChecklistControl
              label="100% air hujan area tapak & bangunan terkelola min. 2 jam (curah hujan 10 tahun)"
              value={items.a01_rainwaterSiteChecked}
              onChange={(v) => updateItems({ a01_rainwaterSiteChecked: v })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-600 shrink-0">Luas Tangkapan (m²):</span>
                <FreeNumberInput
                  min={0}
                  className="h-8 text-right font-mono text-xs bg-white"
                  value={items.a01_catchmentAreaM2 ?? 0}
                  onCommit={(v) => updateItems({ a01_catchmentAreaM2: v > 0 ? v : null })}
                />
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-600 shrink-0">Vol. Tampungan SRAH/Kolam (m³):</span>
                <FreeNumberInput
                  min={0}
                  className="h-8 text-right font-mono text-xs bg-white"
                  value={items.a01_retentionVolumeM3 ?? 0}
                  onCommit={(v) => updateItems({ a01_retentionVolumeM3: v > 0 ? v : null })}
                />
              </div>
            </div>
          </div>
        );

      case "BGH-A02":
        return (
          <TriStateChecklistControl
            label="Penerangan ruang luar dilengkapi saklar otomatis (timer) atau sensor cahaya (photocell)"
            value={items.a02_outdoorAutoLight}
            onChange={(v) => updateItems({ a02_outdoorAutoLight: v })}
          />
        );

      case "BGH-A03":
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
            <div className="text-xs text-slate-700">
              Nilai Akumulasi OTTV &amp; RTTV (Batas Maks: <strong>≤ 35,0 W/m²</strong>)
            </div>
            <div className="flex items-center gap-2">
              <FreeNumberInput
                min={0}
                max={250}
                className="h-8 text-right font-mono text-xs bg-white"
                value={items.a03_ottvRttvWm2 ?? 0}
                onCommit={(v) => updateItems({ a03_ottvRttvWm2: v })}
              />
              <span className="text-xs text-slate-500 shrink-0">W/m²</span>
              {items.a03_ottvRttvWm2 !== null && (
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
        );

      case "BGH-A04":
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
            <div className="text-xs text-slate-700">
              Rasio Jendela terhadap Dinding / WWR (Syarat: <strong>&lt; 30%</strong>)
            </div>
            <div className="flex items-center gap-2">
              <FreeNumberInput
                min={0}
                max={100}
                className="h-8 text-right font-mono text-xs bg-white"
                value={items.a04_wwrPercent ?? 0}
                onCommit={(v) => updateItems({ a04_wwrPercent: v })}
              />
              <span className="text-xs text-slate-500 shrink-0">%</span>
              {items.a04_wwrPercent !== null && (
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
        );

      case "BGH-A05":
        return (
          <TriStateChecklistControl
            label="Koridor, lobby lift & toilet tidak ber-AC dan dilengkapi ventilasi alami atau mekanis"
            value={items.a05_passiveSpaceVentilation}
            onChange={(v) => updateItems({ a05_passiveSpaceVentilation: v })}
          />
        );

      case "BGH-A06":
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-700 shrink-0">Suhu AC (24–26°C):</span>
              <FreeNumberInput
                min={16}
                max={35}
                className="h-8 text-right font-mono text-xs bg-white"
                value={items.a06_acTempC ?? 25}
                onCommit={(v) => updateItems({ a06_acTempC: v })}
              />
              <span className="text-slate-500">°C</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-700 shrink-0">Kelembapan RH (50–70%):</span>
              <FreeNumberInput
                min={20}
                max={95}
                className="h-8 text-right font-mono text-xs bg-white"
                value={items.a06_acRhPercent ?? 60}
                onCommit={(v) => updateItems({ a06_acRhPercent: v })}
              />
              <span className="text-slate-500">%</span>
            </div>
          </div>
        );

      case "BGH-A07": {
        const acStd = AC_EFFICIENCY_STANDARDS[items.a07_acType];
        return (
          <div className="space-y-2">
            <TriStateChecklistControl
              label="Efisiensi mesin AC (COP / kW per TR) memenuhi standar SNI 6390:2020"
              value={items.a07_acEfficiencyChecked}
              onChange={(v) => updateItems({ a07_acEfficiencyChecked: v })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
              <div className="sm:col-span-7">
                <Select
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
                <FreeNumberInput
                  min={1}
                  max={10}
                  className="h-8 text-right font-mono text-xs bg-white"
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
          <TriStateChecklistControl
            label="Daya pencahayaan maksimum (W/m²) & tingkat pencahayaan (Lux) sesuai SNI 6197:2020"
            value={items.a08_lightingLpdChecked}
            onChange={(v) => updateItems({ a08_lightingLpdChecked: v })}
          />
        );

      case "BGH-A09":
        return (
          <TriStateChecklistControl
            label="Terdapat minimal 1 saklar terpisah untuk ruangan dengan luas < 30 m²"
            value={items.a09_switchPer30m2Checked}
            onChange={(v) => updateItems({ a09_switchPer30m2Checked: v })}
          />
        );

      case "BGH-A10":
        return (
          <TriStateChecklistControl
            label="Ruang fungsi tertentu (toilet, rapat, gudang) menggunakan occupancy / motion sensor"
            value={items.a10_occupancySensorChecked}
            onChange={(v) => updateItems({ a10_occupancySensorChecked: v })}
          />
        );

      case "BGH-A11":
        return (
          <TriStateChecklistControl
            label="Grouping/zonasi saklar lampu dipisah antara area cahaya alami dan area tanpa cahaya alami"
            value={items.a11_daylightGroupingChecked}
            onChange={(v) => updateItems({ a11_daylightGroupingChecked: v })}
          />
        );

      case "BGH-A12":
        return (
          <TriStateChecklistControl
            label="Area cahaya alami dilengkapi sensor intensitas cahaya (lux sensor / daylight harvesting)"
            value={items.a12_luxSensorDaylightChecked}
            onChange={(v) => updateItems({ a12_luxSensorDaylightChecked: v })}
          />
        );

      case "BGH-A13":
        return (
          <TriStateChecklistControl
            label="Sudah dilakukan perhitungan traffic analysis lift sesuai SNI 03-6573-2001"
            value={items.a13_liftTrafficChecked}
            onChange={(v) => updateItems({ a13_liftTrafficChecked: v })}
          />
        );

      case "BGH-A14":
        return (
          <TriStateChecklistControl
            label="Unit elevator menggunakan penggerak hemat energi Variable Voltage Variable Frequency (VVVF)"
            value={items.a14_liftVvvfChecked}
            onChange={(v) => updateItems({ a14_liftVvvfChecked: v })}
          />
        );

      case "BGH-A15": {
        const pct = items.a15_energySavingsPercent ?? 0;
        const pts = Math.min(5, Math.floor(Math.max(0, pct) / 2));
        return (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-200 bg-emerald-50/60 p-2.5">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-medium text-emerald-950">Penghematan Energi vs Baseline SNI:</span>
              <FreeNumberInput
                min={0}
                max={100}
                className="h-8 w-24 text-right font-mono text-xs bg-white"
                value={pct}
                onCommit={(v) => updateItems({ a15_energySavingsPercent: v })}
              />
              <span className="text-slate-600">%</span>
            </div>
            <Badge className="bg-emerald-700 text-white font-mono text-xs">
              Poin Otomatis: +{pts} / 5 Poin
            </Badge>
          </div>
        );
      }

      case "BGH-B16":
        return (
          <div className="space-y-2">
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
              onChange={(v) => updateItems({ b16_submeterChecked: v })}
            />
          </div>
        );

      case "BGH-B17":
        return (
          <div className="space-y-2">
            <TriStateChecklistControl
              label="Terdapat rencana pemanfaatan energi terbarukan (PLTS Atap / Solar PV)"
              value={items.b17_renewableChecked}
              onChange={(v) => updateItems({ b17_renewableChecked: v })}
            />
            {items.b17_renewableChecked && (
              <div className="flex items-center gap-2 text-xs pl-1">
                <span className="text-slate-700">Kapasitas Rencana PLTS (Opsional):</span>
                <FreeNumberInput
                  min={0}
                  max={50000}
                  className="h-8 w-28 text-right font-mono text-xs bg-white"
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
          <TriStateChecklistControl
            label="Menggunakan sumber air bersih PDAM atau perusahaan air minum berizin"
            value={items.c18_pdamChecked}
            onChange={(v) => updateItems({ c18_pdamChecked: v })}
          />
        );

      case "BGH-C19":
        return (
          <TriStateChecklistControl
            label="Terdapat sistem pemanenan & pengolahan air hujan (Rainwater Harvesting)"
            value={items.c19_rainwaterHarvestChecked}
            onChange={(v) => updateItems({ c19_rainwaterHarvestChecked: v })}
          />
        );

      case "BGH-C20":
        return (
          <div className="space-y-2">
            <TriStateChecklistControl
              label="Memanfaatkan air daur ulang dari air bekas (Grey Water)"
              value={items.c20_greyWaterChecked}
              onChange={(v) => updateItems({ c20_greyWaterChecked: v })}
            />
            <label
              className={`flex items-center justify-between rounded border px-3 py-1.5 text-xs cursor-pointer ${
                items.c20_greyWaterChecked
                  ? "border-emerald-300 bg-emerald-50/70 text-emerald-950"
                  : "border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed"
              }`}
            >
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  disabled={!items.c20_greyWaterChecked}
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
            <TriStateChecklistControl
              label="Memanfaatkan air daur ulang dari air kotor (Black Water)"
              value={items.c21_blackWaterChecked}
              onChange={(v) => updateItems({ c21_blackWaterChecked: v })}
            />
            <label
              className={`flex items-center justify-between rounded border px-3 py-1.5 text-xs cursor-pointer ${
                items.c21_blackWaterChecked
                  ? "border-emerald-300 bg-emerald-50/70 text-emerald-950"
                  : "border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed"
              }`}
            >
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  disabled={!items.c21_blackWaterChecked}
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
          <TriStateChecklistControl
            label="Terpasang meter air di setiap titik keluaran sistem air tanah"
            value={items.c22_groundwaterMeterChecked}
            onChange={(v) => updateItems({ c22_groundwaterMeterChecked: v })}
          />
        );

      case "BGH-C23":
        return (
          <TriStateChecklistControl
            label="Terdapat perhitungan penghematan konsumsi air dalam bentuk Neraca Air (Water Balance)"
            value={items.c23_waterBalanceChecked}
            onChange={(v) => updateItems({ c23_waterBalanceChecked: v })}
          />
        );

      case "BGH-C24": {
        const tot = items.c24_totalFixtures ?? 0;
        const eff = items.c24_efficientFixtures ?? 0;
        const pct = tot > 0 ? (Math.min(eff, tot) / tot) * 100 : 0;
        return (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center rounded border border-slate-200 bg-slate-50/70 p-2.5 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-600 shrink-0">Total Fixture:</span>
              <FreeNumberInput
                min={0}
                integer
                className="h-8 text-right font-mono text-xs bg-white"
                value={tot}
                onCommit={(v) => updateItems({ c24_totalFixtures: v > 0 ? v : null })}
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-600 shrink-0">Hemat Air:</span>
              <FreeNumberInput
                min={0}
                integer
                className="h-8 text-right font-mono text-xs bg-white"
                value={eff}
                onCommit={(v) => updateItems({ c24_efficientFixtures: v })}
              />
            </div>
            <div className="text-right font-mono font-bold text-emerald-800">
              {tot > 0 ? `${formatNum(pct, 1)}% (Syarat ≥ 25%)` : "Belum dihitung"}
            </div>
          </div>
        );
      }

      case "BGH-D25":
        return (
          <TriStateChecklistControl
            label="Setiap ruangan dirancang memiliki ventilasi & suplai fresh air sesuai SNI 03-6572-2001"
            value={items.d25_freshAirChecked}
            onChange={(v) => updateItems({ d25_freshAirChecked: v })}
          />
        );

      case "BGH-D26":
        return (
          <TriStateChecklistControl
            label="Ruang padat tertutup dilengkapi sensor CO2 + alarm & ventilasi mekanis (≤ 1000 ppm)"
            value={items.d26_co2SensorDenseChecked}
            onChange={(v) => updateItems({ d26_co2SensorDenseChecked: v })}
          />
        );

      case "BGH-D27":
        return (
          <TriStateChecklistControl
            label="Area parkir tertutup (bukaan < 3 sisi) dilengkapi sensor CO + alarm & jet fan (≤ 25 ppm)"
            value={items.d27_coSensorParkingChecked}
            onChange={(v) => updateItems({ d27_coSensorParkingChecked: v })}
          />
        );

      case "BGH-D28":
        return (
          <div className="space-y-1.5">
            <Select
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
          <TriStateChecklistControl
            label="Saluran ke jaringan kota/komunal dilengkapi bak kontrol, grease trap & bar screen"
            value={items.e29_preTreatmentChecked}
            onChange={(v) => updateItems({ e29_preTreatmentChecked: v })}
          />
        );

      case "BGH-E30":
        return (
          <TriStateChecklistControl
            label="Bangunan memiliki fasilitas IPAL / STP lengkap (pra-pengolahan, biologi/kimia & lumpur)"
            value={items.e30_fullStpChecked}
            onChange={(v) => updateItems({ e30_fullStpChecked: v })}
          />
        );

      case "BGH-E31": {
        const selectedFuncs = items.e31_recycleFunctions ?? [];
        const toggleFunc = (id: string) => {
          const exists = selectedFuncs.includes(id);
          const next = exists
            ? selectedFuncs.filter((x) => x !== id)
            : [...selectedFuncs, id];
          updateItems({ e31_recycleFunctions: next });
        };
        return (
          <div className="space-y-2">
            <TriStateChecklistControl
              label="Kualitas efluen IPAL memenuhi baku mutu peraturan perundang-undangan"
              value={items.e31_effluentStandardChecked}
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
                      className={`flex items-center gap-2 rounded border px-2.5 py-1.5 text-xs cursor-pointer transition-colors ${
                        active
                          ? "border-emerald-500 bg-emerald-50 text-emerald-950 font-medium"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="checkbox"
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
              {syncSnapshot && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleSyncFromMepModules}
                  className="h-8 text-xs border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>Tarik Data Hitung MEP</span>
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => exportBghToCsv(state, assessment)}
                className="h-8 text-xs bg-white"
              >
                <Download className="h-3.5 w-3.5" />
                <span>CSV</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => exportBghToExcel(state, assessment)}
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

          {/* Input Data Proyek */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Nama Proyek
              </label>
              <Input
                className="h-8 text-xs bg-white"
                value={state.project.projectName}
                onChange={(e) => updateProject({ projectName: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Lokasi Kota / Provinsi
              </label>
              <Input
                className="h-8 text-xs bg-white"
                value={state.project.location}
                onChange={(e) => updateProject({ location: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Luas Lantai Total (m²)
              </label>
              <FreeNumberInput
                min={10}
                className="h-8 text-right font-mono text-xs bg-white"
                value={state.project.totalFloorAreaM2}
                onCommit={(v) => updateProject({ totalFloorAreaM2: v })}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Kapasitas Listrik Utama (kVA)
              </label>
              <FreeNumberInput
                min={1}
                className="h-8 text-right font-mono text-xs bg-white"
                value={state.project.mainElectricalKva}
                onCommit={(v) => updateProject({ mainElectricalKva: v })}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Jumlah Lantai
              </label>
              <FreeNumberInput
                min={1}
                integer
                className="h-8 text-right font-mono text-xs bg-white"
                value={state.project.floorCount}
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
          state={state}
          assessment={assessment}
          rksNarrative={rksNarrative}
        />
      </div>
    </div>
  );
}
