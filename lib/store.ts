"use client";
import { useSyncExternalStore } from "react";
import {
  buildStatement, createsCycle, findAttendance, formatDate, formatMonth, isDateKey, isEmployedInMonth, isEmployedOn,
  isMonthKey, leaveBalance, monthOf, nowIso, todayKey, toTimestamp, validateLeave, type LeaveInput,
} from "./domain";
import { canDecideLeave, isHr } from "./permissions";
import { createSeed } from "./seed";
import type { DemoState, Employee, EmploymentType, Holiday, Result, Role } from "./types";

const KEY = "peopledesk-demo-v1";
let state: DemoState | null = null;
let recovery: string | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const LISTS = ["employees", "departments", "designations", "attendance", "corrections", "policies", "leaves", "payroll", "activities", "notifications"] as const;
function parse(raw: string): DemoState | null {
  try {
    const v = JSON.parse(raw) as DemoState;
    const ok = v?.schemaVersion === 1 &&
      LISTS.every((k) => Array.isArray(v[k]) && v[k].every((x) => typeof x?.id === "string")) &&
      v.leaves.every((l) => Array.isArray(l.workdates)) &&
      typeof v.company?.name === "string" && Array.isArray(v.company.holidays) &&
      v.employees.some((e) => e.id === v.currentEmployeeId && e.status === "active");
    return ok ? v : null;
  } catch { return null; }
}
function save(next: DemoState) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); }
  catch { recovery = "Changes could not be saved in this browser and will be lost on reload."; }
}
function getSnapshot(): DemoState {
  if (state) return state;
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { /* storage unavailable */ }
  const restored = raw ? parse(raw) : null;
  if (restored) return (state = restored);
  if (raw) recovery = "Saved demo data was unreadable, so fresh sample data was loaded.";
  save(createSeed());
  return state!;
}
function subscribe(l: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    const next = e.newValue ? parse(e.newValue) : null;
    if (next) { state = next; emit(); }
  };
  listeners.add(l);
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(l); window.removeEventListener("storage", onStorage); };
}
/** null during server rendering and hydration; only the app shell needs to handle that. */
export const useMaybeStore = () => useSyncExternalStore<DemoState | null>(subscribe, getSnapshot, () => null);
/** Use inside portal pages (the shell guarantees state is loaded). `me` is the selected demo identity. */
export function useStore(): { state: DemoState; me: Employee } {
  const s = useMaybeStore();
  if (!s) throw new Error("useStore must be rendered inside AppShell");
  return { state: s, me: actorOf(s) };
}
export const useRecoveryMessage = () => useSyncExternalStore(subscribe, () => recovery, () => null);
export const dismissRecovery = () => { recovery = null; emit(); };

