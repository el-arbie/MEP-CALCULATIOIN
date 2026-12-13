"use client";

import {
  Box,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Download,
  FileSpreadsheet,
  Layers,
  MapPin,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Ruler,
  SlidersHorizontal,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  appendBmkgFilesToClimate,
  downloadBmkgRainfallTemplate,
} from "@/lib/sni/bmkgImport";
import { createDefaultCadBimAnalysis, parseCadBimFile } from "@/lib/sni/cadBimImport";
import {
  deriveMassGeometryFromRooms,
  PATENTED_MEP_CONSULTANT,
  summarizeBuildingMasses,
} from "@/lib/sni/defaults";
import { downloadRoomExcelTemplate, parseRoomExcelFile } from "@/lib/sni/excelImport";
import { BUILDING_TYPOLOGIES, INDONESIAN_CITIES, ROOM_LIGHTING_PRESETS } from "@/lib/sni/presets";
import type {
  BuildingMassItem,
  BuildingTypologyId,
  CadBimAnalysisConfig,
  CadBimExtractedMetrics,
  GlobalProjectConfig,
  HistoricalClimateData,
  HistoricalRainfallMode,
  HistoricalStatBasis,
} from "@/lib/sni/types";
import {
  fetchPreviousYearClimateForCity,
  getSelectedRainfallIntensityMmHr,
  summarizeSelectedHistoricalClimate,
} from "@/lib/sni/weatherArchive";
import { formatInt, formatNum } from "@/lib/utils";
import { BmkgDocumentsTable } from "./BmkgDocumentsTable";
import { FieldRow } from "./FieldRow";

interface GlobalProjectPanelProps {
  config: GlobalProjectConfig;
  hasPendingChanges: boolean;
  onChangeConfig: (next: GlobalProjectConfig) => void;
  onApplyTypologyPreset: (typology: BuildingTypologyId, cityId: string) => void;
  onRunCalculation: () => void;
}

/**
 * Input numerik bebas ketik: mengizinkan pengguna menghapus seluruh isi, mengubah digit di tengah,
 * atau mengetik desimal (titik/koma) tanpa nilai langsung melompat/terpotong saat mengetik.
 */
function FreeNumberInput({
  id,
  value,
  onCommit,
  min = 0,
  max,
  integer = false,
  className,
}: {
  id?: string;
  value: number;
  onCommit: (next: number) => void;
  min?: number;
  max?: number;
  integer?: boolean;
  className?: string;
}) {
  const [draft, setDraft] = useState<string>(String(value));
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(String(value));
    }
  }, [value, isFocused]);

  const parseDraft = (raw: string): number | null => {
    const cleaned = raw.trim().replace(",", ".");
    if (cleaned === "" || cleaned === ".") return null;
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed)) return null;
    return integer ? Math.round(parsed) : parsed;
  };

  return (
    <Input
      id={id}
      type="text"
      inputMode={integer ? "numeric" : "decimal"}
      className={className}
      value={draft}
      onFocus={() => setIsFocused(true)}
      onChange={(e) => {
        const nextRaw = e.target.value;
        const pattern = integer ? /^[0-9]*$/ : /^[0-9]*[.,]?[0-9]*$/;
        if (nextRaw !== "" && !pattern.test(nextRaw)) {
          return;
        }
        setDraft(nextRaw);
        const parsed = parseDraft(nextRaw);
        if (parsed !== null && parsed >= 0) {
          onCommit(max !== undefined ? Math.min(max, parsed) : parsed);
        }
      }}
      onBlur={() => {
        setIsFocused(false);
        const parsed = parseDraft(draft);
        let finalVal = parsed === null ? min : Math.max(min, parsed);
        if (max !== undefined) finalVal = Math.min(max, finalVal);
        setDraft(String(finalVal));
        if (finalVal !== value) {
          onCommit(finalVal);
        }
      }}
    />
  );
}

