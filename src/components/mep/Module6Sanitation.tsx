"use client";

import { Link2, Waves } from "lucide-react";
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
import { SOIL_INFILTRATION_PRESETS } from "@/lib/sni/presets";
import { sanitationSchema } from "@/lib/sni/schemas";
import type { SanitationInput, SanitationResult } from "@/lib/sni/types";
import { formatInt, formatNum } from "@/lib/utils";
import { FieldRow } from "./FieldRow";
import { FormulaStepsAccordion } from "./FormulaStepsAccordion";
import { MetricBox } from "./MetricBox";

interface Module6SanitationProps {
  value: SanitationInput;
  result: SanitationResult;
  syncedOccupants: number;
  syncedWaterPerCapita: number;
  onChange: (next: SanitationInput) => void;
}

export function Module6Sanitation({
  value,
  result,
  syncedOccupants,
  syncedWaterPerCapita,
  onChange,
}: Module6SanitationProps) {
  const {
    register,
    setValue,
    formState: { errors },
  } = useModuleForm(sanitationSchema, value, onChange);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* INPUT */}
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Waves className="h-4 w-4 text-sky-600" />
                Parameter Sanitasi & STP / Septik
              </CardTitle>
              <Badge variant="outline" className="font-mono text-[10px]">
                SNI 2398:2017
              </Badge>
            </div>
            <CardDescription>
              Kapasitas tangki septik / bio-STP, ruang lumpur & bidang resapan
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 space-y-3.5">
            <div className="rounded-md border border-sky-200 bg-sky-50/70 p-2.5">
              <label className="flex items-center justify-between text-xs font-medium text-sky-900">
                <span className="inline-flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5" />
                  Sinkronisasi Pemakai dari Modul 3 ({formatInt(syncedOccupants)} org @{" "}
                  {syncedWaterPerCapita} L)
                </span>
                <Switch
                  checked={value.syncFromWaterMod}
                  onCheckedChange={(checked) =>
                    setValue("syncFromWaterMod", checked, { shouldValidate: true })
                  }
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FieldRow
                label="Jumlah Pemakai"
                unit="org"
                badge={value.syncFromWaterMod ? "Auto" : undefined}
                error={errors.occupantsCount?.message}
              >
                <Input
                  type="number"
                  disabled={value.syncFromWaterMod}
                  {...register("occupantsCount", { valueAsNumber: true })}
                />
              </FieldRow>

              <FieldRow
                label="Air Bersih / Orang"
                unit="L/hr"
                badge={value.syncFromWaterMod ? "Auto" : undefined}
                error={errors.cleanWaterPerCapitaL?.message}
              >
                <Input
                  type="number"
                  disabled={value.syncFromWaterMod}
                  {...register("cleanWaterPerCapitaL", { valueAsNumber: true })}
                />
              </FieldRow>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FieldRow
                label="Rasio Air Limbah"
                unit="%"
                hint="Standar SNI 80%"
                error={errors.wastewaterRatioPercent?.message}
              >
                <Input
                  type="number"
                  step="5"
                  {...register("wastewaterRatioPercent", { valueAsNumber: true })}
                />
              </FieldRow>
              <FieldRow
                label="Waktu Detensi (Td)"
                unit="hari"
                hint="Minimal 1 hari (24 jam)"
                error={errors.detentionTimeDays?.message}
              >
                <Input
                  type="number"
                  step="0.5"
                  {...register("detentionTimeDays", { valueAsNumber: true })}
                />
              </FieldRow>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <FieldRow
                label="Periode Kuras (T)"
                unit="thn"
                error={errors.desludgingPeriodYears?.message}
              >
                <Input
                  type="number"
                  step="1"
                  {...register("desludgingPeriodYears", { valueAsNumber: true })}
                />
              </FieldRow>
              <FieldRow
                label="Lumpur (QL)"
                unit="L/org/th"
                error={errors.sludgeRateLPerPersonYear?.message}
              >
                <Input
                  type="number"
                  step="5"
                  {...register("sludgeRateLPerPersonYear", { valueAsNumber: true })}
                />
              </FieldRow>
              <FieldRow label="Freeboard" unit="%" error={errors.freeboardPercent?.message}>
                <Input
                  type="number"
                  step="5"
                  {...register("freeboardPercent", { valueAsNumber: true })}
                />
              </FieldRow>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700">Jenis Sistem Pengolahan</Label>
              <Select
                value={value.systemType}
                onValueChange={(v) =>
                  setValue("systemType", v as SanitationInput["systemType"], {
                    shouldValidate: true,
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="KONVENSIONAL">
                    Tangki Septik Konvensional + Bidang Resapan
                  </SelectItem>
                  <SelectItem value="BIO_STP">
                    Bio-Septic / STP Aerobik (Extended Aeration)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700">
                Kondisi Daya Serap Tanah (Resapan)
              </Label>
              <Select
                value={value.soilType}
                onValueChange={(v) =>
                  setValue("soilType", v as SanitationInput["soilType"], { shouldValidate: true })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SOIL_INFILTRATION_PRESETS).map(([k, s]) => (
                    <SelectItem key={k} value={k}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* OUTPUT */}
        <div className="lg:col-span-7 space-y-4">
          <Card>
            <CardHeader className="border-b border-slate-100">
              <CardTitle>Hasil Perhitungan Volume Tangki Septik / STP</CardTitle>
              <CardDescription>
                Dimensi kompartemen air limbah, akumulasi lumpur & bidang resapan sesuai SNI 2398:2017
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <MetricBox
                  label="Debit Air Limbah"
                  value={formatNum(result.wastewaterFlowM3Day)}
                  unit="m³/hari"
                  subtext={`${formatInt(result.wastewaterFlowLDays)} L/hari`}
                />
                <MetricBox
                  label="Vol. Ruang Air (VA)"
                  value={formatNum(result.detentionVolumeVaM3)}
                  unit="m³"
                  subtext={`Detensi ${value.detentionTimeDays} hari`}
                />
                <MetricBox
                  label="Vol. Lumpur (VL)"
                  value={formatNum(result.sludgeVolumeVlM3)}
                  unit="m³"
                  subtext={`Kuras tiap ${value.desludgingPeriodYears} tahun`}
                />
                <MetricBox
                  label="Total Volume Tangki"
                  value={formatNum(result.totalTankVolumeM3)}
                  unit="m³"
                  subtext={`Termasuk Freeboard ${value.freeboardPercent}% (${formatNum(result.freeboardVolumeM3)} m³)`}
                  highlight
                />
                <MetricBox
                  label="Rekomendasi Dimensi"
                  value={`${result.recLengthM}×${result.recWidthM}×${result.recDepthM}`}
                  unit="m"
                  subtext="Panjang × Lebar × Tinggi Efektif"
                  highlight
                />
                <MetricBox
                  label="Bidang / Sumur Resapan"
                  value={`${result.absorptionFieldLengthM} m`}
                  unit="parit"
                  subtext={`Atau ${result.infiltrationWellUnits} unit sumur resapan limbah`}
                />
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 space-y-1">
                <p className="font-semibold text-slate-900">
                  Catatan Teknis Konstruksi (SNI 2398:2017):
                </p>
                <p className="text-[11px]">
                  {value.systemType === "BIO_STP"
                    ? `Kapasitas desain STP Aerobik minimal ${Math.ceil(result.wastewaterFlowM3Day)} m³/hari (terdiri dari Equalizing Tank, Anoxic/Aeration Tank, Sedimentation & Chlorination) untuk memenuhi baku mutu efluen PermenLHK No. 68/2016.`
                    : `Jarak minimal bidang resapan ke sumur air bersih adalah 10 meter. Pipa ventilasi Ø 50 mm dan manhole inspeksi wajib dipasang pada setiap ruang tangki.`}
                </p>
              </div>

              <FormulaStepsAccordion sniRefs={["SNI 2398:2017"]} steps={result.steps} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
