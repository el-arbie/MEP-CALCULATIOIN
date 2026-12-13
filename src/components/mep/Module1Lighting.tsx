"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Lightbulb,
  Upload,
  X,
} from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useModuleForm } from "@/hooks/useModuleForm";
import { downloadRoomExcelTemplate, parseRoomExcelFile } from "@/lib/sni/excelImport";
import { LAMP_SPECS, ROOM_LIGHTING_PRESETS } from "@/lib/sni/presets";
import { lightingSchema } from "@/lib/sni/schemas";
import type {
  BuildingTypologyId,
  ImportedLightingRoom,
  LightingInput,
  LightingResult,
} from "@/lib/sni/types";
import { formatInt, formatNum } from "@/lib/utils";
import { FieldRow } from "./FieldRow";
import { FormulaStepsAccordion } from "./FormulaStepsAccordion";
import { MetricBox } from "./MetricBox";
import { PhotometricDialuxPanel } from "./PhotometricDialuxPanel";

interface Module1LightingProps {
  value: LightingInput;
  result: LightingResult;
  typology: BuildingTypologyId;
  importedExcelFileName?: string;
  onChange: (next: LightingInput) => void;
  onImportRoomsFromExcel: (rooms: ImportedLightingRoom[], fileName?: string) => void;
}

