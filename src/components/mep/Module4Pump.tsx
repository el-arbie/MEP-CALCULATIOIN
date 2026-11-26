"use client";

import { Gauge, Link2 } from "lucide-react";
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
import { PIPE_MATERIALS, STANDARD_PIPE_DIAMETERS_MM } from "@/lib/sni/presets";
import { pumpSchema } from "@/lib/sni/schemas";
import type { PumpInput, PumpResult } from "@/lib/sni/types";
import { formatNum } from "@/lib/utils";
import { FieldRow } from "./FieldRow";
import { FormulaStepsAccordion } from "./FormulaStepsAccordion";
import { MetricBox } from "./MetricBox";

interface Module4PumpProps {
  value: PumpInput;
  result: PumpResult;
  syncedFlowLpm: number;
  sectionMode?: "power" | "booster" | "head" | "all";
  onChange: (next: PumpInput) => void;
}

export function Module4Pump({
  value,
  result,
  syncedFlowLpm,
  sectionMode = "all",
  onChange,
}: Module4PumpProps) {
  const {
    register,
    setValue,
    formState: { errors },
  } = useModuleForm(pumpSchema, value, onChange);

  const isBooster = sectionMode === "booster";
  const isHead = sectionMode === "head";
  const isPower = sectionMode === "power";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* INPUT */}
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Gauge className="h-4 w-4 text-sky-600" />
                {isBooster
                  ? "Parameter Kapasitas Pompa Booster"
                  : isHead
                  ? "Parameter Head Pump & Jalur Pemipaan"
                  : "Parameter Daya Pompa Transfer"}
              </CardTitle>
              <Badge variant="outline" className="font-mono text-[10px]">
                {isBooster ? "LAMPIRAN - 05" : isHead ? "LAMPIRAN - 06" : "LAMPIRAN - 04"}
              </Badge>
            </div>
            <CardDescription>
              {isBooster
                ? "Pompa tekan parallel alternated untuk menjaga tekanan lantai teratas ≥ 1 bar"
                : isHead
                ? "Rugi gesek Hazen-Williams, fitting & valves serta Total Dynamic Head (TDH)"
                : "Kapasitas aliran transfer, tinggi statis & daya motor pompa (SNI 8153:2015)"}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 space-y-3.5">
            {!isBooster && (
              <div className="rounded-md border border-sky-200 bg-sky-50/70 p-2.5">
                <label className="flex items-center justify-between text-xs font-medium text-sky-900">
                  <span className="inline-flex items-center gap-1.5">
                    <Link2 className="h-3.5 w-3.5" />
                    Tarik Debit Pompa dari Air Bersih ({syncedFlowLpm} L/mnt)
                  </span>
                  <Switch
                    checked={value.syncFlowFromMod3}
                    onCheckedChange={(checked) =>
                      setValue("syncFlowFromMod3", checked, { shouldValidate: true })
                    }
                  />
                </label>
              </div>
            )}

            {isBooster ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <FieldRow
                    label="Debit Dasar (Qtransfer)"
                    unit="L/mnt"
                    badge={value.syncFlowFromMod3 ? "Auto" : undefined}
                    error={errors.flowRateLpm?.message}
                  >
                    <Input
                      type="number"
                      step="5"
                      disabled={value.syncFlowFromMod3}
                      {...register("flowRateLpm", { valueAsNumber: true })}
                    />
                  </FieldRow>
                  <FieldRow
                    label="Jml Lantai Teratas Dilayani"
                    unit="Lt"
                    error={errors.boosterUpperFloorsCount?.message}
                  >
                    <Input
                      type="number"
                      step="1"
                      {...register("boosterUpperFloorsCount", { valueAsNumber: true })}
                    />
                  </FieldRow>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <FieldRow
                    label="Tekanan Residual Target"
                    unit="bar"
                    hint="Minimal 1.0 – 2.0 bar"
                    error={errors.boosterResidualBar?.message}
                  >
                    <Input
                      type="number"
                      step="0.1"
                      {...register("boosterResidualBar", { valueAsNumber: true })}
                    />
                  </FieldRow>
                  <FieldRow
                    label="Efisiensi Pompa Booster"
                    hint="Default 0.60"
                    error={errors.boosterEfficiency?.message}
                  >
                    <Input
                      type="number"
                      step="0.05"
                      {...register("boosterEfficiency", { valueAsNumber: true })}
                    />
                  </FieldRow>
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <FieldRow
                    label="Debit Pompa (Q)"
                    unit="L/mnt"
                    badge={value.syncFlowFromMod3 ? "Auto" : undefined}
                    error={errors.flowRateLpm?.message}
                  >
                    <Input
                      type="number"
                      step="5"
                      disabled={value.syncFlowFromMod3}
                      {...register("flowRateLpm", { valueAsNumber: true })}
                    />
                  </FieldRow>

                  <FieldRow label="Tinggi Statis (Hs)" unit="m" error={errors.staticHeadM?.message}>
                    <Input
                      type="number"
                      step="1"
                      {...register("staticHeadM", { valueAsNumber: true })}
                    />
                  </FieldRow>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <FieldRow
                    label="Panjang Pipa Total (L)"
                    unit="m"
                    error={errors.pipeLengthM?.message}
                  >
                    <Input
                      type="number"
                      step="1"
                      {...register("pipeLengthM", { valueAsNumber: true })}
                    />
                  </FieldRow>

                  <FieldRow
                    label="Sisa Tekan (Hresidual)"
                    unit="m"
                    hint="Min. 10 m (1 bar)"
                    error={errors.residualHeadM?.message}
                  >
                    <Input
                      type="number"
                      step="1"
                      {...register("residualHeadM", { valueAsNumber: true })}
                    />
                  </FieldRow>
                </div>

                {!isPower && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium text-slate-700">Material Pipa</Label>
                        <Select
                          value={value.pipeMaterialId}
                          onValueChange={(v) =>
                            setValue("pipeMaterialId", v as PumpInput["pipeMaterialId"], {
                              shouldValidate: true,
                            })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(PIPE_MATERIALS).map(([id, m]) => (
                              <SelectItem key={id} value={id}>
                                {m.label} (C={m.hazenWilliamsC})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium text-slate-700">
                          Diameter Pipa Tekan
                        </Label>
                        <Select
                          value={String(value.pipeDiameterMm)}
                          onValueChange={(v) =>
                            setValue("pipeDiameterMm", Number(v), { shouldValidate: true })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {STANDARD_PIPE_DIAMETERS_MM.map((dn) => (
                              <SelectItem key={dn} value={String(dn)}>
                                DN {dn} mm
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      <FieldRow label="Elbow 90°" error={errors.elbow90Count?.message}>
                        <Input type="number" {...register("elbow90Count", { valueAsNumber: true })} />
                      </FieldRow>
                      <FieldRow label="Gate Valve" error={errors.gateValveCount?.message}>
                        <Input
                          type="number"
                          {...register("gateValveCount", { valueAsNumber: true })}
                        />
                      </FieldRow>
                      <FieldRow label="Check Valve" error={errors.checkValveCount?.message}>
                        <Input
                          type="number"
                          {...register("checkValveCount", { valueAsNumber: true })}
                        />
                      </FieldRow>
                      <FieldRow label="Tee" error={errors.teeCount?.message}>
                        <Input type="number" {...register("teeCount", { valueAsNumber: true })} />
                      </FieldRow>
                    </div>
                  </>
                )}

                {!isHead && (
                  <div className="grid grid-cols-2 gap-3">
                    <FieldRow
                      label="Efisiensi Pompa (ηp)"
                      hint="Default 0.65"
                      error={errors.pumpEfficiency?.message}
                    >
                      <Input
                        type="number"
                        step="0.05"
                        {...register("pumpEfficiency", { valueAsNumber: true })}
                      />
                    </FieldRow>
                    <FieldRow
                      label="Efisiensi Motor (ηm)"
                      hint="Default 0.85"
                      error={errors.motorEfficiency?.message}
                    >
                      <Input
                        type="number"
                        step="0.05"
                        {...register("motorEfficiency", { valueAsNumber: true })}
                      />
                    </FieldRow>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* OUTPUT */}
        <div className="lg:col-span-7 space-y-4">
          {isBooster ? (
            <Card>
              <CardHeader className="border-b border-slate-100">
                <CardTitle>Hasil Kapasitas & Daya Pompa Booster (L-05)</CardTitle>
                <CardDescription>
                  Sistem Parallel Alternated untuk {value.boosterUpperFloorsCount} lantai teratas
                </CardDescription>
              </CardHeader>
              <CardContent className="p-4 space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <MetricBox
                    label="Kapasitas Booster (Qp)"
                    value={`${result.boosterFlowLpm}`}
                    unit="L/mnt"
                    subtext="1.20 × Debit Transfer"
                    highlight
                  />
                  <MetricBox
                    label="Head Booster (H)"
                    value={formatNum(result.boosterHeadM, 1)}
                    unit="m"
                    subtext={`≈ ${formatNum(result.boosterHeadM / 10.2, 2)} bar`}
                  />
                  <MetricBox
                    label="Motor Pompa Booster"
                    value={formatNum(result.boosterMotorKw, 2)}
                    unit="kW"
                    subtext="1 Duty + 1 Standby"
                    highlight
                  />
                </div>

                <div className="rounded-md border border-sky-200 bg-sky-50/70 p-3 text-xs text-slate-800">
                  <p className="font-semibold text-sky-900 mb-1">Spesifikasi Pompa Booster:</p>
                  <p className="font-mono text-[11px]">{result.boosterConfigLabel}</p>
                </div>

                <FormulaStepsAccordion
                  sniRefs={["SNI 8153:2015", "SNI 03-7065-2005"]}
                  steps={result.boosterSteps}
                />
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="border-b border-slate-100">
                <CardTitle>
                  {isHead
                    ? "Hasil Analisis Head Pump & Power (L-06)"
                    : "Hasil Perhitungan Daya Pompa Transfer (L-04)"}
                </CardTitle>
                <CardDescription>
                  Analisis kehilangan tekanan pipa Hazen-Williams (C = {result.hazenWilliamsC}) &
                  daya motor
                </CardDescription>
              </CardHeader>
              <CardContent className="p-4 space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <MetricBox
                    label="Total Dynamic Head"
                    value={formatNum(result.totalDynamicHeadM, 1)}
                    unit="m"
                    subtext={`${formatNum(result.totalDynamicHeadM / 10.2, 2)} bar tekanan kerja`}
                    highlight
                  />
                  <MetricBox
                    label="Daya Motor Rekomendasi"
                    value={formatNum(result.recommendedMotorKw, 2)}
                    unit="kW"
                    subtext={`Daya Poros: ${formatNum(result.shaftPowerKw)} kW`}
                    highlight
                  />
                  <MetricBox
                    label="Kecepatan Aliran (v)"
                    value={formatNum(result.velocityMs)}
                    unit="m/s"
                    subtext={`Debit: ${formatNum(result.flowRateM3Hr)} m³/jam`}
                    statusBadge={{
                      label: result.velocityStatus,
                      variant: result.velocityStatus === "OPTIMAL" ? "success" : "warning",
                    }}
                  />
                  <MetricBox
                    label="Friction Loss (Hf)"
                    value={formatNum(result.frictionLossM)}
                    unit="m"
                    subtext={`Minor Loss: ${formatNum(result.minorLossM)} m`}
                  />
                  <MetricBox
                    label="Pipa Suction / Discharge"
                    value={`DN${result.suctionPipeMm} / DN${result.dischargePipeMm}`}
                    subtext={`Pipa Header: DN ${result.headerPipeMm} mm`}
                  />
                  <MetricBox
                    label="Konfigurasi Pompa"
                    value="1 Duty + 1 Stdby"
                    subtext="Alternating VFD / Pressure Switch"
                  />
                </div>

                <div className="rounded-md border border-sky-200 bg-sky-50/70 p-3 text-xs text-slate-800">
                  <p className="font-semibold text-sky-900 mb-1">Spesifikasi Pengadaan Pompa:</p>
                  <p className="font-mono text-[11px]">{result.pumpConfigLabel}</p>
                  <p className="mt-1 text-[11px] text-slate-600">
                    Pipa Hisap (Suction) DN {result.suctionPipeMm} mm · Pipa Tekan (Discharge) DN{" "}
                    {result.dischargePipeMm} mm · Pipa Header DN {result.headerPipeMm} mm.
                  </p>
                </div>

                <FormulaStepsAccordion sniRefs={["SNI 8153:2015"]} steps={result.steps} />
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
