import { findAttendance, isEmployedInMonth, isEmployedOn, isOnApprovedLeave, isWorkday, monthDates, monthOf, toCsv } from "./domain";
import { isHr, visibleEmployees, visiblePayroll } from "./permissions";
import type { DemoState, Employee, LeavePolicy, PayrollStatement } from "./types";

export interface ReportRow {
  id: string; employee: Employee; department: string;
  /** Scheduled workdays through today while employed, minus approved leave. */
  expectedDays: number;
  /** Expected days that have a clock-in. */
  recordedDays: number;
  /** Clock-ins on weekends, holidays or approved leave; kept out of the rate. */
  extraDays: number;
  /** Approved leave days in the month, by leave policy id. */
  leaveDays: Record<string, number>;
  leaveTotal: number;
}
export interface PayrollTotals { statements: number; drafts: number; grossPaise: number; bonusPaise: number; deductionPaise: number; netPaise: number }
export interface Report {
  month: string; policies: LeavePolicy[]; rows: ReportRow[];
  headcount: { id: string; name: string; count: number }[];
  expectedDays: number; recordedDays: number; leaveTotal: number;
  leaveByType: { id: string; name: string; days: number }[];
  payroll: PayrollTotals;
}

const sumBy = <T,>(list: T[], f: (x: T) => number) => list.reduce((n, x) => n + f(x), 0);
/** Whole percent, or null when nothing was expected. */
export const attendanceRate = (recorded: number, expected: number) => (expected > 0 ? Math.round((recorded / expected) * 100) : null);

export const reportDepartments = (s: DemoState, viewer: Employee) => {
  const ids = new Set(visibleEmployees(s, viewer).map((e) => e.departmentId));
  return s.departments.filter((d) => ids.has(d.id));
};

const employeeRow = (s: DemoState, e: Employee, month: string, today: string): ReportRow => {
  const dates = monthDates(month);
  const expected = new Set(dates.filter((d) =>
    d <= today && isWorkday(d, s.company.holidays) && isEmployedOn(e, d) && !isOnApprovedLeave(s, e.id, d)));
  const recorded = dates.filter((d) => findAttendance(s, e.id, d)?.clockInAt);
  const recordedDays = recorded.filter((d) => expected.has(d)).length;
  const leaveDays: Record<string, number> = {};
  for (const l of s.leaves) {
    if (l.employeeId !== e.id || l.status !== "Approved") continue;
    const days = l.workdates.filter((d) => monthOf(d) === month && isEmployedOn(e, d)).length;
    leaveDays[l.leaveTypeId] = (leaveDays[l.leaveTypeId] ?? 0) + days;
  }
  return {
    id: e.id, employee: e, department: s.departments.find((d) => d.id === e.departmentId)?.name ?? "—",
    expectedDays: expected.size, recordedDays, extraDays: recorded.length - recordedDays,
    leaveDays, leaveTotal: sumBy(Object.values(leaveDays), (n) => n),
  };
};

const payrollTotals = (list: PayrollStatement[]): PayrollTotals => ({
  statements: list.length, drafts: list.filter((p) => p.status === "Draft").length,
  grossPaise: sumBy(list, (p) => p.basePaise + p.allowancePaise), bonusPaise: sumBy(list, (p) => p.bonusPaise),
  deductionPaise: sumBy(list, (p) => p.manualDeductionPaise + p.unpaidDeductionPaise), netPaise: sumBy(list, (p) => p.netPaise),
});

/** `departmentId` "" means every department. Non-HR payroll is always the viewer's own approved statement. */
export const buildReport = (s: DemoState, viewer: Employee, month: string, departmentId: string, today: string): Report => {
  const rows = visibleEmployees(s, viewer)
    .filter((e) => isEmployedInMonth(e, month) && (!departmentId || e.departmentId === departmentId))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((e) => employeeRow(s, e, month, today));
  const ids = new Set(rows.map((r) => r.id));
  return {
    month, rows, policies: s.policies,
    headcount: s.departments
      .map((d) => ({ id: d.id, name: d.name, count: rows.filter((r) => r.employee.departmentId === d.id).length }))
      .filter((d) => d.count > 0),
    expectedDays: sumBy(rows, (r) => r.expectedDays), recordedDays: sumBy(rows, (r) => r.recordedDays),
    leaveTotal: sumBy(rows, (r) => r.leaveTotal),
    leaveByType: s.policies.map((p) => ({ id: p.id, name: p.name, days: sumBy(rows, (r) => r.leaveDays[p.id] ?? 0) })),
    payroll: payrollTotals(visiblePayroll(s, viewer).filter((p) => p.month === month && (!isHr(viewer) || ids.has(p.employeeId)))),
  };
};

export const reportCsv = (r: Report) => toCsv([
  ["Month", "Employee code", "Name", "Department", "Expected days", "Recorded days", "Attendance %", "Extra days",
    ...r.policies.map((p) => `${p.name} leave days`), "Total leave days"],
  ...r.rows.map((x) => [
    r.month, x.employee.code, x.employee.name, x.department, x.expectedDays, x.recordedDays,
    attendanceRate(x.recordedDays, x.expectedDays) ?? "", x.extraDays,
    ...r.policies.map((p) => x.leaveDays[p.id] ?? 0), x.leaveTotal,
  ]),
]);
