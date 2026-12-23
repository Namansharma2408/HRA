"use client";
import { useState } from "react";
import { FilePenLine, Pencil, Plus } from "lucide-react";
import { CorrectionDialog, ManualAttendanceDialog } from "@/components/hr/attendance-dialogs";
import { ClockCard } from "@/components/hr/clock-card";
import { CorrectionRequests } from "@/components/hr/correction-requests";
import { ViewToggle } from "@/components/hr/view-toggle";
import { Button, Card, DataTable, EmptyState, Field, Input, PageHeader, Select, StatusBadge, type Column } from "@/components/ui/kit";
import {
  attendanceStatus, findAttendance, formatDuration, formatShortDate, formatTime, isDateKey, isMonthKey, monthDates, monthOf, todayKey, workedMinutes,
} from "@/lib/domain";
import { isHr, visibleEmployees } from "@/lib/permissions";
import { useStore } from "@/lib/store";
import type { Attendance, AttendanceStatus, Employee } from "@/lib/types";

interface Row { id: string; employee: Employee; date: string; record?: Attendance; status: AttendanceStatus }
type DialogState = { kind: "add" } | { kind: "correction" } | { kind: "edit"; employeeId: string; date: string };
const STATUSES: AttendanceStatus[] = ["Present", "In progress", "Absent", "Unrecorded", "On leave", "Holiday", "Weekend"];

export default function AttendancePage() {
  const { state, me } = useStore();
  const today = todayKey();
  const [view, setView] = useState<"day" | "month">("day");
  const [date, setDate] = useState(today);
  const [month, setMonth] = useState(monthOf(today));
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const hr = isHr(me);
  const everyone = visibleEmployees(state, me);

  const q = query.trim().toLowerCase();
  const people = everyone.filter((e) => !q || e.name.toLowerCase().includes(q) || e.code.toLowerCase().includes(q));
  const dates = (view === "day" ? [date] : monthDates(month).reverse()).filter((d) => d <= today);
  const rows = dates.flatMap((d) => people.flatMap((employee): Row[] => {
    const s = attendanceStatus(state, employee, d);
    if (!s || (status && s !== status)) return [];
    return [{ id: `${employee.id}-${d}`, employee, date: d, record: findAttendance(state, employee.id, d), status: s }];
  }));

  const columns: Column<Row>[] = [
    { header: "Employee", cell: (r) => <><span className="block font-medium">{r.employee.name}</span><span className="text-xs text-muted">{r.employee.code}</span></> },
    { header: "Date", cell: (r) => formatShortDate(r.date) },
    { header: "In", cell: (r) => formatTime(r.record?.clockInAt) },
    { header: "Out", cell: (r) => formatTime(r.record?.clockOutAt) },
    { header: "Duration", cell: (r) => formatDuration(workedMinutes(r.record)) },
    { header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
    ...(hr ? [{
      header: "Actions", align: "right" as const, cell: (r: Row) => r.employee.id === me.id ? "—" : (
        <Button size="sm" variant="secondary" aria-label={`Edit ${r.employee.name}, ${formatShortDate(r.date)}`}
          onClick={() => setDialog({ kind: "edit", employeeId: r.employee.id, date: r.date })}><Pencil aria-hidden className="size-3.5" />Edit</Button>
      ),
    }] : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Attendance" description={hr ? "Daily records for all employees." : me.role === "manager" ? "Your records and your direct reports'." : "Your daily records."}
        actions={<>
          <Button variant="secondary" onClick={() => setDialog({ kind: "correction" })}><FilePenLine aria-hidden className="size-4" />Request correction</Button>
          {hr && <Button onClick={() => setDialog({ kind: "add" })}><Plus aria-hidden className="size-4" />Add manual record</Button>}
        </>} />
      <ClockCard />

      <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-end gap-3 border-b border-line p-4">
          <ViewToggle label="Attendance view" value={view} onChange={setView} options={[{ value: "day", label: "Day" }, { value: "month", label: "Month" }]} />
          {view === "day"
            ? <Field label="Date" className="w-full sm:w-44"><Input type="date" max={today} value={date} onChange={(e) => { if (isDateKey(e.target.value)) setDate(e.target.value); }} /></Field>
            : <Field label="Month" className="w-full sm:w-44"><Input type="month" max={monthOf(today)} value={month} onChange={(e) => { if (isMonthKey(e.target.value)) setMonth(e.target.value); }} /></Field>}
          {everyone.length > 1 && <Field label="Employee" className="w-full sm:w-56"><Input type="search" placeholder="Name or code" value={query} onChange={(e) => setQuery(e.target.value)} /></Field>}
          <Field label="Status" className="w-full sm:w-40">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {STATUSES.map((s) => <option key={s}>{s}</option>)}
            </Select>
          </Field>
        </div>
        <DataTable key={`${view}|${date}|${month}|${q}|${status}`} caption="Attendance records" columns={columns} rows={rows}
          empty={<EmptyState title="No attendance records" description="Try another date or clear the filters." />} />
      </Card>

      <CorrectionRequests />

      {dialog?.kind === "correction" && <CorrectionDialog onClose={() => setDialog(null)} />}
      {dialog?.kind === "add" && <ManualAttendanceDialog date={view === "day" ? date : today} onClose={() => setDialog(null)} />}
      {dialog?.kind === "edit" && <ManualAttendanceDialog employeeId={dialog.employeeId} date={dialog.date} onClose={() => setDialog(null)} />}
    </div>
  );
}
