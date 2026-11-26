"use client";

import { Flame, Link2 } from "lucide-react";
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
import { fireProtectionSchema } from "@/lib/sni/schemas";
import type {
  FireHazardClass,
  FireProtectionInput,
  FireProtectionResult,
} from "@/lib/sni/types";
import { formatInt, formatNum } from "@/lib/utils";
import { FieldRow } from "./FieldRow";
import { FormulaStepsAccordion } from "./FormulaStepsAccordion";
import { MetricBox } from "./MetricBox";

interface Module8FireProps {
  value: FireProtectionInput;
  result: FireProtectionResult;
  syncedAreaPerFloorM2: number;
  syncedFloorCount: number;
  onChange: (next: FireProtectionInput) => void;
}

export function Module8Fire({
  value,
  result,
  syncedAreaPerFloorM2,
  syncedFloorCount,
  onChange,
}: Module8FireProps) {
  const {
    register,
    setValue,
    formState: { errors },
  } = useModuleForm(fireProtectionSchema, value, onChange);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* INPUT */}
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-sky-600" />
                Parameter Proteksi Kebakaran Gedung
              </CardTitle>
              <Badge variant="outline" className="font-mono text-[10px]">
                SNI 03-1745 & 3989
              </Badge>
            </div>
            <CardDescription>
              Kebutuhan APAR, Hydrant Box/Pilar, Sprinkler Otomatis & Fire Reserve Tank
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 space-y-3.5">
            <div className="rounded-md border border-sky-200 bg-sky-50/70 p-2.5">
              <label className="flex items-center justify-between text-xs font-medium text-sky-900">
                <span className="inline-flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5" />
                  Tarik Luas & Massa Global (
                  {value.buildingMasses && value.buildingMasses.length > 1
                    ? `${value.buildingMasses.length} Massa`
                    : `${syncedAreaPerFloorM2} m²/lt × ${syncedFloorCount} lt`}
                  )
                </span>
                <Switch
                  checked={value.syncFromGlobal}
                  onCheckedChange={(checked) =>
                    setValue("syncFromGlobal", checked, { shouldValidate: true })
                  }
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700">
                Klasifikasi Bahaya Kebakaran (SNI 03-3989-2000)
              </Label>
              <Select
                value={value.hazardClass}
                onValueChange={(v) =>
                  setValue("hazardClass", v as FireHazardClass, { shouldValidate: true })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="RINGAN">
                    Bahaya Kebakaran Ringan (Kantor / Sekolah / RS / Hotel)
                  </SelectItem>
                  <SelectItem value="SEDANG">
                    Bahaya Kebakaran Sedang (Mall / Parkir / Komersial)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <FieldRow
                label="Luas / Lantai"
                unit="m²"
                badge={value.syncFromGlobal ? "Auto" : undefined}
                error={errors.areaPerFloorM2?.message}
              >
                <Input
                  type="number"
                  disabled={value.syncFromGlobal}
                  {...register("areaPerFloorM2", { valueAsNumber: true })}
                />
              </FieldRow>
              <FieldRow
                label="Jumlah Lantai"
                unit="Lt"
                badge={value.syncFromGlobal ? "Auto" : undefined}
                error={errors.floorCount?.message}
              >
                <Input
                  type="number"
                  disabled={value.syncFromGlobal}
                  {...register("floorCount", { valueAsNumber: true })}
                />
              </FieldRow>
              <FieldRow label="Tinggi Gedung" unit="m" error={errors.buildingHeightM?.message}>
                <Input
                  type="number"
                  {...register("buildingHeightM", { valueAsNumber: true })}
                />
              </FieldRow>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FieldRow
                label="Durasi Pasokan Hydrant"
                unit="mnt"
                hint="Min. 45–60 menit"
                error={errors.hydrantDurationMin?.message}
              >
                <Input
                  type="number"
                  step="5"
                  {...register("hydrantDurationMin", { valueAsNumber: true })}
                />
              </FieldRow>
              <FieldRow
                label="Durasi Pasokan Sprinkler"
                unit="mnt"
                hint="Min. 30–60 menit"
                error={errors.sprinklerDurationMin?.message}
              >
                <Input
                  type="number"
                  step="5"
                  {...register("sprinklerDurationMin", { valueAsNumber: true })}
                />
              </FieldRow>
            </div>

            <FieldRow
              label="Jarak Antar Pilar Hydrant Halaman"
              unit="m"
              hint="Standar SNI 03-1745 maks. 100 m"
              error={errors.pillarHydrantSpacingM?.message}
            >
              <Input
                type="number"
                step="10"
                {...register("pillarHydrantSpacingM", { valueAsNumber: true })}
              />
            </FieldRow>
          </CardContent>
        </Card>

        {/* OUTPUT */}
        <div className="lg:col-span-7 space-y-4">
          <Card>
            <CardHeader className="border-b border-slate-100">
              <CardTitle>Hasil Perhitungan Sistem Proteksi Kebakaran</CardTitle>
              <CardDescription>
                Luas Total {formatInt(result.totalAreaM2)} m² · Klasifikasi Bahaya{" "}
                {value.hazardClass}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <MetricBox
                  label="Kebutuhan APAR"
                  value={`${result.totalAparUnits}`}
                  unit="unit"
                  subtext={`${result.aparPerFloor} unit/lantai (Jarak maks 15 m)`}
                />
                <MetricBox
                  label="Hydrant Box (IHB)"
                  value={`${result.totalIhbUnits}`}
                  unit="unit"
                  subtext={`${result.ihbPerFloor} unit/lantai + ${result.pillarHydrantUnits} Pilar Luar`}
                />
                <MetricBox
                  label="Debit Hydrant Min."
                  value={`${result.hydrantFlowGpm}`}
                  unit="GPM"
                  subtext={`${formatInt(result.hydrantFlowLpm)} L/menit`}
                />
                <MetricBox
                  label="Kepala Sprinkler"
                  value={formatInt(result.totalSprinklerHeads)}
                  unit="head"
                  subtext={`${result.sprinklerHeadsPerFloor} head/lt (Cakup ${result.sprinklerCoveragePerHeadM2} m²/head)`}
                />
                <MetricBox
                  label="Debit Sprinkler"
                  value={`${result.sprinklerFlowGpm}`}
                  unit="GPM"
                  subtext={`${formatInt(result.sprinklerFlowLpm)} L/menit`}
                />
                <MetricBox
                  label="Fire Reserve Tank"
                  value={formatNum(result.totalFireReserveM3)}
                  unit="m³"
                  subtext={`Hydrant ${formatNum(result.fireReserveHydrantM3)} + Sprinkler ${formatNum(result.fireReserveSprinklerM3)} m³`}
                  highlight
                />
              </div>

              <div className="rounded-md border border-sky-200 bg-sky-50/70 p-3 text-xs text-slate-800 space-y-1">
                <p className="font-semibold text-sky-900">
                  Spesifikasi Pompa Kebakaran & APAR (SNI 03-1745-2000):
                </p>
                <p className="font-mono text-[11px]">{result.firePumpSpec}</p>
                <p className="text-[11px] text-slate-600">
                  Jenis APAR disarankan: {result.aparSpec}. Tangki cadangan air kebakaran (Fire
                  Reserve {formatNum(result.totalFireReserveM3)} m³) otomatis tersinkronisasi ke
                  perhitungan GWT di Modul 3.
                </p>
              </div>

              <FormulaStepsAccordion
                sniRefs={["SNI 03-1745-2000", "SNI 03-3989-2000"]}
                steps={result.steps}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