export function GlobalProjectPanel({
  config,
  hasPendingChanges,
  onChangeConfig,
  onApplyTypologyPreset,
  onRunCalculation,
}: GlobalProjectPanelProps) {
  const [expanded, setExpanded] = useState(true);
  const [expandedMassPreviewId, setExpandedMassPreviewId] = useState<string | null>(null);
  const [excelError, setExcelError] = useState<string | null>(null);
  const [excelWarnings, setExcelWarnings] = useState<string[]>([]);
  const massFileInputsRef = useRef<Record<string, HTMLInputElement | null>>({});
  const [cadBimError, setCadBimError] = useState<string | null>(null);
  const [isParsingCadBim, setIsParsingCadBim] = useState(false);
  const cadBimInputRef = useRef<HTMLInputElement>(null);
  const cadScheduleInputRef = useRef<HTMLInputElement>(null);
  const [isFetchingClimate, setIsFetchingClimate] = useState(false);
  const [isParsingBmkg, setIsParsingBmkg] = useState(false);
  const [climateError, setClimateError] = useState<string | null>(null);
  const [showClimateYearTable, setShowClimateYearTable] = useState(false);
  const bmkgFileInputRef = useRef<HTMLInputElement>(null);

  const preset = BUILDING_TYPOLOGIES[config.typology];
  const city = INDONESIAN_CITIES.find((c) => c.id === config.cityId) ?? INDONESIAN_CITIES[0];
  const stats = summarizeBuildingMasses(config.buildingMasses);
  const popUnit = config.typology === "hospital" ? "Bed" : "Org";

  const computeMassAutoPop = (floorAreaM2: number, floorCount: number) =>
    Math.max(1, Math.round((floorAreaM2 * floorCount) / preset.occupantDensityM2PerPerson));

  const syncConfigWithMasses = (
    rawMasses: BuildingMassItem[],
    nextAutoPop = config.autoPopulation
  ): GlobalProjectConfig => {
    const nextMasses = rawMasses.map((m) => ({
      ...m,
      populationCount: nextAutoPop
        ? computeMassAutoPop(m.floorAreaM2, m.floorCount)
        : m.populationCount,
      importedRooms: m.importedRooms?.map((r) => ({ ...r, massName: m.name })),
    }));
    const nextStats = summarizeBuildingMasses(nextMasses);
    const mergedRooms = nextMasses.flatMap((m) => m.importedRooms ?? []);
    const fileNames = nextMasses
      .map((m) => (m.importedExcelFileName ? `${m.name}: ${m.importedExcelFileName}` : null))
      .filter((v): v is string => Boolean(v));

    return {
      ...config,
      buildingMasses: nextMasses,
      floorAreaM2: nextMasses.length === 1 ? nextMasses[0].floorAreaM2 : nextStats.avgFloorAreaM2,
      floorCount: nextStats.maxFloorCount,
      roofAreaM2: nextStats.totalRoofAreaM2,
      autoPopulation: nextAutoPop,
      populationCount: nextStats.totalPopulation,
      importedRooms: mergedRooms,
      importedExcelFileName: fileNames.length > 0 ? fileNames.join(" | ") : undefined,
    };
  };

  const handleCityChange = (cityId: string) => {
    const nextCity = INDONESIAN_CITIES.find((c) => c.id === cityId) ?? INDONESIAN_CITIES[0];
    setClimateError(null);
    onChangeConfig({
      ...config,
      cityId,
      projectLocation: nextCity.name,
      rainfallIntensityMmHr: nextCity.defaultIntensityMmHr,
      historicalClimate: undefined,
    });
  };

  const handleFetchHistoricalClimate = async () => {
    setClimateError(null);
    setIsFetchingClimate(true);
    try {
      const data = await fetchPreviousYearClimateForCity(city);
      const recommendedMmHr = getSelectedRainfallIntensityMmHr(data, city.defaultIntensityMmHr);
      onChangeConfig({
        ...config,
        rainfallIntensityMmHr: recommendedMmHr,
        historicalClimate: data,
      });
    } catch (err) {
      setClimateError(
        err instanceof Error
          ? err.message
          : "Gagal mengambil data historis 10 tahun Open-Meteo Archive."
      );
    } finally {
      setIsFetchingClimate(false);
    }
  };

  const handleBmkgFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setClimateError(null);
    setIsParsingBmkg(true);
    try {
      const { climate, warnings } = await appendBmkgFilesToClimate(
        files,
        config.historicalClimate,
        city
      );
      const recommendedMmHr = getSelectedRainfallIntensityMmHr(climate, city.defaultIntensityMmHr);
      if (warnings.length > 0) {
        setClimateError(warnings.join(" "));
      }
      onChangeConfig({
        ...config,
        rainfallIntensityMmHr: recommendedMmHr,
        historicalClimate: climate,
      });
    } catch (err) {
      setClimateError(
        err instanceof Error
          ? err.message
          : "Gagal membaca file CSV/Excel curah hujan BMKG."
      );
    } finally {
      setIsParsingBmkg(false);
      e.target.value = "";
    }
  };

  const handleUpdateHistoricalSelection = (
    overrides: Partial<
      Pick<
        HistoricalClimateData,
        "selectedYears" | "statBasis" | "rainfallMode" | "useRainfallData" | "useTemperatureData"
      >
    >
  ) => {
    const currentClimate = config.historicalClimate;
    if (!currentClimate) return;
    const nextClimate = summarizeSelectedHistoricalClimate(
      currentClimate,
      city.outdoorDesignTempC,
      overrides
    );
    const nextRainfall = getSelectedRainfallIntensityMmHr(nextClimate, city.defaultIntensityMmHr);
    onChangeConfig({
      ...config,
      rainfallIntensityMmHr: nextRainfall,
      historicalClimate: nextClimate,
    });
  };

  const handleMassChange = (
    index: number,
    patch: Partial<
      Pick<BuildingMassItem, "name" | "floorAreaM2" | "floorCount" | "roofAreaM2" | "populationCount">
    >
  ) => {
    const isManualPopEdit = patch.populationCount !== undefined;
    const nextAutoPop = isManualPopEdit ? false : config.autoPopulation;
    const nextMasses = config.buildingMasses.map((m, idx) =>
      idx === index ? { ...m, ...patch } : m
    );
    onChangeConfig(syncConfigWithMasses(nextMasses, nextAutoPop));
  };

  const handleAddMass = () => {
    const nextIdx = config.buildingMasses.length + 1;
    const lastMass = config.buildingMasses[config.buildingMasses.length - 1];
    const floorAreaM2 = lastMass
      ? Math.max(100, Math.round(lastMass.floorAreaM2 * 0.75))
      : preset.defaultAreaPerFloorM2;
    const floorCount = lastMass
      ? Math.max(1, Math.min(lastMass.floorCount, 3))
      : preset.defaultFloorCount;
    const newMass: BuildingMassItem = {
      id: `mass-${Date.now()}-${nextIdx}`,
      name: `Massa ${nextIdx} (Gedung ${String.fromCharCode(64 + Math.min(26, nextIdx))})`,
      floorAreaM2,
      floorCount,
      roofAreaM2: lastMass ? Math.max(100, Math.round(lastMass.floorAreaM2 * 0.8)) : preset.defaultRoofAreaM2,
      populationCount: computeMassAutoPop(floorAreaM2, floorCount),
    };
    onChangeConfig(syncConfigWithMasses([...config.buildingMasses, newMass]));
  };

  const handleRemoveMass = (index: number) => {
    if (config.buildingMasses.length <= 1) return;
    const nextMasses = config.buildingMasses.filter((_, idx) => idx !== index);
    onChangeConfig(syncConfigWithMasses(nextMasses));
  };

  const handleSetMassCount = (targetCount: number) => {
    const clamped = Math.max(1, Math.min(20, Math.round(targetCount) || 1));
    if (clamped === config.buildingMasses.length) return;
    if (clamped > config.buildingMasses.length) {
      const nextMasses = [...config.buildingMasses];
      while (nextMasses.length < clamped) {
        const nextIdx = nextMasses.length + 1;
        const floorAreaM2 = Math.max(100, Math.round(preset.defaultAreaPerFloorM2 * 0.75));
        const floorCount = Math.max(1, Math.min(preset.defaultFloorCount, 3));
        nextMasses.push({
          id: `mass-${Date.now()}-${nextIdx}`,
          name: `Massa ${nextIdx} (Gedung ${String.fromCharCode(64 + Math.min(26, nextIdx))})`,
          floorAreaM2,
          floorCount,
          roofAreaM2: Math.max(100, Math.round(preset.defaultRoofAreaM2 * 0.75)),
          populationCount: computeMassAutoPop(floorAreaM2, floorCount),
        });
      }
      onChangeConfig(syncConfigWithMasses(nextMasses));
    } else {
      onChangeConfig(syncConfigWithMasses(config.buildingMasses.slice(0, clamped)));
    }
  };

  const handleMassExcelUpload = async (
    massIndex: number,
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    const targetMass = config.buildingMasses[massIndex];
    if (!file || !targetMass) return;
    setExcelError(null);
    setExcelWarnings([]);

    try {
      const parsed = await parseRoomExcelFile(file, config.typology, {
        massId: targetMass.id,
        massName: targetMass.name,
      });
      setExcelWarnings(parsed.warnings);
      setExpandedMassPreviewId(targetMass.id);
      const derived = deriveMassGeometryFromRooms(parsed.rooms);
      const nextMasses = config.buildingMasses.map((m, idx) =>
        idx === massIndex
          ? {
              ...m,
              ...(derived
                ? {
                    floorAreaM2: derived.floorAreaM2,
                    floorCount: derived.floorCount,
                    roofAreaM2: derived.roofAreaM2,
                  }
                : {}),
              importedRooms: parsed.rooms,
              importedExcelFileName: file.name,
            }
          : m
      );
      onChangeConfig(syncConfigWithMasses(nextMasses, config.autoPopulation));
    } catch (err) {
      setExcelError(
        `[${targetMass.name}] ${err instanceof Error ? err.message : "Gagal membaca file Excel."}`
      );
    } finally {
      e.target.value = "";
    }
  };

  const handleClearMassExcel = (massIndex: number) => {
    const targetMass = config.buildingMasses[massIndex];
    if (!targetMass) return;
    setExcelError(null);
    setExcelWarnings([]);
    if (expandedMassPreviewId === targetMass.id) {
      setExpandedMassPreviewId(null);
    }
    const nextMasses = config.buildingMasses.map((m, idx) =>
      idx === massIndex
        ? {
            ...m,
            importedRooms: undefined,
            importedExcelFileName: undefined,
          }
        : m
    );
    onChangeConfig(syncConfigWithMasses(nextMasses, config.autoPopulation));
  };

  const cadBim: CadBimAnalysisConfig =
    config.cadBimAnalysis ??
    createDefaultCadBimAnalysis(
      config.typology,
      config.floorAreaM2,
      config.floorCount,
      config.roofAreaM2
    );

  const handleCadBimUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCadBimError(null);
    setIsParsingCadBim(true);
    try {
      const totalMassArea =
        config.importedRooms.length > 0
          ? config.importedRooms.reduce((s, r) => s + r.areaM2 * r.quantity, 0)
          : stats.totalBuildingAreaM2;
      const parsed = await parseCadBimFile(
        file,
        config.typology,
        cadBim.cadUnitScale,
        totalMassArea,
        stats.maxFloorCount,
        stats.totalRoofAreaM2
      );
      const revitFloors =
        parsed.analysis.revitMetadata?.detectedLevels?.length &&
        parsed.analysis.revitMetadata.detectedLevels.length >= 2
          ? parsed.analysis.revitMetadata.detectedLevels.length
          : undefined;

      const derivedFromCadRooms =
        parsed.extractedRooms.length > 0
          ? deriveMassGeometryFromRooms(parsed.extractedRooms)
          : null;

      let nextMasses = config.buildingMasses;
      if (derivedFromCadRooms) {
        nextMasses = config.buildingMasses.map((m, idx) =>
          idx === 0
            ? {
                ...m,
                floorAreaM2: derivedFromCadRooms.floorAreaM2,
                floorCount: derivedFromCadRooms.floorCount,
                roofAreaM2: derivedFromCadRooms.roofAreaM2,
                importedRooms: parsed.extractedRooms.map((r) => ({
                  ...r,
                  massName: m.name,
                })),
                importedExcelFileName: `${file.name} (CAD/BIM)`,
              }
            : m
        );
      } else if (config.buildingMasses.length === 1) {
        const m0 = config.buildingMasses[0];
        const targetFloors = revitFloors ?? (parsed.analysis.metrics.floorCount > 1 ? parsed.analysis.metrics.floorCount : undefined);
        const hasExistingExcelRooms = (m0.importedRooms?.length ?? 0) > 0;
        const canApplyCadArea =
          !hasExistingExcelRooms &&
          parsed.analysis.parseStatus === "PARSED_GEOMETRY" &&
          parsed.analysis.metrics.totalAreaM2 > 0;

        if (targetFloors || canApplyCadArea) {
          const effFloors = targetFloors ?? m0.floorCount;
          const effFloorArea = canApplyCadArea
            ? Math.max(1, Math.round(parsed.analysis.metrics.totalAreaM2 / Math.max(1, effFloors)))
            : m0.floorAreaM2;
          const effRoofArea = canApplyCadArea
            ? Math.max(1, Math.round(parsed.analysis.metrics.roofAreaM2 || effFloorArea))
            : m0.roofAreaM2;

          nextMasses = config.buildingMasses.map((m, idx) =>
            idx === 0
              ? {
                  ...m,
                  floorAreaM2: effFloorArea,
                  floorCount: effFloors,
                  roofAreaM2: effRoofArea,
                }
              : m
          );
        }
      }

      const synced = syncConfigWithMasses(nextMasses, config.autoPopulation);

      onChangeConfig({
        ...synced,
        cadBimAnalysis: derivedFromCadRooms
          ? {
              ...parsed.analysis,
              metrics: {
                ...parsed.analysis.metrics,
                totalAreaM2: derivedFromCadRooms.totalAreaM2,
                floorCount: derivedFromCadRooms.floorCount,
                roofAreaM2: derivedFromCadRooms.roofAreaM2,
              },
            }
          : parsed.analysis,
      });
    } catch (err) {
      setCadBimError(err instanceof Error ? err.message : "Gagal menganalisis file DWG/Revit.");
    } finally {
      setIsParsingCadBim(false);
      e.target.value = "";
    }
  };

  const handleCadCompanionScheduleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCadBimError(null);
    setIsParsingCadBim(true);
    try {
      const parsed = await parseCadBimFile(
        file,
        config.typology,
        cadBim.cadUnitScale,
        stats.totalBuildingAreaM2,
        stats.maxFloorCount,
        stats.totalRoofAreaM2
      );
      if (parsed.extractedRooms.length === 0) {
        throw new Error("Tidak ada data ruangan yang terbaca dari file schedule/model ini.");
      }
      const derived = deriveMassGeometryFromRooms(parsed.extractedRooms);
      const nextMasses = config.buildingMasses.map((m, idx) =>
        idx === 0
          ? {
              ...m,
              ...(derived
                ? {
                    floorAreaM2: derived.floorAreaM2,
                    floorCount: derived.floorCount,
                    roofAreaM2: derived.roofAreaM2,
                  }
                : {}),
              importedRooms: parsed.extractedRooms.map((r) => ({ ...r, massName: m.name })),
              importedExcelFileName: `${file.name} (Revit Schedule)`,
            }
          : m
      );
      const synced = syncConfigWithMasses(nextMasses, config.autoPopulation);

      onChangeConfig({
        ...synced,
        cadBimAnalysis: {
          ...cadBim,
          enabled: true,
          applyGeometryToMass: true,
          parseStatus: "PARSED_GEOMETRY",
          summaryNotes: [
            ...cadBim.summaryNotes.filter((n) => !n.includes("Untuk membaca daftar ruangan")),
            `Schedule ruangan dari "${file.name}" digabungkan: ${parsed.extractedRooms.length} ruangan (${formatNum(derived?.totalAreaM2 ?? parsed.analysis.metrics.totalAreaM2)} m²) terhubung ke Massa & modul Pencahayaan/HVAC.`,
          ],
          metrics: {
            ...cadBim.metrics,
            totalAreaM2: derived?.totalAreaM2 ?? parsed.analysis.metrics.totalAreaM2,
            roofAreaM2: derived?.roofAreaM2 ?? parsed.analysis.metrics.roofAreaM2,
            floorCount: derived?.floorCount ?? parsed.analysis.metrics.floorCount,
            detectedRoomCount: parsed.extractedRooms.length,
            detectedLayers:
              cadBim.metrics.detectedLayers.length > 0
                ? cadBim.metrics.detectedLayers
                : parsed.analysis.metrics.detectedLayers,
          },
        },
      });
    } catch (err) {
      setCadBimError(
        err instanceof Error ? err.message : "Gagal membaca Room Schedule Revit."
      );
    } finally {
      setIsParsingCadBim(false);
      e.target.value = "";
    }
  };

  const handleApplyRevitProjectInfo = () => {
    const meta = cadBim.revitMetadata;
    if (!meta) return;
    onChangeConfig({
      ...config,
      projectName: meta.projectName || meta.buildingName || config.projectName,
      projectCode: meta.projectNumber || config.projectCode,
      buildingTypeLabel: meta.buildingName || config.buildingTypeLabel,
    });
  };

  const handleUpdateCadBim = (patch: Partial<CadBimAnalysisConfig>) => {
    onChangeConfig({
      ...config,
      cadBimAnalysis: {
        ...cadBim,
        ...patch,
      },
    });
  };

  const handleUpdateCadMetrics = (patch: Partial<CadBimExtractedMetrics>) => {
    handleUpdateCadBim({
      metrics: {
        ...cadBim.metrics,
        ...patch,
      },
    });
  };

  const handleClearCadBim = () => {
    setCadBimError(null);
    onChangeConfig({
      ...config,
      cadBimAnalysis: createDefaultCadBimAnalysis(
        config.typology,
        config.floorAreaM2,
        config.floorCount,
        config.roofAreaM2
      ),
    });
  };

  const totalImportedRoomArea = config.importedRooms.reduce(
    (sum, r) => sum + r.areaM2 * r.quantity,
    0
  );
  const totalImportedRoomQty = config.importedRooms.reduce((sum, r) => sum + r.quantity, 0);

  return (
    <Card className="border-slate-300/90 bg-white/95 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-900 px-4 py-2.5 text-white rounded-t-lg">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-sky-500/20 text-sky-300 border border-sky-400/30 text-xs font-mono font-bold">
            0
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold tracking-tight">
                Konfigurasi Global Proyek & Tipologi Bangunan
              </h2>
              <Badge className="bg-sky-500/20 text-sky-200 border-sky-400/30 text-[10px]">
                SNI Auto-Preset
              </Badge>
              {hasPendingChanges ? (
                <Badge className="bg-amber-500/20 text-amber-200 border-amber-400/40 text-[10px]">
                  Perubahan belum di-Running
                </Badge>
              ) : (
                <Badge className="bg-emerald-500/20 text-emerald-200 border-emerald-400/30 text-[10px]">
                  Terhitung
                </Badge>
              )}
            </div>
            <p className="text-[11px] text-slate-300">
              {config.projectName} · {city.name} (I = {config.rainfallIntensityMmHr} mm/jam) ·{" "}
              {preset.shortLabel} ({formatInt(stats.totalBuildingAreaM2)} m², {stats.massCount}{" "}
              Massa, Maks {stats.maxFloorCount} Lt, Populasi {formatInt(config.populationCount)}{" "}
              {popUnit})
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={onRunCalculation}
            className={
              hasPendingChanges
                ? "h-7 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs shadow-sm"
                : "h-7 bg-sky-600 hover:bg-sky-500 text-white text-xs"
            }
            title="Jalankan / perbarui seluruh perhitungan MEP berdasarkan input terbaru"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Running</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onApplyTypologyPreset(config.typology, config.cityId)}
            className="h-7 border-slate-600 bg-slate-800 text-slate-100 hover:bg-slate-700 hover:text-white text-xs"
            title="Reset semua modul ke nilai standar SNI tipologi terpilih"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Terapkan Preset SNI</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setExpanded((v) => !v)}
            className="h-7 text-slate-200 hover:bg-slate-800 hover:text-white text-xs"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{expanded ? "Ringkas" : "Edit Proyek"}</span>
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </Button>
        </div>
      </div>

      {expanded && (
        <CardContent className="p-4 space-y-4">
          {/* Baris 1: Identitas Proyek & Lokasi */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <FieldRow label="Nama Proyek" htmlFor="global-project-name">
              <Input
                id="global-project-name"
                className="font-sans"
                value={config.projectName}
                onChange={(e) => onChangeConfig({ ...config, projectName: e.target.value })}
              />
            </FieldRow>

            <FieldRow label="Kode Dokumen / Nomor Proyek" htmlFor="global-project-code">
              <Input
                id="global-project-code"
                value={config.projectCode}
                onChange={(e) => onChangeConfig({ ...config, projectCode: e.target.value })}
              />
            </FieldRow>

            <FieldRow label="Engineer / Konsultan MEP" htmlFor="global-engineer" badge="Paten">
              <Input
                id="global-engineer"
                className="font-sans bg-slate-100 text-slate-900 font-semibold cursor-not-allowed"
                value={PATENTED_MEP_CONSULTANT}
                readOnly
                disabled
              />
            </FieldRow>

            <FieldRow
              label="Lokasi Kota / Provinsi (Curah Hujan & Suhu)"
              badge={`I = ${config.rainfallIntensityMmHr} mm/jam`}
            >
              <div className="flex items-center gap-1.5">
                <Select value={config.cityId} onValueChange={handleCityChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {INDONESIAN_CITIES.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3 w-3 text-sky-600" />
                          {c.name} (
                          {config.historicalClimate?.cityId === c.id &&
                          config.historicalClimate.useTemperatureData !== false
                            ? `${config.rainfallIntensityMmHr} mm/jam, ${config.historicalClimate.maxOutdoorTempC}°C`
                            : `${config.historicalClimate?.cityId === c.id ? config.rainfallIntensityMmHr : c.defaultIntensityMmHr} mm/jam, ${c.outdoorDesignTempC}°C`}
                          )
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isFetchingClimate || isParsingBmkg}
                  onClick={handleFetchHistoricalClimate}
                  title="Opsi 1: Ambil data curah hujan & suhu historis 10 tahun terakhir dari citra satelit Open-Meteo Archive"
                  className="h-9 shrink-0 px-2 text-[11px] border-sky-300 bg-sky-50/70 text-sky-900 hover:bg-sky-100"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isFetchingClimate ? "animate-spin" : ""}`} />
                  <span className="hidden sm:inline">
                    {isFetchingClimate ? "Satelit..." : "Open-Meteo"}
                  </span>
                </Button>
                <input
                  ref={bmkgFileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  multiple
                  onChange={handleBmkgFileUpload}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isFetchingClimate || isParsingBmkg}
                  onClick={() => bmkgFileInputRef.current?.click()}
                  title="Opsi 2: Add Dokumen — Import file CSV / Excel data curah hujan BMKG untuk perhitungan Sumur Resapan Air Hujan (SRAH)"
                  className="h-9 shrink-0 px-2 text-[11px] border-emerald-300 bg-emerald-50/80 text-emerald-950 hover:bg-emerald-100"
                >
                  <Upload className="h-3.5 w-3.5 text-emerald-700" />
                  <span className="hidden sm:inline">
                    {isParsingBmkg ? "Membaca..." : "Add Dokumen"}
                  </span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => downloadBmkgRainfallTemplate(city.name)}
                  title="Unduh Template Excel BMKG (.xlsx)"
                  className="h-9 shrink-0 px-1.5 text-[11px] text-slate-600 hover:text-slate-900"
                >
                  <Download className="h-3.5 w-3.5" />
                </Button>
              </div>
            </FieldRow>
          </div>

          {climateError && (
            <div className="rounded border border-red-200 bg-red-50 px-3 py-1.5 text-[11px] text-red-800">
              {climateError}
            </div>
          )}

          {config.historicalClimate && config.historicalClimate.cityId === config.cityId && (() => {
            const hc = config.historicalClimate;
            const breakdown = hc.yearlyBreakdown ?? [];
            const availableYears = breakdown.map((y) => y.year);
            const selectedYears = hc.selectedYears && hc.selectedYears.length > 0 ? hc.selectedYears : availableYears;
            const startYear = hc.startYear ?? hc.year;
            const endYear = hc.endYear ?? hc.year;
            const statBasis: HistoricalStatBasis = hc.statBasis ?? "EXTREME_MAX";
            const rainfallMode: HistoricalRainfallMode = hc.rainfallMode ?? "MONONOBE_5MIN";
            const useRainfallData = hc.useRainfallData !== false;
            const useTemperatureData = hc.useTemperatureData !== false;

            const toggleYear = (yr: number) => {
              const exists = selectedYears.includes(yr);
              if (exists && selectedYears.length <= 1) return;
              const nextYears = exists
                ? selectedYears.filter((y) => y !== yr)
                : [...selectedYears, yr];
              handleUpdateHistoricalSelection({ selectedYears: nextYears });
            };

            const rainfallChoices: { id: HistoricalRainfallMode; label: string; valueMmHr: number }[] = [
              { id: "MONONOBE_5MIN", label: "Mononobe 5 mnt", valueMmHr: Math.round(hc.mononobe5MinMmHr) },
              { id: "MONONOBE_15MIN", label: "Mononobe 15 mnt", valueMmHr: Math.round(hc.mononobe15MinMmHr) },
              { id: "MONONOBE_60MIN", label: "Mononobe 60 mnt", valueMmHr: Math.round(hc.mononobe60MinMmHr) },
              { id: "SNI_MIN_100", label: "Min. Aman SNI 8153", valueMmHr: Math.max(100, Math.round(hc.mononobe5MinMmHr)) },
              { id: "HOURLY_ERA5", label: "Puncak 1 Jam ERA5", valueMmHr: Math.max(10, Math.round(hc.maxHourlyRainfallMmHr)) },
            ];

            const isBmkgFile = hc.sourceKind === "BMKG_FILE";

            return (
              <div className="rounded-md border border-cyan-200 bg-cyan-50/50 px-3 py-2.5 text-[11px] text-slate-800 space-y-2.5">
                {/* Baris Header Data Historis / BMKG */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <CloudRain className="h-3.5 w-3.5 text-cyan-700" />
                    <span className="font-semibold text-cyan-950">
                      {isBmkgFile
                        ? `Data Curah Hujan BMKG — ${hc.cityName}`
                        : `Data Historis ${hc.cityName}`}{" "}
                      {startYear !== endYear
                        ? `(${startYear}–${endYear}, ${breakdown.length} Thn)`
                        : `(${endYear})`}
                    </span>
                    <Badge
                      variant="outline"
                      className={`font-mono text-[10px] ${
                        isBmkgFile
                          ? "bg-emerald-50 text-emerald-900 border-emerald-300"
                          : "bg-white text-cyan-900 border-cyan-300"
                      }`}
                    >
                      {isBmkgFile
                        ? `File BMKG: ${hc.uploadedFileName ?? "CSV/Excel"}${hc.stationName ? ` · ${hc.stationName}` : ""}`
                        : `Citra Satelit Open-Meteo ERA5 (${hc.latitude.toFixed(2)}, ${hc.longitude.toFixed(2)})`}
                    </Badge>
                    {breakdown.length > 0 && (
                      <Badge variant="outline" className="bg-cyan-100/80 font-mono text-[10px] text-cyan-950 border-cyan-300">
                        {selectedYears.length} / {breakdown.length} Tahun Dipilih
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {breakdown.length > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShowClimateYearTable((p) => !p)}
                        className="h-6 px-2 text-[10px] bg-white border-cyan-300 text-cyan-900 hover:bg-cyan-100"
                      >
                        {showClimateYearTable ? "Tutup Tabel 10 Thn" : "Lihat Tabel 10 Thn"}
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        onChangeConfig({
                          ...config,
                          rainfallIntensityMmHr: city.defaultIntensityMmHr,
                          historicalClimate: undefined,
                        })
                      }
                      className="h-6 px-1.5 text-[10px] text-slate-600"
                    >
                      Reset Preset
                    </Button>
                  </div>
                </div>

                {/* Menu Centang: Pilih Data & Parameter yang Digunakan */}
                <div className="rounded-md border border-cyan-200/90 bg-white/85 p-2.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-900">
                      Menu Centang — Pilih Data Historis yang Digunakan:
                    </span>
                    <div className="flex flex-wrap items-center gap-2 text-[10px]">
                      <span className="text-slate-500 font-medium">Basis 10 Thn:</span>
                      <label className="inline-flex items-center gap-1 cursor-pointer select-none font-medium text-slate-800">
                        <input
                          type="checkbox"
                          checked={statBasis === "EXTREME_MAX"}
                          onChange={() => handleUpdateHistoricalSelection({ statBasis: "EXTREME_MAX" })}
                          className="h-3.5 w-3.5 rounded border-slate-300 accent-cyan-700"
                        />
                        <span>Maksimum Ekstrem</span>
                      </label>
                      <label className="inline-flex items-center gap-1 cursor-pointer select-none font-medium text-slate-800">
                        <input
                          type="checkbox"
                          checked={statBasis === "ANNUAL_AVG"}
                          onChange={() => handleUpdateHistoricalSelection({ statBasis: "ANNUAL_AVG" })}
                          className="h-3.5 w-3.5 rounded border-slate-300 accent-cyan-700"
                        />
                        <span>Rata-rata R24 Tahunan</span>
                      </label>
                    </div>
                  </div>

                  {/* Centang Parameter Aktif (Hujan vs Suhu) */}
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    <div className="rounded border border-slate-200 bg-slate-50/70 p-2 space-y-1.5">
                      <label className="flex items-center gap-2 cursor-pointer select-none font-semibold text-slate-900 text-[11px]">
                        <input
                          type="checkbox"
                          checked={useRainfallData}
                          onChange={(e) =>
                            handleUpdateHistoricalSelection({ useRainfallData: e.target.checked })
                          }
                          className="h-3.5 w-3.5 rounded border-slate-300 accent-cyan-700"
                        />
                        <span>
                          Gunakan Data Curah Hujan (Drainase L-07 &amp; SRAH L-08)
                        </span>
                      </label>

                      <div className="flex flex-wrap gap-1.5 pl-5">
                        {rainfallChoices.map((choice) => {
                          const checked = useRainfallData && rainfallMode === choice.id;
                          return (
                            <label
                              key={choice.id}
                              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] cursor-pointer select-none transition-colors ${
                                checked
                                  ? "border-cyan-600 bg-cyan-600 text-white font-semibold"
                                  : useRainfallData
                                  ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                                  : "border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed"
                              }`}
                            >
                              <input
                                type="checkbox"
                                disabled={!useRainfallData}
                                checked={checked}
                                onChange={() =>
                                  handleUpdateHistoricalSelection({
                                    useRainfallData: true,
                                    rainfallMode: choice.id,
                                  })
                                }
                                className="h-3 w-3 accent-white"
                              />
                              <span>
                                {choice.label} ({choice.valueMmHr} mm/jam)
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <div className="rounded border border-slate-200 bg-slate-50/70 p-2 flex flex-col justify-between gap-1.5">
                      <label className="flex items-start gap-2 cursor-pointer select-none text-[11px]">
                        <input
                          type="checkbox"
                          checked={useTemperatureData}
                          onChange={(e) =>
                            handleUpdateHistoricalSelection({ useTemperatureData: e.target.checked })
                          }
                          className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 accent-cyan-700"
                        />
                        <span>
                          <strong className="text-slate-900">
                            Gunakan Suhu Luar Maksimum untuk HVAC (L-09)
                          </strong>
                          <span className="block text-[10px] text-slate-600 font-normal mt-0.5">
                            {useTemperatureData
                              ? `Aktif: menggunakan T_maks historis = ${hc.maxOutdoorTempC}°C${hc.maxTempDate ? ` (${hc.maxTempDate})` : ""}`
                              : `Nonaktif: menggunakan standar kota ${city.outdoorDesignTempC}°C`}
                          </span>
                        </span>
                      </label>
                      <div className="pl-5 text-[10px] font-mono text-slate-600">
                        Intensitas Hujan Terpasang:{" "}
                        <strong className="text-cyan-900">{config.rainfallIntensityMmHr} mm/jam</strong>{" "}
                        {!useRainfallData && "(Preset Kota)"}
                      </div>
                    </div>
                  </div>

                  {/* Centang Pilihan Tahun (10 Tahun Terakhir) */}
                  {breakdown.length > 0 && (
                    <div className="pt-1.5 border-t border-slate-200 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold text-slate-700">
                          Centang Tahun Historis yang Dihitung (10 Tahun Terakhir):
                        </span>
                        <div className="flex flex-wrap items-center gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleUpdateHistoricalSelection({ selectedYears: availableYears })}
                            className="h-5 px-1.5 text-[10px] bg-white"
                          >
                            Semua 10 Thn
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              handleUpdateHistoricalSelection({
                                selectedYears: availableYears.slice(-5),
                              })
                            }
                            className="h-5 px-1.5 text-[10px] bg-white"
                          >
                            5 Thn Terakhir
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              handleUpdateHistoricalSelection({
                                selectedYears: availableYears.slice(-1),
                              })
                            }
                            className="h-5 px-1.5 text-[10px] bg-white"
                          >
                            1 Thn Terakhir
                          </Button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {breakdown.map((yrRow) => {
                          const isChecked = selectedYears.includes(yrRow.year);
                          return (
                            <label
                              key={yrRow.year}
                              title={`Tahun ${yrRow.year}: Hujan ${formatNum(yrRow.annualRainfallMm, 0)} mm/thn | R24 Maks ${yrRow.maxDailyRainfallMm} mm/hr | T_maks ${yrRow.maxOutdoorTempC}°C`}
                              className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 text-[10px] font-mono cursor-pointer select-none transition-colors ${
                                isChecked
                                  ? "border-cyan-500 bg-cyan-50 text-cyan-950 font-semibold"
                                  : "border-slate-200 bg-white text-slate-400 hover:border-slate-300"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleYear(yrRow.year)}
                                className="h-3 w-3 accent-cyan-700"
                              />
                              <span>{yrRow.year}</span>
                              <span className="text-[9px] opacity-80">
                                ({Math.round(yrRow.maxDailyRainfallMm)}mm)
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Tabel Dokumen BMKG (hingga 10 dokumen) */}
                {isBmkgFile && (
                  <BmkgDocumentsTable
                    config={config}
                    city={city}
                    onChangeConfig={onChangeConfig}
                  />
                )}

                {/* Ringkasan Statistik Hasil Centang */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-mono text-slate-700">
                  <span>
                    Rerata Hujan Tahunan:{" "}
                    <strong>{formatNum(hc.annualRainfallMm, 1)} mm/thn</strong>
                  </span>
                  <span>
                    R24 ({statBasis === "ANNUAL_AVG" ? "Rerata" : "Maks"}):{" "}
                    <strong>{formatNum(hc.maxDailyRainfallMm, 1)} mm/hr</strong>
                    {hc.maxDailyDate ? ` (${hc.maxDailyDate})` : ""}
                  </span>
                  <span>
                    Puncak 1 Jam ERA5: <strong>{formatNum(hc.maxHourlyRainfallMmHr, 1)} mm/jam</strong>
                  </span>
                  <span>
                    Mononobe 5/15/60 mnt:{" "}
                    <strong>
                      {hc.mononobe5MinMmHr}/{hc.mononobe15MinMmHr}/{hc.mononobe60MinMmHr} mm/jam
                    </strong>
                  </span>
                  <span>
                    Suhu Luar ({statBasis === "ANNUAL_AVG" ? "Rerata" : "Maks"}):{" "}
                    <strong>{hc.maxOutdoorTempC}°C</strong>
                    {hc.maxTempDate ? ` (${hc.maxTempDate})` : ""}
                  </span>
                </div>

                {/* Tabel Detail 10 Tahun (Opsional Expand) */}
                {showClimateYearTable && breakdown.length > 0 && (
                  <div className="overflow-x-auto rounded border border-cyan-200 bg-white">
                    <table className="w-full text-[10px] border-collapse">
                      <thead>
                        <tr className="bg-slate-800 text-white">
                          <th className="px-2 py-1.5 text-center">Pakai</th>
                          <th className="px-2 py-1.5 text-left">Tahun</th>
                          <th className="px-2 py-1.5 text-right">Hujan Tahunan</th>
                          <th className="px-2 py-1.5 text-right">R24 Maks Harian</th>
                          <th className="px-2 py-1.5 text-right">Mononobe 5/15/60</th>
                          <th className="px-2 py-1.5 text-right">Puncak 1 Jam</th>
                          <th className="px-2 py-1.5 text-right">Suhu Maks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {breakdown.map((row) => {
                          const isChecked = selectedYears.includes(row.year);
                          return (
                            <tr
                              key={row.year}
                              onClick={() => toggleYear(row.year)}
                              className={`border-b border-slate-100 cursor-pointer hover:bg-cyan-50/70 ${
                                isChecked ? "bg-white text-slate-900" : "bg-slate-50 text-slate-400"
                              }`}
                            >
                              <td className="px-2 py-1 text-center">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleYear(row.year)}
                                  onClick={(e) => e.stopPropagation()}
                                  className="h-3 w-3 accent-cyan-700"
                                />
                              </td>
                              <td className="px-2 py-1 font-mono font-bold">{row.year}</td>
                              <td className="px-2 py-1 text-right font-mono">
                                {formatNum(row.annualRainfallMm, 1)} mm
                              </td>
                              <td className="px-2 py-1 text-right font-mono">
                                {formatNum(row.maxDailyRainfallMm, 1)} mm/hr
                                {row.maxDailyDate ? ` (${row.maxDailyDate})` : ""}
                              </td>
                              <td className="px-2 py-1 text-right font-mono">
                                {row.mononobe5MinMmHr} / {row.mononobe15MinMmHr} / {row.mononobe60MinMmHr}
                              </td>
                              <td className="px-2 py-1 text-right font-mono">
                                {formatNum(row.maxHourlyRainfallMmHr, 1)} mm/j
                              </td>
                              <td className="px-2 py-1 text-right font-mono">
                                {row.maxOutdoorTempC}°C
                                {row.maxTempDate ? ` (${row.maxTempDate})` : ""}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="text-[10px] text-slate-600">
                  {isBmkgFile ? (
                    <>
                      Sumber: <strong>Input File CSV/Excel BMKG ({hc.uploadedFileName ?? "Dokumen BMKG"})</strong>. Intensitas hujan terpasang (<strong>{config.rainfallIntensityMmHr} mm/jam</strong>) langsung digunakan untuk perhitungan <strong>Drainase (L-07)</strong> &amp; <strong>Sumur Resapan Air Hujan / SRAH (L-08)</strong>.
                    </>
                  ) : (
                    <>
                      Catatan: Data diambil dari citra satelit/reanalisis <em>Open-Meteo Archive (ERA5 grid ~25 km)</em> selama {breakdown.length || 10} tahun terakhir ({startYear}–{endYear}), atau Anda dapat mengunggah file BMKG lewat tombol <strong>Add Dokumen</strong>. Intensitas terpasang langsung digunakan pada <strong>Drainase (L-07)</strong> &amp; <strong>SRAH (L-08)</strong>.
                    </>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Baris 2: Tipologi, Massa Bangunan & Ringkasan Total Kawasan */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 items-end">
            <div className="lg:col-span-5">
              <FieldRow
                label="Tipologi Bangunan (Otomatis Mengisi Parameter SNI)"
                badge={`Bahaya ${preset.fireHazardClass}`}
              >
                <Select
                  value={config.typology}
                  onValueChange={(val) =>
                    onApplyTypologyPreset(val as BuildingTypologyId, config.cityId)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(BUILDING_TYPOLOGIES).map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        <span className="inline-flex items-center gap-1.5">
                          <Building2 className="h-3.5 w-3.5 text-sky-600" />
                          {t.label}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FieldRow>
            </div>

            <div className="lg:col-span-2">
              <FieldRow label="Massa Bangunan" htmlFor="global-mass-count" unit="Massa">
                <Input
                  id="global-mass-count"
                  type="number"
                  min={1}
                  max={20}
                  value={config.buildingMasses.length}
                  onChange={(e) => handleSetMassCount(Number(e.target.value))}
                />
              </FieldRow>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-md border border-slate-200 bg-slate-50/90 px-3 py-2.5 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                  <Users className="h-4 w-4 text-sky-600" />
                  Total Populasi
                </span>
                <span className="font-mono text-sm font-bold text-sky-700">
                  {formatInt(config.populationCount)} {popUnit}
                </span>
              </div>
            </div>
          </div>

          {/* Sub-panel Rincian Massa Bangunan (dengan kolom Populasi per Massa) */}
          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-sky-600" />
                  Rincian Massa Bangunan ({stats.massCount} Massa)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Atur luas per lantai, jumlah lantai, luas atap, dan populasi untuk masing-masing
                  massa gedung
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px]"
                  title="Otomatis hitung populasi setiap massa dari Luas Total Massa ÷ Okupansi SNI"
                >
                  <Users className="h-3.5 w-3.5 text-sky-600" />
                  <span className="font-medium text-slate-700">Auto Populasi SNI</span>
                  <Switch
                    checked={config.autoPopulation}
                    onCheckedChange={(checked) =>
                      onChangeConfig(syncConfigWithMasses(config.buildingMasses, checked))
                    }
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddMass}
                  className="h-7 text-xs bg-white border-sky-300 text-sky-700 hover:bg-sky-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Tambah Massa Bangunan</span>
                </Button>
              </div>
            </div>

            <div className="space-y-2.5">
              {config.buildingMasses.map((mass, idx) => {
                const massRooms = mass.importedRooms ?? [];
                const massRoomArea = massRooms.reduce((s, r) => s + r.areaM2 * r.quantity, 0);
                const massRoomQty = massRooms.reduce((s, r) => s + r.quantity, 0);
                const isPreviewOpen = expandedMassPreviewId === mass.id;

                return (
                  <div
                    key={mass.id}
                    className="rounded-md border border-slate-200 bg-white p-2.5 space-y-2"
                  >
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-end">
                      <div className="sm:col-span-3">
                        <FieldRow label={`Nama Massa #${idx + 1}`}>
                          <Input
                            className="h-8 font-sans text-xs"
                            value={mass.name}
                            onChange={(e) => handleMassChange(idx, { name: e.target.value })}
                          />
                        </FieldRow>
                      </div>
                      <div className="sm:col-span-2">
                        <FieldRow label="Luas / Lantai" unit="m²">
                          <FreeNumberInput
                            min={0}
                            className="h-8 text-xs"
                            value={mass.floorAreaM2}
                            onCommit={(nextVal) =>
                              handleMassChange(idx, {
                                floorAreaM2: nextVal,
                              })
                            }
                          />
                        </FieldRow>
                      </div>
                      <div className="sm:col-span-1">
                        <FieldRow label="Lantai" unit="Lt">
                          <FreeNumberInput
                            min={1}
                            max={120}
                            integer
                            className="h-8 text-xs"
                            value={mass.floorCount}
                            onCommit={(nextVal) =>
                              handleMassChange(idx, {
                                floorCount: Math.max(1, nextVal),
                              })
                            }
                          />
                        </FieldRow>
                      </div>
                      <div className="sm:col-span-2">
                        <FieldRow label="Luas Atap" unit="m²">
                          <FreeNumberInput
                            min={0}
                            className="h-8 text-xs"
                            value={mass.roofAreaM2}
                            onCommit={(nextVal) =>
                              handleMassChange(idx, {
                                roofAreaM2: nextVal,
                              })
                            }
                          />
                        </FieldRow>
                      </div>
                      <div className="sm:col-span-2">
                        <FieldRow
                          label="Populasi"
                          unit={popUnit}
                          badge={config.autoPopulation ? "Auto" : "Manual"}
                        >
                          <FreeNumberInput
                            min={1}
                            integer
                            className="h-8 text-xs"
                            value={mass.populationCount}
                            onCommit={(nextVal) =>
                              handleMassChange(idx, {
                                populationCount: Math.max(1, nextVal),
                              })
                            }
                          />
                        </FieldRow>
                      </div>
                      <div className="sm:col-span-2 flex items-center justify-between gap-2 pb-1">
                        <div className="text-right flex-1">
                          <div className="text-[10px] text-slate-400">Total Massa</div>
                          <div className="font-mono text-xs font-semibold text-slate-800">
                            {formatInt(mass.floorAreaM2 * mass.floorCount)} m²
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={config.buildingMasses.length <= 1}
                          onClick={() => handleRemoveMass(idx)}
                          className="h-8 w-8 p-0 text-slate-400 hover:text-red-600"
                          title="Hapus massa bangunan"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    {/* Bar Import Excel Khusus Massa Ini (Format Daftar Ruang & Kapasitas -> Lampu, LPD & AC) */}
                    <div className="rounded border border-emerald-200/80 bg-emerald-50/40 px-2.5 py-2 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                          <span className="font-semibold text-slate-800">
                            Daftar Ruang &amp; Kapasitas — {mass.name}:
                          </span>
                          <span className="text-slate-500">
                            (Lampu &amp; LPD SNI 6197 + AC / PK SNI 6390)
                          </span>
                          {massRooms.length > 0 && (
                            <Badge variant="success" className="font-mono text-[10px]">
                              {mass.importedExcelFileName ?? "Excel Terimpor"} ({massRoomQty} rg · {formatNum(massRoomArea)} m²)
                            </Badge>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            ref={(el) => {
                              massFileInputsRef.current[mass.id] = el;
                            }}
                            type="file"
                            accept=".xlsx,.xls,.csv"
                            className="hidden"
                            onChange={(e) => handleMassExcelUpload(idx, e)}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => downloadRoomExcelTemplate(config.typology, mass.name)}
                            className="h-6 px-2 text-[11px] bg-white"
                          >
                            <Download className="h-3 w-3" />
                            <span>Template Excel</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => massFileInputsRef.current[mass.id]?.click()}
                            className="h-6 px-2 text-[11px] border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                          >
                            <Upload className="h-3 w-3" />
                            <span>{massRooms.length > 0 ? "Ganti Excel" : "Import Excel"}</span>
                          </Button>
                          {massRooms.length > 0 && (
                            <>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  setExpandedMassPreviewId(isPreviewOpen ? null : mass.id)
                                }
                                className="h-6 px-2 text-[11px] text-sky-700"
                              >
                                <span>{isPreviewOpen ? "Tutup" : "Lihat"}</span>
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handleClearMassExcel(idx)}
                                className="h-6 px-2 text-[11px] text-red-600 hover:text-red-700"
                              >
                                <X className="h-3 w-3" />
                                <span>Hapus</span>
                              </Button>
                            </>
                          )}
                        </div>
                      </div>

                      {isPreviewOpen && massRooms.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                            <span className="font-semibold text-slate-600">Rekap per Lantai:</span>
                            {Array.from(
                              massRooms
                                .reduce((map, rm) => {
                                  const key = rm.floorLabel || "Lantai 1";
                                  const prev = map.get(key) ?? { count: 0, area: 0 };
                                  map.set(key, {
                                    count: prev.count + rm.quantity,
                                    area: prev.area + rm.areaM2 * rm.quantity,
                                  });
                                  return map;
                                }, new Map<string, { count: number; area: number }>())
                                .entries()
                            ).map(([floor, info]) => (
                              <Badge
                                key={floor}
                                variant="outline"
                                className="bg-white font-mono text-[10px] text-slate-700"
                              >
                                {floor}: {info.count} rg · {formatNum(info.area)} m²
                              </Badge>
                            ))}
                          </div>
                          <div className="max-h-60 overflow-auto rounded border border-slate-200 bg-white">
                            <Table>
                              <TableHeader>
                                <TableRow className="hover:bg-slate-900">
                                  <TableHead className="w-16">Nomor</TableHead>
                                  <TableHead>Lantai</TableHead>
                                  <TableHead>Nama Ruangan</TableHead>
                                  <TableHead>Fungsi Ruang (SNI 6197)</TableHead>
                                  <TableHead className="text-right">Luas Ruangan (m²)</TableHead>
                                  <TableHead className="text-right">Target Lux</TableHead>
                                  <TableHead className="text-right">Maks LPD</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {massRooms.map((room, roomIdx) => {
                                  const fnLabel =
                                    ROOM_LIGHTING_PRESETS.find((p) => p.id === room.roomFunctionId)
                                      ?.label ?? room.roomFunctionId;
                                  return (
                                    <TableRow key={room.id}>
                                      <TableCell className="font-mono text-[11px] text-slate-500">
                                        {room.roomNumber ?? roomIdx + 1}
                                      </TableCell>
                                      <TableCell className="font-mono text-[11px] whitespace-nowrap">
                                        {room.floorLabel}
                                      </TableCell>
                                      <TableCell className="font-medium text-[11px]">
                                        {room.roomName}
                                      </TableCell>
                                      <TableCell className="text-[11px] text-slate-600">
                                        {fnLabel}
                                      </TableCell>
                                      <TableCell className="text-right font-mono text-[11px] whitespace-nowrap">
                                        {formatNum(room.areaM2)} m²
                                        {room.quantity > 1 && (
                                          <span className="ml-1 text-[10px] text-sky-700 font-semibold">
                                            (×{room.quantity})
                                          </span>
                                        )}
                                      </TableCell>
                                      <TableCell className="text-right font-mono text-[11px]">
                                        {room.targetLux} lx
                                      </TableCell>
                                      <TableCell className="text-right font-mono text-[11px]">
                                        {formatNum(room.maxLpdLimit, 1)} W/m²
                                      </TableCell>
                                    </TableRow>
                                  );
                                })}
                              </TableBody>
                            </Table>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {excelError && (
              <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-800">
                {excelError}
              </div>
            )}

            {excelWarnings.length > 0 && (
              <div className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900 space-y-0.5">
                {excelWarnings.map((w, i) => (
                  <div key={i}>• {w}</div>
                ))}
              </div>
            )}

            {config.importedRooms.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                <span className="font-semibold text-slate-700">Akumulasi Seluruh Massa:</span>
                <Badge variant="outline" className="bg-white font-mono text-[10px]">
                  {config.importedRooms.length} tipe ruang ({totalImportedRoomQty} total ruang)
                </Badge>
                <Badge variant="outline" className="bg-white font-mono text-[10px]">
                  Total Luas Terdata: {formatNum(totalImportedRoomArea)} m²
                </Badge>
              </div>
            )}
          </div>

          {/* Sub-panel Opsional: Analisis Perhitungan Berbasis File CAD / BIM (DWG / DXF / Revit) */}
          <div className="rounded-md border border-indigo-200/90 bg-indigo-50/30 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                  <Box className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Analisis Input CAD / BIM (AutoCAD DWG / DXF / Revit RVT / IFC)</span>
                  <Badge variant="outline" className="text-[10px] bg-white text-indigo-700 border-indigo-200">
                    Opsional
                  </Badge>
                </h3>
                <p className="text-[11px] text-slate-600">
                  Unggah file <span className="font-mono">.dwg / .dxf / .rvt / .ifc</span> untuk
                  mengekstrak atau memverifikasi geometri ruang, tinggi plafon, WWR kaca (HVAC),
                  panjang feeder listrik, &amp; tinggi statis pompa guna memaksimalkan akurasi hitungan.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={cadBimInputRef}
                  type="file"
                  accept=".dwg,.dxf,.rvt,.ifc,.csv,.txt,.tsv"
                  className="hidden"
                  onChange={handleCadBimUpload}
                />
                <input
                  ref={cadScheduleInputRef}
                  type="file"
                  accept=".csv,.txt,.tsv,.ifc,.dxf"
                  className="hidden"
                  onChange={handleCadCompanionScheduleUpload}
                />
                <div className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px]">
                  <Ruler className="h-3 w-3 text-indigo-600" />
                  <span className="text-slate-600">Unit CAD:</span>
                  <select
                    aria-label="Satuan Unit CAD"
                    className="bg-transparent font-mono font-semibold text-slate-800 outline-none"
                    value={cadBim.cadUnitScale}
                    onChange={(e) =>
                      handleUpdateCadBim({
                        cadUnitScale: e.target.value as "mm" | "cm" | "m",
                      })
                    }
                  >
                    <option value="mm">mm</option>
                    <option value="cm">cm</option>
                    <option value="m">m</option>
                  </select>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isParsingCadBim}
                  onClick={() => cadBimInputRef.current?.click()}
                  className="h-7 text-xs border-indigo-300 bg-white text-indigo-800 hover:bg-indigo-50"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{isParsingCadBim ? "Mendekode File..." : "Upload RVT / DWG / IFC / CSV"}</span>
                </Button>

                {cadBim.fileName && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleClearCadBim}
                    className="h-7 text-xs text-red-600 hover:text-red-700"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Reset CAD/BIM</span>
                  </Button>
                )}

                <div className="flex items-center gap-1.5 rounded-md border border-indigo-200 bg-white px-2.5 py-1 text-[11px]">
                  <Layers className="h-3.5 w-3.5 text-indigo-600" />
                  <span className="font-medium text-slate-800">Terapkan ke Hitungan</span>
                  <Switch
                    checked={cadBim.enabled}
                    onCheckedChange={(checked) => handleUpdateCadBim({ enabled: checked })}
                  />
                </div>
              </div>
            </div>

            {cadBimError && (
              <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-800">
                {cadBimError}
              </div>
            )}

            {(cadBim.fileName || cadBim.enabled) && (
              <div className="space-y-2.5 rounded-md border border-indigo-200/80 bg-white p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                    {cadBim.fileName && (
                      <Badge variant="outline" className="bg-indigo-50 text-indigo-800 border-indigo-200">
                        File: {cadBim.fileName}
                      </Badge>
                    )}
                    {cadBim.fileVersionInfo && (
                      <Badge variant="outline" className="bg-slate-50 text-slate-700">
                        {cadBim.fileVersionInfo}
                      </Badge>
                    )}
                    {cadBim.parseStatus === "PARSED_GEOMETRY" ? (
                      <Badge variant="success">
                        Geometri &amp; Ruangan Terbaca ({cadBim.metrics.detectedRoomCount} Ruang)
                      </Badge>
                    ) : cadBim.parseStatus === "PARSED_METADATA" ? (
                      <Badge
                        variant="outline"
                        className="bg-sky-50 text-sky-900 border-sky-300 font-semibold"
                      >
                        Metadata &amp; Preview Model Terdekode
                        {cadBim.revitMetadata?.partitionCount
                          ? ` (${cadBim.revitMetadata.partitionCount} Partisi)`
                          : ""}
                      </Badge>
                    ) : (
                      <Badge variant="warning">
                        Parameter Geometri Terverifikasi Manual
                      </Badge>
                    )}
                  </div>

                  {cadBim.parseStatus === "PARSED_METADATA" && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(cadBim.revitMetadata?.projectName || cadBim.revitMetadata?.buildingName) && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleApplyRevitProjectInfo}
                          className="h-6 px-2 text-[10px] border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100"
                        >
                          Terapkan Info Proyek RVT
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isParsingCadBim}
                        onClick={() => cadScheduleInputRef.current?.click()}
                        className="h-6 px-2 text-[10px] border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                      >
                        <FileSpreadsheet className="h-3 w-3 mr-1" />
                        Lampirkan Room Schedule (.csv / .ifc)
                      </Button>
                    </div>
                  )}
                </div>

                {(cadBim.previewImageDataUrl || cadBim.revitMetadata) && (
                  <div className="flex flex-col sm:flex-row gap-3 rounded border border-sky-200/80 bg-sky-50/40 p-2.5">
                    {cadBim.previewImageDataUrl && (
                      <div className="shrink-0 flex flex-col items-center gap-1">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={cadBim.previewImageDataUrl}
                          alt={`Pratinjau ${cadBim.fileName ?? "Revit Model"}`}
                          className="h-24 w-36 rounded border border-slate-300 bg-white object-contain p-0.5 shadow-xs"
                        />
                        <span className="text-[9px] font-mono text-slate-500">
                          Thumbnail Model (.rvt)
                        </span>
                      </div>
                    )}

                    {cadBim.revitMetadata && (
                      <div className="flex-1 grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-1 text-[11px]">
                        <div>
                          <span className="text-slate-500">Versi Revit: </span>
                          <span className="font-mono font-semibold text-slate-800">
                            {cadBim.revitMetadata.formatVersion || "-"} (
                            {cadBim.revitMetadata.locale || "ENU"})
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500">Database CFBF: </span>
                          <span className="font-mono text-slate-800">
                            {cadBim.revitMetadata.partitionCount} partisi ·{" "}
                            {cadBim.revitMetadata.streamCount} stream
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500">Worksharing: </span>
                          <span className="font-mono text-slate-800">
                            {cadBim.revitMetadata.worksharing || "Standalone"}
                          </span>
                        </div>
                        {cadBim.revitMetadata.projectName && (
                          <div>
                            <span className="text-slate-500">Proyek RVT: </span>
                            <span className="font-semibold text-slate-800">
                              {cadBim.revitMetadata.projectName}
                            </span>
                          </div>
                        )}
                        {cadBim.revitMetadata.buildingName && (
                          <div>
                            <span className="text-slate-500">Bangunan: </span>
                            <span className="text-slate-800">{cadBim.revitMetadata.buildingName}</span>
                          </div>
                        )}
                        {cadBim.revitMetadata.author && (
                          <div>
                            <span className="text-slate-500">Author/User: </span>
                            <span className="text-slate-800">{cadBim.revitMetadata.author}</span>
                          </div>
                        )}
                        {cadBim.revitMetadata.detectedLevels.length > 0 && (
                          <div className="col-span-2 md:col-span-3">
                            <span className="text-slate-500">Level Terdeteksi: </span>
                            <span className="font-mono text-slate-800">
                              {cadBim.revitMetadata.detectedLevels.slice(0, 6).join(", ")}
                            </span>
                          </div>
                        )}
                        {cadBim.revitMetadata.linkedFiles.length > 0 && (
                          <div className="col-span-2 md:col-span-3">
                            <span className="text-slate-500">Link Model Eksternal: </span>
                            <span className="font-mono text-slate-700">
                              {cadBim.revitMetadata.linkedFiles.slice(0, 4).join(", ")}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {cadBim.summaryNotes.length > 0 && (
                  <div className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-700 space-y-0.5">
                    {cadBim.summaryNotes.map((note, idx) => (
                      <div key={idx}>• {note}</div>
                    ))}
                  </div>
                )}

                {Object.values(cadBim.metrics.fixtureCounts).some((v) => v > 0) && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="font-semibold text-slate-600">Elemen MEP Terdeteksi:</span>
                    {cadBim.metrics.fixtureCounts.lights > 0 && (
                      <Badge variant="outline" className="bg-amber-50 text-amber-900 font-mono">
                        Luminer: {cadBim.metrics.fixtureCounts.lights}
                      </Badge>
                    )}
                    {cadBim.metrics.fixtureCounts.acUnits > 0 && (
                      <Badge variant="outline" className="bg-cyan-50 text-cyan-900 font-mono">
                        Unit AC/Diffuser: {cadBim.metrics.fixtureCounts.acUnits}
                      </Badge>
                    )}
                    {cadBim.metrics.fixtureCounts.plumbingFixtures > 0 && (
                      <Badge variant="outline" className="bg-sky-50 text-sky-900 font-mono">
                        Sanitair: {cadBim.metrics.fixtureCounts.plumbingFixtures}
                      </Badge>
                    )}
                    {cadBim.metrics.fixtureCounts.fireDetectors > 0 && (
                      <Badge variant="outline" className="bg-orange-50 text-orange-900 font-mono">
                        Detektor Api: {cadBim.metrics.fixtureCounts.fireDetectors}
                      </Badge>
                    )}
                    {cadBim.metrics.fixtureCounts.sprinklers > 0 && (
                      <Badge variant="outline" className="bg-red-50 text-red-900 font-mono">
                        Sprinkler: {cadBim.metrics.fixtureCounts.sprinklers}
                      </Badge>
                    )}
                    {cadBim.metrics.fixtureCounts.cctvCameras > 0 && (
                      <Badge variant="outline" className="bg-slate-100 text-slate-800 font-mono">
                        CCTV: {cadBim.metrics.fixtureCounts.cctvCameras}
                      </Badge>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  <FieldRow label="Luas Lantai Total" unit="m²">
                    <FreeNumberInput
                      min={0}
                      className="h-8 text-xs"
                      value={cadBim.metrics.totalAreaM2}
                      onCommit={(nextVal) =>
                        handleUpdateCadMetrics({
                          totalAreaM2: nextVal,
                        })
                      }
                    />
                  </FieldRow>

                  <FieldRow label="Tinggi Gedung" unit="m">
                    <FreeNumberInput
                      min={1}
                      className="h-8 text-xs"
                      value={cadBim.metrics.buildingHeightM}
                      onCommit={(nextVal) =>
                        handleUpdateCadMetrics({
                          buildingHeightM: nextVal,
                        })
                      }
                    />
                  </FieldRow>

                  <FieldRow label="Tinggi Plafon" unit="m">
                    <FreeNumberInput
                      min={1}
                      className="h-8 text-xs"
                      value={cadBim.metrics.ceilingHeightM}
                      onCommit={(nextVal) =>
                        handleUpdateCadMetrics({
                          ceilingHeightM: nextVal,
                        })
                      }
                    />
                  </FieldRow>

                  <FieldRow label="Rasio Kaca (WWR)" unit="%">
                    <FreeNumberInput
                      min={0}
                      max={100}
                      className="h-8 text-xs"
                      value={cadBim.metrics.windowWallRatioPct}
                      onCommit={(nextVal) =>
                        handleUpdateCadMetrics({
                          windowWallRatioPct: nextVal,
                        })
                      }
                    />
                  </FieldRow>

                  <FieldRow label="Feeder Terjauh" unit="m">
                    <FreeNumberInput
                      min={0}
                      className="h-8 text-xs"
                      value={cadBim.metrics.maxFeederLengthM}
                      onCommit={(nextVal) =>
                        handleUpdateCadMetrics({
                          maxFeederLengthM: nextVal,
                        })
                      }
                    />
                  </FieldRow>

                  <div className="flex flex-col justify-end">
                    <div className="flex items-center justify-between rounded border border-slate-200 bg-slate-50 px-2 py-1.5 text-[10px]">
                      <span className="text-slate-700 font-medium leading-tight">
                        Sinkron Luas ke Massa
                      </span>
                      <Switch
                        checked={cadBim.applyGeometryToMass}
                        onCheckedChange={(checked) =>
                          handleUpdateCadBim({ applyGeometryToMass: checked })
                        }
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Baris Bawah: Preset SNI Aktif + Tombol Running */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-sky-200 bg-sky-50/70 px-3 py-2 text-[11px] text-slate-700">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-sky-900">
                Preset SNI Aktif ({preset.shortLabel}):
              </span>
              <Badge variant="outline" className="bg-white font-mono text-[10px]">
                Lux: {preset.defaultTargetLux} lx (Maks LPD {preset.defaultMaxLpd} W/m²)
              </Badge>
              <Badge variant="outline" className="bg-white font-mono text-[10px]">
                Air: {preset.waterDemandLPerCapita} {preset.waterUnitLabel}
              </Badge>
              <Badge variant="outline" className="bg-white font-mono text-[10px]">
                Okupansi: {preset.occupantDensityM2PerPerson} m²/org
              </Badge>
              <Badge variant="outline" className="bg-white font-mono text-[10px]">
                HVAC: {preset.indoorDesignTempC}°C / {preset.freshAirCfmPerPerson} CFM/org
              </Badge>
              <Badge variant="outline" className="bg-white font-mono text-[10px]">
                Genset Esensial: {preset.essentialLoadPercent}%
              </Badge>
            </div>

            <Button
              type="button"
              size="sm"
              onClick={onRunCalculation}
              className={
                hasPendingChanges
                  ? "h-8 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-sm animate-pulse"
                  : "h-8 bg-slate-900 hover:bg-slate-800 text-white text-xs"
              }
            >
              {hasPendingChanges ? (
                <Play className="h-3.5 w-3.5 fill-current" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              )}
              <span>{hasPendingChanges ? "Running Perhitungan" : "Perhitungan Terkini (Re-Run)"}</span>
            </Button>
          </div>
        </CardContent>
      )}
    </Card>
  );
}
