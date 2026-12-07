"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, FileDown, FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ExportMenuButtonProps {
  label?: string;
  onExportPdf: () => void;
  onExportWord: () => Promise<void> | void;
  className?: string;
}

export function ExportMenuButton({
  label = "Export",
  onExportPdf,
  onExportWord,
  className,
}: ExportMenuButtonProps) {
  const [open, setOpen] = useState(false);
  const [exportingWord, setExportingWord] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleSelectPdf = () => {
    setOpen(false);
    onExportPdf();
  };

  const handleSelectWord = async () => {
    setOpen(false);
    setExportingWord(true);
    try {
      await onExportWord();
    } finally {
      setExportingWord(false);
    }
  };

  return (
    <div ref={containerRef} className="relative inline-block text-left">
      <Button
        type="button"
        size="sm"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={exportingWord}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "h-8 bg-sky-600 hover:bg-sky-500 text-white text-xs gap-1.5",
          className
        )}
      >
        {exportingWord ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <FileDown className="h-3.5 w-3.5" />
        )}
        <span>{exportingWord ? "Membuat Word..." : label}</span>
        <ChevronDown
          className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")}
        />
      </Button>

      {open && (
        <div
          role="menu"
          aria-label="Pilihan Format Export Laporan"
          className="absolute right-0 mt-1.5 w-64 origin-top-right rounded-lg border border-slate-200 bg-white p-1.5 text-slate-900 shadow-lg ring-1 ring-slate-950/5 z-50"
        >
          <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Pilih Format Export
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={handleSelectPdf}
            className="flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-sky-50 focus:bg-sky-50 focus:outline-none"
          >
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-rose-50 text-rose-600 border border-rose-200">
              <FileDown className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-slate-900">
                Export PDF (.pdf)
              </span>
              <span className="block text-[11px] text-slate-500 leading-tight">
                Laporan teknik lengkap siap cetak
              </span>
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              void handleSelectWord();
            }}
            className="mt-0.5 flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-sky-50 focus:bg-sky-50 focus:outline-none"
          >
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-blue-50 text-blue-700 border border-blue-200">
              <FileText className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-slate-900">
                Export Word (.docx)
              </span>
              <span className="block text-[11px] text-slate-500 leading-tight">
                Dokumen Microsoft Word editable
              </span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
