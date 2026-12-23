"use client";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button, Card, CardHeader, EmptyState } from "@/components/ui/kit";
import { addMonths, formatMonth, formatShortDate, isWeekend, monthDates, monthOf, todayKey } from "@/lib/domain";
import { visibleLeaves } from "@/lib/permissions";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** Empty cells before the 1st in a Monday-first grid. */
const leadingBlanks = (month: string) => (new Date(`${month}-01T00:00:00Z`).getUTCDay() + 6) % 7;

export function LeaveCalendar() {
  const { state, me } = useStore();
  const today = todayKey();
  const [month, setMonth] = useState(monthOf(today));
  const approved = visibleLeaves(state, me).filter((l) => l.status === "Approved");
  const days = monthDates(month).map((date) => ({
    date,
    holiday: state.company.holidays.find((h) => h.date === date)?.name,
    entries: approved.filter((l) => l.workdates.includes(date)).map((l) => ({
      id: l.id,
      name: state.employees.find((e) => e.id === l.employeeId)?.name ?? "Unknown",
      type: state.policies.find((p) => p.id === l.leaveTypeId)?.name ?? "Leave",
    })),
  }));
  const agenda = days.filter((d) => d.holiday || d.entries.length);
  const blanks = leadingBlanks(month);
  const trailing = (7 - ((blanks + days.length) % 7)) % 7;

  return (
    <Card>
      <CardHeader title={formatMonth(month)} description="Approved leave and company holidays" action={
        <div className="flex gap-1">
          <Button size="sm" variant="secondary" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft className="size-4" /></Button>
          <Button size="sm" variant="secondary" onClick={() => setMonth(monthOf(today))}>Today</Button>
          <Button size="sm" variant="secondary" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}><ChevronRight className="size-4" /></Button>
        </div>
      } />

      <div className="hidden md:block">
        <div className="grid grid-cols-7 pb-2 text-xs font-medium text-muted">{WEEKDAYS.map((d) => <span key={d} className="px-2">{d}</span>)}</div>
        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-line bg-line">
          {Array.from({ length: blanks }, (_, i) => <div key={`b${i}`} className="bg-canvas" />)}
          {days.map((d) => (
            <div key={d.date} className={cn("min-h-24 min-w-0 space-y-1 p-2 text-xs", isWeekend(d.date) ? "bg-canvas" : "bg-white")}>
              <span aria-current={d.date === today ? "date" : undefined}
                className={cn("inline-flex size-6 items-center justify-center rounded-full tabular-nums", d.date === today ? "bg-primary font-semibold text-white" : "text-muted")}>
                {Number(d.date.slice(8))}
              </span>
              {d.holiday && <p className="rounded bg-warning-tint px-1.5 py-0.5 text-warning">{d.holiday}</p>}
              {d.entries.map((e) => (
                <p key={e.id} className="rounded bg-primary-tint px-1.5 py-0.5 text-primary"><span className="font-medium">{e.name}</span> · {e.type}</p>
              ))}
            </div>
          ))}
          {Array.from({ length: trailing }, (_, i) => <div key={`t${i}`} className="bg-canvas" />)}
        </div>
      </div>

      <div className="md:hidden">
        {agenda.length ? (
          <ul className="divide-y divide-line">
            {agenda.map((d) => (
              <li key={d.date} className="flex gap-4 py-3 text-sm">
                <span className="w-24 shrink-0 text-muted">{formatShortDate(d.date)}</span>
                <div className="min-w-0 space-y-1">
                  {d.holiday && <p className="text-warning">{d.holiday} (holiday)</p>}
                  {d.entries.map((e) => <p key={e.id}><span className="font-medium">{e.name}</span> <span className="text-muted">{e.type}</span></p>)}
                </div>
              </li>
            ))}
          </ul>
        ) : <EmptyState title="No leave or holidays this month" />}
      </div>
    </Card>
  );
}
