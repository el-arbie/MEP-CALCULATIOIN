"use client";

import { Building2, FileSpreadsheet, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PATENTED_MEP_CONSULTANT, summarizeBuildingMasses } from "@/lib/sni/defaults";
import { ROOM_LIGHTING_PRESETS } from "@/lib/sni/presets";
import type { GlobalProjectConfig } from "@/lib/sni/types";
import { formatInt, formatNum } from "@/lib/utils";
import { FieldRow } from "./FieldRow";
import { MetricBox } from "./MetricBox";

interface ModuleL01BuildingDataProps {
  config: GlobalProjectConfig;
  committedConfig: GlobalProjectConfig;
  onChangeConfig: (next: GlobalProjectConfig) => void;
}

export function ModuleL01BuildingData({
  config,
  committedConfig,
  onChangeConfig,
}: ModuleL01BuildingDataProps) {
  const stats = summarizeBuildingMasses(committedConfig.buildingMasses);
  const rooms = committedConfig.importedRooms;
  const totalRoomArea = rooms.reduce((sum, r) => sum + r.areaM2 * r.quantity, 0);
  const totalRoomOccupants = rooms.reduce((sum, r) => sum + (r.occupants ?? 0), 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Identitas Lembar Pengesahan & Lampiran 01 */}
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-sky-600" />
                Data Bangunan & Lembar Pengesahan
              </CardTitle>
              <Badge variant="outline" className="font-mono text-[10px]">
                LAMPIRAN - 01
              </Badge>
            </div>
            <CardDescription>
              Identitas DED bangunan untuk cover pengesahan, daftar isi lampiran, dan data ruang
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 space-y-3.5">
            <FieldRow label="Jenis Bangunan (Untuk Cover / Pengesahan)">
              <Input
                className="font-sans"
                value={config.buildingTypeLabel}
                onChange={(e) =>
                  onChangeConfig({ ...config, buildingTypeLabel: e.target.value })
                }
              />
            </FieldRow>

            <div className="grid grid-cols-2 gap-3">
              <FieldRow label="Lokasi Proyek">
                <Input
                  className="font-sans"
                  value={config.projectLocation}
                  onChange={(e) =>
                    onChangeConfig({ ...config, projectLocation: e.target.value })
                  }
                />
              </FieldRow>
              <FieldRow label="Tahun DED">
                <Input
                  type="number"
                  min={2000}
                  max={2100}
                  value={config.projectYear}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      projectYear: Math.round(Number(e.target.value) || 2026),
                    })
                  }
                />
              </FieldRow>
            </div>

            <FieldRow
              label="Tempat & Tanggal Pengesahan"
              hint="Contoh: Gorontalo, 26 November 2026"
            >
              <Input
                className="font-sans"
                value={config.approvalPlaceDate}
                onChange={(e) =>
                  onChangeConfig({ ...config, approvalPlaceDate: e.target.value })
                }
              />
            </FieldRow>

            <FieldRow label="Mengetahui / Konsultan MEP" badge="Paten">
              <Input
                className="font-sans bg-slate-100 text-slate-900 font-semibold cursor-not-allowed"
                value={PATENTED_MEP_CONSULTANT}
                readOnly
                disabled
              />
            </FieldRow>

            <div className="rounded-md border border-sky-200 bg-sky-50/70 p-3 text-[11px] text-slate-700 space-y-1">
              <p className="font-semibold text-sky-900">Catatan Sinkronisasi Data Bangunan:</p>
              <p>
                Untuk menambah/mengubah <strong>Massa Bangunan</strong>, <strong>Populasi</strong>,
                atau mengimpor <strong>Excel Luas Ruangan</strong>, gunakan Panel Konfigurasi
                Global (Langkah 0) di atas, lalu klik tombol <strong>Running</strong>.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Output Ringkasan Data Bangunan */}
        <div className="lg:col-span-7 space-y-4">
          <Card>
            <CardHeader className="border-b border-slate-100">
              <CardTitle>Rekapitulasi Data Bangunan (L-01)</CardTitle>
              <CardDescription>
                {committedConfig.projectName} · {committedConfig.buildingTypeLabel} ·{" "}
                {committedConfig.projectLocation} ({committedConfig.projectYear})
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <MetricBox
                  label="Massa Bangunan"
                  value={`${stats.massCount}`}
                  unit="Massa"
                  subtext={`Maks ${stats.maxFloorCount} Lantai`}
                />
                <MetricBox
                  label="Total Luas Lantai"
                  value={formatInt(stats.totalBuildingAreaM2)}
                  unit="m²"
                  subtext={`Atap ${formatInt(stats.totalRoofAreaM2)} m²`}
                  highlight
                />
                <MetricBox
                  label="Populasi Desain"
                  value={formatInt(committedConfig.populationCount)}
                  unit={committedConfig.typology === "hospital" ? "Bed" : "Org"}
                  subtext={committedConfig.autoPopulation ? "Auto Okupansi SNI" : "Input Manual"}
                  highlight
                />
                <MetricBox
                  label="Ruangan Excel"
                  value={rooms.length > 0 ? `${rooms.length}` : "-"}
                  unit={rooms.length > 0 ? "tipe" : undefined}
                  subtext={
                    rooms.length > 0
                      ? `${formatNum(totalRoomArea)} m² terdata`
                      : "Belum ada import Excel"
                  }
                />
              </div>

              {/* Tabel Massa Bangunan */}
              <div className="rounded-md border border-slate-200 overflow-hidden">
                <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-sky-600" />
                  Rincian Massa Bangunan Terhitung
                </div>
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-slate-900">
                      <TableHead>No.</TableHead>
                      <TableHead>Nama Massa Bangunan</TableHead>
                      <TableHead className="text-right">Luas/Lantai (m²)</TableHead>
                      <TableHead className="text-right">Jumlah Lantai</TableHead>
                      <TableHead className="text-right">Luas Atap (m²)</TableHead>
                      <TableHead className="text-right">Populasi</TableHead>
                      <TableHead className="text-right">Total Luas (m²)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {committedConfig.buildingMasses.map((m, idx) => (
                      <TableRow key={m.id}>
                        <TableCell className="font-mono text-[11px]">{idx + 1}</TableCell>
                        <TableCell className="font-medium text-[11px]">{m.name}</TableCell>
                        <TableCell className="text-right font-mono text-[11px]">
                          {formatInt(m.floorAreaM2)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-[11px]">
                          {m.floorCount} Lt
                        </TableCell>
                        <TableCell className="text-right font-mono text-[11px]">
                          {formatInt(m.roofAreaM2)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-[11px]">
                          {formatInt(m.populationCount)}
                        </TableCell>
                        <TableCell className="text-right font-mono font-semibold text-[11px] text-sky-700">
                          {formatInt(m.floorAreaM2 * m.floorCount)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Tabel Rincian Ruangan (Jika Excel Diimpor) */}
              {rooms.length > 0 && (
                <div className="rounded-md border border-slate-200 overflow-hidden">
                  <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 text-xs font-semibold text-slate-800 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                      Daftar Ruangan Bangunan ({committedConfig.importedExcelFileName ?? "Excel"})
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      Total {formatNum(totalRoomArea)} m²
                      {totalRoomOccupants > 0 ? ` · ${formatInt(totalRoomOccupants)} org` : ""}
                    </span>
                  </div>
                  <div className="max-h-72 overflow-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-slate-900">
                          <TableHead className="w-16">Nomor</TableHead>
                          <TableHead>Massa</TableHead>
                          <TableHead>Lantai</TableHead>
                          <TableHead>Nama Ruangan</TableHead>
                          <TableHead>Fungsi SNI 6197</TableHead>
                          <TableHead className="text-right">Luas Ruangan (m²)</TableHead>
                          <TableHead className="text-right">Target Lux</TableHead>
                          <TableHead className="text-right">Maks LPD</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {rooms.map((r, i) => {
                          const fnLabel =
                            ROOM_LIGHTING_PRESETS.find((p) => p.id === r.roomFunctionId)?.label ??
                            r.roomFunctionId;
                          return (
                            <TableRow key={r.id}>
                              <TableCell className="font-mono text-[11px] text-slate-500">
                                {r.roomNumber ?? i + 1}
                              </TableCell>
                              <TableCell className="text-[11px]">{r.massName}</TableCell>
                              <TableCell className="font-mono text-[11px] whitespace-nowrap">
                                {r.floorLabel}
                              </TableCell>
                              <TableCell className="font-medium text-[11px]">
                                {r.roomName}
                              </TableCell>
                              <TableCell className="text-[11px] text-slate-600">
                                {fnLabel}
                              </TableCell>
                              <TableCell className="text-right font-mono text-[11px] whitespace-nowrap">
                                {formatNum(r.areaM2)} m²
                                {r.quantity > 1 && (
                                  <span className="ml-1 text-[10px] text-sky-700 font-semibold">
                                    (×{r.quantity})
                                  </span>
                                )}
                              </TableCell>
                              <TableCell className="text-right font-mono text-[11px]">
                                {r.targetLux} lx
                              </TableCell>
                              <TableCell className="text-right font-mono text-[11px]">
                                {formatNum(r.maxLpdLimit, 1)} W/m²
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
