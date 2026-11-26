"use client";

import { Link2, Snowflake } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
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
import { hvacSchema } from "@/lib/sni/schemas";
import type { HvacInput, HvacResult, ImportedLightingRoom } from "@/lib/sni/types";
import { formatInt, formatNum } from "@/lib/utils";
import { FieldRow } from "./FieldRow";
import { FormulaStepsAccordion } from "./FormulaStepsAccordion";
import { MetricBox } from "./MetricBox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface Module5HvacProps {
  value: HvacInput;
  result: HvacResult;
  syncedLightingPerRoomW: number;
  importedRooms?: ImportedLightingRoom[];
  onChange: (next: HvacInput) => void;
}

export function Module5Hvac({
  value,
  result,
  syncedLightingPerRoomW,
  importedRooms = [],
  onChange,
}: Module5HvacProps) {
  const {
    register,
    setValue,
    formState: { errors },
  } = useModuleForm(hvacSchema, value, onChange);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* INPUT */}
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Snowflake className="h-4 w-4 text-sky-600" />
                Parameter Beban Pendingin (HVAC)
              </CardTitle>
              <Badge variant="outline" className="font-mono text-[10px]">
                SNI 6390:2020
              </Badge>
            </div>
            <CardDescription>
              Beban panas eksternal, internal & ventilasi udara segar (ASHRAE 62.1)
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 space-y-3.5">
            <div className="rounded-md border border-sky-200 bg-sky-50/70 p-2.5">
              <label className="flex items-center justify-between text-xs font-medium text-sky-900">
                <span className="inline-flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5" />
                  Tarik Daya Lampu dari Modul 1 ({formatInt(syncedLightingPerRoomW)} W/zona)
                </span>
                <Switch
                  checked={value.syncLightingFromMod1}
                  onCheckedChange={(checked) =>
                    setValue("syncLightingFromMod1", checked, { shouldValidate: true })
                  }
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <FieldRow label="Luas Zona" unit="m²" error={errors.roomAreaM2?.message}>
                <Input type="number" step="5" {...register("roomAreaM2", { valueAsNumber: true })} />
              </FieldRow>
              <FieldRow label="Tinggi Plafon" unit="m" error={errors.ceilingHeightM?.message}>
                <Input
                  type="number"
                  step="0.1"
                  {...register("ceilingHeightM", { valueAsNumber: true })}
                />
              </FieldRow>
              <FieldRow label="Jumlah Zona" unit="zona" error={errors.zoneCount?.message}>
                <Input type="number" step="1" {...register("zoneCount", { valueAsNumber: true })} />
              </FieldRow>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FieldRow label="Suhu Luar (To)" unit="°C" error={errors.outdoorTempC?.message}>
                <Input
                  type="number"
                  step="0.5"
                  {...register("outdoorTempC", { valueAsNumber: true })}
                />
              </FieldRow>
              <FieldRow label="Suhu Ruang (Ti)" unit="°C" error={errors.indoorTempC?.message}>
                <Input
                  type="number"
                  step="0.5"
                  {...register("indoorTempC", { valueAsNumber: true })}
                />
              </FieldRow>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FieldRow label="Luas Kaca Jendela" unit="m²" error={errors.glassAreaM2?.message}>
                <Input type="number" step="1" {...register("glassAreaM2", { valueAsNumber: true })} />
              </FieldRow>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700">Orientasi Kaca Utama</Label>
                <Select
                  value={value.glassOrientation}
                  onValueChange={(v) =>
                    setValue("glassOrientation", v as HvacInput["glassOrientation"], {
                      shouldValidate: true,
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="N">Utara (SHGF Rendah)</SelectItem>
                    <SelectItem value="S">Selatan (SHGF Rendah)</SelectItem>
                    <SelectItem value="E">Timur (Radiasi Pagi)</SelectItem>
                    <SelectItem value="W">Barat (Radiasi Sore Maks)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <label className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
              <span>Ruang Berada di Lantai Atap (Exposed Roof)</span>
              <Switch
                checked={value.hasExposedRoof}
                onCheckedChange={(checked) =>
                  setValue("hasExposedRoof", checked, { shouldValidate: true })
                }
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <FieldRow
                label="Jumlah Penghuni / Zona"
                unit="org"
                error={errors.occupantsCount?.message}
              >
                <Input
                  type="number"
                  step="1"
                  {...register("occupantsCount", { valueAsNumber: true })}
                />
              </FieldRow>
              <FieldRow
                label="Fresh Air per Orang"
                unit="CFM"
                error={errors.freshAirCfmPerPerson?.message}
              >
                <Input
                  type="number"
                  step="5"
                  {...register("freshAirCfmPerPerson", { valueAsNumber: true })}
                />
              </FieldRow>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FieldRow
                label="Daya Lampu / Zona"
                unit="Watt"
                badge={value.syncLightingFromMod1 ? "Auto" : undefined}
                error={errors.lightingPowerW?.message}
              >
                <Input
                  type="number"
                  step="50"
                  disabled={value.syncLightingFromMod1}
                  {...register("lightingPowerW", { valueAsNumber: true })}
                />
              </FieldRow>
              <FieldRow
                label="Peralatan Elektronik"
                unit="Watt"
                error={errors.equipmentPowerW?.message}
              >
                <Input
                  type="number"
                  step="50"
                  {...register("equipmentPowerW", { valueAsNumber: true })}
                />
              </FieldRow>
            </div>
          </CardContent>
        </Card>

        {/* OUTPUT */}
        <div className="lg:col-span-7 space-y-4">
          <Card>
            <CardHeader className="border-b border-slate-100">
              <CardTitle className="flex flex-wrap items-center justify-between gap-2">
                <span>Hasil Perhitungan Cooling Load &amp; Ventilasi</span>
                {result.mode === "EXCEL_ROOMS" && result.roomResults && (
                  <Badge variant="success" className="font-mono text-[10px]">
                    Mode Excel: {result.roomResults.length} Ruangan
                  </Badge>
                )}
              </CardTitle>
              <CardDescription>
                {result.mode === "EXCEL_ROOMS" && result.roomResults
                  ? `Akumulasi beban pendingin seluruh ${result.roomResults.length} tipe ruangan dari file Excel (Terintegrasi dengan daya lampu L-10)`
                  : `Kapasitas pendingin gedung (${value.zoneCount} zona @ ${value.roomAreaM2} m²) & debit Fresh Air`}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <MetricBox
                  label="Total Cooling Load"
                  value={formatInt(result.totalCoolingBtuHr)}
                  unit="BTU/hr"
                  subtext={`${formatNum(result.totalCoolingKwThermal)} kW Thermal`}
                  highlight
                />
                <MetricBox
                  label="Kapasitas Chiller / VRV"
                  value={formatNum(result.totalCoolingTr, 1)}
                  unit="TR"
                  subtext={`Setara ${formatNum(result.totalCoolingPk, 1)} PK`}
                  highlight
                />
                <MetricBox
                  label="Est. Daya Listrik AC"
                  value={formatNum(result.estimatedCompressorElecKw)}
                  unit="kW"
                  subtext="Asumsi rata-rata COP = 3.4"
                />
                <MetricBox
                  label="Fresh Air Fan (FAF)"
                  value={formatInt(result.totalFreshAirCfm)}
                  unit="CFM"
                  subtext={`${formatInt(result.totalFreshAirCmh)} CMH`}
                />
                <MetricBox
                  label="Exhaust Fan (EF)"
                  value={formatInt(result.exhaustAirCmh)}
                  unit="CMH"
                  subtext="Tekanan positif ruang (+10%)"
                />
                <MetricBox
                  label="Rasio Pendinginan"
                  value={formatInt(
                    result.totalCoolingBtuHr /
                      Math.max(
                        1,
                        result.mode === "EXCEL_ROOMS" && result.roomResults
                          ? result.roomResults.reduce((s, r) => s + r.areaM2 * r.quantity, 0)
                          : value.roomAreaM2 * value.zoneCount
                      )
                  )}
                  unit="BTU/m²"
                  subtext={`ΔT = ${formatNum(value.outdoorTempC - value.indoorTempC, 1)}°C`}
                />
              </div>

              <div className="rounded-md border border-sky-200 bg-sky-50/70 p-3 text-xs text-slate-800">
                <p className="font-semibold text-sky-900 mb-0.5">Rekomendasi Sistem Tata Udara:</p>
                <p className="font-mono text-[11px] font-semibold">{result.recommendedSystem}</p>
              </div>

              <div className="rounded-md border border-slate-200 bg-white p-3">
                <p className="mb-2 text-xs font-semibold text-slate-800">
                  Komposisi Beban Panas per Zona (BTU/jam)
                </p>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={result.loadBreakdown}
                      layout="vertical"
                      margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis type="number" tick={{ fontSize: 10, fill: "#475569" }} />
                      <YAxis
                        dataKey="category"
                        type="category"
                        width={140}
                        tick={{ fontSize: 10, fill: "#334155" }}
                      />
                      <Tooltip
                        contentStyle={{
                          fontSize: "12px",
                          borderRadius: "6px",
                          borderColor: "#cbd5e1",
                        }}
                      />
                      <Bar dataKey="btuHr" name="Beban Panas (BTU/h)" fill="#0284c7" radius={[0, 3, 3, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <FormulaStepsAccordion
                sniRefs={["SNI 6390:2020", "ASHRAE 62.1"]}
                steps={result.steps}
              />

              {result.mode === "EXCEL_ROOMS" && result.roomResults && result.roomResults.length > 0 ? (
                <div className="rounded-md border border-slate-200 overflow-hidden">
                  <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">
                      Analisis Kebutuhan Pengkondisian Udara (AC) per Ruangan Excel (SNI 6390:2020 &amp; ASHRAE)
                    </span>
                    <span className="text-[11px] font-mono text-sky-700 font-semibold">
                      {result.roomResults.length} tipe ruang
                    </span>
                  </div>
                  <div className="max-h-72 overflow-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-slate-900">
                          <TableHead className="w-14">Nomor</TableHead>
                          <TableHead>Massa</TableHead>
                          <TableHead>Lantai</TableHead>
                          <TableHead>Nama Ruangan</TableHead>
                          <TableHead className="text-right">Luas (m²)</TableHead>
                          <TableHead className="text-right">Org</TableHead>
                          <TableHead className="text-right">Fresh Air</TableHead>
                          <TableHead className="text-right">BTU/jam</TableHead>
                          <TableHead className="text-right">PK (Total)</TableHead>
                          <TableHead>Rekomendasi Unit AC</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {result.roomResults.map((r, i) => (
                          <TableRow key={r.id}>
                            <TableCell className="font-mono text-[11px] text-slate-500">
                              {r.roomNumber ?? i + 1}
                            </TableCell>
                            <TableCell className="text-[11px]">{r.massName}</TableCell>
                            <TableCell className="font-mono text-[11px] whitespace-nowrap">{r.floorLabel}</TableCell>
                            <TableCell className="text-[11px] font-medium">{r.roomName}</TableCell>
                            <TableCell className="text-right font-mono text-[11px] whitespace-nowrap">
                              {formatNum(r.areaM2)} m²
                              {r.quantity > 1 && (
                                <span className="ml-1 text-[10px] text-sky-700 font-semibold">
                                  (×{r.quantity})
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="text-right font-mono text-[11px]">
                              {r.occupantsCount}
                            </TableCell>
                            <TableCell className="text-right font-mono text-[11px] whitespace-nowrap">
                              {formatInt(r.freshAirCmh * r.quantity)} CMH
                            </TableCell>
                            <TableCell className="text-right font-mono text-[11px]">
                              {formatInt(r.coolingBtuHrAllQty)}
                            </TableCell>
                            <TableCell className="text-right font-mono font-semibold text-[11px] text-sky-700 whitespace-nowrap">
                              {formatNum(r.coolingPkAllQty, 2)} PK
                            </TableCell>
                            <TableCell className="text-[11px] font-mono text-slate-700">
                              {r.recommendedAcUnit}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              ) : importedRooms.length > 0 ? (
                <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Klik tombol <strong>Running</strong> untuk menghitung kebutuhan pengkondisian udara (AC) per ruangan dari file Excel ({importedRooms.length} tipe ruang).
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
