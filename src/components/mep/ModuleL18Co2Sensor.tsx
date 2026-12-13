"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Building2,
  CheckCircle2,
  Download,
  Info,
  Link2,
  Plus,
  Printer,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Users,
  Wind,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CO2_HVAC_OPTIONS,
  CO2_ROOM_PRESETS,
  CO2_STORAGE_KEY,
  computeDefaultOccupantsForPreset,
  createDefaultCo2Config,
  evaluateCo2Ventilation,
  exportCo2ToCsv,
  getCo2Preset,
  mapImportedRoomsToCo2Zones,
  type Co2HvacSystemType,
  type Co2ProjectConfig,
  type Co2RoomFunctionPresetId,
  type Co2ZoneInput,
} from "@/lib/sni/co2Ventilation";
import type { ImportedLightingRoom } from "@/lib/sni/types";
import { formatInt, formatNum } from "@/lib/utils";
import { Co2PrintableReport } from "./Co2PrintableReport";
import { FreeNumberInput } from "./FreeNumberInput";

interface ModuleL18Co2SensorProps {
  projectName?: string;
  projectLocation?: string;
  importedRooms?: ImportedLightingRoom[];
}

export function ModuleL18Co2Sensor({
  projectName,
  projectLocation,
  importedRooms,
}: ModuleL18Co2SensorProps) {
  const [config, setConfig] = useState<Co2ProjectConfig>(() =>
    createDefaultCo2Config({ projectName, location: projectLocation })
  );
  const [hydrated, setHydrated] = useState(false);
  const [showFormulaGuide, setShowFormulaGuide] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const printRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Sensor-CO2-DCV_${config.projectName}`,
  });

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CO2_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Co2ProjectConfig;
        if (parsed && Array.isArray(parsed.zones)) {
          setConfig(parsed);
        }
      }
    } catch {
      // Abaikan localStorage error
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(CO2_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Abaikan quota exceeded
    }
  }, [config, hydrated]);

  const summary = useMemo(() => evaluateCo2Ventilation(config.zones), [config.zones]);

  const updateZones = (updater: (prev: Co2ZoneInput[]) => Co2ZoneInput[]) => {
    setConfig((prev) => ({
      ...prev,
      zones: updater(prev.zones),
      updatedAtIso: new Date().toISOString(),
    }));
  };

  const handleAddZone = (presetId: Co2RoomFunctionPresetId = "ruang_rapat") => {
    const preset = getCo2Preset(presetId);
    const defaultArea =
      presetId === "auditorium"
        ? 300
        : presetId === "ballroom"
        ? 350
        : presetId === "kantor_standar"
        ? 120
        : 80;
    const newZone: Co2ZoneInput = {
      id: `co2-zone-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      roomName: `Zona Baru - ${preset.label.split("/")[0].trim()}`,
      functionPresetId: presetId,
      areaM2: defaultArea,
      occupantsCount: computeDefaultOccupantsForPreset(presetId, defaultArea),
      hvacSystemType: defaultArea >= 120 ? "AHU_CENTRAL_DUCTING" : "SPLIT_VRV_STANDALONE",
      sensorCoverageM2: preset.defaultCoverageM2,
      isEnclosedZone: true,
    };
    updateZones((prev) => [...prev, newZone]);
  };

  const handleRemoveZone = (id: string) => {
    updateZones((prev) => prev.filter((z) => z.id !== id));
  };

  const handleChangePreset = (id: string, nextPresetId: Co2RoomFunctionPresetId) => {
    const preset = getCo2Preset(nextPresetId);
    updateZones((prev) =>
      prev.map((z) => {
        if (z.id !== id) return z;
        return {
          ...z,
          functionPresetId: nextPresetId,
          occupantsCount:
            nextPresetId === "custom"
              ? z.occupantsCount
              : computeDefaultOccupantsForPreset(nextPresetId, z.areaM2),
          sensorCoverageM2:
            nextPresetId === "custom" ? z.sensorCoverageM2 : preset.defaultCoverageM2,
        };
      })
    );
  };

  const handleChangeArea = (id: string, nextArea: number) => {
    const area = Math.max(1, nextArea);
    updateZones((prev) =>
      prev.map((z) => {
        if (z.id !== id) return z;
        return {
          ...z,
          areaM2: area,
          occupantsCount:
            z.functionPresetId === "custom"
              ? z.occupantsCount
              : computeDefaultOccupantsForPreset(z.functionPresetId, area),
        };
      })
    );
  };

  const handlePullFromProjectRooms = () => {
    if (!importedRooms || importedRooms.length === 0) return;
    const mapped = mapImportedRoomsToCo2Zones(importedRooms);
    setConfig((prev) => ({
      ...prev,
      projectName: projectName ?? prev.projectName,
      location: projectLocation ?? prev.location,
      zones: mapped,
      updatedAtIso: new Date().toISOString(),
    }));
    setNotice(
      `${mapped.length} zona ruangan berhasil ditarik dari Daftar Ruang Proyek (L-01) dan dievaluasi terhadap kriteria BGH CO₂.`
    );
  };

  const handleResetDefault = () => {
    const fresh = createDefaultCo2Config({ projectName, location: projectLocation });
    setConfig(fresh);
    setNotice("Daftar zona dikembalikan ke contoh standar gedung.");
  };

  return (
    <div className="space-y-4">
      {/* Header Utama */}
      <Card className="border-slate-200 bg-gradient-to-br from-white via-sky-50/40 to-slate-50 shadow-sm">
        <CardHeader className="border-b border-slate-200/80 pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-sky-600 text-white shadow-xs">
                  <Wind className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base sm:text-lg text-slate-900">
                      Kalkulator Kebutuhan Sensor CO₂ &amp; Kontrol Ventilasi (DCV)
                    </CardTitle>
                    <Badge className="bg-sky-700 text-white font-mono text-[10px]">
                      Permen PUPR No. 21/2021
                    </Badge>
                    <Badge variant="outline" className="border-slate-300 bg-white font-mono text-[10px] text-slate-700">
                      SNI 6390:2020 · ASHRAE 62.1
                    </Badge>
                  </div>
                  <CardDescription className="text-xs mt-0.5">
                    Evaluasi kepadatan penghuni (&gt; 25 org/100 m² atau &lt; 4 m²/org), kebutuhan unit sensor CO₂, dan integrasi Demand Controlled Ventilation (DCV) batas 1.000 ppm untuk DED/RKS.
                  </CardDescription>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {importedRooms && importedRooms.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handlePullFromProjectRooms}
                  className="h-8 text-xs border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>Tarik Daftar Ruang L-01 ({importedRooms.length})</span>
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowFormulaGuide((p) => !p)}
                className="h-8 text-xs bg-white border-slate-300 text-slate-700"
              >
                <BookOpen className="h-3.5 w-3.5 text-sky-600" />
                <span>{showFormulaGuide ? "Sembunyikan Rumus" : "Rumus & Regulasi"}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => exportCo2ToCsv(config, summary)}
                className="h-8 text-xs bg-white border-slate-300 text-slate-800 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5 text-sky-700" />
                <span>Export CSV</span>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => handlePrint()}
                className="h-8 text-xs bg-slate-900 hover:bg-slate-800 text-white"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print Laporan PDF</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={handleResetDefault}
                title="Reset ke contoh awal"
                className="h-8 px-2 text-xs text-slate-500 hover:text-rose-600"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 space-y-3">
          {notice && (
            <div className="flex items-center justify-between gap-2 rounded border border-sky-300 bg-sky-50 px-3 py-2 text-xs text-sky-950">
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="font-semibold text-[11px] text-sky-700"
              >
                Tutup
              </button>
            </div>
          )}

          {/* Nama Proyek & Lokasi untuk Print/CSV */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Nama Proyek (Dokumen DED / RKS)
              </label>
              <Input
                className="h-8 text-xs bg-white"
                value={config.projectName}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    projectName: e.target.value,
                    updatedAtIso: new Date().toISOString(),
                  }))
                }
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Lokasi Proyek
              </label>
              <Input
                className="h-8 text-xs bg-white"
                value={config.location}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    location: e.target.value,
                    updatedAtIso: new Date().toISOString(),
                  }))
                }
              />
            </div>
          </div>

          {/* Formula & Regulatory Tooltip Reference Box */}
          {showFormulaGuide && (
            <div className="rounded-lg border border-sky-200 bg-sky-50/60 p-3 text-[11px] text-slate-800 space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-sky-950">
                <Info className="h-3.5 w-3.5 text-sky-700 shrink-0" />
                <span>Referensi Regulasi &amp; Rumus Evaluasi Sensor CO₂ (Siap Kutip DED/RKS)</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1">
                <div className="rounded border border-sky-200/80 bg-white p-2 space-y-0.5">
                  <div className="font-semibold text-sky-900">1. Kepadatan &amp; Rasio Area</div>
                  <div className="font-mono text-[10px] text-slate-700">
                    Kepadatan = (Penghuni / Luas) × 100 [org/100m²]
                  </div>
                  <div className="font-mono text-[10px] text-slate-700">
                    Rasio Area = Luas / Penghuni [m²/org]
                  </div>
                </div>
                <div className="rounded border border-sky-200/80 bg-white p-2 space-y-0.5">
                  <div className="font-semibold text-sky-900">2. Kriteria Wajib BGH (PUPR 21/2021)</div>
                  <div className="text-[10px] text-slate-700">
                    <strong>WAJIB</strong> jika Kepadatan <strong>&gt; 25 org/100 m²</strong> atau Rasio{" "}
                    <strong>&lt; 4 m²/org</strong>. Set point alarm &amp; aktuator ventilasi otomatis:{" "}
                    <strong>1.000 ppm</strong>.
                  </div>
                </div>
                <div className="rounded border border-sky-200/80 bg-white p-2 space-y-0.5">
                  <div className="font-semibold text-sky-900">3. Kebutuhan Sensor (SNI 6390 / ASHRAE 62.1)</div>
                  <div className="text-[10px] text-slate-700">
                    Tidak wajib = <code>0 unit</code>. Wajib = <code>ceil(Luas / Cakupan)</code> (min.{" "}
                    <strong>1 unit</strong>/ruang tertutup; cakupan praktik MEP{" "}
                    <strong>250–500 m²</strong>).
                  </div>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Kartu Ringkasan Total (Summary Cards) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-slate-200 bg-white shadow-xs">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <span>Total Luas Dievaluasi</span>
              <Building2 className="h-4 w-4 text-sky-600" />
            </div>
            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatNum(summary.totalAreaM2, 0)}{" "}
              <span className="text-xs font-medium text-slate-500">m²</span>
            </div>
            <p className="text-[11px] text-slate-500">
              {summary.evaluatedZonesCount} zona ruangan · {formatInt(summary.totalOccupants)} penghuni maks
            </p>
          </CardContent>
        </Card>

        <Card className="border-amber-200 bg-amber-50/40 shadow-xs">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-amber-800">
              <span>Zona Wajib Sensor BGH</span>
              <ShieldAlert className="h-4 w-4 text-amber-600" />
            </div>
            <div className="font-mono text-2xl font-bold text-amber-900 tabular-nums">
              {summary.mandatoryZonesCount}{" "}
              <span className="text-xs font-medium text-amber-700">
                / {summary.evaluatedZonesCount} zona
              </span>
            </div>
            <p className="text-[11px] text-amber-800/80">
              {summary.optionalZonesCount} zona tidak wajib / opsional BGH
            </p>
          </CardContent>
        </Card>

        <Card className="border-sky-300 bg-sky-50/60 shadow-xs">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-sky-900">
              <span>Total Sensor CO₂ Dibutuhkan</span>
              <Activity className="h-4 w-4 text-sky-700" />
            </div>
            <div className="font-mono text-2xl font-bold text-sky-950 tabular-nums">
              {summary.totalRequiredSensors}{" "}
              <span className="text-xs font-medium text-sky-700">unit</span>
            </div>
            <p className="text-[11px] text-sky-800">
              Set point alarm &amp; kontrol DCV: ≤ 1.000 ppm
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white shadow-xs">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <span>Target Fresh Air DCV</span>
              <Users className="h-4 w-4 text-sky-600" />
            </div>
            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatInt(summary.totalEstimatedFreshAirCmh)}{" "}
              <span className="text-xs font-medium text-slate-500">CMH</span>
            </div>
            <p className="text-[11px] text-slate-500">
              Estimasi SNI 6390:2020 / ASHRAE 62.1 (Rp·Pz + Ra·Az)
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Form Input Dinamis Multi-Ruangan */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader className="border-b border-slate-100 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm sm:text-base text-slate-900">
                1. Input Dinamis Zona / Ruangan Bangunan
              </CardTitle>
              <CardDescription className="text-xs">
                Pilih fungsi ruangan untuk mengisi kepadatan standar SNI/ASHRAE otomatis, atau pilih &quot;Custom&quot; untuk input penghuni manual.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleAddZone("ruang_rapat")}
                className="h-7 px-2 text-[11px] border-sky-200 bg-sky-50/70 text-sky-900 hover:bg-sky-100"
              >
                + Ruang Rapat
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleAddZone("auditorium")}
                className="h-7 px-2 text-[11px] border-sky-200 bg-sky-50/70 text-sky-900 hover:bg-sky-100"
              >
                + Auditorium
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleAddZone("ruang_kelas")}
                className="h-7 px-2 text-[11px] border-sky-200 bg-sky-50/70 text-sky-900 hover:bg-sky-100"
              >
                + Ruang Kelas
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleAddZone("kantin")}
                className="h-7 px-2 text-[11px] border-sky-200 bg-sky-50/70 text-sky-900 hover:bg-sky-100"
              >
                + Kantin
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => handleAddZone("ruang_rapat")}
                className="h-7 px-2.5 text-[11px] bg-sky-700 hover:bg-sky-600 text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Baris</span>
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {config.zones.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Belum ada zona ruangan. Klik <strong>+ Tambah Baris</strong> untuk memulai evaluasi sensor CO₂.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700">
                    <th className="px-2.5 py-2 text-center w-9">No</th>
                    <th className="px-2.5 py-2 text-left min-w-[175px]">Nama Zona / Ruangan</th>
                    <th className="px-2.5 py-2 text-left min-w-[185px]">Fungsi Ruangan (Preset SNI)</th>
                    <th className="px-2.5 py-2 text-right w-24">Luas (m²)</th>
                    <th className="px-2.5 py-2 text-right w-24">Penghuni (Org)</th>
                    <th className="px-2.5 py-2 text-left min-w-[185px]">Sistem Tata Udara</th>
                    <th
                      className="px-2.5 py-2 text-right w-28"
                      title="Default praktik MEP: 250 m² – 500 m² per sensor"
                    >
                      Cakupan (m²)
                    </th>
                    <th className="px-2.5 py-2 text-center w-24">Tipe Zona</th>
                    <th className="px-2.5 py-2 text-center w-10">Hapus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {config.zones.map((zone, idx) => (
                    <tr key={zone.id} className="hover:bg-sky-50/30">
                      <td className="px-2.5 py-2 text-center font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-2 py-2">
                        <Input
                          className="h-8 text-xs bg-white"
                          value={zone.roomName}
                          onChange={(e) =>
                            updateZones((prev) =>
                              prev.map((z) =>
                                z.id === zone.id ? { ...z, roomName: e.target.value } : z
                              )
                            )
                          }
                        />
                      </td>
                      <td className="px-2 py-2">
                        <Select
                          value={zone.functionPresetId}
                          onValueChange={(v) =>
                            handleChangePreset(zone.id, v as Co2RoomFunctionPresetId)
                          }
                        >
                          <SelectTrigger className="h-8 bg-white text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {CO2_ROOM_PRESETS.map((p) => (
                              <SelectItem key={p.id} value={p.id}>
                                {p.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-2 py-2">
                        <FreeNumberInput
                          min={1}
                          max={100000}
                          className="h-8 text-right font-mono text-xs bg-white"
                          value={zone.areaM2}
                          onCommit={(v) => handleChangeArea(zone.id, v)}
                        />
                      </td>
                      <td className="px-2 py-2">
                        <FreeNumberInput
                          min={0}
                          max={50000}
                          integer
                          className="h-8 text-right font-mono text-xs bg-white"
                          value={zone.occupantsCount}
                          onCommit={(v) =>
                            updateZones((prev) =>
                              prev.map((z) =>
                                z.id === zone.id
                                  ? {
                                      ...z,
                                      occupantsCount: v,
                                      functionPresetId: "custom",
                                    }
                                  : z
                              )
                            )
                          }
                        />
                      </td>
                      <td className="px-2 py-2">
                        <Select
                          value={zone.hvacSystemType}
                          onValueChange={(v) =>
                            updateZones((prev) =>
                              prev.map((z) =>
                                z.id === zone.id
                                  ? { ...z, hvacSystemType: v as Co2HvacSystemType }
                                  : z
                              )
                            )
                          }
                        >
                          <SelectTrigger className="h-8 bg-white text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {CO2_HVAC_OPTIONS.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-2 py-2">
                        <FreeNumberInput
                          min={50}
                          max={500}
                          integer
                          className="h-8 text-right font-mono text-xs bg-white"
                          value={zone.sensorCoverageM2}
                          onCommit={(v) =>
                            updateZones((prev) =>
                              prev.map((z) =>
                                z.id === zone.id
                                  ? { ...z, sensorCoverageM2: Math.min(500, Math.max(50, v)) }
                                  : z
                              )
                            )
                          }
                        />
                      </td>
                      <td className="px-2 py-2 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            updateZones((prev) =>
                              prev.map((z) =>
                                z.id === zone.id
                                  ? { ...z, isEnclosedZone: !z.isEnclosedZone }
                                  : z
                              )
                            )
                          }
                          className={`rounded border px-2 py-1 text-[10px] font-semibold transition-colors ${
                            zone.isEnclosedZone
                              ? "border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200"
                              : "border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100"
                          }`}
                          title="Klik untuk beralih antara ruang tertutup vs ruang terbuka luas"
                        >
                          {zone.isEnclosedZone ? "Tertutup" : "Terbuka"}
                        </button>
                      </td>
                      <td className="px-2 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveZone(zone.id)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Hapus baris"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tabel Rekapitulasi Hasil Evaluasi per Ruangan */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader className="border-b border-slate-100 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm sm:text-base text-slate-900">
                2. Tabel Rekapitulasi Status BGH, Kebutuhan Sensor CO₂ &amp; Rekomendasi Pemasangan
              </CardTitle>
              <CardDescription className="text-xs">
                Evaluasi otomatis berdasarkan ambang batas kepadatan Permen PUPR No. 21/2021 (&gt; 25 org/100 m² atau &lt; 4 m²/org) &amp; integrasi DCV SNI 6390:2020.
              </CardDescription>
            </div>
            <Badge variant="outline" className="font-mono text-[10px] border-sky-200 bg-sky-50 text-sky-900">
              Total Sensor: {summary.totalRequiredSensors} Unit
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-slate-900 text-white text-[11px]">
                  <th className="px-3 py-2 text-left">Nama Ruangan &amp; Luas</th>
                  <th
                    className="px-3 py-2 text-right"
                    title="Rumus: (Penghuni / Luas) × 100 · Batas Wajib BGH > 25 org/100 m²"
                  >
                    Kepadatan (org/100m²)
                  </th>
                  <th className="px-3 py-2 text-center">Status BGH</th>
                  <th className="px-3 py-2 text-center">Kebutuhan Sensor</th>
                  <th className="px-3 py-2 text-left min-w-[300px]">
                    Rekomendasi Teknis Pemasangan &amp; Kontrol Ventilasi (DCV)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {summary.evaluations.map((ev) => (
                  <tr
                    key={ev.zone.id}
                    className={
                      ev.isMandatoryBgh
                        ? "bg-amber-50/30 hover:bg-amber-50/60"
                        : "bg-white hover:bg-slate-50"
                    }
                  >
                    <td className="px-3 py-2.5 align-top">
                      <div className="font-bold text-slate-900">{ev.zone.roomName}</div>
                      <div className="text-[11px] text-slate-600">
                        {formatNum(ev.zone.areaM2, 1)} m² · {formatInt(ev.zone.occupantsCount)} org ·{" "}
                        {ev.preset.label}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                        HVAC:{" "}
                        {CO2_HVAC_OPTIONS.find((o) => o.value === ev.zone.hvacSystemType)
                          ?.shortLabel ?? "-"}{" "}
                        · Target FA ≈ {formatInt(ev.estimatedFreshAirCmh)} CMH
                      </div>
                    </td>

                    <td className="px-3 py-2.5 align-top text-right font-mono">
                      <div
                        className={`text-sm font-bold ${
                          ev.isMandatoryBgh ? "text-rose-700" : "text-slate-800"
                        }`}
                      >
                        {formatNum(ev.densityPer100M2, 1)}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {Number.isFinite(ev.areaPerPersonM2)
                          ? `${formatNum(ev.areaPerPersonM2, 2)} m²/org`
                          : "0 org"}
                      </div>
                    </td>

                    <td className="px-3 py-2.5 align-top text-center">
                      {ev.isMandatoryBgh ? (
                        <Badge
                          className="bg-amber-600 hover:bg-amber-600 text-white text-[10px] font-bold px-2 py-0.5 gap-1"
                          title={ev.statusNote}
                        >
                          <AlertTriangle className="h-3 w-3" />
                          <span>WAJIB SENSOR CO2 (BGH)</span>
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="bg-emerald-50 text-emerald-800 border-emerald-200 text-[10px] font-semibold px-2 py-0.5 gap-1"
                          title={ev.statusNote}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          <span>TIDAK WAJIB</span>
                        </Badge>
                      )}
                      <div className="text-[10px] text-slate-500 mt-1 max-w-[160px] mx-auto leading-tight">
                        {ev.isMandatoryBgh
                          ? "> 25 org/100m² (< 4 m²/org)"
                          : ev.isLargeOpenLowDensityNote
                          ? "Zona terbuka sangat luas"
                          : "Kepadatan rendah"}
                      </div>
                    </td>

                    <td className="px-3 py-2.5 align-top text-center">
                      <div
                        className={`inline-flex items-baseline gap-1 rounded-md px-2.5 py-1 font-mono ${
                          ev.requiredSensorUnits > 0
                            ? "bg-sky-100 text-sky-950 border border-sky-300"
                            : "bg-slate-100 text-slate-600 border border-slate-200"
                        }`}
                      >
                        <span className="text-base font-bold">{ev.requiredSensorUnits}</span>
                        <span className="text-[10px]">unit</span>
                      </div>
                      <div className="text-[10px] text-slate-500 mt-1">
                        {ev.isMandatoryBgh
                          ? `ceil(${ev.zone.areaM2}/${ev.zone.sensorCoverageM2})`
                          : "0 unit (Opsional)"}
                      </div>
                    </td>

                    <td className="px-3 py-2.5 align-top text-[11px] leading-relaxed text-slate-700">
                      <div>{ev.installationRecommendation}</div>
                      <div className="mt-1 rounded border border-slate-200 bg-slate-50/80 px-2 py-1 text-[10.5px] text-slate-800">
                        <strong>Kontrol DCV:</strong> {ev.dcvControlRecommendation}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Hidden Printable Sheet for PDF/Print */}
      <div className="hidden print:block">
        <Co2PrintableReport ref={printRef} config={config} summary={summary} />
      </div>
    </div>
  );
}
