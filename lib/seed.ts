import { addDays, addMonths, buildStatement, isWorkday, monthDates, monthOf, todayKey, toTimestamp, workdatesBetween } from "./domain";
import type { DemoState, Employee, EmploymentType, LeaveRequest, Role } from "./types";

type Row = [name: string, dept: string, desig: string, manager: number | null, role: Role, type: EmploymentType, joined: string, base: number, allowance: number];
// All people below are fictional.
const PEOPLE: Row[] = [
  ["Aarav Mehta", "ops", "ops-head", null, "admin", "Full-time", "2021-04-05", 120000, 40000],
  ["Priya Nair", "hr", "hr-lead", 1, "hr", "Full-time", "2021-08-16", 80000, 25000],
  ["Rohan Kapoor", "eng", "eng-mgr", 1, "manager", "Full-time", "2022-01-10", 110000, 35000],
  ["Ananya Iyer", "eng", "eng-sr", 3, "employee", "Full-time", "2022-06-20", 75000, 22000],
  ["Kabir Singh", "eng", "eng-dev", 3, "employee", "Full-time", "2023-02-13", 55000, 15000],
  ["Meera Joshi", "eng", "eng-dev", 3, "employee", "Full-time", "2023-07-03", 52000, 14000],
  ["Dev Malhotra", "eng", "eng-qa", 3, "employee", "Contract", "2024-03-18", 45000, 10000],
  ["Ishita Rao", "eng", "eng-intern", 3, "employee", "Intern", "2025-06-02", 20000, 0],
  ["Neha Kulkarni", "fin", "fin-mgr", 1, "manager", "Full-time", "2021-11-22", 90000, 30000],
  ["Arjun Desai", "fin", "fin-acc", 9, "employee", "Full-time", "2023-05-08", 45000, 15000],
  ["Sana Qureshi", "fin", "fin-acc", 9, "employee", "Part-time", "2024-01-15", 28000, 6000],
  ["Vikram Bose", "ops", "ops-exec", 1, "employee", "Full-time", "2022-09-12", 42000, 12000],
  ["Tara Menon", "ops", "ops-exec", 1, "employee", "Full-time", "2024-08-05", 38000, 10000],
  ["Farah Ali", "hr", "hr-exec", 2, "employee", "Full-time", "2024-10-21", 40000, 11000],
];
const eid = (n: number) => `emp-${n}`;

