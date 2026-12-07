"use client";

import { AlertTriangle, ArrowUpDown, CheckCircle2, Link2, SlidersHorizontal, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import { useModuleForm } from "@/hooks/useModuleForm";
import { ELEVATOR_CAR_CAPACITIES, ELEVATOR_SPEED_OPTIONS } from "@/lib/sni/presets";
import { elevatorSchema } from "@/lib/sni/schemas";
import type { ElevatorDriveType, ElevatorInput, ElevatorResult } from "@/lib/sni/types";
import { formatInt, formatNum } from "@/lib/utils";
import { FieldRow } from "./FieldRow";
import { FormulaStepsAccordion } from "./FormulaStepsAccordion";
import { MetricBox } from "./MetricBox";

interface ModuleL15ElevatorProps {
  value: ElevatorInput;
  result: ElevatorResult;
  syncedPopulationCount: number;
  syncedFloorCount: number;
  onChange: (next: ElevatorInput) => void;
}

export function ModuleL15Elevator({
  value,
  result,
  syncedPopulationCount,
  syncedFloorCount,
  onChange,
}: ModuleL15ElevatorProps) {
  const {
    register,
    setValue,
    formState: { errors },
  } = useModuleForm(elevatorSchema, value, onChange);

  const matchingCapacityPreset = ELEVATOR_CAR_CAPACITIES.find(
    (c) => c.kg === value.carCapacityKg
  );
  const matchingSpeedPreset = ELEVATOR_SPEED_OPTIONS.find(
    (s) => Math.abs(s.mps - value.ratedSpeedMps) < 0.01
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* INPUT */}
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <ArrowUpDown className="h-4 w-4 text-sky-600" />
                Parameter Sistem Lift (Transportasi Vertikal)
              </CardTitle>
              <Badge variant="outline" className="font-mono text-[10px]">
                LAMPIRAN - 15 · SNI 03-6573-2001
              </Badge>
            </div>
            <CardDescription>
              Perhitungan kebutuhan jumlah lift, kapasitas angkut (HC5), interval tunggu, &amp; daya motor listrik (PUIL 2020)
            </CardDescription>
          </CardHeader>

          <CardContent className="p-4 space-y-3.5">
            <div className="rounded-md border border-sky-200 bg-sky-50/70 p-2.5 space-y-2">
              <label className="flex items-center justify-between text-xs font-medium text-sky-900">
                <span className="inline-flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5" />
                  Tarik Populasi &amp; Jumlah Lantai Global ({formatInt(syncedPopulationCount)} org, {syncedFloorCount} Lt)
                </span>
                <Switch
                  checked={value.syncFromGlobal}
                  onCheckedChange={(checked) =>
                    setValue("syncFromGlobal", checked, { shouldValidate: true })
                  }
                />
              </label>
            </div>

            {/* Mode Penentuan Jumlah Lift: Otomatis SNI vs Input Manual */}
            <div className="rounded-md border border-indigo-200 bg-indigo-50/60 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-indigo-950 flex items-center gap-1.5">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-600" />
                    Input Jumlah Unit Lift Manual
                  </span>
                  <p className="text-[11px] text-indigo-800/80">
                    {value.manualUnitMode
                      ? `Mode Manual aktif — menggunakan ${value.manualUnitCount} unit lift pilihan Anda (Rekomendasi SNI: ${result.recommendedUnitCount} unit)`
                      : `Mode Otomatis SNI — menghitung kebutuhan unit optimum (${result.recommendedUnitCount} unit)`}
                  </p>
                </div>
                <Switch
                  checked={value.manualUnitMode}
                  onCheckedChange={(checked) =>
                    setValue("manualUnitMode", checked, { shouldValidate: true })
                  }
                />
              </div>

              {value.manualUnitMode && (
                <FieldRow
                  label="Jumlah Unit Lift (Manual)"
                  unit="unit"
                  hint="Isi 0 jika gedung tidak menggunakan lift"
                  error={errors.manualUnitCount?.message}
                >
                  <Input
                    type="number"
                    min={0}
                    max={50}
                    step={1}
                    {...register("manualUnitCount", { valueAsNumber: true })}
                  />
                </FieldRow>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FieldRow
                label="Populasi Gedung (PB)"
                unit="org"
                badge={value.syncFromGlobal ? "Auto" : undefined}
                error={errors.populationCount?.message}
              >
                <Input
                  type="number"
                  disabled={value.syncFromGlobal}
                  {...register("populationCount", { valueAsNumber: true })}
                />
              </FieldRow>

              <FieldRow
                label="Lantai Dilayani Atas Lobi"
                unit="Lt"
                badge={value.syncFromGlobal ? "Auto" : undefined}
                hint="Nf = Total Lantai - 1"
                error={errors.servedUpperFloors?.message}
              >
                <Input
                  type="number"
                  min={1}
                  disabled={value.syncFromGlobal}
                  {...register("servedUpperFloors", { valueAsNumber: true })}
                />
              </FieldRow>

              <FieldRow
                label="Tinggi Antar Lantai"
                unit="m"
                error={errors.floorToFloorHeightM?.message}
              >
                <Input
                  type="number"
                  step="0.1"
                  {...register("floorToFloorHeightM", { valueAsNumber: true })}
                />
              </FieldRow>

              <FieldRow
                label="Target HC5 (5 Menit)"
                unit="%"
                hint="Kantor 10-16%, Hotel/RS 8-10%"
                error={errors.hc5TargetPercent?.message}
              >
                <Input
                  type="number"
                  step="0.5"
                  {...register("hc5TargetPercent", { valueAsNumber: true })}
                />
              </FieldRow>
            </div>

            <div className="space-y-2">
              <FieldRow label="Preset Kapasitas Kabin Lift (SNI 03-6573-2001)">
                <Select
                  value={matchingCapacityPreset ? String(matchingCapacityPreset.kg) : "custom"}
                  onValueChange={(val) => {
                    if (val !== "custom") {
                      setValue("carCapacityKg", Number(val), { shouldValidate: true });
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih kapasitas kabin..." />
                  </SelectTrigger>
                  <SelectContent>
                    {ELEVATOR_CAR_CAPACITIES.map((c) => (
                      <SelectItem key={c.kg} value={String(c.kg)}>
                        {c.label}
                      </SelectItem>
                    ))}
                    <SelectItem value="custom">Kustom (Edit kg manual di bawah)</SelectItem>
                  </SelectContent>
                </Select>
              </FieldRow>

              <div className="grid grid-cols-2 gap-3">
                <FieldRow
                  label="Kapasitas Beban Kabin"
                  unit="kg"
                  error={errors.carCapacityKg?.message}
                >
                  <Input
                    type="number"
                    step="50"
                    {...register("carCapacityKg", { valueAsNumber: true })}
                  />
                </FieldRow>

                <FieldRow
                  label="Waktu Tunggu Maks."
                  unit="dtk"
                  hint="Kantor 25-40s, Hotel 40-60s"
                  error={errors.maxWaitingTimeSec?.message}
                >
                  <Input
                    type="number"
                    step="5"
                    {...register("maxWaitingTimeSec", { valueAsNumber: true })}
                  />
                </FieldRow>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FieldRow label="Kecepatan Lift (v)">
                <Select
                  value={matchingSpeedPreset ? String(matchingSpeedPreset.mps) : "1"}
                  onValueChange={(val) =>
                    setValue("ratedSpeedMps", Number(val), { shouldValidate: true })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ELEVATOR_SPEED_OPTIONS.map((s) => (
                      <SelectItem key={s.mps} value={String(s.mps)}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FieldRow>

              <FieldRow label="Sistem Penggerak">
                <Select
                  value={value.driveType}
                  onValueChange={(val) =>
                    setValue("driveType", val as ElevatorDriveType, { shouldValidate: true })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GEARLESS_VVVF">Gearless VVVF (η = 85%)</SelectItem>
                    <SelectItem value="GEARED_VVVF">Geared VVVF (η = 72%)</SelectItem>
                    <SelectItem value="HYDRAULIC">Hydraulic (η = 55%)</SelectItem>
                  </SelectContent>
                </Select>
              </FieldRow>
            </div>
          </CardContent>
        </Card>

        {/* OUTPUT */}
        <div className="lg:col-span-7 space-y-4">
          {/* Status Kepatuhan SNI 03-6573-2001 */}
          <Card
            className={
              result.sniStatus === "PASS"
                ? "border-emerald-300 bg-emerald-50/70"
                : "border-amber-300 bg-amber-50/80"
            }
          >
            <CardContent className="p-3.5 flex items-start gap-2.5 text-xs">
              {result.sniStatus === "PASS" ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
              )}
              <div className="space-y-0.5">
                <div className="font-bold text-slate-900">
                  {result.sniStatus === "PASS"
                    ? `MEMENUHI STANDAR SNI 03-6573-2001 (${result.finalUnitCount} Unit Lift Aktif)`
                    : result.finalUnitCount === 0
                    ? "0 Unit Lift Dipilih (Mode Non-Lift)"
                    : `PERHATIAN SNI 03-6573-2001 — Kapasitas / Interval Belum Terpenuhi`}
                </div>
                <p className="text-slate-700">
                  {result.finalUnitCount === 0
                    ? `Gedung diset menggunakan 0 unit lift secara manual (rekomendasi otomatis SNI: ${result.recommendedUnitCount} unit). Daya lift di L-12 Listrik = 0 kW.`
                    : result.sniStatus === "PASS"
                    ? `Kapasitas angkut 5 menit (${formatNum(result.actualGhcPersons, 1)} org = ${result.actualHc5Percent}%) >= tuntutan ${result.requiredHc5Persons} org, dengan waktu tunggu ${result.waitingIntervalSec} dtk (<= batas ${value.maxWaitingTimeSec} dtk).`
                    : `Dengan ${result.finalUnitCount} unit, HC5 aktual (${result.actualGhcPersons} org) atau interval tunggu (${result.waitingIntervalSec} dtk) belum memenuhi target (${result.requiredHc5Persons} org / <= ${value.maxWaitingTimeSec} dtk). Pertimbangkan naikkan ke ${result.recommendedUnitCount} unit lift atau perbesar kapasitas/kecepatan.`}
                </p>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <MetricBox
              label={result.isManualCount ? "Jumlah Lift (Manual)" : "Kebutuhan Lift (SNI)"}
              value={`${result.finalUnitCount}`}
              unit="unit"
              subtext={`Rekomendasi otomatis SNI: ${result.recommendedUnitCount} unit`}
              highlight
              statusBadge={{
                label: result.isManualCount ? "Manual" : "Auto SNI",
                variant: result.isManualCount ? "default" : "success",
              }}
            />
            <MetricBox
              label="Kapasitas Angkut Grup (HC5)"
              value={formatNum(result.actualGhcPersons, 1)}
              unit="org / 5 mnt"
              subtext={`Actual ${result.actualHc5Percent}% vs target ${value.hc5TargetPercent}% (${result.requiredHc5Persons} org)`}
              statusBadge={{
                label: result.actualGhcPersons >= result.requiredHc5Persons ? "PASS" : "KURANG",
                variant: result.actualGhcPersons >= result.requiredHc5Persons ? "success" : "warning",
              }}
            />
            <MetricBox
              label="Waktu Tunggu Rata-Rata (Interval)"
              value={result.finalUnitCount > 0 ? `${result.waitingIntervalSec}` : "—"}
              unit={result.finalUnitCount > 0 ? "detik" : undefined}
              subtext={`RTT = ${result.roundTripTimeSec} dtk | Batas SNI <= ${value.maxWaitingTimeSec} dtk`}
              statusBadge={
                result.finalUnitCount > 0
                  ? {
                      label: result.waitingIntervalSec <= value.maxWaitingTimeSec ? "PASS" : "LAMA",
                      variant:
                        result.waitingIntervalSec <= value.maxWaitingTimeSec ? "success" : "warning",
                    }
                  : undefined
              }
            />
            <MetricBox
              label="Kebutuhan Daya Listrik Lift (MDP)"
              value={formatNum(result.totalDemandKw, 2)}
              unit="kW"
              subtext={`${formatNum(result.totalApparentKva, 2)} kVA (${result.unitRatedKw} kW/unit · MCCB ${result.recommendedBreakerA} A)`}
              highlight
            />
          </div>

          <Card>
            <CardHeader className="pb-2 border-b border-slate-100">
              <CardTitle className="text-sm flex items-center gap-2">
                <Zap className="h-4 w-4 text-sky-600" />
                Ringkasan Parameter Teknis Kabin, Trafik &amp; Kelistrikan Lift
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="text-[11px] text-slate-500">Kapasitas Kabin Nominal</div>
                <div className="font-mono font-bold text-slate-900">
                  {formatInt(value.carCapacityKg)} kg ({result.nominalPersonsPerCar} org)
                </div>
                <div className="text-[10px] text-slate-500">
                  Efektif 80%: {result.effectivePersonsPerCar} org/trip
                </div>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="text-[11px] text-slate-500">Tinggi Jelajah &amp; Stop (S)</div>
                <div className="font-mono font-bold text-slate-900">
                  {result.travelHeightM} m · S = {result.probableStopsS}
                </div>
                <div className="text-[10px] text-slate-500">
                  H_rev = lt {result.highestReversalFloorHrev}
                </div>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="text-[11px] text-slate-500">Kapasitas per Unit (UHC)</div>
                <div className="font-mono font-bold text-slate-900">
                  {result.unitHandlingCapacity5Min} org/5 mnt
                </div>
                <div className="text-[10px] text-slate-500">
                  N_kap={result.unitsByCapacity} | N_tunggu={result.unitsByWaitingTime}
                </div>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="text-[11px] text-slate-500">Daya Motor / Unit</div>
                <div className="font-mono font-bold text-slate-900">
                  {result.unitRatedKw} kW (Hitung {result.unitMotorKw} kW)
                </div>
                <div className="text-[10px] text-slate-500">
                  CW Ratio {Math.round(value.counterweightBalanceRatio * 100)}%
                </div>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="text-[11px] text-slate-500">Daya Terpasang Total</div>
                <div className="font-mono font-bold text-slate-900">
                  {formatNum(result.totalInstalledKw, 2)} kW
                </div>
                <div className="text-[10px] text-slate-500">
                  Diversity Factor: {result.diversityFactor}
                </div>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="text-[11px] text-slate-500">Arus Nominal &amp; Proteksi</div>
                <div className="font-mono font-bold text-slate-900">
                  {result.nominalCurrentA} A (3-Ph 380V)
                </div>
                <div className="text-[10px] text-slate-500">
                  MCCB: {result.recommendedBreakerA} A (Essential Genset)
                </div>
              </div>
            </CardContent>
          </Card>

          <FormulaStepsAccordion
            sniRefs={["SNI 03-6573-2001", "PUIL 2020 / SNI 0225:2020"]}
            steps={result.steps}
          />
        </div>
      </div>
    </div>
  );
}
