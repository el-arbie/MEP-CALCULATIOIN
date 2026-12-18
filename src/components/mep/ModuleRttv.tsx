"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Download,
  Flame,
  Info,
  Layers,
  Link2,
  Plus,
  Printer,
  RotateCcw,
  Sun,
  Trash2,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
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
  calculateRttv,
  createDefaultRttvConfig,
  createDefaultRttvZone,
  exportRttvToCsv,
  RTTV_ABSORPTANCE_PRESETS,
  RTTV_MAX_LIMIT_WM2,
  RTTV_ROOF_U_PRESETS,
  RTTV_SKYLIGHT_SC_PRESETS,
  RTTV_SKYLIGHT_U_PRESETS,
  RTTV_SOLAR_FACTOR_PRESETS,
  RTTV_STORAGE_KEY,
  RTTV_TDEK_PRESETS,
  type RttvPresetOption,
  type RttvProjectConfig,
  type RttvZoneInput,
} from "@/lib/sni/rttv";
import { formatInt, formatNum } from "@/lib/utils";
import { FormulaStepsAccordion } from "./FormulaStepsAccordion";
import { FreeNumberInput } from "./FreeNumberInput";
import { RttvPrintableReport } from "./RttvPrintableReport";

interface ModuleRttvProps {
  projectName?: string;
  projectLocation?: string;
  syncedRoofAreaM2?: number;
}

function PresetWithNumericField({
  label,
  unit,
  presetId,
  options,
  numericValue,
  min,
  max,
  onSelectPreset,
  onCommitNumeric,
}: {
  label: string;
  unit?: string;
  presetId: string;
  options: RttvPresetOption[];
  numericValue: number;
  min: number;
  max: number;
  onSelectPreset: (id: string, presetVal: number) => void;
  onCommitNumeric: (next: number) => void;
}) {
  return (
    <div className="space-y-1">
      <label className="block text-[11px] font-semibold text-slate-700">{label}</label>
      <div className="grid grid-cols-12 gap-1.5 items-center">
        <div className="col-span-8">
          <Select
            value={presetId}
            onValueChange={(id) => {
              const found = options.find((o) => o.id === id);
              onSelectPreset(id, found ? found.value : numericValue);
            }}
          >
            <SelectTrigger className="h-8 bg-white text-[11px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {options.map((opt) => (
                <SelectItem key={opt.id} value={opt.id}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="col-span-4 flex items-center gap-1">
          <FreeNumberInput
            min={min}
            max={max}
            className="h-8 text-right font-mono text-xs bg-white"
            value={numericValue}
            onCommit={onCommitNumeric}
          />
          {unit && <span className="text-[10px] font-mono text-slate-500 shrink-0">{unit}</span>}
        </div>
      </div>
    </div>
  );
}

