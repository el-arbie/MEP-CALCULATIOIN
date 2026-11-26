"use client";

import { CloudRain, Link2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import { RUNOFF_COEFFICIENTS } from "@/lib/sni/presets";
import { drainageSchema } from "@/lib/sni/schemas";
import type { DrainageInput, DrainageResult } from "@/lib/sni/types";
import { formatNum } from "@/lib/utils";
import { FieldRow } from "./FieldRow";
import { FormulaStepsAccordion } from "./FormulaStepsAccordion";
import { MetricBox } from "./MetricBox";

interface Module7DrainageProps {
  value: DrainageInput;
  result: DrainageResult;
  syncedRoofAreaM2: number;
  syncedRainfallMmHr: number;
  onChange: (next: DrainageInput) => void;
}

export function Module7Drainage({
  value,
  result,
  syncedRoofAreaM2,
  syncedRainfallMmHr,
  onChange,
}: Module7DrainageProps) {
  const {
    register,
    setValue,
    formState: { errors },
  } = useModuleForm(drainageSchema, value, onChange);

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
                  Sinkronisasi Atap ({syncedRoofAreaM2} m²) & Hujan Kota ({syncedRainfallMmHr} mm/h)
                </span>
                <Switch
                  checked={value.syncFromGlobal}
                  onCheckedChange={(checked) =>
                    setValue("syncFromGlobal", checked, { shouldValidate: true })
                  }
                />
              </label>
            </div>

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
