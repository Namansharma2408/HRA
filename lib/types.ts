export type Role = "admin" | "hr" | "manager" | "employee";
export type EmploymentType = "Full-time" | "Part-time" | "Contract" | "Intern";
export type EmployeeStatus = "active" | "archived";
export type RequestStatus = "Pending" | "Approved" | "Rejected" | "Cancelled";
export type PayrollStatus = "Draft" | "Approved";
export type AttendanceStatus =
  | "Present" | "In progress" | "Absent" | "Unrecorded" | "On leave" | "Holiday" | "Weekend";

/** Dates are YYYY-MM-DD, timestamps are ISO strings, money is integer paise. */
export interface Employee {
  id: string; code: string; name: string; email: string; phone?: string;
  departmentId: string; designationId: string; managerId?: string;
  role: Role; employmentType: EmploymentType;
  joinedOn: string; archivedOn?: string; status: EmployeeStatus;
  monthlyBasePaise: number; monthlyAllowancePaise: number;
}
export interface Department { id: string; name: string; archived: boolean }
export interface Designation { id: string; name: string; departmentId: string }
export interface Attendance {
  id: string; employeeId: string; workDate: string; clockInAt?: string; clockOutAt?: string;
}
export interface Correction {
  id: string; employeeId: string; workDate: string; proposedInAt: string; proposedOutAt: string;
  reason: string; status: RequestStatus; submittedAt: string;
  decidedBy?: string; decidedAt?: string; decisionReason?: string;
}
export interface LeavePolicy { id: string; name: string; paid: boolean; annualDays: number }
export interface LeaveRequest {
  id: string; employeeId: string; leaveTypeId: string; from: string; to: string;
  /** Snapshot at submission, so later holiday edits never rewrite history. */
  workdates: string[]; workdays: number;
  reason: string; status: RequestStatus; submittedAt: string;
  decidedBy?: string; decidedAt?: string; decisionReason?: string;
}
export interface PayrollStatement {
  id: string; employeeId: string; month: string;
  basePaise: number; allowancePaise: number; bonusPaise: number;
  manualDeductionPaise: number; unpaidDeductionPaise: number;
  unpaidDays: number; scheduledDays: number;
  netPaise: number; status: PayrollStatus; approvedAt?: string; approvedBy?: string;
}
export interface Holiday { date: string; name: string }
export interface CompanySettings { name: string; timezone: string; holidays: Holiday[] }
/** `action` is a readable phrase following the actor's name, e.g. "clocked in". */
export interface Activity {
  id: string; actorId: string; subjectId: string; action: string; entityId: string; createdAt: string;
}
export interface Notification {
  id: string; recipientId: string; message: string; href: string; createdAt: string; readAt?: string;
}
export interface DemoState {
  schemaVersion: 1; currentEmployeeId: string;
  employees: Employee[]; departments: Department[]; designations: Designation[];
  attendance: Attendance[]; corrections: Correction[]; policies: LeavePolicy[];
  leaves: LeaveRequest[]; payroll: PayrollStatement[]; company: CompanySettings;
  activities: Activity[]; notifications: Notification[];
}
export type Result = { ok: true } | { ok: false; error: string };
