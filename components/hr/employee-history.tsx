"use client";
import { Avatar, StatusBadge } from "@/components/ui/kit";
import { attendanceStatus, formatDate, formatDateTime, formatDuration, formatShortDate, formatTime, workedMinutes } from "@/lib/domain";
import { useStore } from "@/lib/store";
import type { Activity, Employee } from "@/lib/types";

const None = ({ children }: { children: string }) => <p className="py-3 text-sm text-muted">{children}</p>;

/** The caller is responsible for passing an employee the viewer may see. */
export function RecentAttendance({ employee, limit = 5 }: { employee: Employee; limit?: number }) {
  const { state } = useStore();
  const rows = state.attendance.filter((a) => a.employeeId === employee.id)
    .sort((a, b) => b.workDate.localeCompare(a.workDate)).slice(0, limit);
  if (!rows.length) return <None>No attendance recorded yet.</None>;
  return (
    <ul className="divide-y divide-line">
      {rows.map((a) => (
        <li key={a.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5 text-sm">
          <div>
            <p className="font-medium text-ink">{formatShortDate(a.workDate)}</p>
            <p className="text-xs text-muted">{formatTime(a.clockInAt)} – {formatTime(a.clockOutAt)} · {formatDuration(workedMinutes(a))}</p>
          </div>
          <StatusBadge status={attendanceStatus(state, employee, a.workDate) ?? "Not applicable"} />
        </li>
      ))}
    </ul>
  );
}

export function LeaveHistory({ employee, limit = 5 }: { employee: Employee; limit?: number }) {
  const { state } = useStore();
  const rows = state.leaves.filter((l) => l.employeeId === employee.id)
    .sort((a, b) => b.from.localeCompare(a.from)).slice(0, limit);
  if (!rows.length) return <None>No leave requests yet.</None>;
  return (
    <ul className="divide-y divide-line">
      {rows.map((l) => (
        <li key={l.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5 text-sm">
          <div>
            <p className="font-medium text-ink">{state.policies.find((p) => p.id === l.leaveTypeId)?.name ?? "Leave"} · {l.workdays} day{l.workdays === 1 ? "" : "s"}</p>
            <p className="text-xs text-muted">{formatDate(l.from)}{l.to !== l.from && ` – ${formatDate(l.to)}`}</p>
          </div>
          <StatusBadge status={l.status} />
        </li>
      ))}
    </ul>
  );
}

export function ActivityList({ items }: { items: Activity[] }) {
  const { state } = useStore();
  if (!items.length) return <None>No recent activity.</None>;
  return (
    <ul className="divide-y divide-line">
      {items.map((a) => {
        const name = state.employees.find((e) => e.id === a.actorId)?.name ?? "Someone";
        return (
          <li key={a.id} className="flex items-start gap-3 py-2.5 text-sm">
            <Avatar name={name} />
            <div className="min-w-0">
              <p className="text-ink"><span className="font-medium">{name}</span> {a.action}</p>
              <p className="text-xs text-muted">{formatDateTime(a.createdAt)}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
