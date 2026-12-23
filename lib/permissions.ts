import type { DemoState, Employee, LeaveRequest, Role } from "./types";

/** Demo-only product rules. Browser checks are not a security boundary. */
export const isHr = (e: Employee) => e.role === "admin" || e.role === "hr";
export const isDirectReport = (manager: Employee, e: Employee) =>
  manager.role === "manager" && e.managerId === manager.id;
export const canViewEmployee = (viewer: Employee, e: Employee) =>
  isHr(viewer) || viewer.id === e.id || isDirectReport(viewer, e);
/** Everyone whose attendance, leave and report data the viewer may see (including archived staff). */
export const visibleEmployees = (s: DemoState, viewer: Employee) =>
  s.employees.filter((e) => canViewEmployee(viewer, e));
/** Directory scope: managers see direct reports only. */
export const directoryEmployees = (s: DemoState, viewer: Employee) =>
  viewer.role === "manager" ? s.employees.filter((e) => isDirectReport(viewer, e)) : visibleEmployees(s, viewer);
export const visibleLeaves = (s: DemoState, viewer: Employee) => {
  const ids = new Set(visibleEmployees(s, viewer).map((e) => e.id));
  return s.leaves.filter((l) => ids.has(l.employeeId));
};
export const canDecideLeave = (s: DemoState, viewer: Employee, l: LeaveRequest) => {
  const e = s.employees.find((x) => x.id === l.employeeId);
  return !!e && l.status === "Pending" && e.id !== viewer.id && (isHr(viewer) || isDirectReport(viewer, e));
};
export const visiblePayroll = (s: DemoState, viewer: Employee) =>
  isHr(viewer) ? s.payroll : s.payroll.filter((p) => p.employeeId === viewer.id && p.status === "Approved");

const RESTRICTED: Record<string, Role[]> = { "/organization": ["admin", "hr", "manager"], "/employees": ["admin", "hr", "manager"] };
export const canAccessRoute = (role: Role, path: string) => RESTRICTED[path]?.includes(role) ?? true;
export const ROLE_LABEL: Record<Role, string> = { admin: "Admin", hr: "HR", manager: "Manager", employee: "Employee" };
