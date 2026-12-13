"use client";

import { useState } from "react";
import { CloudRain, Link2, RefreshCw, Satellite } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useModuleForm } from "@/hooks/useModuleForm";
import { INDONESIAN_CITIES, RUNOFF_COEFFICIENTS } from "@/lib/sni/presets";
import { drainageSchema } from "@/lib/sni/schemas";
import type { DrainageInput, DrainageResult, GlobalProjectConfig } from "@/lib/sni/types";
import {
  fetchPreviousYearClimateForCity,
  getSelectedRainfallIntensityMmHr,
} from "@/lib/sni/weatherArchive";
import { formatNum } from "@/lib/utils";
import { BmkgDocumentsTable } from "./BmkgDocumentsTable";
import { FieldRow } from "./FieldRow";
import { FormulaStepsAccordion } from "./FormulaStepsAccordion";
import { MetricBox } from "./MetricBox";

interface Module7DrainageProps {
  value: DrainageInput;
  result: DrainageResult;
  syncedRoofAreaM2: number;
  syncedRainfallMmHr: number;
  globalConfig?: GlobalProjectConfig;
  onChangeGlobalConfig?: (next: GlobalProjectConfig) => void;
  onChange: (next: DrainageInput) => void;
}

export function Module7Drainage({
  value,
  result,
  syncedRoofAreaM2,
  syncedRainfallMmHr,
  globalConfig,
  onChangeGlobalConfig,
  onChange,
}: Module7DrainageProps) {
  const {
    register,
    setValue,
    formState: { errors },
  } = useModuleForm(drainageSchema, value, onChange);

  const [isLoadingSatelit, setIsLoadingSatelit] = useState(false);
  const [sourceError, setSourceError] = useState<string | null>(null);

  const city =
    INDONESIAN_CITIES.find((c) => c.id === (globalConfig?.cityId ?? "gorontalo")) ??
    INDONESIAN_CITIES[0];
  const hc = globalConfig?.historicalClimate;
  const isBmkgActive = hc?.sourceKind === "BMKG_FILE" && hc.useRainfallData !== false;
  const isSatelitActive =
    Boolean(hc) && hc?.sourceKind !== "BMKG_FILE" && hc?.useRainfallData !== false;

  const handleFetchSatelit = async () => {
    if (!globalConfig || !onChangeGlobalConfig) return;
    setSourceError(null);
    setIsLoadingSatelit(true);
    try {
      const data = await fetchPreviousYearClimateForCity(city);
      const nextMmHr = getSelectedRainfallIntensityMmHr(data, city.defaultIntensityMmHr);
      onChangeGlobalConfig({
        ...globalConfig,
        rainfallIntensityMmHr: nextMmHr,
        historicalClimate: data,
      });
    } catch (err) {
      setSourceError(
        err instanceof Error ? err.message : "Gagal mengambil data citra satelit Open-Meteo."
      );
    } finally {
      setIsLoadingSatelit(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* INPUT */}
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <CloudRain className="h-4 w-4 text-sky-600" />
                Parameter Drainase & Sumur Resapan
              </CardTitle>
              <Badge variant="outline" className="font-mono text-[10px]">
                SNI 8153:2015 / 03-2453-2002
              </Badge>
            </div>
            <CardDescription>
              Metode Rasional, diameter pipa tegak atap & Sumur Resapan Air Hujan (SRAH)
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 space-y-3.5">
            <div className="rounded-md border border-sky-200 bg-sky-50/70 p-2.5">
              <label className="flex items-center justify-between text-xs font-medium text-sky-900">
                <span className="inline-flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5" />
                  Sinkronisasi Atap ({syncedRoofAreaM2} m²) & Hujan ({syncedRainfallMmHr} mm/h)
                </span>
                <Switch
                  checked={value.syncFromGlobal}
                  onCheckedChange={(checked) =>
                    setValue("syncFromGlobal", checked, { shouldValidate: true })
                  }
                />
              </label>
            </div>

            {/* 2 Pilihan Sumber Data Curah Hujan untuk Sumur Resapan Air Hujan (SRAH) */}
            {globalConfig && onChangeGlobalConfig && (
              <div className="rounded-md border border-cyan-200 bg-cyan-50/55 p-2.5 space-y-2 text-[11px]">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="font-semibold text-cyan-950">
                    2 Pilihan Sumber Data Curah Hujan (SRAH L-08):
                  </span>
                  <Badge variant="outline" className="bg-white font-mono text-[10px] text-cyan-900 border-cyan-300">
                    {isBmkgActive
                      ? `BMKG: ${hc?.uploadedFileName ?? "CSV/Excel"}`
                      : isSatelitActive
                      ? `Satelit Open-Meteo (${hc?.startYear ?? hc?.year}–${hc?.endYear ?? hc?.year})`
                      : `Preset Kota (${city.defaultIntensityMmHr} mm/jam)`}
                  </Badge>
                </div>

                <div className="space-y-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isLoadingSatelit}
                    onClick={handleFetchSatelit}
                    className={`h-8 w-full justify-start px-2.5 text-[11px] ${
                      isSatelitActive
                        ? "border-sky-600 bg-sky-600 text-white hover:bg-sky-700"
                        : "bg-white border-sky-300 text-sky-900 hover:bg-sky-50"
                    }`}
                  >
                    {isLoadingSatelit ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin shrink-0" />
                    ) : (
                      <Satellite className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="truncate">
                      {isLoadingSatelit
                        ? "Mengambil Citra Satelit 10 Tahun..."
                        : "1. Gunakan Citra Satelit Open-Meteo (10 Tahun)"}
                    </span>
                  </Button>

                  <BmkgDocumentsTable
                    config={globalConfig}
                    city={city}
                    onChangeConfig={onChangeGlobalConfig}
                    compact
                  />
                </div>

                {hc && (
                  <div className="text-[10px] font-mono text-slate-700">
                    R24 = <strong>{hc.maxDailyRainfallMm} mm/hr</strong> · Mononobe 5/15/60 mnt:{" "}
                    <strong>
                      {hc.mononobe5MinMmHr}/{hc.mononobe15MinMmHr}/{hc.mononobe60MinMmHr}
                    </strong>{" "}
                    mm/jam · Terpasang: <strong>{syncedRainfallMmHr} mm/jam</strong> (pengaturan centang tahun di panel atas)
                  </div>
                )}

                {sourceError && (
                  <div className="rounded border border-red-200 bg-red-50 px-2 py-1 text-[10px] text-red-800">
                    {sourceError}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <FieldRow
                label="Luas Tangkapan Atap (A)"
                unit="m²"
                badge={value.syncFromGlobal ? "Auto" : undefined}
                error={errors.catchmentAreaM2?.message}
              >
                <Input
                  type="number"
                  disabled={value.syncFromGlobal}
                  {...register("catchmentAreaM2", { valueAsNumber: true })}
                />
              </FieldRow>

              <FieldRow
                label="Intensitas Hujan (I)"
                unit="mm/jam"
                badge={value.syncFromGlobal ? "Auto" : undefined}
                error={errors.rainfallIntensityMmHr?.message}
              >
                <Input
                  type="number"
                  disabled={value.syncFromGlobal}
                  {...register("rainfallIntensityMmHr", { valueAsNumber: true })}
                />
              </FieldRow>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700">
                Jenis Permukaan & Koefisien Limpasan (C)
              </Label>
              <Select
                value={String(value.runoffCoeffC)}
                onValueChange={(v) =>
                  setValue("runoffCoeffC", Number(v), { shouldValidate: true })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RUNOFF_COEFFICIENTS.map((rc) => (
                    <SelectItem key={rc.id} value={String(rc.c)}>
                      {rc.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FieldRow
                label="Jumlah Pipa Tegak"
                unit="titik"
                error={errors.downspoutCount?.message}
              >
                <Input
                  type="number"
                  step="1"
                  {...register("downspoutCount", { valueAsNumber: true })}
                />
              </FieldRow>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700">Kemiringan Talang Datar</Label>
                <Select
                  value={String(value.gutterSlopePercent)}
                  onValueChange={(v) =>
                    setValue("gutterSlopePercent", Number(v) as 1 | 2, { shouldValidate: true })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1% (1 cm per meter)</SelectItem>
                    <SelectItem value="2">2% (2 cm per meter)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FieldRow
                label="Durasi Hujan Desain"
                unit="jam"
                error={errors.rainDurationHr?.message}
              >
                <Input
                  type="number"
                  step="0.5"
                  {...register("rainDurationHr", { valueAsNumber: true })}
                />
              </FieldRow>

              <FieldRow
                label="Permeabilitas Tanah (K)"
                unit="m/jam"
                error={errors.soilPermeabilityMPerHr?.message}
              >
                <Input
                  type="number"
                  step="0.01"
                  {...register("soilPermeabilityMPerHr", { valueAsNumber: true })}
                />
              </FieldRow>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FieldRow
                label="Diameter SRAH"
                unit="m"
                error={errors.srahDiameterM?.message}
              >
                <Input
                  type="number"
                  step="0.1"
                  {...register("srahDiameterM", { valueAsNumber: true })}
                />
              </FieldRow>
              <FieldRow label="Kedalaman SRAH" unit="m" error={errors.srahDepthM?.message}>
                <Input
                  type="number"
                  step="0.2"
                  {...register("srahDepthM", { valueAsNumber: true })}
                />
              </FieldRow>
            </div>
          </CardContent>
        </Card>

        {/* OUTPUT */}
        <div className="lg:col-span-7 space-y-4">
          <Card>
            <CardHeader className="border-b border-slate-100">
              <CardTitle>Hasil Perhitungan Drainase Air Hujan & SRAH</CardTitle>
              <CardDescription>
                Debit limpasan atap, ukuran pipa roof drain & jumlah unit Sumur Resapan
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <MetricBox
                  label="Debit Limpasan Total"
                  value={formatNum(result.totalRunoffLps)}
                  unit="L/det"
                  subtext={`${formatNum(result.totalRunoffM3Hr)} m³/jam`}
                  highlight
                />
                <MetricBox
                  label="Pipa Tegak (Downspout)"
                  value={`DN ${result.recommendedDownspoutMm}`}
                  unit="mm"
                  subtext={`${value.downspoutCount} titik @ ${formatNum(result.flowPerDownspoutLps)} L/det`}
                  highlight
                />
                <MetricBox
                  label="Kolektor Horizontal"
                  value={`DN ${result.recommendedHorizontalPipeMm}`}
                  unit="mm"
                  subtext={`Kemiringan talang ${value.gutterSlopePercent}%`}
                />
                <MetricBox
                  label="Volume Andil Banjir"
                  value={formatNum(result.srahFloodVolumeM3)}
                  unit="m³"
                  subtext="Target tampungan SNI 03-2453-2002"
                />
                <MetricBox
                  label="Kapasitas 1 Unit SRAH"
                  value={formatNum(result.srahSingleUnitVolumeM3)}
                  unit="m³"
                  subtext={`+ Resapan ${formatNum(result.srahSingleUnitInfiltrationM3)} m³ selama hujan`}
                />
                <MetricBox
                  label="Kebutuhan Unit SRAH"
                  value={`${result.srahRequiredUnits}`}
                  unit="unit"
                  subtext={`Buis beton Ø${value.srahDiameterM}m × H ${value.srahDepthM}m`}
                  highlight
                />
              </div>

              <FormulaStepsAccordion
                sniRefs={["SNI 8153:2015", "SNI 03-2453-2002"]}
                steps={result.steps}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
