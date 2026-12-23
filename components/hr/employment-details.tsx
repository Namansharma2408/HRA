"use client";
import { Dialog, StatusBadge } from "@/components/ui/kit";
import { LeaveHistory, RecentAttendance } from "@/components/hr/employee-history";
import { formatDate, formatINR } from "@/lib/domain";
import { isHr, ROLE_LABEL } from "@/lib/permissions";
import { useStore } from "@/lib/store";
import type { Employee } from "@/lib/types";

/** Read-only employment facts. Salary appears only when `showSalary` is set. */
export function EmploymentDetails({ employee: e, showSalary }: { employee: Employee; showSalary?: boolean }) {
  const { state } = useStore();
  const facts: [string, string][] = [
    ["Employee ID", e.code],
    ["Email", e.email],
    ["Phone", e.phone ?? "—"],
    ["Department", state.departments.find((d) => d.id === e.departmentId)?.name ?? "—"],
    ["Designation", state.designations.find((d) => d.id === e.designationId)?.name ?? "—"],
    ["Manager", state.employees.find((m) => m.id === e.managerId)?.name ?? "—"],
    ["Role", ROLE_LABEL[e.role]],
    ["Employment type", e.employmentType],
    ["Joined", formatDate(e.joinedOn)],
  ];
  if (e.archivedOn) facts.push(["Archived", formatDate(e.archivedOn)]);
  if (showSalary) facts.push(["Monthly base", formatINR(e.monthlyBasePaise)], ["Monthly allowance", formatINR(e.monthlyAllowancePaise)]);
  return (
    <dl className="grid gap-x-6 gap-y-4 min-[360px]:grid-cols-2">
      {facts.map(([label, value]) => (
        <div key={label} className="min-w-0"><dt className="text-xs text-muted">{label}</dt><dd className="mt-0.5 text-sm font-medium break-words text-ink">{value}</dd></div>
      ))}
    </dl>
  );
}

export function EmployeeDetailsDialog({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const { me } = useStore();
  return (
    <Dialog wide title={employee.name} description={employee.code} onClose={onClose}>
      <div className="space-y-6">
        <StatusBadge status={employee.status} />
        <EmploymentDetails employee={employee} showSalary={isHr(me)} />
        <div className="grid gap-6 sm:grid-cols-2">
          <section><h3 className="text-sm font-semibold text-ink">Recent attendance</h3><RecentAttendance employee={employee} /></section>
          <section><h3 className="text-sm font-semibold text-ink">Leave history</h3><LeaveHistory employee={employee} /></section>
        </div>
      </div>
    </Dialog>
  );
}
