"use client";
import { Select } from "@/components/ui/kit";
import { addMonths, formatMonth, monthOf, todayKey } from "@/lib/domain";

/** The last 24 months, newest first. A select avoids browsers without a native month picker. */
export function MonthSelect({ value, onChange }: { value: string; onChange: (month: string) => void }) {
  const current = monthOf(todayKey());
  return (
    <Select aria-label="Month" className="w-auto" value={value} onChange={(e) => onChange(e.target.value)}>
      {Array.from({ length: 24 }, (_, i) => addMonths(current, -i)).map((m) => <option key={m} value={m}>{formatMonth(m)}</option>)}
    </Select>
  );
}