export function Module1Lighting({
  value,
  result,
  typology,
  importedExcelFileName,
  onChange,
  onImportRoomsFromExcel,
}: Module1LightingProps) {
  const {
    register,
    setValue,
    formState: { errors },
  } = useModuleForm(lightingSchema, value, onChange);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [excelError, setExcelError] = useState<string | null>(null);

  const handleRoomPreset = (roomId: string) => {
    const found = ROOM_LIGHTING_PRESETS.find((r) => r.id === roomId);
    if (!found) return;
    setValue("roomFunctionId", found.id, { shouldValidate: true });
    setValue("roomName", found.label, { shouldValidate: true });
    setValue("targetLux", found.targetLux, { shouldValidate: true });
    setValue("maxLpdLimit", found.maxLpd, { shouldValidate: true });
  };

  const handleLampPreset = (lampId: string) => {
    const found = LAMP_SPECS.find((l) => l.id === lampId);
    if (!found) return;
    setValue("lampTypeId", found.id, { shouldValidate: true });
    setValue("wattPerLamp", found.watt, { shouldValidate: true });
    setValue("lumensPerLamp", found.lumens, { shouldValidate: true });
    setValue("cu", found.defaultCu, { shouldValidate: true });
    setValue("llf", found.defaultLlf, { shouldValidate: true });
  };

  const handleExcelUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExcelError(null);
    try {
      const parsed = await parseRoomExcelFile(file, typology);
      onImportRoomsFromExcel(parsed.rooms, file.name);
    } catch (err) {
      setExcelError(err instanceof Error ? err.message : "Gagal membaca file Excel.");
    } finally {
      e.target.value = "";
    }
  };

  const isPass = result.sniStatus === "PASS";
  const warningRooms = result.warningRoomsCount ?? 0;
  const hasExcelDraft = (value.importedRooms?.length ?? 0) > 0;
  const isExcelResult = result.mode === "EXCEL_ROOMS";
  const isAutoSni = value.autoSelectLampBySni !== false;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* INPUT PARAMETER */}
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-sky-600" />
                Parameter Pencahayaan Ruangan
              </CardTitle>
              <Badge variant="outline" className="font-mono text-[10px]">
                SNI 6197:2020
              </Badge>
            </div>
            <CardDescription>
              Metode Lumen & verifikasi batas maksimal Lighting Power Density (LPD)
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 space-y-3.5">
            {/* Import Excel Box */}
            <div className="rounded-md border border-emerald-200 bg-emerald-50/60 p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-950">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                  Data Ruangan Excel
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={handleExcelUpload}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => downloadRoomExcelTemplate(typology)}
                    className="h-6 px-2 text-[11px] bg-white"
                  >
                    <Download className="h-3 w-3" />
                    <span>Template</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-6 px-2 text-[11px] bg-white border-emerald-300 text-emerald-800"
                  >
                    <Upload className="h-3 w-3" />
                    <span>Import Excel</span>
                  </Button>
                  {hasExcelDraft && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onImportRoomsFromExcel([], undefined)}
                      className="h-6 px-1.5 text-[11px] text-red-600"
                      title="Kembali ke mode ruangan tipikal manual"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              </div>
              {excelError && <p className="text-[11px] text-red-700">{excelError}</p>}
              {hasExcelDraft ? (
                <p className="text-[11px] text-emerald-900">
                  Aktif: <span className="font-semibold">{importedExcelFileName ?? "Excel"}</span> (
                  {value.importedRooms?.length} tipe ruang). Ubah tipe lampu di bawah lalu klik{" "}
                  <strong>Running</strong> untuk hitung ulang seluruh ruang.
                </p>
              ) : (
                <p className="text-[11px] text-slate-600">
                  Mode input manual ruangan tipikal. Unggah Excel jika ingin analisis multi-ruangan.
                </p>
              )}
            </div>

            {!hasExcelDraft && (
              <>
                <FieldRow label="Fungsi Ruangan (Preset SNI)">
                  <Select value={value.roomFunctionId} onValueChange={handleRoomPreset}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ROOM_LIGHTING_PRESETS.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.label} — {r.targetLux} Lux (Maks {r.maxLpd} W/m²)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FieldRow>

                <div className="grid grid-cols-2 gap-3">
                  <FieldRow
                    label="Target Iluminansi (E)"
                    unit="Lux"
                    error={errors.targetLux?.message}
                  >
                    <Input
                      type="number"
                      step="10"
                      {...register("targetLux", { valueAsNumber: true })}
                    />
                  </FieldRow>
                  <FieldRow
                    label="Batas Maks. LPD SNI"
                    unit="W/m²"
                    error={errors.maxLpdLimit?.message}
                  >
                    <Input
                      type="number"
                      step="0.5"
                      {...register("maxLpdLimit", { valueAsNumber: true })}
                    />
                  </FieldRow>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <FieldRow label="Panjang Ruang (L)" unit="m" error={errors.lengthM?.message}>
                    <Input type="number" step="0.5" {...register("lengthM", { valueAsNumber: true })} />
                  </FieldRow>
                  <FieldRow label="Lebar Ruang (W)" unit="m" error={errors.widthM?.message}>
                    <Input type="number" step="0.5" {...register("widthM", { valueAsNumber: true })} />
                  </FieldRow>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <FieldRow
                    label="Tinggi Plafon (H)"
                    unit="m"
                    error={errors.ceilingHeightM?.message}
                  >
                    <Input
                      type="number"
                      step="0.1"
                      {...register("ceilingHeightM", { valueAsNumber: true })}
                    />
                  </FieldRow>
                  <FieldRow
                    label="Bidang Kerja (hm)"
                    unit="m"
                    error={errors.workPlaneHeightM?.message}
                  >
                    <Input
                      type="number"
                      step="0.05"
                      {...register("workPlaneHeightM", { valueAsNumber: true })}
                    />
                  </FieldRow>
                  <FieldRow label="Jumlah Zona/Ruang" unit="unit" error={errors.roomCount?.message}>
                    <Input
                      type="number"
                      step="1"
                      {...register("roomCount", { valueAsNumber: true })}
                    />
                  </FieldRow>
                </div>
              </>
            )}

            {hasExcelDraft && (
              <FieldRow
                label="Tinggi Bidang Kerja (hm)"
                unit="m"
                hint="Tinggi meja kerja default 0.75 m"
                error={errors.workPlaneHeightM?.message}
              >
                <Input
                  type="number"
                  step="0.05"
                  {...register("workPlaneHeightM", { valueAsNumber: true })}
                />
              </FieldRow>
            )}

            <div className="rounded-md border border-sky-200 bg-sky-50/70 p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-slate-900">
                    Auto Daya &amp; Titik Lampu per Luas Ruangan (SNI)
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Otomatis baca luas tiap ruang, hitung CU dari Room Index (k), dan pilih watt armatur sesuai SNI 6197:2020.
                  </p>
                </div>
                <Switch
                  checked={isAutoSni}
                  onCheckedChange={(checked) =>
                    setValue("autoSelectLampBySni", checked, { shouldValidate: true })
                  }
                />
              </div>
              {isAutoSni && (
                <div className="rounded border border-sky-200/80 bg-white px-2.5 py-1.5 text-[11px] text-sky-900 font-medium">
                  Aktif: {result.selectedLampSummary ?? "Menyesuaikan luasan ruangan otomatis saat Running"}
                </div>
              )}
            </div>

            {!isAutoSni ? (
              <>
                <FieldRow label="Tipe Armatur / Lampu">
                  <Select value={value.lampTypeId} onValueChange={handleLampPreset}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {LAMP_SPECS.map((l) => (
                        <SelectItem key={l.id} value={l.id}>
                          {l.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FieldRow>

                <div className="grid grid-cols-2 gap-3">
                  <FieldRow label="Daya per Lampu" unit="Watt" error={errors.wattPerLamp?.message}>
                    <Input type="number" step="1" {...register("wattPerLamp", { valueAsNumber: true })} />
                  </FieldRow>
                  <FieldRow label="Fluks Cahaya (Φ)" unit="Lumen" error={errors.lumensPerLamp?.message}>
                    <Input
                      type="number"
                      step="100"
                      {...register("lumensPerLamp", { valueAsNumber: true })}
                    />
                  </FieldRow>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <FieldRow
                    label="Koef. Penggunaan (CU)"
                    hint="Default 0.50 – 0.65"
                    error={errors.cu?.message}
                  >
                    <Input type="number" step="0.01" {...register("cu", { valueAsNumber: true })} />
                  </FieldRow>
                  <FieldRow
                    label="Light Loss Factor (LLF)"
                    hint="Default 0.70 – 0.80"
                    error={errors.llf?.message}
                  >
                    <Input type="number" step="0.01" {...register("llf", { valueAsNumber: true })} />
                  </FieldRow>
                </div>
              </>
            ) : (
              <FieldRow
                label="Light Loss Factor (LLF)"
                hint="Faktor pemeliharaan SNI 03-6575-2001 (default 0.80); CU dihitung otomatis dari Room Index (k)"
                error={errors.llf?.message}
              >
                <Input type="number" step="0.01" {...register("llf", { valueAsNumber: true })} />
              </FieldRow>
            )}
          </CardContent>
        </Card>

        {/* OUTPUT HASIL */}
        <div className="lg:col-span-7 space-y-4">
          <Card>
            <CardHeader className="border-b border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Hasil Perhitungan Pencahayaan & Audit LPD</CardTitle>
                  <CardDescription>
                    {isExcelResult
                      ? `Mode Import Excel: ${result.totalRoomTypes} tipe ruangan (${result.totalImportedRoomsQty} ruang · Total ${formatNum(result.areaM2)} m²)`
                      : `Zona: ${value.roomName} (${formatNum(result.areaM2)} m² × ${value.roomCount} ruang)`}
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge
                    variant={isPass ? "success" : "warning"}
                    className="text-xs px-2.5 py-1 gap-1.5"
                  >
                    {isPass ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    SNI 6197:2020 — {result.sniStatus}
                  </Badge>
                  {isExcelResult && warningRooms > 0 && (
                    <Badge variant="outline" className="text-[11px] border-amber-300 bg-amber-50 text-amber-800">
                      {warningRooms} ruang &gt; LPD lokal
                    </Badge>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <MetricBox
                  label={isExcelResult ? "Total Titik Lampu" : "Titik Lampu / Ruang"}
                  value={
                    isExcelResult
                      ? formatInt(result.totalLampCount)
                      : formatInt(result.lampCountPerRoom)
                  }
                  unit="unit"
                  subtext={
                    isExcelResult
                      ? `Rata-rata ~${formatInt(result.lampCountPerRoom)} unit/ruang`
                      : `Total Gedung: ${formatInt(result.totalLampCount)} unit`
                  }
                  highlight
                />
                <MetricBox
                  label="Total Daya Pencahayaan"
                  value={formatNum(result.totalBuildingLightingKw)}
                  unit="kW"
                  subtext={
                    isExcelResult
                      ? `${formatInt(result.totalBuildingLightingW)} W seluruh ruang`
                      : `${formatInt(result.totalPowerPerRoomW)} W per ruang`
                  }
                />
                <MetricBox
                  label={isExcelResult ? "LPD Rata-rata Gedung" : "LPD Aktual"}
                  value={formatNum(result.lpdWattPerM2)}
                  unit="W/m²"
                  subtext={`Maks SNI: ${result.maxLpdLimit} W/m²`}
                  statusBadge={{
                    label: result.sniStatus,
                    variant: isPass ? "success" : "warning",
                  }}
                />
                <MetricBox
                  label={isExcelResult ? "Iluminansi Rata-rata" : "Iluminansi Aktual"}
                  value={formatInt(result.actualLux)}
                  unit="Lux"
                  subtext={
                    isExcelResult
                      ? `Total Luas: ${formatNum(result.areaM2)} m²`
                      : `Target: ${value.targetLux} Lux`
                  }
                />
                <MetricBox
                  label={isExcelResult ? "Jumlah Ruang Excel" : "Room Index (k)"}
                  value={
                    isExcelResult
                      ? formatInt(result.totalImportedRoomsQty)
                      : formatNum(result.roomIndexK)
                  }
                  unit={isExcelResult ? "ruang" : undefined}
                  subtext={
                    isExcelResult
                      ? `${result.totalRoomTypes} jenis ruangan`
                      : `h = ${formatNum(result.mountingHeightM)} m`
                  }
                />
                <MetricBox
                  label="Margin Konservasi"
                  value={`${result.lpdMarginPercent >= 0 ? "+" : ""}${formatNum(result.lpdMarginPercent, 1)}%`}
                  subtext={
                    isPass
                      ? warningRooms > 0
                        ? `Lolos gedung (${warningRooms} ruang > LPD lokal)`
                        : "Memenuhi batas energi gedung"
                      : "Melebihi batas LPD SNI"
                  }
                />
              </div>

              {isExcelResult && result.roomResults.length > 0 && (
                <div className="rounded-md border border-slate-200 overflow-hidden">
                  <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">
                      Analisis Kebutuhan Lampu per Ruangan (Hasil Import Excel)
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      {result.roomResults.length} baris · {formatInt(result.totalLampCount)} titik
                    </span>
                  </div>
                  <div className="max-h-80 overflow-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-slate-900">
                          <TableHead className="w-12">Nomor</TableHead>
                          <TableHead>Massa / Lt</TableHead>
                          <TableHead>Nama Ruangan</TableHead>
                          <TableHead className="text-right">Luas (m²)</TableHead>
                          <TableHead>Armatur (SNI)</TableHead>
                          <TableHead className="text-right">Lux / Target</TableHead>
                          <TableHead className="text-right">Titik Lampu</TableHead>
                          <TableHead className="text-right">Daya Total</TableHead>
                          <TableHead className="text-right">LPD / Maks</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {result.roomResults.map((r, i) => (
                          <TableRow key={r.id}>
                            <TableCell className="font-mono text-[11px] text-slate-500">
                              {r.roomNumber ?? i + 1}
                            </TableCell>
                            <TableCell className="text-[11px] text-slate-600 whitespace-nowrap">
                              {r.massName} · {r.floorLabel}
                            </TableCell>
                            <TableCell className="text-[11px] font-medium text-slate-900">
                              {r.roomName}
                            </TableCell>
                            <TableCell className="text-right font-mono text-[11px] whitespace-nowrap">
                              {formatNum(r.areaM2)} m²
                              {r.quantity > 1 && (
                                <span className="ml-1 text-[10px] text-sky-700 font-semibold">
                                  (×{r.quantity})
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="text-[11px] font-mono text-slate-700 whitespace-nowrap">
                              {r.lampLabel ?? `${r.wattPerLamp ?? value.wattPerLamp}W`}
                              {r.cuUsed !== undefined && (
                                <span className="ml-1 text-[10px] text-slate-400">
                                  (CU {formatNum(r.cuUsed, 2)})
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="text-right font-mono text-[11px] whitespace-nowrap">
                              {formatInt(r.actualLux)} / {r.targetLux} lx
                            </TableCell>
                            <TableCell className="text-right font-mono font-semibold text-[11px] text-sky-700 whitespace-nowrap">
                              {formatInt(r.totalLampCount)} titik
                            </TableCell>
                            <TableCell className="text-right font-mono text-[11px] whitespace-nowrap">
                              {formatInt(r.totalPowerAllQtyW)} W
                            </TableCell>
                            <TableCell className="text-right font-mono text-[11px] whitespace-nowrap">
                              {formatNum(r.lpdWattPerM2)} / {r.maxLpdLimit}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={r.sniStatus === "PASS" ? "success" : "warning"}
                                className="text-[10px]"
                              >
                                {r.sniStatus}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}

              <div
                className={`rounded-md border p-3 text-xs ${
                  isPass
                    ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                    : "border-amber-300 bg-amber-50 text-amber-950"
                }`}
              >
                <p className="font-semibold mb-1">
                  Rekomendasi Tata Letak & Spesifikasi Armatur (PUIL 2020 & SNI 6197:2020):
                </p>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                  <li>
                    {isExcelResult
                      ? `Total ${formatInt(result.totalLampCount)} armatur tersebar di ${result.totalImportedRoomsQty} ruang (${result.gridSuggestion}).`
                      : `Susunan tata letak lampu simetris yang disarankan per ruang: ${result.gridSuggestion}.`}
                  </li>
                  <li>
                    Gunakan kabel instalasi penerangan <span className="font-mono">NYM 3×1.5 mm²</span>{" "}
                    dalam konduit PVC HI dengan proteksi grup{" "}
                    <span className="font-mono">MCB 10 A</span> (maks. 10-12 titik per grup).
                  </li>
                  {!isPass && (
                    <li className="font-semibold text-amber-900">
                      Peringatan Konservasi Energi: Nilai LPD ({formatNum(result.lpdWattPerM2)} W/m²)
                      melebihi batas SNI 6197:2020 ({result.maxLpdLimit} W/m²). Pertimbangkan lampu
                      dengan efikasi lumen/Watt lebih tinggi (≥ 110 lm/W).
                    </li>
                  )}
                  {isPass && isExcelResult && warningRooms > 0 && (
                    <li className="text-amber-800">
                      Catatan Optimasi Ruang Lokal: LPD keseluruhan gedung ({formatNum(result.lpdWattPerM2)} W/m²)
                      sudah memenuhi SNI 6197:2020 (≤ {result.maxLpdLimit} W/m²), namun terdapat{" "}
                      <strong>{warningRooms} ruangan</strong> yang LPD lokalnya di atas batas ruangan masing-masing
                      (cek kolom <em>Status</em> pada tabel untuk optimasi daya armatur lokal).
                    </li>
                  )}
                </ul>
              </div>

              <FormulaStepsAccordion
                sniRefs={["SNI 6197:2020", "PUIL 2020"]}
                steps={result.steps}
              />
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Mode Simulasi Fotometrik Point-by-Point & Heatmap ala DIALux evo */}
      <PhotometricDialuxPanel
        value={value}
        result={result}
        onUpdateInput={(patch) => onChange({ ...value, ...patch })}
      />
    </div>
  );
}
