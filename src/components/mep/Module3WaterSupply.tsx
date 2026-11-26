"use client";

import { Droplets, Link2 } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useModuleForm } from "@/hooks/useModuleForm";
import { BUILDING_TYPOLOGIES } from "@/lib/sni/presets";
import { waterSupplySchema } from "@/lib/sni/schemas";
import type { BuildingTypologyId, WaterSupplyInput, WaterSupplyResult } from "@/lib/sni/types";
import { formatInt, formatNum } from "@/lib/utils";
import { FieldRow } from "./FieldRow";
import { FormulaStepsAccordion } from "./FormulaStepsAccordion";
import { MetricBox } from "./MetricBox";

interface Module3WaterSupplyProps {
  value: WaterSupplyInput;
  result: WaterSupplyResult;
  typology: BuildingTypologyId;
  syncedPopulationCount: number;
  syncedFireReserveM3: number;
  sectionMode?: "demand" | "tank" | "all";
  onChange: (next: WaterSupplyInput) => void;
}

export function Module3WaterSupply({
  value,
  result,
  typology,
  syncedPopulationCount,
  syncedFireReserveM3,
  sectionMode = "all",
  onChange,
}: Module3WaterSupplyProps) {
  const {
    register,
    setValue,
    formState: { errors },
  } = useModuleForm(waterSupplySchema, value, onChange);

  const preset = BUILDING_TYPOLOGIES[typology];
  const isDemandOnly = sectionMode === "demand";
  const isTankOnly = sectionMode === "tank";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* INPUT */}
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Droplets className="h-4 w-4 text-sky-600" />
                {isTankOnly
                  ? "Parameter Ground Water Tank & Roof Tank"
                  : "Parameter Perhitungan Air Bersih"}
              </CardTitle>
              <Badge variant="outline" className="font-mono text-[10px]">
                {isTankOnly ? "LAMPIRAN - 03" : "LAMPIRAN - 02"} · SNI 8153
              </Badge>
            </div>
            <CardDescription>
              {isTankOnly
                ? "Kapasitas Ground Water Tank (GWT), pasokan PDAM & Roof Tank (VE)"
                : "Perhitungan debit kebutuhan harian (Qd), jam puncak & menit puncak"}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 space-y-3.5">
            {!isTankOnly && (
              <>
                <div className="rounded-md border border-sky-200 bg-sky-50/70 p-2.5">
                  <label className="flex items-center justify-between text-xs font-medium text-sky-900">
                    <span className="inline-flex items-center gap-1.5">
                      <Link2 className="h-3.5 w-3.5" />
                      Tarik Populasi Global ({formatInt(syncedPopulationCount)}{" "}
                      {typology === "hospital" ? "Bed" : "Org"})
                    </span>
                    <Switch
                      checked={value.syncPopulationFromGlobal}
                      onCheckedChange={(checked) =>
                        setValue("syncPopulationFromGlobal", checked, { shouldValidate: true })
                      }
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <FieldRow
                    label="Jumlah Penghuni / Unit"
                    unit={typology === "hospital" ? "Bed" : "Org"}
                    badge={value.syncPopulationFromGlobal ? "Auto" : undefined}
                    error={errors.occupantsCount?.message}
                  >
                    <Input
                      type="number"
                      step="1"
                      disabled={value.syncPopulationFromGlobal}
                      {...register("occupantsCount", { valueAsNumber: true })}
                    />
                  </FieldRow>

                  <FieldRow
                    label="Pemakaian Air (Qu)"
                    unit={preset.waterUnitLabel}
                    error={errors.unitConsumptionLiters?.message}
                  >
                    <Input
                      type="number"
                      step="5"
                      {...register("unitConsumptionLiters", { valueAsNumber: true })}
                    />
                  </FieldRow>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <FieldRow
                    label="Faktor Kehilangan Air"
                    unit="%"
                    hint="Default SNI 10–20%"
                    error={errors.lossFactorPercent?.message}
                  >
                    <Input
                      type="number"
                      step="1"
                      {...register("lossFactorPercent", { valueAsNumber: true })}
                    />
                  </FieldRow>

                  <FieldRow
                    label="Jam Operasi Gedung (T)"
                    unit="jam/hr"
                    error={errors.operatingHoursPerDay?.message}
                  >
                    <Input
                      type="number"
                      step="1"
                      {...register("operatingHoursPerDay", { valueAsNumber: true })}
                    />
                  </FieldRow>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <FieldRow
                    label="Konstanta Jam Puncak (c1)"
                    hint="Rentang 1.5 – 2.0"
                    error={errors.c1PeakHour?.message}
                  >
                    <Input
                      type="number"
                      step="0.05"
                      {...register("c1PeakHour", { valueAsNumber: true })}
                    />
                  </FieldRow>

                  <FieldRow
                    label="Konstanta Menit Puncak (c2)"
                    hint="Rentang 3.0 – 4.0"
                    error={errors.c2PeakMinute?.message}
                  >
                    <Input
                      type="number"
                      step="0.1"
                      {...register("c2PeakMinute", { valueAsNumber: true })}
                    />
                  </FieldRow>
                </div>
              </>
            )}

            {!isDemandOnly && (
              <>
                <div className="grid grid-cols-3 gap-2.5">
                  <FieldRow
                    label="Rasio Pasokan PDAM"
                    hint="Qs / Qd (0.35)"
                    error={errors.pdamSupplyRatio?.message}
                  >
                    <Input
                      type="number"
                      step="0.05"
                      {...register("pdamSupplyRatio", { valueAsNumber: true })}
                    />
                  </FieldRow>
                  <FieldRow
                    label="Durasi Puncak (Tp)"
                    unit="mnt"
                    error={errors.peakDurationTpMin?.message}
                  >
                    <Input
                      type="number"
                      step="5"
                      {...register("peakDurationTpMin", { valueAsNumber: true })}
                    />
                  </FieldRow>
                  <FieldRow
                    label="Siklus Pompa (Tpu)"
                    unit="mnt"
                    error={errors.pumpCycleDurationTpuMin?.message}
                  >
                    <Input
                      type="number"
                      step="5"
                      {...register("pumpCycleDurationTpuMin", { valueAsNumber: true })}
                    />
                  </FieldRow>
                </div>

                <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <label className="flex items-center justify-between text-xs font-medium text-slate-800">
                    <span>Gabung Cadangan Air Kebakaran di GWT</span>
                    <Switch
                      checked={value.includeFireReserveInGwt}
                      onCheckedChange={(checked) =>
                        setValue("includeFireReserveInGwt", checked, { shouldValidate: true })
                      }
                    />
                  </label>
                  {value.includeFireReserveInGwt && (
                    <p className="text-[11px] text-slate-600">
                      Cadangan Kebakaran:{" "}
                      <span className="font-mono font-semibold text-sky-800">
                        {formatNum(syncedFireReserveM3)} m³
                      </span>
                    </p>
                  )}
                </div>
              </>
            )}

            {isDemandOnly && (
              <div className="rounded-md border border-sky-200 bg-sky-50/70 p-3 text-[11px] text-slate-700">
                <p className="font-semibold text-sky-900">Acuan Pemakaian Air (SNI 03-7065-2005):</p>
                <p className="mt-1">
                  Kantor/Pabrik: 50–80 L/org·hr · Rumah Sakit: 500 L/bed·hr · Sekolah: 40–80
                  L/siswa·hr · Hotel: 150–250 L/org·hr · Ruko: 100 L/org·hr.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* OUTPUT */}
        <div className="lg:col-span-7 space-y-4">
          <Card>
            <CardHeader className="border-b border-slate-100">
              <CardTitle>
                {isTankOnly
                  ? "Hasil Kapasitas Ground Water Tank & Roof Tank (L-03)"
                  : "Hasil Perhitungan Kebutuhan Air Bersih (L-02)"}
              </CardTitle>
              <CardDescription>
                {isTankOnly
                  ? "Volume efektif Ground Water Tank (GWT), Roof Tank (VE) & debit pompa transfer"
                  : "Kebutuhan harian (Qd), rata-rata per jam (Qh), jam puncak & menit puncak"}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <MetricBox
                  label="Kebutuhan Harian (Qd)"
                  value={formatNum(result.totalDailyDemandQdM3)}
                  unit="m³/hr"
                  subtext={`${formatInt(result.totalDailyDemandQdLiters)} L/hari (+${value.lossFactorPercent}% loss)`}
                />
                <MetricBox
                  label="Jam Puncak (Qh-max)"
                  value={formatNum(result.peakHourQhMaxM3)}
                  unit="m³/jam"
                  subtext={`Rata-rata Qh: ${formatNum(result.averageHourlyQhM3)} m³/jam`}
                />
                <MetricBox
                  label="Menit Puncak (Qm-max)"
                  value={formatNum(result.peakMinuteQmMaxLpm, 1)}
                  unit="L/mnt"
                  subtext={`Debit Pompa Transfer: ${result.transferPumpFlowLpm} L/mnt`}
                />
                <MetricBox
                  label="GWT Domestik"
                  value={formatNum(result.gwtDomesticM3)}
                  unit="m³"
                  subtext={`Pasokan PDAM Qs: ${formatNum(result.pdamSupplyQsM3)} m³`}
                />
                <MetricBox
                  label="Total Kapasitas GWT"
                  value={formatNum(result.gwtTotalWithFireM3)}
                  unit="m³"
                  subtext={
                    value.includeFireReserveInGwt
                      ? `Termasuk Fire Reserve ${formatNum(value.fireReserveM3)} m³`
                      : "Hanya domestik (tanpa fire reserve)"
                  }
                  highlight
                />
                <MetricBox
                  label="Kapasitas Roof Tank"
                  value={formatNum(result.roofTankVeM3)}
                  unit="m³"
                  subtext={`Rekomendasi Tangki FRP / Stainless ≥ ${Math.ceil(result.roofTankVeM3)} m³`}
                  highlight
                />
              </div>

              {/* Grafik Neraca Air 24 Jam */}
              <div className="rounded-md border border-slate-200 bg-white p-3">
                <p className="mb-2 text-xs font-semibold text-slate-800">
                  Simulasi Profil Neraca Air 24 Jam (Kebutuhan Gedung vs Suplai PDAM per Jam)
                </p>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={result.hourlyProfile}
                      margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="hour" tick={{ fontSize: 10, fill: "#475569" }} interval={2} />
                      <YAxis tick={{ fontSize: 11, fill: "#475569" }} unit=" m³" />
                      <Tooltip
                        contentStyle={{
                          fontSize: "12px",
                          borderRadius: "6px",
                          borderColor: "#cbd5e1",
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Area
                        type="monotone"
                        dataKey="demandM3"
                        name="Kebutuhan Air (m³/jam)"
                        stroke="#0284c7"
                        fill="#bae6fd"
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="pdamM3"
                        name="Suplai Konstan PDAM (m³/jam)"
                        stroke="#0d9488"
                        fill="#ccfbf1"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <FormulaStepsAccordion
                sniRefs={["SNI 8153:2015", "SNI 03-7065-2005"]}
                steps={result.steps}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
