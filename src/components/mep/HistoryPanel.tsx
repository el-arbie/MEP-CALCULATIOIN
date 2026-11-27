"use client";

import { useMemo, useState } from "react";
import {
  BookmarkPlus,
  Building2,
  Clock,
  FileDown,
  FileSpreadsheet,
  FolderOpen,
  History,
  Layers,
  Search,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { CalculationHistoryEntry } from "@/lib/sni/historyStorage";
import { BUILDING_TYPOLOGIES } from "@/lib/sni/presets";
import { formatInt, formatNum } from "@/lib/utils";

interface HistoryPanelProps {
  entries: CalculationHistoryEntry[];
  activeProjectCode: string;
  activeProjectName: string;
  activeAreaM2: number;
  activeRoomCount: number;
  onSaveCurrentSnapshot: () => void;
  onLoadEntry: (entry: CalculationHistoryEntry) => void;
  onExportEntryPdf: (entry: CalculationHistoryEntry) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
}

export function HistoryPanel({
  entries,
  activeProjectCode,
  activeProjectName,
  activeAreaM2,
  activeRoomCount,
  onSaveCurrentSnapshot,
  onLoadEntry,
  onExportEntryPdf,
  onDeleteEntry,
  onClearAll,
}: HistoryPanelProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((item) => {
      return (
        item.projectName.toLowerCase().includes(q) ||
        item.projectCode.toLowerCase().includes(q) ||
        item.projectLocation.toLowerCase().includes(q) ||
        (item.importedFileLabel ?? "").toLowerCase().includes(q) ||
        (item.cadFileName ?? "").toLowerCase().includes(q)
      );
    });
  }, [entries, searchQuery]);

  const formatSavedDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-4">
      <Card className="border-slate-300 bg-white shadow-sm">
        <CardHeader className="pb-3 border-b border-slate-100">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <History className="h-4 w-4 text-sky-600" />
                <span>Histori Hasil Perhitungan &amp; Pemulihan Sesi Lokal</span>
                <Badge variant="outline" className="font-mono text-[10px] bg-sky-50 text-sky-800 border-sky-200">
                  {entries.length} Tersimpan
                </Badge>
              </CardTitle>
              <CardDescription className="text-xs mt-1">
                Setiap kali Anda klik <strong>Running</strong> (atau menyimpan snapshot), seluruh parameter, data ruangan hasil import Excel, dan hasil CAD/BIM (.rvt/.dwg/.ifc) tersimpan otomatis di browser (IndexedDB). Ketika web di-refresh, sesi terakhir pulih otomatis atau Anda dapat memuat ulang histori mana pun di bawah tanpa mengunggah file kembali.
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={onSaveCurrentSnapshot}
                className="h-8 bg-sky-600 hover:bg-sky-500 text-white text-xs"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                <span>Simpan Snapshot Sekarang</span>
              </Button>
              {entries.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (confirmClear) {
                      onClearAll();
                      setConfirmClear(false);
                    } else {
                      setConfirmClear(true);
                    }
                  }}
                  className="h-8 border-red-200 text-red-700 hover:bg-red-50 text-xs"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{confirmClear ? "Klik Lagi untuk Hapus Semua" : "Bersihkan Histori"}</span>
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-3 space-y-3">
          {/* Status Sesi Aktif + Pencarian */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 rounded-md border border-slate-200 bg-slate-50 p-2.5">
            <div className="text-xs text-slate-700 flex flex-wrap items-center gap-2">
              <Badge variant="success" className="text-[10px]">
                Auto-Save Aktif
              </Badge>
              <span className="font-semibold text-slate-900">
                {activeProjectName} ({activeProjectCode})
              </span>
              <span className="text-slate-500 font-mono text-[11px]">
                · {formatInt(activeAreaM2)} m² ·{" "}
                {activeRoomCount > 0 ? `${formatInt(activeRoomCount)} ruang import` : "mode tipikal"}
              </span>
            </div>

            <div className="relative w-full md:w-72">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari proyek, kode, kota, atau file..."
                className="h-8 pl-8 text-xs bg-white"
              />
            </div>
          </div>

          {/* Daftar Histori */}
          {filteredEntries.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 py-10 px-4 text-center space-y-2">
              <History className="h-8 w-8 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-700">
                {entries.length === 0
                  ? "Belum ada histori perhitungan tersimpan"
                  : "Tidak ada histori yang cocok dengan pencarian Anda"}
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Klik tombol <strong>Running</strong> setelah mengatur data gedung atau mengunggah Excel/CAD/BIM agar hasil perhitungan otomatis masuk ke daftar histori ini.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {filteredEntries.map((entry, idx) => {
                const typologyLabel =
                  BUILDING_TYPOLOGIES[entry.typology]?.shortLabel ?? entry.typology;

                return (
                  <div
                    key={entry.id}
                    className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs hover:border-sky-300 transition-colors space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex h-5 items-center justify-center rounded bg-slate-900 px-1.5 font-mono text-[10px] font-bold text-white">
                            #{entries.length - entries.indexOf(entry)}
                          </span>
                          {idx === 0 && (
                            <Badge className="bg-emerald-100 text-emerald-900 border-emerald-300 text-[10px]">
                              Terbaru
                            </Badge>
                          )}
                          <h3 className="text-sm font-bold text-slate-900">
                            {entry.projectName}
                          </h3>
                          <Badge variant="outline" className="font-mono text-[10px]">
                            {entry.projectCode}
                          </Badge>
                          <Badge variant="outline" className="text-[10px] bg-sky-50 text-sky-900 border-sky-200">
                            {typologyLabel}
                          </Badge>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3 text-slate-400" />
                            {formatSavedDate(entry.savedAtIso)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Building2 className="h-3 w-3 text-slate-400" />
                            {entry.projectLocation} · {entry.massCount} Massa ·{" "}
                            {formatInt(entry.totalAreaM2)} m² ·{" "}
                            {formatInt(entry.populationCount)} org
                          </span>
                          {entry.importedRoomCount > 0 && (
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                              <FileSpreadsheet className="h-3 w-3" />
                              {formatInt(entry.importedRoomCount)} ruang tersimpan
                              {entry.importedFileLabel ? ` (${entry.importedFileLabel})` : ""}
                            </span>
                          )}
                          {entry.cadFileName && (
                            <span className="inline-flex items-center gap-1 font-medium text-indigo-700">
                              <Layers className="h-3 w-3" />
                              CAD/BIM: {entry.cadFileName}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => onLoadEntry(entry)}
                          className="h-7 bg-slate-900 hover:bg-slate-800 text-white text-xs"
                        >
                          <FolderOpen className="h-3.5 w-3.5" />
                          <span>Muat &amp; Tampilkan</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => onExportEntryPdf(entry)}
                          className="h-7 border-sky-300 text-sky-800 hover:bg-sky-50 text-xs"
                        >
                          <FileDown className="h-3.5 w-3.5" />
                          <span>PDF</span>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => onDeleteEntry(entry.id)}
                          className="h-7 px-2 text-red-600 hover:bg-red-50 hover:text-red-700"
                          title="Hapus item histori ini"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    {/* Grid Ringkasan Hasil Perhitungan (KPI) */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-1 border-t border-slate-100 text-[11px] font-mono">
                      <div className="rounded bg-slate-50 px-2 py-1">
                        <div className="text-[10px] text-slate-500 font-sans">Penerangan (L-10)</div>
                        <div className="font-bold text-slate-900">
                          {formatNum(entry.kpis.lightingKw, 2)} kW
                        </div>
                      </div>
                      <div className="rounded bg-slate-50 px-2 py-1">
                        <div className="text-[10px] text-slate-500 font-sans">Daya Listrik (L-12)</div>
                        <div className="font-bold text-slate-900">
                          {formatNum(entry.kpis.electricalKva, 1)} kVA
                        </div>
                      </div>
                      <div className="rounded bg-slate-50 px-2 py-1">
                        <div className="text-[10px] text-slate-500 font-sans">Trafo / Genset</div>
                        <div className="font-bold text-slate-900">
                          {formatInt(entry.kpis.trafoKva)} / {formatInt(entry.kpis.gensetKva)} kVA
                        </div>
                      </div>
                      <div className="rounded bg-slate-50 px-2 py-1">
                        <div className="text-[10px] text-slate-500 font-sans">Cooling HVAC (L-09)</div>
                        <div className="font-bold text-slate-900">
                          {formatNum(entry.kpis.hvacTr, 1)} TR
                        </div>
                      </div>
                      <div className="rounded bg-slate-50 px-2 py-1">
                        <div className="text-[10px] text-slate-500 font-sans">GWT / Roof Tank (L-03)</div>
                        <div className="font-bold text-slate-900">
                          {formatNum(entry.kpis.gwtM3, 1)} / {formatNum(entry.kpis.roofTankM3, 1)} m³
                        </div>
                      </div>
                      <div className="rounded bg-slate-50 px-2 py-1">
                        <div className="text-[10px] text-slate-500 font-sans">STP / Pompa Hydrant</div>
                        <div className="font-bold text-slate-900">
                          {formatNum(entry.kpis.stpM3, 1)} m³ · {formatInt(entry.kpis.hydrantPumpLpm)} LPM
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
