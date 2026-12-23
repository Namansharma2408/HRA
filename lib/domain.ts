import type {
  Attendance, AttendanceStatus, DemoState, Employee, Holiday, LeavePolicy, PayrollStatement,
} from "./types";

// ---------- Dates (company-local, Asia/Kolkata, no DST) ----------
export const TIMEZONE = "Asia/Kolkata";
const OFFSET = "+05:30";
const keyFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit",
});

export const dateKey = (d: Date) => keyFormat.format(d);
export const todayKey = () => dateKey(new Date());
export const nowIso = () => new Date().toISOString();
export const monthOf = (key: string) => key.slice(0, 7);
export const isDateKey = (s: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};
export const isMonthKey = (s: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
export const addDays = (key: string, n: number) => {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const addMonths = (month: string, n: number) => {
  const d = new Date(`${month}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
};
/** Every date key from `from` to `to`, inclusive. */
export const dateRange = (from: string, to: string) => {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
};
export const monthDates = (month: string) =>
  dateRange(`${month}-01`, addDays(`${addMonths(month, 1)}-01`, -1));
export const isWeekend = (key: string) => [0, 6].includes(new Date(`${key}T00:00:00Z`).getUTCDay());
export const isWorkday = (key: string, holidays: Holiday[]) =>
  !isWeekend(key) && !holidays.some((h) => h.date === key);
export const workdatesBetween = (from: string, to: string, holidays: Holiday[]) =>
  dateRange(from, to).filter((d) => isWorkday(d, holidays));
/** Company-local date + "HH:mm" to an ISO timestamp. */
export const toTimestamp = (date: string, time: string) =>
  new Date(`${date}T${time}:00${OFFSET}`).toISOString();

// ---------- Formatting ----------
export const formatDate = (key: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${key}T00:00:00Z`));
export const formatShortDate = (key: string) =>
  new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })
    .format(new Date(`${key}T00:00:00Z`));
export const formatMonth = (month: string) =>
  new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${month}-01T00:00:00Z`));
export const formatTime = (iso?: string) =>
  iso ? new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: TIMEZONE })
    .format(new Date(iso)) : "—";
/** "HH:mm" for <input type="time">. */
export const timeInputValue = (iso?: string) =>
  iso ? new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TIMEZONE })
    .format(new Date(iso)) : "";
export const formatDateTime = (iso: string) => `${formatDate(dateKey(new Date(iso)))}, ${formatTime(iso)}`;
export const formatDuration = (minutes: number | null) =>
  minutes === null ? "—" : `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
export const formatINR = (paise: number) => inr.format(paise / 100);
/** Parses a rupee input to integer paise; null when invalid or negative. */
export const rupeesToPaise = (value: string) => {
  const v = value.trim() || "0";
  return /^\d{1,9}(\.\d{1,2})?$/.test(v) ? Math.round(Number(v) * 100) : null;
};
export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

// ---------- Employees ----------
export const isEmployedOn = (e: Employee, date: string) =>
  e.joinedOn <= date && (!e.archivedOn || date <= e.archivedOn);
export const isEmployedInMonth = (e: Employee, month: string) =>
  e.joinedOn <= addDays(`${addMonths(month, 1)}-01`, -1) && (!e.archivedOn || e.archivedOn >= `${month}-01`);
export const createsCycle = (employees: Employee[], employeeId: string, managerId?: string) => {
  const seen = new Set<string>();
  for (let id = managerId; id && !seen.has(id); id = employees.find((e) => e.id === id)?.managerId) {
    if (id === employeeId) return true;
    seen.add(id);
  }
  return false;
};

// ---------- Attendance ----------
export const findAttendance = (s: DemoState, employeeId: string, date: string) =>
  s.attendance.find((a) => a.employeeId === employeeId && a.workDate === date);
/** Worked minutes. Open records count up to now only for today; stale open ones are unknown. */
export const workedMinutes = (a?: Attendance): number | null => {
  if (!a?.clockInAt) return null;
  if (!a.clockOutAt && a.workDate !== todayKey()) return null;
  const end = a.clockOutAt ? new Date(a.clockOutAt).getTime() : new Date().getTime();
  return Math.max(0, Math.floor((end - new Date(a.clockInAt).getTime()) / 60000));
};
export const isOnApprovedLeave = (s: DemoState, employeeId: string, date: string) =>
  s.leaves.some((l) => l.employeeId === employeeId && l.status === "Approved" && l.workdates.includes(date));
/** null = not applicable (future day, or outside the employment window). */
export const attendanceStatus = (s: DemoState, e: Employee, date: string): AttendanceStatus | null => {
  const today = todayKey();
  const record = findAttendance(s, e.id, date);
  if (record?.clockInAt) return record.clockOutAt ? "Present" : "In progress";
  if (!isEmployedOn(e, date)) return null;
  if (isOnApprovedLeave(s, e.id, date)) return "On leave";
  if (s.company.holidays.some((h) => h.date === date)) return "Holiday";
  if (isWeekend(date)) return "Weekend";
  if (date > today) return null;
  return date === today ? "Unrecorded" : "Absent";
};

