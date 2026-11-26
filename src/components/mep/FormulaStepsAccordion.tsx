"use client";

import { BookOpenCheck, Calculator } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import type { FormulaStep } from "@/lib/sni/types";

interface FormulaStepsAccordionProps {
  title?: string;
  sniRefs: string[];
  steps: FormulaStep[];
}

export function FormulaStepsAccordion({
  title = "Lihat Detail Rumus SNI & Langkah Perhitungan",
  sniRefs,
  steps,
}: FormulaStepsAccordionProps) {
  return (
    <Accordion type="single" collapsible className="w-full">
      <AccordionItem value="steps" className="border-sky-200/80 bg-slate-50/90">
        <AccordionTrigger className="hover:no-underline">
          <div className="flex flex-wrap items-center gap-2 text-left">
            <Calculator className="h-4 w-4 text-sky-600 shrink-0" />
            <span>{title}</span>
            <div className="flex flex-wrap gap-1 ml-1">
              {sniRefs.map((ref) => (
                <Badge key={ref} variant="outline" className="text-[10px] font-mono bg-white">
                  {ref}
                </Badge>
              ))}
            </div>
          </div>
        </AccordionTrigger>
        <AccordionContent>
          <div className="space-y-2.5 pt-1">
            {steps.map((step, index) => (
              <div
                key={step.label}
                className="rounded-md border border-slate-200 bg-white p-3 shadow-2xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <span className="font-semibold text-slate-900">
                    {index + 1}. {step.label}
                  </span>
                  {step.reference && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded border border-sky-200">
                      <BookOpenCheck className="h-3 w-3" />
                      {step.reference}
                    </span>
                  )}
                </div>
                <div className="grid gap-1 text-[11px] font-mono">
                  <div className="text-slate-600">
                    <span className="text-slate-400 select-none">Rumus &nbsp;&nbsp;&nbsp;&nbsp;: </span>
                    <span className="text-slate-800 font-semibold">{step.formula}</span>
                  </div>
                  <div className="text-slate-600 break-words">
                    <span className="text-slate-400 select-none">Substitusi: </span>
                    <span>{step.substitution}</span>
                  </div>
                  <div className="text-sky-800 font-semibold pt-0.5">
                    <span className="text-slate-400 font-normal select-none">Hasil &nbsp;&nbsp;&nbsp;&nbsp;: </span>
                    <span>{step.result}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
