"use client";
import Link from "next/link";
import { ArrowRight, CalendarCheck, CalendarDays, Clock, FileText, Inbox, Palmtree, UserRound, Users } from "lucide-react";
import { BackgroundGradient } from "@/components/ui/background-gradient";
import { Avatar, Card, CardHeader, EmptyState, PageHeader, StatCard, StatusBadge } from "@/components/ui/kit";
import { ClockCard } from "@/components/hr/clock-card";
import { ActivityList } from "@/components/hr/employee-history";
import { WeeklyAttendance } from "@/components/hr/weekly-attendance";
import { findAttendance, formatDate, formatINR, formatMonth, formatShortDate, isOnApprovedLeave, leaveBalances, todayKey } from "@/lib/domain";
import { directoryEmployees, isHr, visibleEmployees, visibleLeaves, visiblePayroll } from "@/lib/permissions";
import { useStore } from "@/lib/store";

const linkClass = "inline-flex items-center gap-1 rounded text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function DashboardPage() {
  const { me } = useStore();
  return me.role === "employee" ? <EmployeeDashboard /> : <TeamDashboard />;
}

function TeamDashboard() {
  const { state, me } = useStore();
  const hr = isHr(me), today = todayKey();
  const people = directoryEmployees(state, me);
  const ids = new Set(people.map((e) => e.id));
  const active = people.filter((e) => e.status === "active");
  const present = active.filter((e) => findAttendance(state, e.id, today)?.clockInAt).length;
  const away = active.filter((e) => isOnApprovedLeave(state, e.id, today)).length;
  const pending = visibleLeaves(state, me).filter((l) => l.status === "Pending" && ids.has(l.employeeId))
    .sort((a, b) => a.from.localeCompare(b.from));
  const visible = new Set(visibleEmployees(state, me).map((e) => e.id));
  const payrollIds = new Set(state.payroll.map((p) => p.id));
  // Managers cannot see their team's payroll, so payroll events stay with HR and the person concerned.
  const activities = state.activities.filter((a) => hr || (
    (visible.has(a.subjectId) || visible.has(a.actorId)) && (a.subjectId === me.id || !payrollIds.has(a.entityId)))).slice(0, 5);
  const scope = hr ? state.company.name : "your team";
  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" description={formatShortDate(today)} />
      <div className="grid gap-6 lg:grid-cols-2">
        <BackgroundGradient animate={false} containerClassName="h-full" className="flex h-full flex-col justify-center p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Hello, {me.name.split(" ")[0]}</h2>
          <p className="mt-2 text-sm text-muted">
            {present} of {plural(active.length, "active person", "active people")} in {scope} clocked in today, with {away} on leave.{" "}
            {pending.length ? `${plural(pending.length, "leave request needs", "leave requests need")} a decision.` : "No leave requests are waiting."}
          </p>
          <div className="mt-4 flex flex-wrap gap-4">
            <Link href="/leaves" className={linkClass}>Review leave<ArrowRight aria-hidden className="size-4" /></Link>
            <Link href="/attendance" className={linkClass}>View attendance<ArrowRight aria-hidden className="size-4" /></Link>
          </div>
        </BackgroundGradient>
        <ClockCard />
      </div>
      <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active headcount" value={active.length} hint={hr ? "Across the company" : "Direct reports"} icon={Users} />
        <StatCard label="Clocked in today" value={present} hint={`of ${active.length} active`} icon={CalendarCheck} />
        <StatCard label="On leave today" value={away} hint="Approved leave" icon={Palmtree} />
        <StatCard label="Pending requests" value={pending.length} hint="Leave requests" icon={Inbox} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <WeeklyAttendance people={people} />
        <Card>
          <CardHeader title="Pending leave" action={<Link href="/leaves" className={linkClass}>View all</Link>} />
          {pending.length ? (
            <ul className="divide-y divide-line">
              {pending.slice(0, 5).map((l) => {
                const name = state.employees.find((e) => e.id === l.employeeId)?.name ?? "Unknown";
                return (
                  <li key={l.id} className="flex items-center gap-3 py-3">
                    <Avatar name={name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{name}</p>
                      <p className="text-xs text-muted">{state.policies.find((p) => p.id === l.leaveTypeId)?.name ?? "Leave"} · {formatDate(l.from)}{l.to !== l.from && ` – ${formatDate(l.to)}`}</p>
                    </div>
                    <StatusBadge status={l.status} />
                  </li>
                );
              })}
            </ul>
          ) : <EmptyState title="No pending requests" description="New leave requests will appear here." />}
        </Card>
      </div>
      <Card><CardHeader title="Recent activity" /><ActivityList items={activities} /></Card>
    </div>
  );
}

const QUICK_LINKS = [
  { href: "/leaves", label: "Request leave", icon: CalendarDays },
  { href: "/attendance", label: "My attendance", icon: Clock },
  { href: "/payroll", label: "My pay statements", icon: FileText },
  { href: "/profile", label: "My profile", icon: UserRound },
];

function EmployeeDashboard() {
  const { state, me } = useStore();
  const statement = [...visiblePayroll(state, me)].sort((a, b) => b.month.localeCompare(a.month))[0];
  return (
    <div className="space-y-6">
      <PageHeader title={`Hello, ${me.name.split(" ")[0]}`} description={formatShortDate(todayKey())} />
      <div className="grid gap-6 lg:grid-cols-2">
        <ClockCard />
        <Card>
          <CardHeader title="Latest pay statement" description="Illustrative estimate" action={<Link href="/payroll" className={linkClass}>View all</Link>} />
          {statement ? (
            <>
              <p className="text-2xl font-semibold tabular-nums text-ink">{formatINR(statement.netPaise)}</p>
              <p className="mt-1 text-sm text-muted">Net for {formatMonth(statement.month)}</p>
              <div className="mt-3"><StatusBadge status={statement.status} /></div>
            </>
          ) : <EmptyState title="No approved statements yet" />}
        </Card>
      </div>
      <Card>
        <CardHeader title="Leave balances" description={`Calendar year ${todayKey().slice(0, 4)}`} action={<Link href="/leaves" className={linkClass}>Request leave</Link>} />
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {leaveBalances(state, me.id).map((b) => (
            <div key={b.policy.id} className="rounded-xl bg-canvas p-4">
              <dt className="text-xs font-medium text-muted">{b.policy.name}</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums text-ink">
                {b.policy.paid ? b.available : b.approved}<span className="text-sm font-normal text-muted"> {b.policy.paid ? `of ${b.entitlement} days left` : "days taken"}</span>
              </dd>
              {b.pending > 0 && <dd className="mt-1 text-xs text-warning">{b.pending} pending</dd>}
            </div>
          ))}
        </dl>
      </Card>
      <nav aria-label="Quick actions" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {QUICK_LINKS.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4 text-sm font-medium text-ink hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <Icon aria-hidden className="size-4 text-primary" />{label}<ArrowRight aria-hidden className="ml-auto size-4 text-muted" />
          </Link>
        ))}
      </nav>
    </div>
  );
}