// ---------- Leave ----------
export interface LeaveBalance { policy: LeavePolicy; entitlement: number; approved: number; pending: number; available: number }
export const leaveBalance = (s: DemoState, employeeId: string, policy: LeavePolicy, year: string): LeaveBalance => {
  const sum = (status: string) => s.leaves
    .filter((l) => l.employeeId === employeeId && l.leaveTypeId === policy.id && l.status === status && l.from.startsWith(year))
    .reduce((n, l) => n + l.workdays, 0);
  const approved = sum("Approved"), pending = sum("Pending");
  return { policy, entitlement: policy.annualDays, approved, pending, available: policy.annualDays - approved - pending };
};
export const leaveBalances = (s: DemoState, employeeId: string, year = todayKey().slice(0, 4)) =>
  s.policies.map((p) => leaveBalance(s, employeeId, p, year));
export interface LeaveInput { leaveTypeId: string; from: string; to: string; reason: string }
/** Returns an error message, or the working dates the request would consume. */
export const validateLeave = (s: DemoState, employeeId: string, i: LeaveInput): { error: string } | { workdates: string[] } => {
  const employee = s.employees.find((e) => e.id === employeeId);
  const policy = s.policies.find((p) => p.id === i.leaveTypeId);
  if (!employee || employee.status !== "active") return { error: "Archived employees cannot request leave." };
  if (!policy) return { error: "Choose a leave type." };
  if (!isDateKey(i.from) || !isDateKey(i.to)) return { error: "Enter valid start and end dates." };
  if (i.from > i.to) return { error: "End date must be on or after the start date." };
  if (i.from.slice(0, 4) !== i.to.slice(0, 4)) return { error: "Requests cannot span two calendar years. Submit one per year." };
  if (i.from < employee.joinedOn) return { error: "Leave cannot start before the joining date." };
  const workdates = workdatesBetween(i.from, i.to, s.company.holidays);
  if (!workdates.length) return { error: "The selected dates contain no working days." };
  const clash = s.leaves.find((l) => l.employeeId === employeeId &&
    (l.status === "Pending" || l.status === "Approved") && l.from <= i.to && i.from <= l.to);
  if (clash) return { error: `Overlaps an existing ${clash.status.toLowerCase()} request (${formatDate(clash.from)} – ${formatDate(clash.to)}).` };
  if (policy.paid) {
    const { available } = leaveBalance(s, employeeId, policy, i.from.slice(0, 4));
    if (workdates.length > available) return { error: `Only ${available} ${policy.name} day(s) available; this request needs ${workdates.length}.` };
  }
  return { workdates };
};

// ---------- Payroll (illustrative) ----------
export interface PayrollInput {
  basePaise: number; allowancePaise: number; bonusPaise: number; manualDeductionPaise: number;
  unpaidDays: number; scheduledDays: number;
}
export const computePayroll = (i: PayrollInput) => {
  const gross = i.basePaise + i.allowancePaise;
  const unpaidDeductionPaise = i.scheduledDays > 0 ? Math.round((gross * i.unpaidDays) / i.scheduledDays) : 0;
  return { grossPaise: gross, unpaidDeductionPaise, netPaise: gross + i.bonusPaise - i.manualDeductionPaise - unpaidDeductionPaise };
};
export const payrollInputs = (s: DemoState, e: Employee, month: string) => {
  const unpaid = new Set(s.policies.filter((p) => !p.paid).map((p) => p.id));
  const unpaidDays = s.leaves
    .filter((l) => l.employeeId === e.id && l.status === "Approved" && unpaid.has(l.leaveTypeId))
    .flatMap((l) => l.workdates).filter((d) => monthOf(d) === month && isEmployedOn(e, d)).length;
  const scheduledDays = monthDates(month).filter((d) => isWorkday(d, s.company.holidays)).length;
  return { basePaise: e.monthlyBasePaise, allowancePaise: e.monthlyAllowancePaise, unpaidDays, scheduledDays };
};
export const buildStatement = (
  s: DemoState, e: Employee, month: string, id: string, bonusPaise = 0, manualDeductionPaise = 0,
): PayrollStatement => {
  const inputs = { ...payrollInputs(s, e, month), bonusPaise, manualDeductionPaise };
  const { unpaidDeductionPaise, netPaise } = computePayroll(inputs);
  return { id, employeeId: e.id, month, ...inputs, unpaidDeductionPaise, netPaise, status: "Draft" };
};

// ---------- CSV ----------
const csvCell = (value: string | number) => {
  let text = String(value);
  if (typeof value === "string" && /^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
export const toCsv = (rows: (string | number)[][]) => rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