export function ModuleRttv({
  projectName,
  projectLocation,
  syncedRoofAreaM2,
}: ModuleRttvProps) {
  const [config, setConfig] = useState<RttvProjectConfig>(() =>
    createDefaultRttvConfig({
      projectName,
      location: projectLocation,
      totalRoofAreaM2: syncedRoofAreaM2,
    })
  );
  const [hydrated, setHydrated] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const printRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `RTTV-SNI6389_${config.projectName}`,
  });

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RTTV_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as RttvProjectConfig;
        if (parsed && Array.isArray(parsed.zones) && parsed.zones.length > 0) {
          setConfig(parsed);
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
      window.localStorage.setItem(RTTV_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore quota exceeded
    }
  }, [config, hydrated]);

  const result = useMemo(() => calculateRttv(config.zones), [config.zones]);

  const updateZone = (id: string, patch: Partial<RttvZoneInput>) => {
    setConfig((prev) => ({
      ...prev,
      zones: prev.zones.map((z) => (z.id === id ? { ...z, ...patch } : z)),
      updatedAtIso: new Date().toISOString(),
    }));
  };

  const handleAddZone = (kind: "dak_beton" | "metal_insulated" | "skylight_atrium") => {
    setConfig((prev) => ({
      ...prev,
      zones: [...prev.zones, createDefaultRttvZone(kind, 250)],
      updatedAtIso: new Date().toISOString(),
    }));
  };

  const handleRemoveZone = (id: string) => {
    if (config.zones.length <= 1) return;
    setConfig((prev) => ({
      ...prev,
      zones: prev.zones.filter((z) => z.id !== id),
      updatedAtIso: new Date().toISOString(),
    }));
  };

  const handleSyncRoofAreaFromL01 = () => {
    if (!syncedRoofAreaM2 || syncedRoofAreaM2 <= 0) return;
    const totalNow = Math.max(1, config.zones.reduce((s, z) => s + z.totalRoofAreaAoM2, 0));
    const scale = syncedRoofAreaM2 / totalNow;
    setConfig((prev) => ({
      ...prev,
      projectName: projectName ?? prev.projectName,
      location: projectLocation ?? prev.location,
      zones: prev.zones.map((z) => {
        const nextAo = Math.max(10, Number((z.totalRoofAreaAoM2 * scale).toFixed(1)));
        const nextAs = Number(Math.min(nextAo, z.skylightAreaAsM2 * scale).toFixed(1));
        return {
          ...z,
          totalRoofAreaAoM2: nextAo,
          skylightAreaAsM2: nextAs,
        };
      }),
      updatedAtIso: new Date().toISOString(),
    }));
    setNotice(
      `Luas total zona atap (Σ Ao) disinkronkan proporsional ke Luas Atap Global L-01 = ${formatInt(
        syncedRoofAreaM2
      )} m².`
    );
  };

  const handleResetDefault = () => {
    setConfig(
      createDefaultRttvConfig({
        projectName,
        location: projectLocation,
        totalRoofAreaM2: syncedRoofAreaM2,
      })
    );
    setNotice("Konfigurasi zona atap RTTV dikembalikan ke default.");
  };

  const chartData = result.zones.map((z, idx) => ({
    zona: `Z${idx + 1}: ${z.zone.zoneName.slice(0, 18)}`,
    "Konduksi Atap (Qr)": Number(z.qrWm2.toFixed(2)),
    "Konduksi Skylight (Qs_k)": Number(z.qsKondWm2.toFixed(2)),
    "Radiasi Skylight (Qs_r)": Number(z.qsRadWm2.toFixed(2)),
  }));

  return (
    <div className="space-y-4">
      {/* Header & Project Info */}
      <Card className="border-slate-200 bg-gradient-to-br from-white via-sky-50/40 to-slate-50 shadow-sm">
        <CardHeader className="border-b border-slate-200/80 pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-sky-700 text-white shadow-xs">
                  <Layers className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base sm:text-lg text-slate-900">
                      Kalkulator RTTV (Roof Thermal Transfer Value)
                    </CardTitle>
                    <Badge className="bg-sky-700 text-white font-mono text-[10px]">
                      SNI 6389:2011 / 6389:2020
                    </Badge>
                    <Badge variant="outline" className="bg-white font-mono text-[10px] border-slate-300 text-slate-700">
                      Permen PUPR 21/2021 · Maks ≤ 35 W/m²
                    </Badge>
                  </div>
                  <CardDescription className="text-xs mt-0.5">
                    Perhitungan perpindahan termal selubung atap masif &amp; skylight ber-AC untuk perencanaan material atap, insulasi, dan audit BGH.
                  </CardDescription>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {syncedRoofAreaM2 !== undefined && syncedRoofAreaM2 > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleSyncRoofAreaFromL01}
                  className="h-8 text-xs border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>Tarik Luas Atap L-01 ({formatInt(syncedRoofAreaM2)} m²)</span>
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => exportRttvToCsv(config, result)}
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
                onClick={handleResetDefault}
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
                value={config.projectName}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    projectName: e.target.value,
                    updatedAtIso: new Date().toISOString(),
                  }))
                }
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Lokasi Proyek
              </label>
              <Input
                className="h-8 text-xs bg-white"
                value={config.location}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    location: e.target.value,
                    updatedAtIso: new Date().toISOString(),
                  }))
                }
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 4 Kartu Ringkasan KPI RTTV */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card
          className={
            result.sniStatus === "PASS"
              ? "border-emerald-300 bg-emerald-50/50 shadow-xs"
              : "border-rose-300 bg-rose-50/60 shadow-xs"
          }
        >
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              <span>RTTV Total Bangunan</span>
              {result.sniStatus === "PASS" ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-rose-600" />
              )}
            </div>
            <div className="flex items-baseline gap-2">
              <span
                className={`font-mono text-2xl font-bold tabular-nums ${
                  result.sniStatus === "PASS" ? "text-emerald-800" : "text-rose-800"
                }`}
              >
                {formatNum(result.overallRttvWm2, 2)}
              </span>
              <span className="text-xs text-slate-600">W/m²</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Badge
                className={`text-[10px] font-bold ${
                  result.sniStatus === "PASS" ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"
                }`}
              >
                {result.sniStatus === "PASS" ? "MEMENUHI ≤ 35 W/m²" : "MELEBIHI > 35 W/m²"}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white shadow-xs">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <span>Total Luas Atap (Σ Ao)</span>
              <Building2 className="h-4 w-4 text-sky-600" />
            </div>
            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatNum(result.totalAoM2, 0)}{" "}
              <span className="text-xs font-medium text-slate-500">m²</span>
            </div>
            <p className="text-[11px] text-slate-500">
              Masif Ar: {formatInt(result.totalArM2)} m² · Skylight As: {formatInt(result.totalAsM2)} m² (SR {formatNum(result.overallSkylightRatioPct, 1)}%)
            </p>
          </CardContent>
        </Card>

        <Card className="border-sky-200 bg-sky-50/40 shadow-xs">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-sky-900">
              <span>Perolehan Kalor Atap</span>
              <Flame className="h-4 w-4 text-sky-700" />
            </div>
            <div className="font-mono text-2xl font-bold text-sky-950 tabular-nums">
              {formatNum(result.totalHeatGainWatt / 1000, 2)}{" "}
              <span className="text-xs font-medium text-sky-700">kW</span>
            </div>
            <p className="text-[11px] text-sky-800">
              Qr: {formatNum(result.weightedQrWm2, 1)} · Qs_k: {formatNum(result.weightedQsKondWm2, 1)} · Qs_r: {formatNum(result.weightedQsRadWm2, 1)} W/m²
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white shadow-xs">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <span>Kepatuhan Zona Atap</span>
              <Sun className="h-4 w-4 text-amber-500" />
            </div>
            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {result.passedZonesCount}{" "}
              <span className="text-xs font-medium text-slate-500">/ {result.zones.length} zona</span>
            </div>
            <p className="text-[11px] text-slate-500">
              Lolos ambang batas SNI ≤ {RTTV_MAX_LIMIT_WM2} W/m²
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Grafik Perbandingan Komponen RTTV per Zona */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader className="pb-2 pt-3 px-4">
          <CardTitle className="text-sm text-slate-900">
            Grafik Kontribusi Beban Termal Atap per Zona vs Batas SNI ({RTTV_MAX_LIMIT_WM2} W/m²)
          </CardTitle>
          <CardDescription className="text-[11px]">
            Perbandingan Qr (Konduksi Atap Masif), Qs_kond (Konduksi Skylight), dan Qs_rad (Radiasi Matahari Skylight) dalam satuan W/m².
          </CardDescription>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 18, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="zona" tick={{ fontSize: 10 }} />
                <YAxis
                  tick={{ fontSize: 10 }}
                  domain={[
                    0,
                    (dataMax: number) =>
                      Math.max(40, Math.ceil((Math.max(dataMax, RTTV_MAX_LIMIT_WM2) * 1.12) / 5) * 5),
                  ]}
                />
                <Tooltip contentStyle={{ fontSize: "11px" }} />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <ReferenceLine
                  y={RTTV_MAX_LIMIT_WM2}
                  stroke="#dc2626"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  label={{
                    value: `Batas Maks ${RTTV_MAX_LIMIT_WM2} W/m²`,
                    position: "insideTopRight",
                    fill: "#dc2626",
                    fontSize: 10,
                    fontWeight: 600,
                  }}
                />
                <Bar dataKey="Konduksi Atap (Qr)" stackId="a" fill="#0284c7" />
                <Bar dataKey="Konduksi Skylight (Qs_k)" stackId="a" fill="#f59e0b" />
                <Bar dataKey="Radiasi Skylight (Qs_r)" stackId="a" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Builder Input Multi-Zona Atap */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader className="border-b border-slate-100 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm sm:text-base text-slate-900">
                1. Input Konstruksi Atap &amp; Skylight (Multi-Zona Atap)
              </CardTitle>
              <CardDescription className="text-xs">
                Tambahkan setiap elevasi atau jenis konstruksi atap bangunan yang menaungi ruang ber-AC.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleAddZone("dak_beton")}
                className="h-7 px-2 text-[11px] border-sky-200 bg-sky-50/70 text-sky-900"
              >
                + Dak Beton
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleAddZone("metal_insulated")}
                className="h-7 px-2 text-[11px] border-sky-200 bg-sky-50/70 text-sky-900"
              >
                + Atap Metal
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleAddZone("skylight_atrium")}
                className="h-7 px-2 text-[11px] border-sky-200 bg-sky-50/70 text-sky-900"
              >
                + Atap Skylight
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => handleAddZone("dak_beton")}
                className="h-7 px-2.5 text-[11px] bg-sky-700 hover:bg-sky-600 text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Zona</span>
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 space-y-4">
          {result.zones.map((zRes, idx) => {
            const z = zRes.zone;
            const hasSkylight = z.skylightAreaAsM2 > 0;
            return (
              <div
                key={z.id}
                className={`rounded-lg border p-3.5 space-y-3 ${
                  zRes.sniStatus === "PASS"
                    ? "border-slate-200 bg-slate-50/40"
                    : "border-rose-200 bg-rose-50/30"
                }`}
              >
                {/* Zone Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
                  <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
                    <Badge className="bg-slate-900 text-white font-mono text-[10px]">
                      Zona #{idx + 1}
                    </Badge>
                    <Input
                      className="h-8 text-xs font-semibold bg-white max-w-xs"
                      value={z.zoneName}
                      onChange={(e) => updateZone(z.id, { zoneName: e.target.value })}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-800">
                      RTTV: {formatNum(zRes.rttvWm2, 2)} W/m²
                    </span>
                    <Badge
                      className={`text-[10px] font-bold ${
                        zRes.sniStatus === "PASS"
                          ? "bg-emerald-600 text-white"
                          : "bg-rose-600 text-white"
                      }`}
                    >
                      {zRes.sniStatus === "PASS" ? "LOLOS ≤ 35" : "OVER > 35"}
                    </Badge>
                    <button
                      type="button"
                      disabled={result.zones.length <= 1}
                      onClick={() => handleRemoveZone(z.id)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                      title="Hapus zona atap"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Geometri Ao, As, Ar */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Luas Total Atap (Ao) [m²]
                    </label>
                    <FreeNumberInput
                      min={1}
                      max={200000}
                      className="h-8 text-right font-mono text-xs bg-white"
                      value={z.totalRoofAreaAoM2}
                      onCommit={(v) =>
                        updateZone(z.id, {
                          totalRoofAreaAoM2: Math.max(1, v),
                          skylightAreaAsM2: Math.min(Math.max(1, v), z.skylightAreaAsM2),
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Luas Skylight (As) [m²]
                    </label>
                    <FreeNumberInput
                      min={0}
                      max={z.totalRoofAreaAoM2}
                      className="h-8 text-right font-mono text-xs bg-white"
                      value={z.skylightAreaAsM2}
                      onCommit={(v) =>
                        updateZone(z.id, {
                          skylightAreaAsM2: Math.min(z.totalRoofAreaAoM2, Math.max(0, v)),
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Atap Masif (Ar = Ao - As) [m²]
                    </label>
                    <Input
                      readOnly
                      disabled
                      value={formatNum(zRes.opaqueArM2, 1)}
                      className="h-8 text-right font-mono text-xs bg-slate-100 text-slate-700"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Skylight Ratio (SR = As / Ao)
                    </label>
                    <Input
                      readOnly
                      disabled
                      value={`${formatNum(zRes.skylightRatioPct, 2)}%`}
                      className="h-8 text-right font-mono text-xs bg-slate-100 text-slate-700"
                    />
                  </div>
                </div>

                {/* Properti Termal Atap Masif */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                  <PresetWithNumericField
                    label="Absorbtansi Radiasi Matahari (α)"
                    presetId={z.absorptancePresetId}
                    options={RTTV_ABSORPTANCE_PRESETS}
                    numericValue={z.alpha}
                    min={0.1}
                    max={1.0}
                    onSelectPreset={(id, val) =>
                      updateZone(z.id, { absorptancePresetId: id, alpha: val })
                    }
                    onCommitNumeric={(val) =>
                      updateZone(z.id, { absorptancePresetId: "custom", alpha: val })
                    }
                  />
                  <PresetWithNumericField
                    label="Transmitansi Atap Masif (Ur)"
                    unit="W/m²K"
                    presetId={z.roofUPresetId}
                    options={RTTV_ROOF_U_PRESETS}
                    numericValue={z.roofUrWm2K}
                    min={0.1}
                    max={10}
                    onSelectPreset={(id, val) =>
                      updateZone(z.id, { roofUPresetId: id, roofUrWm2K: val })
                    }
                    onCommitNumeric={(val) =>
                      updateZone(z.id, { roofUPresetId: "custom", roofUrWm2K: val })
                    }
                  />
                  <PresetWithNumericField
                    label="Beda Temp. Ekuivalen Atap (TDEk)"
                    unit="K"
                    presetId={z.tdekPresetId}
                    options={RTTV_TDEK_PRESETS}
                    numericValue={z.tdEkK}
                    min={1}
                    max={40}
                    onSelectPreset={(id, val) =>
                      updateZone(z.id, { tdekPresetId: id, tdEkK: val })
                    }
                    onCommitNumeric={(val) =>
                      updateZone(z.id, { tdekPresetId: "custom", tdEkK: val })
                    }
                  />
                </div>

                {/* Spesifikasi Skylight (aktif bila As > 0) */}
                {hasSkylight ? (
                  <div className="rounded-md border border-amber-200 bg-amber-50/50 p-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-amber-950">
                      <span className="inline-flex items-center gap-1.5">
                        <Sun className="h-3.5 w-3.5 text-amber-600" />
                        Spesifikasi Fenestrasi Skylight Atap (As = {formatNum(zRes.skylightAsM2, 1)} m²)
                      </span>
                      <span className="font-mono text-[10px]">
                        Qs_kond = {formatInt(zRes.qsKondWatt)} W · Qs_rad = {formatInt(zRes.qsRadWatt)} W
                      </span>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      <PresetWithNumericField
                        label="Transmitansi Termal Skylight (Us)"
                        unit="W/m²K"
                        presetId={z.skylightUPresetId}
                        options={RTTV_SKYLIGHT_U_PRESETS}
                        numericValue={z.skylightUsWm2K}
                        min={0.5}
                        max={10}
                        onSelectPreset={(id, val) =>
                          updateZone(z.id, { skylightUPresetId: id, skylightUsWm2K: val })
                        }
                        onCommitNumeric={(val) =>
                          updateZone(z.id, { skylightUPresetId: "custom", skylightUsWm2K: val })
                        }
                      />
                      <PresetWithNumericField
                        label="Shading Coefficient Skylight (SC)"
                        presetId={z.skylightScPresetId}
                        options={RTTV_SKYLIGHT_SC_PRESETS}
                        numericValue={z.skylightSc}
                        min={0.05}
                        max={1.0}
                        onSelectPreset={(id, val) =>
                          updateZone(z.id, { skylightScPresetId: id, skylightSc: val })
                        }
                        onCommitNumeric={(val) =>
                          updateZone(z.id, { skylightScPresetId: "custom", skylightSc: val })
                        }
                      />
                      <PresetWithNumericField
                        label="Solar Factor Atap (SF)"
                        unit="W/m²"
                        presetId={z.solarFactorPresetId}
                        options={RTTV_SOLAR_FACTOR_PRESETS}
                        numericValue={z.solarFactorSfWm2}
                        min={50}
                        max={600}
                        onSelectPreset={(id, val) =>
                          updateZone(z.id, { solarFactorPresetId: id, solarFactorSfWm2: val })
                        }
                        onCommitNumeric={(val) =>
                          updateZone(z.id, { solarFactorPresetId: "custom", solarFactorSfWm2: val })
                        }
                      />
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Beda Temperatur Fenestrasi Atap (ΔT) [Konstanta SNI = 5 K]
                        </label>
                        <div className="flex items-center gap-2">
                          <FreeNumberInput
                            min={1}
                            max={20}
                            className="h-8 text-right font-mono text-xs bg-white"
                            value={z.deltaTK}
                            onCommit={(v) => updateZone(z.id, { deltaTK: v })}
                          />
                          <span className="text-[11px] font-mono text-slate-600 shrink-0">K</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 px-1">
                    <Info className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span>
                      Parameter Skylight tidak aktif karena As = 0 m² (isi Luas Skylight &gt; 0 untuk mengaktifkan).
                    </span>
                  </div>
                )}

                {/* Live Per-Zone Result Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-white border border-slate-200 px-3 py-1.5 text-[11px]">
                  <span className="font-mono text-slate-700">
                    Qr = <strong>{formatInt(zRes.qrWatt)} W</strong> ({formatNum(zRes.qrWm2, 2)} W/m²)
                    {hasSkylight && (
                      <>
                        {" "}
                        · Qs_kond = <strong>{formatInt(zRes.qsKondWatt)} W</strong> · Qs_rad ={" "}
                        <strong>{formatInt(zRes.qsRadWatt)} W</strong>
                      </>
                    )}
                  </span>
                  <span className="text-slate-600">{zRes.recommendation}</span>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Tabel Rekapitulasi Multi-Zona & Langkah Rumus */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader className="border-b border-slate-100 pb-3">
          <CardTitle className="text-sm sm:text-base text-slate-900">
            2. Tabel Rekapitulasi Evaluasi RTTV &amp; Substitusi Rumus SNI 6389
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-slate-900 text-white text-[11px]">
                  <th className="px-2.5 py-2 text-left">Zona Atap</th>
                  <th className="px-2.5 py-2 text-right">Ao (m²)</th>
                  <th className="px-2.5 py-2 text-right">As (m²)</th>
                  <th className="px-2.5 py-2 text-right">Ar (m²)</th>
                  <th className="px-2.5 py-2 text-right">SR (%)</th>
                  <th className="px-2.5 py-2 text-right">Qr (W)</th>
                  <th className="px-2.5 py-2 text-right">Qs_k (W)</th>
                  <th className="px-2.5 py-2 text-right">Qs_r (W)</th>
                  <th className="px-2.5 py-2 text-right">RTTV (W/m²)</th>
                  <th className="px-2.5 py-2 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {result.zones.map((z) => (
                  <tr key={z.zone.id} className="hover:bg-slate-50">
                    <td className="px-2.5 py-2 font-medium text-slate-900">{z.zone.zoneName}</td>
                    <td className="px-2.5 py-2 text-right font-mono">{formatNum(z.totalAoM2, 1)}</td>
                    <td className="px-2.5 py-2 text-right font-mono">{formatNum(z.skylightAsM2, 1)}</td>
                    <td className="px-2.5 py-2 text-right font-mono">{formatNum(z.opaqueArM2, 1)}</td>
                    <td className="px-2.5 py-2 text-right font-mono">{formatNum(z.skylightRatioPct, 1)}%</td>
                    <td className="px-2.5 py-2 text-right font-mono">{formatInt(z.qrWatt)}</td>
                    <td className="px-2.5 py-2 text-right font-mono">{formatInt(z.qsKondWatt)}</td>
                    <td className="px-2.5 py-2 text-right font-mono">{formatInt(z.qsRadWatt)}</td>
                    <td className="px-2.5 py-2 text-right font-mono font-bold">
                      {formatNum(z.rttvWm2, 2)}
                    </td>
                    <td className="px-2.5 py-2 text-center">
                      <Badge
                        className={`text-[10px] ${
                          z.sniStatus === "PASS" ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"
                        }`}
                      >
                        {z.sniStatus}
                      </Badge>
                    </td>
                  </tr>
                ))}
                <tr className="bg-sky-50 font-bold text-slate-900">
                  <td className="px-2.5 py-2">TOTAL TERTIMBANG BANGUNAN</td>
                  <td className="px-2.5 py-2 text-right font-mono">{formatNum(result.totalAoM2, 1)}</td>
                  <td className="px-2.5 py-2 text-right font-mono">{formatNum(result.totalAsM2, 1)}</td>
                  <td className="px-2.5 py-2 text-right font-mono">{formatNum(result.totalArM2, 1)}</td>
                  <td className="px-2.5 py-2 text-right font-mono">{formatNum(result.overallSkylightRatioPct, 1)}%</td>
                  <td className="px-2.5 py-2 text-right font-mono">{formatInt(result.totalQrWatt)}</td>
                  <td className="px-2.5 py-2 text-right font-mono">{formatInt(result.totalQsKondWatt)}</td>
                  <td className="px-2.5 py-2 text-right font-mono">{formatInt(result.totalQsRadWatt)}</td>
                  <td className="px-2.5 py-2 text-right font-mono">{formatNum(result.overallRttvWm2, 2)}</td>
                  <td className="px-2.5 py-2 text-center">
                    <Badge
                      className={`text-[10px] ${
                        result.sniStatus === "PASS" ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"
                      }`}
                    >
                      {result.sniStatus}
                    </Badge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <FormulaStepsAccordion
            sniRefs={["SNI 6389:2011", "SNI 6389:2020", "Permen PUPR No. 21/2021"]}
            steps={result.steps}
          />
        </CardContent>
      </Card>

      {/* Hidden Print Report */}
      <div className="hidden print:block">
        <RttvPrintableReport ref={printRef} config={config} result={result} />
      </div>
    </div>
  );
}