// ---------- Mutation plumbing ----------
class DomainError extends Error {}
const fail = (message: string): never => { throw new DomainError(message); };
const need = <T,>(v: T | undefined, message: string): T => v ?? fail(message);
const uid = () => globalThis.crypto?.randomUUID?.() ?? `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
const actorOf = (s: DemoState) => s.employees.find((e) => e.id === s.currentEmployeeId)!;
const requireHr = (me: Employee) => { if (!isHr(me)) fail("Only HR or Admin can do this."); };
const swap = <T extends { id: string }>(list: T[], id: string, patch: Partial<T>) => list.map((x) => (x.id === id ? { ...x, ...patch } : x));

function mutate(fn: (s: DemoState, me: Employee) => DemoState): Result {
  try {
    const s = getSnapshot();
    save(fn(s, actorOf(s)));
    emit();
    return { ok: true };
  } catch (e) {
    if (e instanceof DomainError) return { ok: false, error: e.message };
    throw e;
  }
}
const log = (s: DemoState, actorId: string, subjectId: string, action: string, entityId: string): DemoState =>
  ({ ...s, activities: [{ id: uid(), actorId, subjectId, action, entityId, createdAt: nowIso() }, ...s.activities].slice(0, 200) });
const notify = (s: DemoState, recipients: string[], message: string, href: string): DemoState => ({
  ...s, notifications: [...[...new Set(recipients)].map((recipientId) => ({ id: uid(), recipientId, message, href, createdAt: nowIso() })), ...s.notifications].slice(0, 300),
});
const hrIds = (s: DemoState, except: string) => s.employees.filter((e) => e.status === "active" && isHr(e) && e.id !== except).map((e) => e.id);
const checkedTimes = (date: string, inTime: string, outTime: string) => {
  if (!isDateKey(date)) fail("Enter a valid date.");
  if (date > todayKey()) fail("Attendance cannot be recorded for a future date.");
  if (!/^\d{2}:\d{2}$/.test(inTime) || !/^\d{2}:\d{2}$/.test(outTime)) fail("Enter both clock-in and clock-out times.");
  if (outTime <= inTime) fail("Clock-out must be after clock-in. Overnight shifts are not supported.");
  const clockInAt = toTimestamp(date, inTime), clockOutAt = toTimestamp(date, outTime);
  if (clockOutAt > nowIso()) fail("Clock-out cannot be in the future.");
  return { clockInAt, clockOutAt };
};
const putAttendance = (s: DemoState, employeeId: string, workDate: string, times: { clockInAt: string; clockOutAt: string }): DemoState => {
  const existing = findAttendance(s, employeeId, workDate);
  return { ...s, attendance: existing ? swap(s.attendance, existing.id, times) : [...s.attendance, { id: uid(), employeeId, workDate, ...times }] };
};

export interface EmployeeInput {
  name: string; email: string; departmentId: string; designationId: string; joinedOn: string; managerId?: string;
  role: Role; employmentType: EmploymentType; monthlyBasePaise: number; monthlyAllowancePaise: number;
}
export interface TimesInput { workDate: string; inTime: string; outTime: string }

/** Every action checks permissions and validity, and returns { ok } or { ok: false, error }. */
export const actions = {
  switchIdentity: (id: string) => mutate((s) => {
    if (!s.employees.some((e) => e.id === id && e.status === "active")) fail("That identity is not active.");
    return { ...s, currentEmployeeId: id };
  }),
  resetDemo: () => mutate((_, me) => (me.role === "admin" ? createSeed() : fail("Only Admin can reset demo data."))),

  // Employees. Omit `id` to create.
  saveEmployee: (input: EmployeeInput, id?: string) => mutate((s, me) => {
    requireHr(me);
    const current = id ? need(s.employees.find((e) => e.id === id), "Employee not found.") : undefined;
    if (current?.status === "archived") fail("Archived employees cannot be edited.");
    const name = input.name.trim(), email = input.email.trim().toLowerCase();
    if (!name) fail("Name is required.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("Enter a valid work email.");
    if (s.employees.some((e) => e.id !== id && e.email.toLowerCase() === email)) fail("Another employee already uses this email.");
    if (!s.departments.some((d) => d.id === input.departmentId && !d.archived)) fail("Choose an active department.");
    if (!s.designations.some((d) => d.id === input.designationId && d.departmentId === input.departmentId)) fail("Choose a designation in that department.");
    if (!isDateKey(input.joinedOn)) fail("Enter a valid joining date.");
    for (const n of [input.monthlyBasePaise, input.monthlyAllowancePaise]) if (!Number.isSafeInteger(n) || n < 0) fail("Salary must be zero or more.");
    if (input.managerId) {
      if (input.managerId === id) fail("An employee cannot be their own manager.");
      if (!s.employees.some((e) => e.id === input.managerId && e.status === "active")) fail("Choose an active manager.");
      if (id && createsCycle(s.employees, id, input.managerId)) fail("That manager would create a reporting cycle.");
    }
    const role = current?.role ?? "employee";
    if (role !== input.role && me.role !== "admin" && (role === "admin" || input.role === "admin")) fail("Only Admin can grant or remove the Admin role.");
    if (current?.id === me.id && role !== input.role) fail("You cannot change your own role.");
    const fields = { ...input, name, email, managerId: input.managerId || undefined };
    if (current) return log({ ...s, employees: swap(s.employees, current.id, fields) }, me.id, current.id, `updated ${name}'s record`, current.id);
    const next = Math.max(0, ...s.employees.map((e) => Number(e.code.slice(4)) || 0)) + 1;
    const e: Employee = { ...fields, id: uid(), code: `EMP-${String(next).padStart(3, "0")}`, status: "active" };
    return log({ ...s, employees: [...s.employees, e] }, me.id, e.id, `added ${name}`, e.id);
  }),
  archiveEmployee: (id: string) => mutate((s, me) => {
    requireHr(me);
    const e = need(s.employees.find((x) => x.id === id && x.status === "active"), "Employee is already archived.");
    if (id === me.id) fail("You cannot archive yourself.");
    if (e.role === "admin" && me.role !== "admin") fail("Only Admin can archive an Admin.");
    if (s.employees.some((x) => x.managerId === id && x.status === "active")) fail("Reassign this person's direct reports first.");
    const cancel = <T extends { employeeId: string; status: string }>(x: T): T => (x.employeeId === id && x.status === "Pending" ? { ...x, status: "Cancelled" } : x);
    const archivedOn = e.joinedOn > todayKey() ? e.joinedOn : todayKey();
    return log({ ...s, employees: swap(s.employees, id, { status: "archived", archivedOn }), leaves: s.leaves.map(cancel), corrections: s.corrections.map(cancel) },
      me.id, id, `archived ${e.name}`, id);
  }),
  updateProfile: (input: { name: string; phone: string }) => mutate((s, me) => {
    const name = input.name.trim(), phone = input.phone.trim();
    if (!name) fail("Name is required.");
    if (phone && !/^[+\d][\d\s-]{6,17}$/.test(phone)) fail("Enter a valid phone number, or leave it blank.");
    return log({ ...s, employees: swap(s.employees, me.id, { name, phone: phone || undefined }) }, me.id, me.id, "updated their profile", me.id);
  }),

  // Attendance
  clockIn: () => mutate((s, me) => {
    const workDate = todayKey();
    if (!isEmployedOn(me, workDate)) fail("You are not employed on this date.");
    if (findAttendance(s, me.id, workDate)) fail("You have already clocked in today.");
    const id = uid();
    return log({ ...s, attendance: [...s.attendance, { id, employeeId: me.id, workDate, clockInAt: nowIso() }] }, me.id, me.id, "clocked in", id);
  }),
  clockOut: () => mutate((s, me) => {
    const a = need(findAttendance(s, me.id, todayKey()), "Clock in before clocking out.");
    if (a.clockOutAt) fail("You have already clocked out today.");
    return log({ ...s, attendance: swap(s.attendance, a.id, { clockOutAt: nowIso() }) }, me.id, me.id, "clocked out", a.id);
  }),
  saveManualAttendance: (employeeId: string, t: TimesInput) => mutate((s, me) => {
    requireHr(me);
    const e = need(s.employees.find((x) => x.id === employeeId), "Choose an employee.");
    if (e.id === me.id) fail("Another HR or Admin user must edit your attendance.");
    const times = checkedTimes(t.workDate, t.inTime, t.outTime);
    if (!isEmployedOn(e, t.workDate)) fail("The employee was not employed on this date.");
    return log(putAttendance(s, e.id, t.workDate, times), me.id, e.id, `edited ${e.name}'s attendance for ${formatDate(t.workDate)}`, e.id);
  }),
  requestCorrection: (t: TimesInput & { reason: string }) => mutate((s, me) => {
    const times = checkedTimes(t.workDate, t.inTime, t.outTime);
    if (!isEmployedOn(me, t.workDate)) fail("You were not employed on this date.");
    if (!t.reason.trim()) fail("Give a reason for the correction.");
    if (s.corrections.some((c) => c.employeeId === me.id && c.workDate === t.workDate && c.status === "Pending")) fail("A correction for this date is already pending.");
    const id = uid();
    const next: DemoState = { ...s, corrections: [{ id, employeeId: me.id, workDate: t.workDate, proposedInAt: times.clockInAt, proposedOutAt: times.clockOutAt, reason: t.reason.trim(), status: "Pending", submittedAt: nowIso() }, ...s.corrections] };
    return notify(log(next, me.id, me.id, "requested an attendance correction", id), hrIds(s, me.id), `${me.name} requested an attendance correction`, "/attendance");
  }),
  decideCorrection: (id: string, approve: boolean, reason = "") => mutate((s, me) => {
    requireHr(me);
    const c = need(s.corrections.find((x) => x.id === id), "Correction not found.");
    if (c.status !== "Pending") fail("This correction has already been decided.");
    if (c.employeeId === me.id) fail("You cannot decide your own request.");
    if (!approve && !reason.trim()) fail("Give a short reason for rejecting.");
    const status = approve ? "Approved" as const : "Rejected" as const;
    let next: DemoState = { ...s, corrections: swap(s.corrections, id, { status, decidedBy: me.id, decidedAt: nowIso(), decisionReason: reason.trim() || undefined }) };
    if (approve) next = putAttendance(next, c.employeeId, c.workDate, { clockInAt: c.proposedInAt, clockOutAt: c.proposedOutAt });
    const name = s.employees.find((e) => e.id === c.employeeId)?.name ?? "employee";
    return notify(log(next, me.id, c.employeeId, `${status.toLowerCase()} an attendance correction for ${name}`, id), [c.employeeId], `Your attendance correction was ${status.toLowerCase()}`, "/attendance");
  }),

  // Leave
  requestLeave: (input: LeaveInput) => mutate((s, me) => {
    const v = validateLeave(s, me.id, input);
    if ("error" in v) return fail(v.error);
    if (!input.reason.trim()) fail("Give a reason for the request.");
    const id = uid(), type = s.policies.find((p) => p.id === input.leaveTypeId)!.name;
    const next: DemoState = { ...s, leaves: [{ ...input, id, employeeId: me.id, reason: input.reason.trim(), workdates: v.workdates, workdays: v.workdates.length, status: "Pending", submittedAt: nowIso() }, ...s.leaves] };
    const manager = s.employees.find((e) => e.id === me.managerId && e.role === "manager" && e.status === "active");
    return notify(log(next, me.id, me.id, `requested ${type} leave`, id), [...hrIds(s, me.id), ...(manager ? [manager.id] : [])], `${me.name} requested ${type} leave`, "/leaves");
  }),
  decideLeave: (id: string, approve: boolean, reason = "") => mutate((s, me) => {
    const l = need(s.leaves.find((x) => x.id === id), "Request not found.");
    if (l.status !== "Pending") fail("This request has already been decided.");
    if (!canDecideLeave(s, me, l)) fail("You are not allowed to decide this request.");
    if (!approve && !reason.trim()) fail("Give a short reason for rejecting.");
    const policy = need(s.policies.find((p) => p.id === l.leaveTypeId), "Leave type not found.");
    if (approve && policy.paid && leaveBalance(s, l.employeeId, policy, l.from.slice(0, 4)).available < 0) fail("The employee no longer has enough balance.");
    const status = approve ? "Approved" as const : "Rejected" as const;
    const next: DemoState = { ...s, leaves: swap(s.leaves, id, { status, decidedBy: me.id, decidedAt: nowIso(), decisionReason: reason.trim() || undefined }) };
    const name = s.employees.find((e) => e.id === l.employeeId)?.name ?? "employee";
    return notify(log(next, me.id, l.employeeId, `${status.toLowerCase()} ${policy.name} leave for ${name}`, id), [l.employeeId], `Your ${policy.name} leave was ${status.toLowerCase()}`, "/leaves");
  }),
  cancelLeave: (id: string) => mutate((s, me) => {
    const l = need(s.leaves.find((x) => x.id === id && x.employeeId === me.id), "Request not found.");
    if (l.status !== "Pending") fail("Only pending requests can be cancelled.");
    return log({ ...s, leaves: swap(s.leaves, id, { status: "Cancelled" }) }, me.id, me.id, "cancelled a leave request", id);
  }),

  // Payroll. Creates missing drafts and recalculates existing ones, keeping their bonus/deductions.
  generatePayroll: (month: string) => mutate((s, me) => {
    requireHr(me);
    if (!isMonthKey(month) || month > monthOf(todayKey())) fail("Choose the current month or an earlier one.");
    const staff = s.employees.filter((e) => isEmployedInMonth(e, month));
    if (!staff.length) fail("Nobody was employed in this month.");
    const rows = staff.flatMap((e) => {
      const p = s.payroll.find((x) => x.employeeId === e.id && x.month === month);
      if (p?.status === "Approved") return [];
      const row = buildStatement(s, e, month, p?.id ?? uid(), p?.bonusPaise, p?.manualDeductionPaise);
      if (row.scheduledDays === 0) fail("This month has no scheduled working days.");
      if (row.netPaise < 0) fail(`${e.name}'s net estimate would be negative. Lower the deductions first.`);
      return [row];
    });
    if (!rows.length) fail("Every statement for this month is already approved.");
    const ids = new Set(rows.map((r) => r.id));
    return log({ ...s, payroll: [...s.payroll.filter((p) => !ids.has(p.id)), ...rows] }, me.id, me.id, `prepared payroll estimates for ${formatMonth(month)}`, month);
  }),
  updatePayrollDraft: (id: string, bonusPaise: number, manualDeductionPaise: number) => mutate((s, me) => {
    requireHr(me);
    const p = need(s.payroll.find((x) => x.id === id), "Statement not found.");
    if (p.status === "Approved") fail("Approved statements cannot be changed.");
    for (const n of [bonusPaise, manualDeductionPaise]) if (!Number.isSafeInteger(n) || n < 0) fail("Amounts must be zero or more.");
    const e = need(s.employees.find((x) => x.id === p.employeeId), "Employee not found.");
    const row = buildStatement(s, e, p.month, id, bonusPaise, manualDeductionPaise);
    if (row.netPaise < 0) fail("Deductions cannot exceed total earnings.");
    return { ...s, payroll: swap(s.payroll, id, row) };
  }),
  approvePayroll: (id: string) => mutate((s, me) => {
    requireHr(me);
    const p = need(s.payroll.find((x) => x.id === id), "Statement not found.");
    if (p.status === "Approved") fail("This statement is already approved.");
    const e = need(s.employees.find((x) => x.id === p.employeeId), "Employee not found.");
    const fresh = buildStatement(s, e, p.month, id, p.bonusPaise, p.manualDeductionPaise);
    if (fresh.netPaise !== p.netPaise || fresh.basePaise !== p.basePaise || fresh.unpaidDays !== p.unpaidDays || fresh.scheduledDays !== p.scheduledDays) fail("Salary, leave or holidays changed since this draft. Regenerate it and review again.");
    if (p.netPaise < 0) fail("Net estimate cannot be negative.");
    const next: DemoState = { ...s, payroll: swap(s.payroll, id, { status: "Approved", approvedAt: nowIso(), approvedBy: me.id }) };
    return notify(log(next, me.id, e.id, `approved ${e.name}'s ${formatMonth(p.month)} statement`, id), [e.id], `Your ${formatMonth(p.month)} demo statement is ready`, "/payroll");
  }),

  // Organization. Omit `id` to create.
  saveDepartment: (rawName: string, id?: string) => mutate((s, me) => {
    requireHr(me);
    const name = rawName.trim();
    if (!name) fail("Department name is required.");
    if (s.departments.some((d) => d.id !== id && !d.archived && d.name.toLowerCase() === name.toLowerCase())) fail("A department with this name already exists.");
    return { ...s, departments: id ? swap(s.departments, id, { name }) : [...s.departments, { id: uid(), name, archived: false }] };
  }),
  archiveDepartment: (id: string) => mutate((s, me) => {
    requireHr(me);
    const n = s.employees.filter((e) => e.departmentId === id && e.status === "active").length;
    if (n) fail(`${n} active employee(s) are in this department. Move them first.`);
    return { ...s, departments: swap(s.departments, id, { archived: true }) };
  }),
  saveDesignation: (rawName: string, departmentId: string, id?: string) => mutate((s, me) => {
    requireHr(me);
    const name = rawName.trim();
    if (!name) fail("Designation name is required.");
    if (!s.departments.some((d) => d.id === departmentId && !d.archived)) fail("Choose an active department.");
    if (s.designations.some((d) => d.id !== id && d.departmentId === departmentId && d.name.toLowerCase() === name.toLowerCase())) fail("This designation already exists in the department.");
    return { ...s, designations: id ? swap(s.designations, id, { name }) : [...s.designations, { id: uid(), name, departmentId }] };
  }),

  // Settings
  saveCompany: (input: { name: string; holidays: Holiday[] }) => mutate((s, me) => {
    requireHr(me);
    if (!input.name.trim()) fail("Company name is required.");
    if (input.holidays.some((h) => !isDateKey(h.date) || !h.name.trim())) fail("Each holiday needs a valid date and a name.");
    if (new Set(input.holidays.map((h) => h.date)).size !== input.holidays.length) fail("Two holidays share the same date.");
    return { ...s, company: { ...s.company, name: input.name.trim(), holidays: input.holidays.map((h) => ({ date: h.date, name: h.name.trim() })).sort((a, b) => a.date.localeCompare(b.date)) } };
  }),
  savePolicies: (annualDays: Record<string, number>) => mutate((s, me) => {
    requireHr(me);
    const policies = s.policies.map((p) => (p.paid && p.id in annualDays ? { ...p, annualDays: annualDays[p.id]! } : p));
    const years = [...new Set(s.leaves.map((l) => l.from.slice(0, 4)))].filter((y) => y >= todayKey().slice(0, 4));
    for (const p of policies) {
      if (!Number.isInteger(p.annualDays) || p.annualDays < 0 || p.annualDays > 366) fail(`${p.name} days must be a whole number from 0 to 366.`);
      if (p.paid) for (const e of s.employees) for (const y of years) {
        const b = leaveBalance(s, e.id, p, y);
        if (b.available < 0) fail(`${e.name} has already used or reserved ${b.approved + b.pending} ${p.name} days.`);
      }
    }
    return { ...s, policies };
  }),

  markRead: (id?: string) => mutate((s, me) => ({
    ...s, notifications: s.notifications.map((n) => (n.recipientId === me.id && !n.readAt && (!id || n.id === id) ? { ...n, readAt: nowIso() } : n)),
  })),
};