export function createSeed(): DemoState {
  const today = todayKey();
  const year = Number(today.slice(0, 4));
  const holidays = [year - 1, year, year + 1].flatMap((y) => [
    { date: `${y}-01-01`, name: "New Year's Day" }, { date: `${y}-01-26`, name: "Republic Day" },
    { date: `${y}-05-01`, name: "Labour Day" }, { date: `${y}-08-15`, name: "Independence Day" },
    { date: `${y}-10-02`, name: "Gandhi Jayanti" }, { date: `${y}-12-25`, name: "Christmas Day" },
  ]).filter((h) => h.date >= `${year - 1}-12-01`);
  const employees: Employee[] = PEOPLE.map(([name, departmentId, designationId, mgr, role, employmentType, joinedOn, base, allowance], i) => ({
    id: eid(i + 1), code: `EMP-${String(i + 1).padStart(3, "0")}`, name,
    email: `${name.toLowerCase().replace(" ", ".")}@peopledesk.example`,
    departmentId, designationId, managerId: mgr ? eid(mgr) : undefined, role, employmentType, joinedOn,
    status: "active", monthlyBasePaise: base * 100, monthlyAllowancePaise: allowance * 100,
  }));

  /** Next `n` consecutive working days on/after `start` that stay in one calendar year. */
  const span = (start: string, n: number): [string, string] => {
    for (let from = start; ; from = addDays(from, 1)) {
      if (!isWorkday(from, holidays)) continue;
      let to = from;
      while (workdatesBetween(from, to, holidays).length < n) to = addDays(to, 1);
      if (from.slice(0, 4) === to.slice(0, 4)) return [from, to];
    }
  };
  const leave = (id: string, emp: number, leaveTypeId: string, start: string, n: number, status: LeaveRequest["status"], reason: string, decidedBy?: number): LeaveRequest => {
    const [from, to] = span(start, n);
    const workdates = workdatesBetween(from, to, holidays);
    const submittedAt = toTimestamp(addDays(today, -2) < from ? addDays(today, -2) : addDays(from, -3), "10:30");
    return { id, employeeId: eid(emp), leaveTypeId, from, to, workdates, workdays: workdates.length, reason, status, submittedAt,
      ...(decidedBy ? { decidedBy: eid(decidedBy), decidedAt: submittedAt } : {}),
      ...(status === "Rejected" ? { decisionReason: "Overlaps with a release week." } : {}) };
  };
  const lastMonth = addMonths(monthOf(today), -1);
  const leaves = [
    leave("lv-1", 5, "casual", addDays(today, 5), 2, "Pending", "Family function"),
    leave("lv-2", 10, "earned", addDays(today, 8), 3, "Pending", "Short trip"),
    leave("lv-3", 6, "sick", today, 1, "Approved", "Not feeling well", 3),
    leave("lv-4", 7, "unpaid", `${lastMonth}-10`, 1, "Approved", "Personal work", 3),
    leave("lv-5", 4, "casual", `${lastMonth}-17`, 2, "Approved", "Travel", 3),
    leave("lv-6", 13, "casual", addDays(today, -12), 1, "Rejected", "Personal errand", 2),
  ];

  // Deterministic history back to the start of last month, plus today's clock-ins.
  const onLeave = new Set(leaves.filter((l) => l.status === "Approved").flatMap((l) => l.workdates.map((d) => `${l.employeeId}|${d}`)));
  const attendance: DemoState["attendance"] = [];
  const now = new Date().toISOString();
  const pastDays = workdatesBetween(`${lastMonth}-01`, addDays(today, -1), holidays);
  const correctionDay = pastDays[pastDays.length - 1]!;
  const mm = (n: number) => String(n).padStart(2, "0");
  pastDays.forEach((date, di) => employees.forEach((e, ei) => {
    const h = (di * 7 + ei * 13) % 60;
    if (onLeave.has(`${e.id}|${date}`) || (di * 5 + ei * 11) % 29 === 0 || (date === correctionDay && ei === 3)) return;
    attendance.push({ id: `att-${date}-${ei + 1}`, employeeId: e.id, workDate: date,
      clockInAt: toTimestamp(date, `09:${mm(h)}`), clockOutAt: toTimestamp(date, `18:${mm((h * 3) % 60)}`) });
  }));
  if (isWorkday(today, holidays)) employees.forEach((e, ei) => {
    const at = toTimestamp(today, `09:${mm((ei * 7) % 45)}`);
    // Ananya (4) and Kabir (5) are left unrecorded so clock-in can be demonstrated.
    if (ei !== 3 && ei !== 4 && !onLeave.has(`${e.id}|${today}`) && at < now)
      attendance.push({ id: `att-${today}-${ei + 1}`, employeeId: e.id, workDate: today, clockInAt: at });
  });

  const state: DemoState = {
    schemaVersion: 1, currentEmployeeId: eid(2), employees,
    departments: [["eng", "Engineering"], ["hr", "Human Resources"], ["ops", "Operations"], ["fin", "Finance"]]
      .map(([id, name]) => ({ id: id!, name: name!, archived: false })),
    designations: [
      ["eng-mgr", "Engineering Manager", "eng"], ["eng-sr", "Senior Engineer", "eng"], ["eng-dev", "Software Engineer", "eng"],
      ["eng-qa", "QA Engineer", "eng"], ["eng-intern", "Engineering Intern", "eng"], ["hr-lead", "HR Lead", "hr"], ["hr-exec", "HR Executive", "hr"],
      ["ops-head", "Head of Operations", "ops"], ["ops-exec", "Operations Executive", "ops"], ["fin-mgr", "Finance Manager", "fin"], ["fin-acc", "Accountant", "fin"],
    ].map(([id, name, departmentId]) => ({ id: id!, name: name!, departmentId: departmentId! })),
    attendance,
    corrections: [{ id: "cor-1", employeeId: eid(4), workDate: correctionDay, proposedInAt: toTimestamp(correctionDay, "09:20"),
      proposedOutAt: toTimestamp(correctionDay, "18:10"), reason: "Forgot to clock in", status: "Pending", submittedAt: addDays(today, -1) + "T13:00:00.000Z" }],
    policies: [
      { id: "casual", name: "Casual", paid: true, annualDays: 12 }, { id: "sick", name: "Sick", paid: true, annualDays: 10 },
      { id: "earned", name: "Earned", paid: true, annualDays: 15 }, { id: "unpaid", name: "Unpaid", paid: false, annualDays: 0 },
    ],
    leaves, payroll: [],
    company: { name: "PeopleDesk Demo Co.", timezone: "Asia/Kolkata", holidays },
    activities: [
      { id: "act-1", actorId: eid(3), subjectId: eid(6), action: "approved Sick leave for Meera Joshi", entityId: "lv-3", createdAt: leaves[2]!.submittedAt },
      { id: "act-2", actorId: eid(5), subjectId: eid(5), action: "requested Casual leave", entityId: "lv-1", createdAt: leaves[0]!.submittedAt },
      { id: "act-3", actorId: eid(4), subjectId: eid(4), action: "requested an attendance correction", entityId: "cor-1", createdAt: addDays(today, -1) + "T13:00:00.000Z" },
    ].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    notifications: [
      ...[1, 2, 3].map((n) => ({ id: `ntf-${n}`, recipientId: eid(n), message: "Kabir Singh requested Casual leave", href: "/leaves", createdAt: leaves[0]!.submittedAt })),
      ...[1, 2, 9].map((n) => ({ id: `ntf-b${n}`, recipientId: eid(n), message: "Arjun Desai requested Earned leave", href: "/leaves", createdAt: leaves[1]!.submittedAt })),
      ...[1, 2].map((n) => ({ id: `ntf-c${n}`, recipientId: eid(n), message: "Ananya Iyer requested an attendance correction", href: "/attendance", createdAt: addDays(today, -1) + "T13:00:00.000Z" })),
      { id: "ntf-d", recipientId: eid(6), message: "Your Sick leave was approved", href: "/leaves", createdAt: leaves[2]!.submittedAt },
    ],
  };
  const approvedAt = toTimestamp(monthDates(lastMonth).at(-1)!, "17:00");
  state.payroll = [
    ...employees.map((e) => ({ ...buildStatement(state, e, lastMonth, `pay-${lastMonth}-${e.id}`), status: "Approved" as const, approvedAt, approvedBy: eid(2) })),
    ...employees.slice(2, 5).map((e, i) => buildStatement(state, e, monthOf(today), `pay-${monthOf(today)}-${e.id}`, i === 1 ? 500000 : 0)),
  ];
  return state;
}
