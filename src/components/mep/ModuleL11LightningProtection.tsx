"use client";

import { AlertTriangle, CheckCircle2, CloudLightning, Link2 } from "lucide-react";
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
import { lightningProtectionSchema } from "@/lib/sni/schemas";
import type {
  LightningProtectionInput,
  LightningProtectionResult,
} from "@/lib/sni/types";
import { formatNum } from "@/lib/utils";
import { FieldRow } from "./FieldRow";
import { FormulaStepsAccordion } from "./FormulaStepsAccordion";
import { MetricBox } from "./MetricBox";

interface ModuleL11LightningProtectionProps {
  value: LightningProtectionInput;
  result: LightningProtectionResult;
  syncedLengthM: number;
  syncedWidthM: number;
  syncedHeightM: number;
  onChange: (next: LightningProtectionInput) => void;
}

export function ModuleL11LightningProtection({
  value,
  result,
  syncedLengthM,
  syncedWidthM,
  syncedHeightM,
  onChange,
}: ModuleL11LightningProtectionProps) {
  const {
    register,
    setValue,
    formState: { errors },
  } = useModuleForm(lightningProtectionSchema, value, onChange);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* INPUT */}
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <CloudLightning className="h-4 w-4 text-sky-600" />
                Parameter Sistem Penangkal Petir
              </CardTitle>
              <Badge variant="outline" className="font-mono text-[10px]">
                LAMPIRAN - 11 · SNI 03-7015
              </Badge>
            </div>
            <CardDescription>
              Frekuensi sambaran petir (Nd), radius bola bergulir (Rolling Sphere) & luas penampang BC
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 space-y-3.5">
            <div className="rounded-md border border-sky-200 bg-sky-50/70 p-2.5">
              <label className="flex items-center justify-between text-xs font-medium text-sky-900">
                <span className="inline-flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5" />
                  Tarik Dimensi Gedung Global ({syncedLengthM}×{syncedWidthM}m, H={syncedHeightM}m)
                </span>
                <Switch
                  checked={value.syncFromGlobal}
                  onCheckedChange={(checked) =>
                    setValue("syncFromGlobal", checked, { shouldValidate: true })
                  }
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <FieldRow
                label="Panjang (a)"
                unit="m"
                badge={value.syncFromGlobal ? "Auto" : undefined}
                error={errors.buildingLengthM?.message}
              >
                <Input
                  type="number"
                  disabled={value.syncFromGlobal}
                  {...register("buildingLengthM", { valueAsNumber: true })}
                />
              </FieldRow>
              <FieldRow
                label="Lebar (b)"
                unit="m"
                badge={value.syncFromGlobal ? "Auto" : undefined}
                error={errors.buildingWidthM?.message}
              >
                <Input
                  type="number"
                  disabled={value.syncFromGlobal}
                  {...register("buildingWidthM", { valueAsNumber: true })}
                />
              </FieldRow>
              <FieldRow
                label="Tinggi (h)"
                unit="m"
                badge={value.syncFromGlobal ? "Auto" : undefined}
                error={errors.buildingHeightM?.message}
              >
                <Input
                  type="number"
                  disabled={value.syncFromGlobal}
                  {...register("buildingHeightM", { valueAsNumber: true })}
                />
              </FieldRow>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FieldRow
                label="Hari Guruh Tahunan (Td)"
                unit="hr/th"
                hint="Indonesia rata-rata 100–140"
                error={errors.thunderstormDaysTd?.message}
              >
                <Input
                  type="number"
                  step="5"
                  {...register("thunderstormDaysTd", { valueAsNumber: true })}
                />
              </FieldRow>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700">
                  Radius Proteksi Rolling Sphere (R)
                </Label>
                <Select
                  value={String(value.protectionRadiusR)}
                  onValueChange={(v) =>
                    setValue("protectionRadiusR", Number(v), { shouldValidate: true })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="20">Level I — R = 20 m (Kritis)</SelectItem>
                    <SelectItem value="30">Level II — R = 30 m (Tinggi)</SelectItem>
                    <SelectItem value="45">Level III — R = 45 m (Standar Gedung)</SelectItem>
                    <SelectItem value="60">Level IV — R = 60 m (Umum)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FieldRow
                label="Batas Risiko Sambaran (Nc)"
                unit="/th"
                hint="Standar umum 0.1 /tahun"
                error={errors.allowableFrequencyNc?.message}
              >
                <Input
                  type="number"
                  step="0.05"
                  {...register("allowableFrequencyNc", { valueAsNumber: true })}
                />
              </FieldRow>
              <FieldRow
                label="Durasi Arus Gangguan (S)"
                unit="dtk"
                hint="Default 0.001 detik"
                error={errors.faultDurationSec?.message}
              >
                <Input
                  type="number"
                  step="0.0005"
                  {...register("faultDurationSec", { valueAsNumber: true })}
                />
              </FieldRow>
            </div>
          </CardContent>
        </Card>

        {/* OUTPUT */}
        <div className="lg:col-span-7 space-y-4">
          <Card>
            <CardHeader className="border-b border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Hasil Perhitungan Penangkal Petir (L-11)</CardTitle>
                  <CardDescription>{result.protectionLevelLabel}</CardDescription>
                </div>
                <Badge
                  variant={result.needsLightningProtection ? "warning" : "success"}
                  className="text-xs px-2.5 py-1 gap-1.5"
                >
                  {result.needsLightningProtection ? (
                    <AlertTriangle className="h-3.5 w-3.5" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  {result.needsLightningProtection ? "WAJIB PROTEKSI PETIR" : "PROTEKSI OPSIONAL"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <MetricBox
                  label="Area Ekivalen (Ae)"
                  value={formatNum(result.equivalentAreaAeM2, 1)}
                  unit="m²"
                  subtext={`Densitas Ng = ${formatNum(result.groundFlashDensityNg, 1)} /km²·th`}
                />
                <MetricBox
                  label="Frekuensi Sambaran (Nd)"
                  value={formatNum(result.annualStrikeFrequencyNd, 4)}
                  unit="/th"
                  subtext={`Batas Nc = ${value.allowableFrequencyNc} /tahun`}
                  highlight
                />
                <MetricBox
                  label="Kabel Down Conductor"
                  value={`BC ${result.recommendedBcCableMm2}`}
                  unit="mm²"
                  subtext={`Hitung min. ${formatNum(result.requiredConductorAreaMm2, 1)} mm²`}
                  highlight
                />
                <MetricBox
                  label="Arus Petir Maksimum (I)"
                  value={formatNum(result.maxLightningCurrentKa, 1)}
                  unit="kA"
                  subtext={`Radius R = ${value.protectionRadiusR} m`}
                />
                <MetricBox
                  label="Jarak Sambar (Rs)"
                  value={formatNum(result.strikingDistanceRsM, 1)}
                  unit="m"
                  subtext="Rs = 10 × I^0.65"
                />
                <MetricBox
                  label="Kebutuhan Air Terminal"
                  value={`${result.airTerminalCount}`}
                  unit="titik"
                  subtext="Splitzen / ESE + Grounding Rod"
                />
              </div>

              <div className="rounded-md border border-sky-200 bg-sky-50/70 p-3 text-xs text-slate-800 space-y-1">
                <p className="font-semibold text-sky-900">
                  Spesifikasi Instalasi Penangkal Petir (SNI 03-7015-2004 / PUIPP):
                </p>
                <p className="text-[11px]">
                  Gunakan {result.airTerminalCount} unit air terminal setinggi 2–3 m di titik
                  tertinggi atap, dihubungkan dengan penghantar turun{" "}
                  <span className="font-mono font-semibold">
                    Bare Copper (BC) {result.recommendedBcCableMm2} mm²
                  </span>{" "}
                  menuju bak kontrol & elektroda pentanahan (resistansi pembumian ≤ 2–5 Ω).
                </p>
              </div>

              <FormulaStepsAccordion
                sniRefs={["SNI 03-7015-2004", "PUIPP", "IEC 62305"]}
                steps={result.steps}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
