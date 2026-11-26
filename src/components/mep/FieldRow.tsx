import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface FieldRowProps {
  label: string;
  htmlFor?: string;
  unit?: string;
  hint?: string;
  error?: string;
  badge?: string;
  children: ReactNode;
  className?: string;
}

export function FieldRow({
  label,
  htmlFor,
  unit,
  hint,
  error,
  badge,
  children,
  className,
}: FieldRowProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={htmlFor} className="text-xs font-medium text-slate-700">
          {label}
        </Label>
        {badge && (
          <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-medium text-sky-700 border border-sky-200">
            {badge}
          </span>
        )}
      </div>
      <div className="relative flex items-center">
        <div className="w-full">{children}</div>
        {unit && (
          <span className="ml-1.5 shrink-0 rounded border border-slate-200 bg-slate-100 px-2 py-1.5 text-[11px] font-mono text-slate-600">
            {unit}
          </span>
        )}
      </div>
      {hint && !error && <p className="text-[11px] text-slate-500">{hint}</p>}
      {error && <p className="text-[11px] font-medium text-red-600">{error}</p>}
    </div>
  );
}
