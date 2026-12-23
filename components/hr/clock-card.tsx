"use client";
import { useEffect, useReducer } from "react";
import { LogIn, LogOut } from "lucide-react";
import { Button, Card, CardHeader, StatusBadge, toastResult } from "@/components/ui/kit";
import { attendanceStatus, findAttendance, formatDuration, formatShortDate, formatTime, isEmployedOn, todayKey, workedMinutes } from "@/lib/domain";
import { actions, useStore } from "@/lib/store";

/** The signed-in identity's attendance for today, with clock in/out. */
export function ClockCard() {
  const { state, me } = useStore();
  const [, tick] = useReducer((n: number) => n + 1, 0);
  // Keeps the running duration current while the page stays open.
  useEffect(() => { const t = setInterval(tick, 30_000); return () => clearInterval(t); }, []);
  const today = todayKey();
  const record = findAttendance(state, me.id, today);
  const canIn = !record && isEmployedOn(me, today);
  const canOut = !!record?.clockInAt && !record.clockOutAt;
  const facts = [
    ["Clock in", formatTime(record?.clockInAt)],
    ["Clock out", formatTime(record?.clockOutAt)],
    ["Hours today", formatDuration(workedMinutes(record))],
  ];
  return (
    <Card>
      <CardHeader title="My attendance today" description={formatShortDate(today)}
        action={<StatusBadge status={attendanceStatus(state, me, today) ?? "Not applicable"} />} />
      <dl className="grid grid-cols-3 gap-3">
        {facts.map(([label, value]) => (
          <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 text-sm font-semibold tabular-nums text-ink sm:text-base">{value}</dd></div>
        ))}
      </dl>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button disabled={!canIn} onClick={() => toastResult(actions.clockIn(), "Clocked in")}><LogIn aria-hidden className="size-4" />Clock in</Button>
        <Button variant="secondary" disabled={!canOut} onClick={() => toastResult(actions.clockOut(), "Clocked out")}><LogOut aria-hidden className="size-4" />Clock out</Button>
      </div>
    </Card>
  );
}
