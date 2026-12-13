"use client";

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";

interface FreeNumberInputProps {
  id?: string;
  value: number;
  onCommit: (next: number) => void;
  min?: number;
  max?: number;
  integer?: boolean;
  className?: string;
}

/**
 * Input numerik bebas ketik: mengizinkan pengguna menghapus seluruh isi, mengubah digit di tengah,
 * atau mengetik desimal (titik/koma) tanpa nilai langsung melompat/terpotong saat mengetik.
 */
export function FreeNumberInput({
  id,
  value,
  onCommit,
  min = 0,
  max,
  integer = false,
  className,
}: FreeNumberInputProps) {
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
