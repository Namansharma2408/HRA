"use client";
import { useState } from "react";
import { CalendarCheck, CalendarDays, Download, Users, Wallet } from "lucide-react";
import { MonthSelect } from "@/components/hr/month-select";
import { Button, Card, CardHeader, DataTable, EmptyState, PageHeader, Select, StatCard, toast, type Column } from "@/components/ui/kit";
import { formatINR, formatMonth, monthOf, todayKey } from "@/lib/domain";
import { isHr } from "@/lib/permissions";
import { attendanceRate, buildReport, reportCsv, reportDepartments, type ReportRow } from "@/lib/reports";
import { useStore } from "@/lib/store";

const percent = (recorded: number, expected: number) => {
  const rate = attendanceRate(recorded, expected);
  return rate === null ? "—" : `${rate}%`;
};
function download(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/** Labelled bars, scaled to the largest value. */
const Bars = ({ items }: { items: { id: string; name: string; value: number }[] }) => {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.id}>
          <div className="flex justify-between gap-3 text-sm"><span>{i.name}</span><span className="font-medium tabular-nums">{i.value}</span></div>
          <div aria-hidden className="mt-1.5 h-1.5 rounded-full bg-canvas"><div className="h-full rounded-full bg-primary" style={{ width: `${(i.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
};

export default function ReportsPage() {
  const { state, me } = useStore();
  const [month, setMonth] = useState(() => monthOf(todayKey()));
  const [picked, setPicked] = useState("");
  const hr = isHr(me);
  const departments = reportDepartments(state, me);
  // A department chosen under another identity may not be visible to this one.
  const departmentId = departments.some((d) => d.id === picked) ? picked : "";
  const report = buildReport(state, me, month, departmentId, todayKey());
  const { payroll } = report;
  const scope = hr ? "All employees" : me.role === "manager" ? "You and your direct reports" : "Your own records";

  const columns: Column<ReportRow>[] = [
    { header: "Employee", cell: (r) => <><p className="font-medium">{r.employee.name}</p><p className="text-xs text-muted">{r.employee.code}</p></> },
    { header: "Department", cell: (r) => r.department },
    { header: "Expected days", align: "right", cell: (r) => r.expectedDays },
    { header: "Recorded days", align: "right", cell: (r) => r.recordedDays },
    { header: "Attendance", align: "right", cell: (r) => percent(r.recordedDays, r.expectedDays) },
    { header: "Extra days", align: "right", cell: (r) => r.extraDays },
    { header: "Leave days", align: "right", cell: (r) => r.leaveTotal },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Reports" description={`${scope}, ${formatMonth(month)}`} actions={<>
        <MonthSelect value={month} onChange={setMonth} />
        <Select aria-label="Department" className="w-auto" value={departmentId} onChange={(e) => setPicked(e.target.value)}>
          <option value="">All departments</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </Select>
        <Button disabled={!report.rows.length} onClick={() => { download(`peopledesk-report-${month}.csv`, reportCsv(report)); toast("CSV exported"); }}><Download aria-hidden className="size-4" />Export CSV</Button>
      </>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Headcount" value={report.rows.length} hint="Employed at any point in the month" icon={Users} />
        <StatCard label="Attendance" value={percent(report.recordedDays, report.expectedDays)} hint={`${report.recordedDays} of ${report.expectedDays} expected days recorded`} icon={CalendarCheck} />
        <StatCard label="Approved leave" value={report.leaveTotal} hint="Working days in the month" icon={CalendarDays} />
        <StatCard label={hr ? "Net payroll estimate" : "Your approved net pay"} value={payroll.statements ? formatINR(payroll.netPaise) : "—"}
          hint={hr ? `${payroll.statements} statements, ${payroll.drafts} still draft` : payroll.statements ? "Your own statement only" : "No approved statement"} icon={Wallet} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title="Headcount by department" />
          {report.headcount.length ? <Bars items={report.headcount.map((d) => ({ ...d, value: d.count }))} /> : <p className="text-sm text-muted">Nobody matches these filters.</p>}
        </Card>
        <Card>
          <CardHeader title="Approved leave by type" description="Working days taken or booked in the month" />
          <Bars items={report.leaveByType.map((l) => ({ ...l, value: l.days }))} />
        </Card>
        <Card>
          <CardHeader title={hr ? "Payroll estimates" : "Your approved payroll"} description={hr ? "Drafts and approved statements for the filtered employees" : "Only your own approved statement, whatever the department filter"} />
          {payroll.statements ? (
            <dl className="divide-y divide-line text-sm">
              {([["Gross", payroll.grossPaise], ["Bonus", payroll.bonusPaise], ["Deductions and unpaid leave", payroll.deductionPaise], ["Net estimate", payroll.netPaise]] as const).map(([label, paise]) => (
                <div key={label} className="flex justify-between gap-3 py-2"><dt className="text-muted">{label}</dt><dd className="font-medium tabular-nums">{formatINR(paise)}</dd></div>
              ))}
            </dl>
          ) : <p className="text-sm text-muted">No statements for this month.</p>}
        </Card>
      </div>
      <Card className="overflow-hidden p-0">
        <div className="px-5 pt-5">
          <CardHeader title="Summary by employee" description="Expected days are Mon–Fri through today, while employed, minus holidays and approved leave. Today counts even before clock-in. Extra days are clock-ins on any other day and do not affect the percentage." />
        </div>
        <DataTable key={`${month}-${departmentId}-${me.id}`} caption="Attendance and leave by employee" columns={columns} rows={report.rows}
          empty={<EmptyState title="No matching employees" description="Try another month or department." />} />
      </Card>
    </div>
  );
}
