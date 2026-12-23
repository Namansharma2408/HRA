"use client";
import { Card, CardHeader } from "@/components/ui/kit";
import { addDays, dateRange, findAttendance, formatShortDate, isEmployedOn, isWorkday, todayKey } from "@/lib/domain";
import { useStore } from "@/lib/store";
import type { Employee } from "@/lib/types";

/** Clocked-in counts for the last five scheduled workdays, up to today. */
export function WeeklyAttendance({ people }: { people: Employee[] }) {
  const { state } = useStore();
  const today = todayKey();
  const days = dateRange(addDays(today, -30), today).filter((d) => isWorkday(d, state.company.holidays)).slice(-5).map((date) => {
    const staff = people.filter((e) => isEmployedOn(e, date));
    return { date, total: staff.length, present: staff.filter((e) => findAttendance(state, e.id, date)?.clockInAt).length };
  });
  const present = days.reduce((n, d) => n + d.present, 0), total = days.reduce((n, d) => n + d.total, 0);
  return (
    <Card>
      <CardHeader title="Weekly attendance" description="People clocked in, last 5 scheduled workdays" />
      <ol className="grid grid-cols-5 gap-2 sm:gap-4">
        {days.map((d) => (
          <li key={d.date} className="flex flex-col items-center gap-2 text-center">
            <span className="text-xs font-medium tabular-nums text-ink">{d.present}<span className="text-muted">/{d.total}</span></span>
            <span aria-hidden className="flex h-36 w-full max-w-12 items-end overflow-hidden rounded-md bg-primary-tint">
              <span className="w-full rounded-t-md bg-primary" style={{ height: `${d.total ? (d.present / d.total) * 100 : 0}%` }} />
            </span>
            <span className="text-xs text-muted">{formatShortDate(d.date)}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs text-muted">{total ? `${Math.round((present / total) * 100)}% attendance across these days (${present} of ${total} scheduled days).` : "Nobody was scheduled on these days."}</p>
    </Card>
  );
}
