import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface MetricBoxProps {
  label: string;
  value: string;
  unit?: string;
  subtext?: string;
  highlight?: boolean;
  statusBadge?: {
    label: string;
    variant: "success" | "warning" | "destructive" | "default";
  };
  className?: string;
}

export function MetricBox({
  label,
  value,
  unit,
  subtext,
  highlight = false,
  statusBadge,
  className,
}: MetricBoxProps) {
  return (
    <div
      className={cn(
        "rounded-md border p-3 transition-colors",
        highlight
          ? "border-sky-300 bg-sky-50/70"
          : "border-slate-200 bg-white",
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
          {label}
        </p>
        {statusBadge && (
          <Badge variant={statusBadge.variant} className="text-[10px] px-1.5 py-0">
            {statusBadge.label}
          </Badge>
        )}
      </div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span
          className={cn(
            "font-mono text-xl font-bold tracking-tight tabular-nums",
            highlight ? "text-sky-900" : "text-slate-900"
          )}
        >
          {value}
        </span>
        {unit && <span className="text-xs font-medium text-slate-500">{unit}</span>}
      </div>
      {subtext && <p className="mt-1 text-[11px] text-slate-500 leading-snug">{subtext}</p>}
    </div>
  );
}
