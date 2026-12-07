"use client";

import { AlertCircle, Link2, Zap } from "lucide-react";
import {
  Bar,
  BarChart,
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
import { electricalSchema } from "@/lib/sni/schemas";
import type { ElectricalInput, ElectricalResult } from "@/lib/sni/types";
import { formatNum } from "@/lib/utils";
import { FieldRow } from "./FieldRow";
import { FormulaStepsAccordion } from "./FormulaStepsAccordion";
import { MetricBox } from "./MetricBox";

interface Module2ElectricalProps {
  value: ElectricalInput;
  result: ElectricalResult;
  syncedLightingKw: number;
  syncedHvacKw: number;
  syncedPumpKw: number;
  syncedLiftKw: number;
  onChange: (next: ElectricalInput) => void;
}

export function Module2Electrical({
  value,
  result,
  syncedLightingKw,
  syncedHvacKw,
  syncedPumpKw,
  syncedLiftKw,
  onChange,
}: Module2ElectricalProps) {
  const {
    register,
    setValue,
    formState: { errors },
  } = useModuleForm(electricalSchema, value, onChange);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* INPUT */}
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-sky-600" />
                Parameter Beban Listrik & Proteksi
              </CardTitle>
              <Badge variant="outline" className="font-mono text-[10px]">
                PUIL 2020 / SNI 0225
              </Badge>
            </div>
            <CardDescription>
              Rekapitulasi beban terpasang, faktor kebutuhan, MCB/MCCB, kabel & Trafo/Genset
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 space-y-3.5">
            <div className="rounded-md border border-sky-200 bg-sky-50/70 p-2.5 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-900">
                <Link2 className="h-3.5 w-3.5" />
                Integrasi Otomatis Antar-Modul
              </div>
              <div className="grid grid-cols-1 gap-1.5 text-xs">
                <label className="flex items-center justify-between">
                  <span className="text-slate-700">
                    Tarik Beban Lampu Modul 1 ({formatNum(syncedLightingKw)} kW)
                  </span>
                  <Switch
                    checked={value.syncLightingFromMod1}
                    onCheckedChange={(checked) =>
                      setValue("syncLightingFromMod1", checked, { shouldValidate: true })
                    }
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span className="text-slate-700">
                    Tarik Beban HVAC Modul 5 ({formatNum(syncedHvacKw)} kW)
                  </span>
                  <Switch
                    checked={value.syncHvacFromMod5}
                    onCheckedChange={(checked) =>
                      setValue("syncHvacFromMod5", checked, { shouldValidate: true })
                    }
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span className="text-slate-700">
                    Tarik Beban Pompa Modul 4 ({formatNum(syncedPumpKw)} kW)
                  </span>
                  <Switch
                    checked={value.syncPumpFromMod4}
                    onCheckedChange={(checked) =>
                      setValue("syncPumpFromMod4", checked, { shouldValidate: true })
                    }
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span className="text-slate-700">
                    Tarik Beban Lift Modul L-15 ({formatNum(syncedLiftKw)} kW)
                  </span>
                  <Switch
                    checked={Boolean(value.syncLiftFromMod15)}
                    onCheckedChange={(checked) =>
                      setValue("syncLiftFromMod15", checked, { shouldValidate: true })
                    }
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FieldRow
                label="Beban Pencahayaan"
                unit="kW"
                badge={value.syncLightingFromMod1 ? "Auto" : undefined}
                error={errors.lightingLoadKw?.message}
              >
                <Input
                  type="number"
                  step="0.1"
                  disabled={value.syncLightingFromMod1}
                  {...register("lightingLoadKw", { valueAsNumber: true })}
                />
              </FieldRow>

              <FieldRow label="Stop Kontak (Socket)" unit="kW" error={errors.socketLoadKw?.message}>
                <Input type="number" step="0.5" {...register("socketLoadKw", { valueAsNumber: true })} />
              </FieldRow>

              <FieldRow
                label="Beban HVAC / Chiller"
                unit="kW"
                badge={value.syncHvacFromMod5 ? "Auto" : undefined}
                error={errors.hvacLoadKw?.message}
              >
                <Input
                  type="number"
                  step="0.5"
                  disabled={value.syncHvacFromMod5}
                  {...register("hvacLoadKw", { valueAsNumber: true })}
                />
              </FieldRow>

              <FieldRow
                label="Pompa Air & Plambing"
                unit="kW"
                badge={value.syncPumpFromMod4 ? "Auto" : undefined}
                error={errors.pumpLoadKw?.message}
              >
                <Input
                  type="number"
                  step="0.5"
                  disabled={value.syncPumpFromMod4}
                  {...register("pumpLoadKw", { valueAsNumber: true })}
                />
              </FieldRow>

              <FieldRow
                label="Lift / Eskalator"
                unit="kW"
                badge={value.syncLiftFromMod15 ? "Auto" : undefined}
                error={errors.liftLoadKw?.message}
              >
                <Input
                  type="number"
                  step="0.5"
                  disabled={Boolean(value.syncLiftFromMod15)}
                  {...register("liftLoadKw", { valueAsNumber: true })}
                />
              </FieldRow>

              <FieldRow label="Utilitas / Lainnya" unit="kW" error={errors.otherLoadKw?.message}>
                <Input type="number" step="0.5" {...register("otherLoadKw", { valueAsNumber: true })} />
              </FieldRow>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FieldRow
                label="Demand Factor (DF)"
                hint="Tipikal 0.70 – 0.85"
                error={errors.demandFactor?.message}
              >
                <Input
                  type="number"
                  step="0.05"
                  {...register("demandFactor", { valueAsNumber: true })}
                />
              </FieldRow>
              <FieldRow
                label="Faktor Daya (cos φ)"
                hint="Default 0.85 (PUIL)"
                error={errors.powerFactor?.message}
              >
                <Input
                  type="number"
                  step="0.01"
                  {...register("powerFactor", { valueAsNumber: true })}
                />
              </FieldRow>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700">Sistem Tegangan</Label>
                <Select
                  value={value.systemPhase}
                  onValueChange={(v) =>
                    setValue("systemPhase", v as "3-PHASE" | "1-PHASE", { shouldValidate: true })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="3-PHASE">3-Fasa 380V / 220V</SelectItem>
                    <SelectItem value="1-PHASE">1-Fasa 220V</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <FieldRow
                label="Beban Esensial Genset"
                unit="%"
                error={errors.essentialLoadPercent?.message}
              >
                <Input
                  type="number"
                  step="5"
                  {...register("essentialLoadPercent", { valueAsNumber: true })}
                />
              </FieldRow>
            </div>
          </CardContent>
        </Card>

        {/* OUTPUT */}
        <div className="lg:col-span-7 space-y-4">
          <Card>
            <CardHeader className="border-b border-slate-100">
              <CardTitle>Hasil Perhitungan Daya, Proteksi & Distribusi</CardTitle>
              <CardDescription>
                Sizing panel utama (MDP), pengaman arus lebih, kabel feeder, trafo & genset
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <MetricBox
                  label="Total Daya Terpasang"
                  value={formatNum(result.totalConnectedKw)}
                  unit="kW"
                  subtext={`Demand (${value.demandFactor * 100}%): ${formatNum(result.totalDemandKw)} kW`}
                />
                <MetricBox
                  label="Daya Kebutuhan Total"
                  value={formatNum(result.totalApparentKva)}
                  unit="kVA"
                  subtext={`cos φ = ${value.powerFactor}`}
                  highlight
                />
                <MetricBox
                  label="Arus Nominal (In)"
                  value={formatNum(result.nominalCurrentA, 1)}
                  unit="A"
                  subtext={value.systemPhase === "3-PHASE" ? "3-Fasa 380V" : "1-Fasa 220V"}
                />
                <MetricBox
                  label={`Rating ${result.breakerType}`}
                  value={`${result.recommendedBreakerA}`}
                  unit="A"
                  subtext={`Kabel: ${result.recommendedCableMm2}`}
                  statusBadge={{ label: result.breakerType, variant: "default" }}
                />
                <MetricBox
                  label="Kapasitas Trafo"
                  value={`${result.recommendedTrafoKva}`}
                  unit="kVA"
                  subtext={`Loading: ${formatNum(result.trafoLoadingPercent, 1)}% (Maks 80%)`}
                />
                <MetricBox
                  label="Kapasitas Genset"
                  value={`${result.recommendedGensetKva}`}
                  unit="kVA"
                  subtext={`Beban esensial ${formatNum(result.essentialKva, 1)} kVA`}
                  statusBadge={
                    result.isHospitalEssentialNote
                      ? { label: "RS Esensial", variant: "warning" }
                      : undefined
                  }
                />
              </div>

              {result.isHospitalEssentialNote && (
                <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                  <AlertCircle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">Catatan Khusus Rumah Sakit (PUIL 2020 Bagian 710): </span>
                    Beban esensial meliputi Ruang Operasi, ICU, Gas Medis, Lift Pasien, dan Pompa
                    Kebakaran wajib terhubung ke Genset otomatis (AMF/ATS) dengan waktu alih ≤ 15
                    detik serta didukung UPS untuk peralatan kritis.
                  </div>
                </div>
              )}

              {/* Grafik Recharts */}
              <div className="rounded-md border border-slate-200 bg-white p-3">
                <p className="mb-2 text-xs font-semibold text-slate-800">
                  Distribusi Beban Listrik per Sistem (kW Terpasang vs kW Demand)
                </p>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={result.breakdown}
                      margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} />
                      <YAxis tick={{ fontSize: 11, fill: "#475569" }} unit=" kW" />
                      <Tooltip
                        contentStyle={{
                          fontSize: "12px",
                          borderRadius: "6px",
                          borderColor: "#cbd5e1",
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Bar dataKey="connectedKw" name="Terpasang (kW)" fill="#0284c7" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="demandKw" name="Demand (kW)" fill="#06b6d4" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <FormulaStepsAccordion
                sniRefs={["PUIL 2020", "SNI 0225"]}
                steps={result.steps}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
