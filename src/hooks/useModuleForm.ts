"use client";

import { useEffect, useRef } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type DefaultValues, type FieldValues } from "react-hook-form";
import type { ZodType } from "zod";

export function useModuleForm<T extends FieldValues>(
  schema: ZodType<T>,
  value: T,
  onChange: (next: T) => void
) {
  const lastEmittedJson = useRef<string>(JSON.stringify(value));

  const form = useForm<T>({
    resolver: zodResolver(schema),
    defaultValues: value as DefaultValues<T>,
    mode: "onChange",
  });

  // Sync external updates (e.g., preset change or cross-module auto-sync)
  useEffect(() => {
    const incomingJson = JSON.stringify(value);
    if (incomingJson !== lastEmittedJson.current) {
      lastEmittedJson.current = incomingJson;
      form.reset(value);
    }
  }, [value, form]);

  // Emit valid changes live
  useEffect(() => {
    const subscription = form.watch((rawValues) => {
      const parsed = schema.safeParse(rawValues);
      if (parsed.success) {
        const nextJson = JSON.stringify(parsed.data);
        if (nextJson !== lastEmittedJson.current) {
          lastEmittedJson.current = nextJson;
          onChange(parsed.data);
        }
      }
    });
    return () => subscription.unsubscribe();
  }, [form, schema, onChange]);

  return form;
}
