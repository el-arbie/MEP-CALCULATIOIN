"use client";

import { useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  CheckCircle2,
  Download,
  Eye,
  Grid3X3,
  RotateCcw,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { simulatePhotometricGrid } from "@/lib/sni/photometricGrid";
import {
  downloadSampleIesFile,
  parsePhotometricFile,
  samplePhotometricCandela,
} from "@/lib/sni/photometricParser";
import type {
  LightingInput,
  LightingResult,
  RoomReflectanceConfig,
} from "@/lib/sni/types";
import { formatInt, formatNum } from "@/lib/utils";
import { FreeNumberInput } from "./FreeNumberInput";
import { MetricBox } from "./MetricBox";

interface PhotometricDialuxPanelProps {
  value: LightingInput;
  result: LightingResult;
  onUpdateInput: (patch: Partial<LightingInput>) => void;
}

const REFLECTANCE_PRESETS: {
  id: string;
  label: string;
  config: RoomReflectanceConfig;
}[] = [
  { id: "70_50_20", label: "70 / 50 / 20% (Standar Kantor/Sekolah)", config: { ceilingPct: 70, wallPct: 50, floorPct: 20 } },
  { id: "80_60_30", label: "80 / 60 / 30% (Dinding & Plafon Cerah)", config: { ceilingPct: 80, wallPct: 60, floorPct: 30 } },
  { id: "50_30_10", label: "50 / 30 / 10% (Gudang / Industrial Gelap)", config: { ceilingPct: 50, wallPct: 30, floorPct: 10 } },
];

function luxToFalseColor(lux: number, minLux: number, maxLux: number): string {
  const span = Math.max(10, maxLux - minLux);
  const t = Math.min(1, Math.max(0, (lux - minLux) / span));
  // 5-stop false color: Blue (0.0) -> Cyan (0.25) -> Green (0.5) -> Yellow (0.75) -> Red (1.0)
  const stops: [number, number, number][] = [
    [30, 64, 175],   // deep blue
    [6, 182, 212],   // cyan
    [34, 197, 94],   // green
    [234, 179, 8],   // yellow
    [220, 38, 38],   // red
  ];
  const scaled = t * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const frac = scaled - idx;
  const r = Math.round(stops[idx][0] + frac * (stops[idx + 1][0] - stops[idx][0]));
  const g = Math.round(stops[idx][1] + frac * (stops[idx + 1][1] - stops[idx][1]));
  const b = Math.round(stops[idx][2] + frac * (stops[idx + 1][2] - stops[idx][2]));
  return `rgb(${r}, ${g}, ${b})`;
}

export function PhotometricDialuxPanel({
  value,
  result,
  onUpdateInput,
}: PhotometricDialuxPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<string>("");
  const [showNumbers, setShowNumbers] = useState(true);
  const [hoveredCell, setHoveredCell] = useState<{
    xM: number;
    yM: number;
    lux: number;
  } | null>(null);

  const isExcel = result.mode === "EXCEL_ROOMS" && result.roomResults.length > 0;

  // Tentukan ruangan yang sedang disimulasikan pada kanvas grid DIALux
  const activeRoomSpec = useMemo(() => {
    if (isExcel) {
      const target =
        result.roomResults.find((r) => r.id === selectedRoomId) ?? result.roomResults[0];
      const src = value.importedRooms?.find((r) => r.id === target.id);
      const lengthM =
        src?.lengthM && src.lengthM > 0 ? src.lengthM : Number(Math.sqrt(target.areaM2 * 1.25).toFixed(2));
      const widthM =
        src?.widthM && src.widthM > 0 ? src.widthM : Number((target.areaM2 / Math.max(0.5, lengthM)).toFixed(2));
      return {
        id: target.id,
        name: `${target.massName} · ${target.floorLabel} · ${target.roomName}`,
        lengthM,
        widthM,
        ceilingHeightM: target.ceilingHeightM,
        workPlaneHeightM: value.workPlaneHeightM,
        targetLux: target.targetLux,
        lampCount: target.lampCountPerRoom,
        lumensPerLamp: target.lumensPerLamp ?? value.lumensPerLamp,
        wattPerLamp: target.wattPerLamp ?? value.wattPerLamp,
        lampLabel: target.lampLabel ?? `${value.wattPerLamp}W`,
      };
    }

    return {
      id: "single",
      name: value.roomName || "Ruangan Tipikal",
      lengthM: value.lengthM,
      widthM: value.widthM,
      ceilingHeightM: value.ceilingHeightM,
      workPlaneHeightM: value.workPlaneHeightM,
      targetLux: value.targetLux,
      lampCount: result.lampCountPerRoom,
      lumensPerLamp: value.lumensPerLamp,
      wattPerLamp: value.wattPerLamp,
      lampLabel: result.selectedLampSummary ?? `${value.wattPerLamp}W`,
    };
  }, [isExcel, result, selectedRoomId, value]);

  const sim = useMemo(() => {
    const autoMode = value.autoSelectLampBySni !== false;
    return simulatePhotometricGrid({
      lengthM: activeRoomSpec.lengthM,
      widthM: activeRoomSpec.widthM,
      ceilingHeightM: activeRoomSpec.ceilingHeightM,
      workPlaneHeightM: activeRoomSpec.workPlaneHeightM,
      lampCount: activeRoomSpec.lampCount,
      lumensPerLamp: activeRoomSpec.lumensPerLamp,
      wattPerLamp: activeRoomSpec.wattPerLamp,
      llf: value.llf,
      reflectances: value.reflectances,
      photometric: !autoMode ? value.photometric : value.photometric,
      manualGridCols: isExcel ? undefined : value.manualGridCols,
      manualGridRows: isExcel ? undefined : value.manualGridRows,
      lampLabel: activeRoomSpec.lampLabel,
    });
  }, [activeRoomSpec, isExcel, value]);

  const refl = value.reflectances ?? { ceilingPct: 70, wallPct: 50, floorPct: 20 };
  const matchingReflPreset = REFLECTANCE_PRESETS.find(
    (p) =>
      p.config.ceilingPct === refl.ceilingPct &&
      p.config.wallPct === refl.wallPct &&
      p.config.floorPct === refl.floorPct
  );

  const handleUploadPhotometric = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);
    try {
      const parsed = await parsePhotometricFile(file);
      onUpdateInput({
        autoSelectLampBySni: false,
        photometric: parsed,
        wattPerLamp: parsed.wattPerLuminaire,
        lumensPerLamp: parsed.lumensPerLuminaire,
      });
    } catch (err) {
      setParseError(err instanceof Error ? err.message : "Gagal membaca file IES / LDT.");
    } finally {
      e.target.value = "";
    }
  };

  // Polar SVG coordinates (gamma 0..90 deg kiri-kanan simetris)
  const polarPath = useMemo(() => {
    const pData = sim.photometricUsed;
    const maxCd = Math.max(1, pData.maxCandela);
    const cx = 80;
    const cy = 22;
    const radius = 58;
    const ptsRight: string[] = [];
    const ptsLeft: string[] = [];

    for (let g = 0; g <= 90; g += 5) {
      const cdR = samplePhotometricCandela(pData, g, 0);
      const cdL = samplePhotometricCandela(pData, g, 180);
      const rR = (cdR / maxCd) * radius;
      const rL = (cdL / maxCd) * radius;
      const rad = (g * Math.PI) / 180;
      const xr = cx + rR * Math.sin(rad);
      const yr = cy + rR * Math.cos(rad);
      const xl = cx - rL * Math.sin(rad);
      const yl = cy + rL * Math.cos(rad);
      ptsRight.push(`${xr.toFixed(1)},${yr.toFixed(1)}`);
      ptsLeft.unshift(`${xl.toFixed(1)},${yl.toFixed(1)}`);
    }
    return `M ${ptsLeft.join(" L ")} L ${ptsRight.join(" L ")} Z`;
  }, [sim.photometricUsed]);

  // SVG Room Canvas dimensions
  const svgW = 560;
  const pad = 34;
  const aspect = sim.widthM / Math.max(1, sim.lengthM);
  const drawW = svgW - pad * 2;
  const drawH = Math.min(340, Math.max(170, Math.round(drawW * aspect)));
  const svgH = drawH + pad * 2;
  const cellWpx = drawW / sim.sampleCols;
  const cellHpx = drawH / sim.sampleRows;

  return (
    <Card className="border-indigo-200/90 shadow-sm">
      <CardHeader className="border-b border-indigo-100 bg-gradient-to-r from-slate-50 via-indigo-50/40 to-sky-50/50 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm sm:text-base">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              Simulasi Fotometrik Point-by-Point &amp; False Color Heatmap (Mode DIALux)
            </CardTitle>
            <CardDescription className="text-xs">
              Import file kurva lampu <code>.ies</code> / <code>.ldt</code>, atur reflektan rongga ruang &amp; grid lampu, lalu cek kemerataan (<em>Uniformity U₀</em>) dan sebaran Lux bidang kerja
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".ies,.ldt"
              onChange={handleUploadPhotometric}
              className="hidden"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => downloadSampleIesFile(activeRoomSpec.lampLabel, activeRoomSpec.wattPerLamp, activeRoomSpec.lumensPerLamp)}
              className="h-7 px-2 text-[11px] bg-white"
              title="Unduh file contoh IESNA:LM-63-2002 untuk diuji"
            >
              <Download className="h-3 w-3" />
              <span>Contoh .IES</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="h-7 px-2.5 text-[11px] bg-indigo-600 hover:bg-indigo-500 text-white"
            >
              <Upload className="h-3 w-3" />
              <span>Import .IES / .LDT</span>
            </Button>
            {value.photometric && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => onUpdateInput({ photometric: undefined })}
                className="h-7 px-1.5 text-[11px] text-red-600 hover:bg-red-50"
                title="Hapus file IES/LDT dan kembali ke kurva standar"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-4 space-y-4">
        {parseError && (
          <div className="rounded border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-800">
            {parseError}
          </div>
        )}

        {/* Baris Pengaturan Fotometrik, Reflektan & Grid */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 rounded-md border border-slate-200 bg-slate-50/70 p-3">
          {/* Info File / Kurva Armatur */}
          <div className="lg:col-span-4 space-y-1">
            <div className="text-[11px] font-semibold text-slate-700">
              Sumber Data Fotometrik Armatur
            </div>
            <div className="rounded border border-slate-200 bg-white px-2.5 py-2 text-[11px] space-y-1">
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-semibold text-slate-900 truncate" title={sim.photometricUsed.luminaireName}>
                  {sim.photometricUsed.luminaireName}
                </span>
                <Badge variant="outline" className="font-mono text-[10px] shrink-0 bg-indigo-50 text-indigo-800 border-indigo-200">
                  {sim.photometricUsed.format}
                </Badge>
              </div>
              <div className="text-[10px] font-mono text-slate-600">
                {sim.photometricUsed.manufacturer} · {sim.photometricUsed.wattPerLuminaire}W ·{" "}
                {formatInt(sim.photometricUsed.lumensPerLuminaire)} lm · Beam {sim.photometricUsed.beamAngleDeg}°
              </div>
            </div>
          </div>

          {/* Reflektan Ruangan (Plafon / Dinding / Lantai) */}
          <div className="lg:col-span-4 space-y-1">
            <div className="text-[11px] font-semibold text-slate-700">
              Reflektan Permukaan (Plafon / Dinding / Lantai %)
            </div>
            <Select
              value={matchingReflPreset?.id ?? "custom"}
              onValueChange={(id) => {
                const found = REFLECTANCE_PRESETS.find((p) => p.id === id);
                if (found) onUpdateInput({ reflectances: found.config });
              }}
            >
              <SelectTrigger className="h-8 bg-white text-xs">
                <SelectValue placeholder="Custom Reflektan" />
              </SelectTrigger>
              <SelectContent>
                {REFLECTANCE_PRESETS.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.label}
                  </SelectItem>
                ))}
                {!matchingReflPreset && <SelectItem value="custom">Kustom ({refl.ceilingPct}/{refl.wallPct}/{refl.floorPct}%)</SelectItem>}
              </SelectContent>
            </Select>
            <div className="grid grid-cols-3 gap-1.5 pt-0.5">
              <div className="flex items-center gap-1 text-[10px]">
                <span className="text-slate-500">P:</span>
                <FreeNumberInput
                  min={5}
                  max={95}
                  integer
                  className="h-6 bg-white text-right font-mono text-[11px] px-1.5"
                  value={refl.ceilingPct}
                  onCommit={(ceilingPct) =>
                    onUpdateInput({ reflectances: { ...refl, ceilingPct } })
                  }
                />
              </div>
              <div className="flex items-center gap-1 text-[10px]">
                <span className="text-slate-500">D:</span>
                <FreeNumberInput
                  min={5}
                  max={95}
                  integer
                  className="h-6 bg-white text-right font-mono text-[11px] px-1.5"
                  value={refl.wallPct}
                  onCommit={(wallPct) =>
                    onUpdateInput({ reflectances: { ...refl, wallPct } })
                  }
                />
              </div>
              <div className="flex items-center gap-1 text-[10px]">
                <span className="text-slate-500">L:</span>
                <FreeNumberInput
                  min={5}
                  max={95}
                  integer
                  className="h-6 bg-white text-right font-mono text-[11px] px-1.5"
                  value={refl.floorPct}
                  onCommit={(floorPct) =>
                    onUpdateInput({ reflectances: { ...refl, floorPct } })
                  }
                />
              </div>
            </div>
          </div>

          {/* Pilih Ruangan (Excel) atau Override Grid */}
          <div className="lg:col-span-4 space-y-1">
            {isExcel ? (
              <>
                <div className="text-[11px] font-semibold text-slate-700">
                  Pilih Ruangan untuk Denah Heatmap
                </div>
                <Select
                  value={activeRoomSpec.id}
                  onValueChange={(id) => setSelectedRoomId(id)}
                >
                  <SelectTrigger className="h-8 bg-white text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {result.roomResults.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.floorLabel} — {r.roomName} ({formatNum(r.areaM2)} m², {r.lampCountPerRoom} ttk)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="text-[10px] font-mono text-slate-500 pt-1">
                  Dimensi estimasi: {formatNum(sim.lengthM, 1)}m × {formatNum(sim.widthM, 1)}m · h={sim.mountingHeightM}m
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                  <span className="inline-flex items-center gap-1">
                    <Grid3X3 className="h-3.5 w-3.5 text-indigo-600" />
                    Susunan Grid Lampu (Kolom × Baris)
                  </span>
                  {(value.manualGridCols || value.manualGridRows) && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateInput({ manualGridCols: undefined, manualGridRows: undefined })
                      }
                      className="inline-flex items-center gap-0.5 text-[10px] font-normal text-sky-700 hover:underline"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      Auto
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center gap-1 text-[10px]">
                    <span className="text-slate-500 shrink-0">Kolom:</span>
                    <FreeNumberInput
                      min={1}
                      max={30}
                      integer
                      className="h-8 bg-white text-right font-mono text-xs"
                      value={value.manualGridCols ?? sim.gridCols}
                      onCommit={(cols) =>
                        onUpdateInput({
                          manualGridCols: cols,
                          manualGridRows: value.manualGridRows ?? sim.gridRows,
                        })
                      }
                    />
                  </div>
                  <div className="flex items-center gap-1 text-[10px]">
                    <span className="text-slate-500 shrink-0">Baris:</span>
                    <FreeNumberInput
                      min={1}
                      max={30}
                      integer
                      className="h-8 bg-white text-right font-mono text-xs"
                      value={value.manualGridRows ?? sim.gridRows}
                      onCommit={(rows) =>
                        onUpdateInput({
                          manualGridCols: value.manualGridCols ?? sim.gridCols,
                          manualGridRows: rows,
                        })
                      }
                    />
                  </div>
                </div>
                <div className="text-[10px] font-mono text-slate-500">
                  Jarak antar lampu: {sim.spacingXM}m × {sim.spacingYM}m (Total {sim.totalLuminaires} titik)
                </div>
              </>
            )}
          </div>
        </div>

        {/* 4 MetricBoxes DIALux Audit */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <MetricBox
            label="Iluminansi Rata-rata (Eavg)"
            value={formatInt(sim.eAvgLux)}
            unit="Lux"
            highlight
            subtext={`Target SNI: ${activeRoomSpec.targetLux} Lux`}
          />
          <MetricBox
            label="Minimum / Maksimum"
            value={`${formatInt(sim.eMinLux)} / ${formatInt(sim.eMaxLux)}`}
            unit="Lux"
            subtext={`Rasio Emin/Emax = ${formatNum(sim.uniformityMinMax, 2)}`}
          />
          <MetricBox
            label="Kemerataan (Uniformity U₀)"
            value={formatNum(sim.uniformityU0, 2)}
            statusBadge={{
              label: sim.uniformityStatus === "PASS" ? "U₀ ≥ 0,60 OK" : "U₀ < 0,60",
              variant: sim.uniformityStatus === "PASS" ? "success" : "warning",
            }}
            subtext={
              sim.uniformityStatus === "PASS"
                ? "Merata sesuai SNI 03-6575"
                : "Tambah titik / rapatkan grid"
            }
          />
          <MetricBox
            label="Grid & Rasio Jarak (SHR)"
            value={`${sim.gridCols} × ${sim.gridRows}`}
            unit={`(${sim.totalLuminaires} ttk)`}
            statusBadge={{
              label: `SHR ${sim.shrRatio}`,
              variant: sim.shrStatus === "PASS" ? "success" : "warning",
            }}
            subtext={sim.shrStatus === "PASS" ? "SHR ≤ 1,55 ideal" : "SHR > 1,55 terlalu renggang"}
          />
        </div>

        {/* Visualisasi False Color Heatmap + Polar Curve */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
          <div className="lg:col-span-9 rounded-md border border-slate-200 bg-white p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800">
                Denah Tata Letak Lampu &amp; Peta Warna Lux ({activeRoomSpec.name})
              </span>
              <div className="flex items-center gap-2">
                {hoveredCell && (
                  <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-white">
                    ({hoveredCell.xM}m, {hoveredCell.yM}m): {hoveredCell.lux} Lux
                  </span>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setShowNumbers((p) => !p)}
                  className="h-6 px-2 text-[10px]"
                >
                  <Eye className="h-3 w-3" />
                  <span>{showNumbers ? "Sembunyikan Angka Lux" : "Tampilkan Angka Lux"}</span>
                </Button>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-auto rounded border border-slate-200 bg-slate-50 select-none"
                onMouseLeave={() => setHoveredCell(null)}
              >
                {/* Sel False Color Heatmap */}
                {sim.luxMatrix.map((row, rIdx) =>
                  row.map((luxVal, cIdx) => {
                    const xPx = pad + cIdx * cellWpx;
                    const yPx = pad + rIdx * cellHpx;
                    const fill = luxToFalseColor(luxVal, sim.eMinLux, sim.eMaxLux);
                    const cellXM = Number(((cIdx + 0.5) * sim.cellWidthM).toFixed(2));
                    const cellYM = Number(((rIdx + 0.5) * sim.cellHeightM).toFixed(2));
                    return (
                      <g
                        key={`${rIdx}-${cIdx}`}
                        onMouseEnter={() =>
                          setHoveredCell({ xM: cellXM, yM: cellYM, lux: luxVal })
                        }
                      >
                        <rect
                          x={xPx}
                          y={yPx}
                          width={cellWpx + 0.4}
                          height={cellHpx + 0.4}
                          fill={fill}
                          fillOpacity={0.78}
                        />
                        {showNumbers && (
                          <text
                            x={xPx + cellWpx / 2}
                            y={yPx + cellHpx / 2 + 3}
                            textAnchor="middle"
                            fontSize="8.5"
                            fontFamily="monospace"
                            fontWeight="600"
                            fill="#0f172a"
                          >
                            {luxVal}
                          </text>
                        )}
                      </g>
                    );
                  })
                )}

                {/* Garis dinding batas ruangan */}
                <rect
                  x={pad}
                  y={pad}
                  width={drawW}
                  height={drawH}
                  fill="none"
                  stroke="#0f172a"
                  strokeWidth={2}
                />

                {/* Dimensi P & L */}
                <text
                  x={pad + drawW / 2}
                  y={pad - 10}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill="#0f172a"
                >
                  Panjang = {formatNum(sim.lengthM, 1)} m ({sim.gridCols} kolom @ {sim.spacingXM} m)
                </text>
                <text
                  x={13}
                  y={pad + drawH / 2}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill="#0f172a"
                  transform={`rotate(-90 13 ${pad + drawH / 2})`}
                >
                  Lebar = {formatNum(sim.widthM, 1)} m ({sim.gridRows} baris @ {sim.spacingYM} m)
                </text>

                {/* Simbol Armatur Lampu pada posisi simetris */}
                {sim.luminaires.map((lum) => {
                  const lx = pad + (lum.xM / sim.lengthM) * drawW;
                  const ly = pad + (lum.yM / sim.widthM) * drawH;
                  return (
                    <g key={lum.index}>
                      <circle
                        cx={lx}
                        cy={ly}
                        r={8}
                        fill="#ffffff"
                        stroke="#0f172a"
                        strokeWidth={1.6}
                      />
                      <line
                        x1={lx - 4}
                        y1={ly}
                        x2={lx + 4}
                        y2={ly}
                        stroke="#0f172a"
                        strokeWidth={1.2}
                      />
                      <line
                        x1={lx}
                        y1={ly - 4}
                        x2={lx}
                        y2={ly + 4}
                        stroke="#0f172a"
                        strokeWidth={1.2}
                      />
                      <text
                        x={lx}
                        y={ly + 16}
                        textAnchor="middle"
                        fontSize="8"
                        fontFamily="monospace"
                        fontWeight="700"
                        fill="#0f172a"
                      >
                        L{lum.index}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Legenda Skala Warna False Color */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-slate-600 pt-1">
              <div className="flex items-center gap-2">
                <span>Emin: {formatInt(sim.eMinLux)} lx</span>
                <div
                  className="h-2.5 w-36 rounded border border-slate-300"
                  style={{
                    background:
                      "linear-gradient(to right, rgb(30,64,175), rgb(6,182,212), rgb(34,197,94), rgb(234,179,8), rgb(220,38,38))",
                  }}
                />
                <span>Emax: {formatInt(sim.eMaxLux)} lx</span>
              </div>
              <span className="inline-flex items-center gap-1 text-slate-700 font-sans">
                <CheckCircle2 className="h-3 w-3 text-sky-600" />
                Lingkaran silang (+) = posisi titik armatur di plafon (hm={value.workPlaneHeightM}m)
              </span>
            </div>
          </div>

          {/* Kurva Polar Candela */}
          <div className="lg:col-span-3 rounded-md border border-slate-200 bg-white p-3 space-y-2">
            <div className="text-xs font-semibold text-slate-800 text-center">
              Kurva Polar Candela (C0–C180)
            </div>
            <svg viewBox="0 0 160 110" className="w-full h-auto bg-slate-50 rounded border border-slate-100">
              <circle cx="80" cy="22" r="20" fill="none" stroke="#cbd5e1" strokeDasharray="2 2" />
              <circle cx="80" cy="22" r="40" fill="none" stroke="#cbd5e1" strokeDasharray="2 2" />
              <circle cx="80" cy="22" r="60" fill="none" stroke="#cbd5e1" strokeDasharray="2 2" />
              <line x1="20" y1="22" x2="140" y2="22" stroke="#94a3b8" strokeWidth={0.8} />
              <line x1="80" y1="8" x2="80" y2="96" stroke="#94a3b8" strokeWidth={0.8} />
              <path
                d={polarPath}
                fill="#0284c7"
                fillOpacity={0.28}
                stroke="#0369a1"
                strokeWidth={1.6}
              />
              <circle cx="80" cy="22" r="3" fill="#0f172a" />
              <text x="80" y="105" textAnchor="middle" fontSize="8" fontFamily="monospace" fill="#334155">
                Imax = {formatInt(sim.photometricUsed.maxCandela)} cd
              </text>
            </svg>
            <div className="text-[10px] text-slate-600 space-y-0.5 leading-snug">
              <div>
                <strong>Beam:</strong> {sim.photometricUsed.beamAngleDeg}°
              </div>
              <div>
                <strong>Fluks:</strong> {formatInt(sim.photometricUsed.lumensPerLuminaire)} lm / {sim.photometricUsed.wattPerLuminaire}W
              </div>
              <div>
                <strong>Reflektan:</strong> {refl.ceilingPct}/{refl.wallPct}/{refl.floorPct}%
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
