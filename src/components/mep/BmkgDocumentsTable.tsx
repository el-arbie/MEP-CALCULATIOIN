"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Download, FileSpreadsheet, Plus, Trash2, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  appendBmkgFilesToClimate,
  downloadBmkgRainfallTemplate,
  MAX_BMKG_DOCUMENTS,
  mergeBmkgDocumentsToClimate,
  parseBmkgDocumentItem,
} from "@/lib/sni/bmkgImport";
import type { CityRainfallPreset } from "@/lib/sni/presets";
import type { GlobalProjectConfig } from "@/lib/sni/types";
import { getSelectedRainfallIntensityMmHr } from "@/lib/sni/weatherArchive";
import { formatNum } from "@/lib/utils";

interface BmkgDocumentsTableProps {
  config: GlobalProjectConfig;
  city: CityRainfallPreset;
  onChangeConfig: (next: GlobalProjectConfig) => void;
  compact?: boolean;
}

export function BmkgDocumentsTable({
  config,
  city,
  onChangeConfig,
  compact = false,
}: BmkgDocumentsTableProps) {
  const [isParsing, setIsParsing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const multiInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const replaceTargetIdRef = useRef<string | null>(null);

  const hc = config.historicalClimate;
  const docs = hc?.sourceKind === "BMKG_FILE" ? hc.bmkgDocuments ?? [] : [];
  const remainingSlots = MAX_BMKG_DOCUMENTS - docs.length;

  const applyDocsUpdate = (nextDocs: typeof docs) => {
    if (nextDocs.length === 0) {
      onChangeConfig({
        ...config,
        rainfallIntensityMmHr: city.defaultIntensityMmHr,
        historicalClimate: undefined,
      });
      return;
    }
    const nextClimate = mergeBmkgDocumentsToClimate(nextDocs, city, hc);
    const nextRain = getSelectedRainfallIntensityMmHr(nextClimate, city.defaultIntensityMmHr);
    onChangeConfig({
      ...config,
      rainfallIntensityMmHr: nextRain,
      historicalClimate: nextClimate,
    });
  };

  const handleAddFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setErrorMsg(null);
    setWarningMsg(null);
    setIsParsing(true);
    try {
      const { climate, warnings } = await appendBmkgFilesToClimate(files, hc, city);
      const nextRain = getSelectedRainfallIntensityMmHr(climate, city.defaultIntensityMmHr);
      if (warnings.length > 0) setWarningMsg(warnings.join(" "));
      onChangeConfig({
        ...config,
        rainfallIntensityMmHr: nextRain,
        historicalClimate: climate,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal membaca file CSV/Excel BMKG.");
    } finally {
      setIsParsing(false);
      e.target.value = "";
    }
  };

  const handleReplaceFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = replaceTargetIdRef.current;
    replaceTargetIdRef.current = null;
    if (!file || !targetId) return;
    setErrorMsg(null);
    setWarningMsg(null);
    setIsParsing(true);
    try {
      const replacement = await parseBmkgDocumentItem(file, city);
      const nextDocs = docs.map((d) => (d.id === targetId ? { ...replacement, id: d.id } : d));
      applyDocsUpdate(nextDocs);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mengganti file CSV/Excel BMKG.");
    } finally {
      setIsParsing(false);
      e.target.value = "";
    }
  };

  const handleToggleDoc = (id: string) => {
    const enabledCount = docs.filter((d) => d.enabled).length;
    const target = docs.find((d) => d.id === id);
    if (target?.enabled && enabledCount <= 1) return;
    const nextDocs = docs.map((d) => (d.id === id ? { ...d, enabled: !d.enabled } : d));
    applyDocsUpdate(nextDocs);
  };

  const handleRemoveDoc = (id: string) => {
    const nextDocs = docs.filter((d) => d.id !== id);
    applyDocsUpdate(nextDocs);
  };

  return (
    <div className="rounded-md border border-emerald-200 bg-white overflow-hidden text-[11px]">
      <input
        ref={multiInputRef}
        type="file"
        accept=".csv,.xlsx,.xls"
        multiple
        onChange={handleAddFiles}
        className="hidden"
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept=".csv,.xlsx,.xls"
        onChange={handleReplaceFile}
        className="hidden"
      />

      {/* Toolbar Tabel Dokumen BMKG */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-emerald-100 bg-emerald-50/70 px-2.5 py-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
          <span className="font-semibold text-emerald-950">
            Tabel Dokumen CSV/Excel BMKG
          </span>
          <Badge variant="outline" className="bg-white font-mono text-[10px] text-emerald-900 border-emerald-300">
            {docs.length} / {MAX_BMKG_DOCUMENTS} Dokumen
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isParsing || remainingSlots <= 0}
            onClick={() => multiInputRef.current?.click()}
            className="h-7 px-2 text-[10px] border-emerald-400 bg-emerald-600 text-white hover:bg-emerald-700 hover:text-white"
          >
            <Plus className="h-3 w-3" />
            <span>
              {isParsing
                ? "Membaca..."
                : remainingSlots <= 0
                ? "Penuh (10/10)"
                : "Add Dokumen"}
            </span>
          </Button>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => downloadBmkgRainfallTemplate(city.name)}
            title="Unduh Template Excel BMKG (.xlsx)"
            className="h-7 px-2 text-[10px] border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3 w-3" />
            <span>Template</span>
          </Button>

          {docs.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => applyDocsUpdate([])}
              className="h-7 px-1.5 text-[10px] text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              Hapus Semua
            </Button>
          )}
        </div>
      </div>

      {/* Tabel Dokumen (maksimal 10 dokumen) */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[10px]">
          <thead>
            <tr className="bg-slate-800 text-white">
              <th className="px-2 py-1.5 text-center w-8">No</th>
              <th className="px-2 py-1.5 text-center w-12">Pakai</th>
              <th className="px-2 py-1.5 text-left">Dokumen BMKG</th>
              <th className="px-2 py-1.5 text-center">Tahun</th>
              <th className="px-2 py-1.5 text-right">R24</th>
              {!compact && <th className="px-2 py-1.5 text-right">Hujan/Thn</th>}
              <th className="px-2 py-1.5 text-right">Mono 5&apos;</th>
              <th className="px-2 py-1.5 text-center w-16">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {docs.map((doc, idx) => (
              <tr
                key={doc.id}
                className={`border-b border-slate-100 ${
                  doc.enabled ? "bg-white text-slate-900" : "bg-slate-50 text-slate-400"
                }`}
              >
                <td className="px-2 py-1.5 text-center font-mono font-semibold">{idx + 1}</td>
                <td className="px-2 py-1.5 text-center">
                  <input
                    type="checkbox"
                    checked={doc.enabled}
                    onChange={() => handleToggleDoc(doc.id)}
                    title="Centang untuk memakai dokumen ini"
                    className="h-3.5 w-3.5 accent-emerald-700 cursor-pointer"
                  />
                </td>
                <td className="px-2 py-1.5 max-w-[170px]">
                  <div className="truncate font-medium" title={doc.fileName}>
                    {doc.fileName}
                  </div>
                  {doc.stationName && (
                    <div className="truncate text-[9px] text-slate-500" title={doc.stationName}>
                      {doc.stationName}
                    </div>
                  )}
                </td>
                <td className="px-2 py-1.5 text-center font-mono">{doc.yearsLabel}</td>
                <td className="px-2 py-1.5 text-right font-mono">
                  {formatNum(doc.maxDailyRainfallMm, 1)}
                </td>
                {!compact && (
                  <td className="px-2 py-1.5 text-right font-mono">
                    {formatNum(doc.annualRainfallMm, 0)} mm
                  </td>
                )}
                <td className="px-2 py-1.5 text-right font-mono font-semibold text-emerald-700">
                  {formatNum(doc.mononobe5MinMmHr, 1)}
                </td>
                <td className="px-1.5 py-1.5 text-center">
                  <div className="inline-flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        replaceTargetIdRef.current = doc.id;
                        replaceInputRef.current?.click();
                      }}
                      title="Ganti file dokumen ini"
                      className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-sky-700"
                    >
                      <Upload className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveDoc(doc.id)}
                      title="Hapus dokumen dari tabel"
                      className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}

            {remainingSlots > 0 && (
              <tr>
                <td
                  colSpan={compact ? 7 : 8}
                  className="px-2.5 py-2 bg-slate-50/70 text-center border-t border-dashed border-emerald-200"
                >
                  <button
                    type="button"
                    disabled={isParsing}
                    onClick={() => multiInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 text-[10px] font-medium text-emerald-800 hover:text-emerald-950 hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>
                      {docs.length === 0
                        ? "Klik untuk Add Dokumen CSV/Excel BMKG (bisa pilih langsung sampai 10 file)"
                        : `Add Dokumen ke Tabel (Slot ${docs.length + 1} dari ${MAX_BMKG_DOCUMENTS} maks)`}
                    </span>
                  </button>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {warningMsg && (
        <div className="border-t border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] text-amber-900">
          {warningMsg}
        </div>
      )}
      {errorMsg && (
        <div className="border-t border-red-200 bg-red-50 px-2.5 py-1 text-[10px] text-red-800">
          {errorMsg}
        </div>
      )}
    </div>
  );
}
