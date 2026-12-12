"use client";

import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Link2,
  Plus,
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
import { Switch } from "@/components/ui/switch";
import {
  OTTV_ABSORPTANCE_PRESETS,
  OTTV_GLAZING_PRESETS,
  OTTV_MAX_LIMIT_WM2,
  OTTV_SHADING_OPTIONS,
  OTTV_SOLAR_FACTORS,
  OTTV_WALL_PRESETS,
} from "@/lib/sni/presets";
import type {
  OttvFacadeInput,
  OttvInput,
  OttvOrientationId,
  OttvResult,
} from "@/lib/sni/types";
import { formatInt, formatNum } from "@/lib/utils";
import { FieldRow } from "./FieldRow";
import { FormulaStepsAccordion } from "./FormulaStepsAccordion";
import { MetricBox } from "./MetricBox";

interface ModuleL16OttvProps {
  value: OttvInput;
  result: OttvResult;
  syncedFloorAreaM2: number;
  syncedFloorCount: number;
  syncedWwrPct: number;
  onChange: (next: OttvInput) => void;
}

const ORIENTATION_KEYS: OttvOrientationId[] = ["U", "TL", "T", "TG", "S", "BD", "B", "BL"];

export function ModuleL16Ottv({
  value,
  result,
  syncedFloorAreaM2,
  syncedFloorCount,
  syncedWwrPct,
  onChange,
}: ModuleL16OttvProps) {
  const applyMaterialDefaultsToAllFacades = (nextBase: Partial<OttvInput>) => {
    const merged: OttvInput = {
      ...value,
      ...nextBase,
    };
    onChange({
      ...merged,
      facades: merged.facades.map((f) => ({
        ...f,
        wallUValueWm2K: merged.wallUValueWm2K,
        wallAbsorptanceAlpha: merged.wallAbsorptanceAlpha,
        tdEkK: merged.tdEkK,
        windowUValueWm2K: merged.windowUValueWm2K,
        deltaTK: merged.deltaTK,
        shadingCoeffSc: merged.shadingCoeffSc,
        externalShadingFactor: merged.externalShadingFactor,
      })),
    });
  };

  const updateFacade = (id: string, patch: Partial<OttvFacadeInput>) => {
    onChange({
      ...value,
      facades: value.facades.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    });
  };

  const handleAddFacade = () => {
    const used = new Set(value.facades.map((f) => f.orientation));
    const nextOrient = ORIENTATION_KEYS.find((k) => !used.has(k)) ?? "TL";
    const refFacade = value.facades[0];
    const newFacade: OttvFacadeInput = {
      id: `facade-${Date.now()}`,
      orientation: nextOrient,
      grossWallAreaM2: refFacade ? refFacade.grossWallAreaM2 : 240,
      windowAreaM2: refFacade ? Number((refFacade.grossWallAreaM2 * 0.3).toFixed(1)) : 72,
      wallUValueWm2K: value.wallUValueWm2K,
      wallAbsorptanceAlpha: value.wallAbsorptanceAlpha,
      tdEkK: value.tdEkK,
      windowUValueWm2K: value.windowUValueWm2K,
      deltaTK: value.deltaTK,
      shadingCoeffSc: value.shadingCoeffSc,
      externalShadingFactor: value.externalShadingFactor,
    };
    onChange({
      ...value,
      facades: [...value.facades, newFacade],
    });
  };

  const handleRemoveFacade = (id: string) => {
    if (value.facades.length <= 1) return;
    onChange({
      ...value,
      facades: value.facades.filter((f) => f.id !== id),
    });
  };

  const chartData = result.facades.map((f) => ({
    name: `${f.orientation} (${formatNum(f.wwr * 100, 0)}%)`,
    "Konduksi Dinding": f.wallConductionWm2,
    "Konduksi Kaca": f.fenConductionWm2,
    "Radiasi Matahari": f.solarRadiationWm2,
    total: f.ottvWm2,
  }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* INPUT MATERIAL & PARAMETER SNI */}
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Sun className="h-4 w-4 text-sky-600" />
                Parameter Selubung Bangunan (OTTV)
              </CardTitle>
              <Badge variant="outline" className="font-mono text-[10px]">
                LAMPIRAN - 16 · SNI 6389:2020
              </Badge>
            </div>
            <CardDescription>
              Overall Thermal Transfer Value (OTTV ≤ {OTTV_MAX_LIMIT_WM2} W/m²) untuk konservasi energi selubung bangunan ber-AC
            </CardDescription>
          </CardHeader>

          <CardContent className="p-4 space-y-3.5">
            <div className="rounded-md border border-sky-200 bg-sky-50/70 p-2.5">
              <label className="flex items-center justify-between text-xs font-medium text-sky-900">
                <span className="inline-flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5" />
                  Sinkronkan Luas Fasad &amp; WWR Global ({formatInt(syncedFloorAreaM2)} m²/lt, {syncedFloorCount} Lt, WWR {formatNum(syncedWwrPct, 0)}%)
                </span>
                <Switch
                  checked={value.syncFromGlobal}
                  onCheckedChange={(checked) =>
                    onChange({ ...value, syncFromGlobal: checked })
                  }
                />
              </label>
            </div>

            <FieldRow
              label="Preset Dinding Masif (Uw & TDEk)"
              hint="SNI 6389:2020 berdasarkan berat jenis dinding"
            >
              <Select
                value={value.wallPresetId}
                onValueChange={(wallPresetId) => {
                  const found = OTTV_WALL_PRESETS.find((p) => p.id === wallPresetId);
                  if (!found) return;
                  applyMaterialDefaultsToAllFacades({
                    wallPresetId,
                    wallUValueWm2K: found.uwWm2K,
                    tdEkK: found.tdEkK,
                  });
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OTTV_WALL_PRESETS.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FieldRow>

            <FieldRow
              label="Warna / Finishing Luar (Absorbtansi α)"
              hint="Cat terang menurunkan serapan panas konduksi dinding"
            >
              <Select
                value={value.absorptancePresetId}
                onValueChange={(absorptancePresetId) => {
                  const found = OTTV_ABSORPTANCE_PRESETS.find((p) => p.id === absorptancePresetId);
                  if (!found) return;
                  applyMaterialDefaultsToAllFacades({
                    absorptancePresetId,
                    wallAbsorptanceAlpha: found.alpha,
                  });
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OTTV_ABSORPTANCE_PRESETS.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FieldRow>

            <FieldRow
              label="Preset Kaca / Fenestrasi (Uf & SC)"
              hint="Shading Coefficient kaca menentukan beban radiasi matahari"
            >
              <Select
                value={value.glazingPresetId}
                onValueChange={(glazingPresetId) => {
                  const found = OTTV_GLAZING_PRESETS.find((p) => p.id === glazingPresetId);
                  if (!found) return;
                  applyMaterialDefaultsToAllFacades({
                    glazingPresetId,
                    windowUValueWm2K: found.ufWm2K,
                    shadingCoeffSc: found.sc,
                  });
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OTTV_GLAZING_PRESETS.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FieldRow>

            <FieldRow
              label="Faktor Peneduh Eksternal (Overhang / Sirip)"
              hint="SHF efektif mengalikan nilai SC kaca"
            >
              <Select
                value={String(value.externalShadingFactor)}
                onValueChange={(v) =>
                  applyMaterialDefaultsToAllFacades({
                    externalShadingFactor: Number(v),
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OTTV_SHADING_OPTIONS.map((opt) => (
                    <SelectItem key={opt.factor} value={String(opt.factor)}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FieldRow>

            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-100">
              <FieldRow label="Absorbtansi (α)" unit="-">
                <Input
                  type="number"
                  step={0.05}
                  min={0.1}
                  max={1}
                  value={value.wallAbsorptanceAlpha}
                  onChange={(e) =>
                    applyMaterialDefaultsToAllFacades({
                      wallAbsorptanceAlpha: Number(e.target.value) || 0.3,
                    })
                  }
                />
              </FieldRow>
              <FieldRow label="Uw Dinding" unit="W/m²K">
                <Input
                  type="number"
                  step={0.05}
                  min={0.1}
                  max={10}
                  value={value.wallUValueWm2K}
                  onChange={(e) =>
                    applyMaterialDefaultsToAllFacades({
                      wallUValueWm2K: Number(e.target.value) || 1.5,
                    })
                  }
                />
              </FieldRow>
              <FieldRow label="TDEk Dinding" unit="K">
                <Input
                  type="number"
                  step={1}
                  min={1}
                  max={30}
                  value={value.tdEkK}
                  onChange={(e) =>
                    applyMaterialDefaultsToAllFacades({
                      tdEkK: Number(e.target.value) || 12,
                    })
                  }
                />
              </FieldRow>
              <FieldRow label="Uf Kaca" unit="W/m²K">
                <Input
                  type="number"
                  step={0.1}
                  min={0.5}
                  max={10}
                  value={value.windowUValueWm2K}
                  onChange={(e) =>
                    applyMaterialDefaultsToAllFacades({
                      windowUValueWm2K: Number(e.target.value) || 3.8,
                    })
                  }
                />
              </FieldRow>
              <FieldRow label="ΔT Fenestrasi" unit="K" hint="Standar SNI = 5 K">
                <Input
                  type="number"
                  step={0.5}
                  min={1}
                  max={20}
                  value={value.deltaTK}
                  onChange={(e) =>
                    applyMaterialDefaultsToAllFacades({
                      deltaTK: Number(e.target.value) || 5,
                    })
                  }
                />
              </FieldRow>
              <FieldRow label="SC Kaca Dasar" unit="-">
                <Input
                  type="number"
                  step={0.02}
                  min={0.05}
                  max={1}
                  value={value.shadingCoeffSc}
                  onChange={(e) =>
                    applyMaterialDefaultsToAllFacades({
                      shadingCoeffSc: Number(e.target.value) || 0.42,
                    })
                  }
                />
              </FieldRow>
            </div>
          </CardContent>
        </Card>

        {/* DASHBOARD & CHART OTTV */}
        <Card className="lg:col-span-7">
          <CardHeader className="border-b border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-sky-600" />
                  Hasil Audit OTTV Selubung Bangunan (SNI 6389:2020)
                </CardTitle>
                <CardDescription>
                  Komponen dominan saat ini: <strong>{result.dominantComponent}</strong> · Total Perolehan Panas Selubung: <strong>{formatNum(result.totalEnvelopeHeatGainKw, 2)} kW</strong>
                </CardDescription>
              </div>
              <Badge
                variant={result.sniStatus === "PASS" ? "success" : "destructive"}
                className="text-xs px-2.5 py-1"
              >
                {result.sniStatus === "PASS"
                  ? `MEMENUHI SNI ≤ ${result.maxLimitWm2} W/m²`
                  : `MELEBIHI BATAS > ${result.maxLimitWm2} W/m²`}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="p-4 space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <MetricBox
                label="OTTV Total Gedung"
                value={formatNum(result.overallOttvWm2, 2)}
                unit="W/m²"
                highlight
                statusBadge={{
                  label: result.sniStatus === "PASS" ? "PASS" : "> 35 W/m²",
                  variant: result.sniStatus === "PASS" ? "success" : "destructive",
                }}
                subtext={`Batas ≤ ${result.maxLimitWm2} (${result.marginWm2 >= 0 ? `sisa -${formatNum(result.marginWm2, 2)}` : `lebih +${formatNum(Math.abs(result.marginWm2), 2)}`})`}
              />
              <MetricBox
                label="Total Luas Selubung"
                value={formatInt(result.totalFacadeAreaM2)}
                unit="m²"
                subtext={`Masif ${formatInt(result.totalOpaqueWallAreaM2)} + Kaca ${formatInt(result.totalWindowAreaM2)} m²`}
              />
              <MetricBox
                label="Rasio Kaca (WWR)"
                value={formatNum(result.averageWwrPercent, 1)}
                unit="%"
                subtext={`${result.facades.length} sisi orientasi`}
              />
              <MetricBox
                label="Beban Radiasi Surya"
                value={formatNum(result.weightedSolarRadiationWm2, 2)}
                unit="W/m²"
                subtext={`Qw ${formatNum(result.weightedWallConductionWm2, 1)} + Qf ${formatNum(result.weightedFenConductionWm2, 1)}`}
              />
            </div>

            <div
              className={
                result.sniStatus === "PASS"
                  ? "flex items-start gap-2.5 rounded-md border border-emerald-200 bg-emerald-50/80 p-3 text-xs text-emerald-950"
                  : "flex items-start gap-2.5 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"
              }
            >
              {result.sniStatus === "PASS" ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              )}
              <div className="space-y-0.5">
                <div className="font-semibold">
                  {result.sniStatus === "PASS"
                    ? `Desain selubung bangunan memenuhi syarat SNI 6389:2020 (${formatNum(result.overallOttvWm2, 2)} ≤ 35,0 W/m²).`
                    : `OTTV (${formatNum(result.overallOttvWm2, 2)} W/m²) melampaui batas maksimum SNI 6389:2020 (35,0 W/m²).`}
                </div>
                <div className="text-[11px] opacity-90">
                  {result.sniStatus === "PASS"
                    ? `Rincian rerata tertimbang: Konduksi Dinding ${formatNum(result.weightedWallConductionWm2, 2)} W/m² + Konduksi Kaca ${formatNum(result.weightedFenConductionWm2, 2)} W/m² + Radiasi Surya ${formatNum(result.weightedSolarRadiationWm2, 2)} W/m².`
                    : "Saran optimasi SNI: kurangi WWR pada sisi Barat/Barat Daya, gunakan kaca Low-E (SC lebih kecil), tambah sirip/overhang peneduh, atau pilih warna cat dinding lebih terang (α ≤ 0,35)."}
                </div>
              </div>
            </div>

            {/* Chart Perbandingan per Sisi Fasad */}
            <div className="rounded-md border border-slate-200 bg-slate-50/60 p-3">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-700">
                <span>Kontribusi Komponen Panas per Orientasi Fasad (W/m²)</span>
                <span className="font-mono text-[11px] text-rose-600">Garis Merah: Batas 35 W/m²</span>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      formatter={(val: number) => `${formatNum(val, 2)} W/m²`}
                      contentStyle={{ fontSize: "12px" }}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <ReferenceLine y={OTTV_MAX_LIMIT_WM2} stroke="#e11d48" strokeDasharray="4 4" />
                    <Bar dataKey="Konduksi Dinding" stackId="a" fill="#0284c7" />
                    <Bar dataKey="Konduksi Kaca" stackId="a" fill="#6366f1" />
                    <Bar dataKey="Radiasi Matahari" stackId="a" fill="#f59e0b" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* TABEL INPUT & HASIL PER SISI FASAD */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm">
                Rincian Geometri &amp; Orientasi Fasad Bangunan (SNI 6389:2020)
              </CardTitle>
              <CardDescription className="text-xs">
                Sesuaikan orientasi mata angin (Faktor Radiasi SF), luas dinding kotor (Ao), luas kaca/jendela (Af), dan SC/SHF tiap sisi bangunan
              </CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleAddFacade}
              className="h-8 text-xs border-sky-300 text-sky-800 hover:bg-sky-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Sisi Fasad</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white">
                <th className="px-3 py-2 text-left font-semibold">Orientasi &amp; SF</th>
                <th className="px-2 py-2 text-right font-semibold">Luas Fasad Ao (m²)</th>
                <th className="px-2 py-2 text-right font-semibold">Luas Kaca Af (m²)</th>
                <th className="px-2 py-2 text-right font-semibold">WWR</th>
                <th className="px-2 py-2 text-right font-semibold">SC Kaca</th>
                <th className="px-2 py-2 text-right font-semibold">SHF</th>
                <th className="px-2 py-2 text-right font-semibold">Qw</th>
                <th className="px-2 py-2 text-right font-semibold">Qf</th>
                <th className="px-2 py-2 text-right font-semibold">Qs</th>
                <th className="px-2 py-2 text-right font-semibold">OTTV Sisi</th>
                <th className="px-2 py-2 text-center font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {value.facades.map((f, idx) => {
                const res = result.facades[idx];
                const sf = OTTV_SOLAR_FACTORS[f.orientation]?.sfWm2 ?? 130;
                const wwrPct = res ? res.wwr * 100 : 0;
                return (
                  <tr
                    key={f.id}
                    className="border-b border-slate-100 even:bg-slate-50/70 hover:bg-sky-50/40"
                  >
                    <td className="px-3 py-2 min-w-[165px]">
                      <Select
                        value={f.orientation}
                        onValueChange={(orient) =>
                          updateFacade(f.id, { orientation: orient as OttvOrientationId })
                        }
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ORIENTATION_KEYS.map((k) => (
                            <SelectItem key={k} value={k}>
                              {OTTV_SOLAR_FACTORS[k].label} — SF {OTTV_SOLAR_FACTORS[k].sfWm2}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                        SF = {sf} W/m²
                      </div>
                    </td>
                    <td className="px-2 py-2 w-28">
                      <Input
                        type="number"
                        min={1}
                        step={1}
                        className="h-8 text-right font-mono text-xs"
                        value={f.grossWallAreaM2}
                        onChange={(e) =>
                          updateFacade(f.id, {
                            grossWallAreaM2: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                      />
                    </td>
                    <td className="px-2 py-2 w-28">
                      <Input
                        type="number"
                        min={0}
                        step={1}
                        max={f.grossWallAreaM2}
                        className="h-8 text-right font-mono text-xs"
                        value={f.windowAreaM2}
                        onChange={(e) =>
                          updateFacade(f.id, {
                            windowAreaM2: Math.min(
                              f.grossWallAreaM2,
                              Math.max(0, Number(e.target.value) || 0)
                            ),
                          })
                        }
                      />
                    </td>
                    <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-700">
                      {formatNum(wwrPct, 1)}%
                    </td>
                    <td className="px-2 py-2 w-20">
                      <Input
                        type="number"
                        min={0.05}
                        max={1}
                        step={0.02}
                        className="h-8 text-right font-mono text-xs"
                        value={f.shadingCoeffSc}
                        onChange={(e) =>
                          updateFacade(f.id, {
                            shadingCoeffSc: Math.min(
                              1,
                              Math.max(0.05, Number(e.target.value) || 0.42)
                            ),
                          })
                        }
                      />
                    </td>
                    <td className="px-2 py-2 w-20">
                      <Input
                        type="number"
                        min={0.1}
                        max={1}
                        step={0.05}
                        className="h-8 text-right font-mono text-xs"
                        value={f.externalShadingFactor}
                        onChange={(e) =>
                          updateFacade(f.id, {
                            externalShadingFactor: Math.min(
                              1,
                              Math.max(0.1, Number(e.target.value) || 1)
                            ),
                          })
                        }
                      />
                    </td>
                    <td className="px-2 py-2 text-right font-mono tabular-nums text-sky-700">
                      {formatNum(res?.wallConductionWm2 ?? 0, 2)}
                    </td>
                    <td className="px-2 py-2 text-right font-mono tabular-nums text-indigo-700">
                      {formatNum(res?.fenConductionWm2 ?? 0, 2)}
                    </td>
                    <td className="px-2 py-2 text-right font-mono tabular-nums text-amber-700">
                      {formatNum(res?.solarRadiationWm2 ?? 0, 2)}
                    </td>
                    <td className="px-2 py-2 text-right font-mono tabular-nums font-bold">
                      <span
                        className={
                          (res?.ottvWm2 ?? 0) <= OTTV_MAX_LIMIT_WM2
                            ? "text-emerald-700"
                            : "text-rose-700"
                        }
                      >
                        {formatNum(res?.ottvWm2 ?? 0, 2)} W/m²
                      </span>
                    </td>
                    <td className="px-2 py-2 text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={value.facades.length <= 1}
                        onClick={() => handleRemoveFacade(f.id)}
                        className="h-7 px-2 text-slate-400 hover:text-red-600"
                        title="Hapus sisi fasad"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 font-bold text-slate-900">
                <td className="px-3 py-2">TOTAL / RATA-RATA TERTIMBANG</td>
                <td className="px-2 py-2 text-right font-mono">{formatInt(result.totalFacadeAreaM2)} m²</td>
                <td className="px-2 py-2 text-right font-mono">{formatInt(result.totalWindowAreaM2)} m²</td>
                <td className="px-2 py-2 text-right font-mono">{formatNum(result.averageWwrPercent, 1)}%</td>
                <td className="px-2 py-2 text-right" colSpan={2}>-</td>
                <td className="px-2 py-2 text-right font-mono text-sky-800">{formatNum(result.weightedWallConductionWm2, 2)}</td>
                <td className="px-2 py-2 text-right font-mono text-indigo-800">{formatNum(result.weightedFenConductionWm2, 2)}</td>
                <td className="px-2 py-2 text-right font-mono text-amber-800">{formatNum(result.weightedSolarRadiationWm2, 2)}</td>
                <td className="px-2 py-2 text-right font-mono">
                  <span className={result.sniStatus === "PASS" ? "text-emerald-700" : "text-rose-700"}>
                    {formatNum(result.overallOttvWm2, 2)} W/m²
                  </span>
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </CardContent>
      </Card>

      <FormulaStepsAccordion
        title="Rincian Rumus & Substitusi Perhitungan OTTV Selubung Bangunan (L-16 · SNI 6389:2020)"
        sniRefs={["SNI 6389:2020", "OTTV ≤ 35 W/m²"]}
        steps={result.steps}
      />
    </div>
  );
}
