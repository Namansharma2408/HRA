"use client";
import { useState } from "react";
import { Button, Card, ConfirmDialog, DataTable, EmptyState, Field, Select, StatusBadge, type Column } from "@/components/ui/kit";
import { formatDate } from "@/lib/domain";
import { canDecideLeave, visibleEmployees, visibleLeaves } from "@/lib/permissions";
import { actions, useStore } from "@/lib/store";
import type { LeaveRequest, RequestStatus } from "@/lib/types";

const STATUSES: RequestStatus[] = ["Pending", "Approved", "Rejected", "Cancelled"];
const COPY = {
  approve: { title: "Approve leave", confirm: "Approve", success: "Leave approved" },
  reject: { title: "Reject leave", confirm: "Reject", success: "Leave rejected" },
  cancel: { title: "Cancel request", confirm: "Cancel request", success: "Request cancelled" },
};
const period = (l: LeaveRequest) => (l.from === l.to ? formatDate(l.from) : `${formatDate(l.from)} – ${formatDate(l.to)}`);
const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

export function LeaveList() {
  const { state, me } = useStore();
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [pending, setPending] = useState<{ item: LeaveRequest; kind: keyof typeof COPY } | null>(null);
  const people = visibleEmployees(state, me);
  const nameOf = (id?: string) => state.employees.find((e) => e.id === id)?.name ?? "Unknown";
  const typeOf = (id: string) => state.policies.find((p) => p.id === id)?.name ?? "Unknown";
  const rows = visibleLeaves(state, me)
    .filter((l) => (!status || l.status === status) && (!type || l.leaveTypeId === type) && (!employeeId || l.employeeId === employeeId))
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));

  const columns: Column<LeaveRequest>[] = [
    ...(people.length > 1 ? [{ header: "Employee", cell: (l: LeaveRequest) => <span className="font-medium">{nameOf(l.employeeId)}</span> }] : []),
    { header: "Type", cell: (l) => typeOf(l.leaveTypeId) },
    { header: "Dates", cell: (l) => <><span className="block">{period(l)}</span><span className="text-xs text-muted">{l.workdays} working {l.workdays === 1 ? "day" : "days"}</span></> },
    { header: "Reason", className: "min-w-48 whitespace-normal", cell: (l) => l.reason },
    { header: "Status", cell: (l) => <StatusBadge status={l.status} /> },
    {
      header: "Decision", className: "min-w-44 whitespace-normal", cell: (l) => l.decidedBy
        ? <><span className="block">{nameOf(l.decidedBy)}</span>{l.decisionReason && <span className="block text-xs text-muted">{l.decisionReason}</span>}</>
        : "—",
    },
    {
      header: "Actions", align: "right", cell: (l) => canDecideLeave(state, me, l)
        ? <div className="flex justify-end gap-2">
            <Button size="sm" onClick={() => setPending({ item: l, kind: "approve" })}>Approve</Button>
            <Button size="sm" variant="secondary" onClick={() => setPending({ item: l, kind: "reject" })}>Reject</Button>
          </div>
        : l.employeeId === me.id && l.status === "Pending"
          ? <Button size="sm" variant="secondary" onClick={() => setPending({ item: l, kind: "cancel" })}>Cancel</Button>
          : "—",
    },
  ];

  return (
    <Card className="overflow-hidden p-0">
      <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-3">
        <Field label="Status">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}
          </Select>
        </Field>
        <Field label="Leave type">
          <Select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>{state.policies.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </Field>
        {people.length > 1 && (
          <Field label="Employee">
            <Select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
              <option value="">All employees</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </Field>
        )}
      </div>
      <DataTable key={`${status}|${type}|${employeeId}`} caption="Leave requests" columns={columns} rows={rows}
        empty={<EmptyState title="No leave requests" description={status || type || employeeId ? "Try clearing the filters." : undefined} />} />
      {pending && (
        <ConfirmDialog
          title={COPY[pending.kind].title}
          description={`${nameOf(pending.item.employeeId)}, ${typeOf(pending.item.leaveTypeId)}: ${period(pending.item)} (${days(pending.item.workdays)}).`}
          confirmLabel={COPY[pending.kind].confirm}
          danger={pending.kind !== "approve"}
          reasonLabel={pending.kind === "reject" ? "Reason" : undefined}
          success={COPY[pending.kind].success}
          action={(reason) => pending.kind === "cancel" ? actions.cancelLeave(pending.item.id) : actions.decideLeave(pending.item.id, pending.kind === "approve", reason)}
          onClose={() => setPending(null)}
        />
      )}
    </Card>
  );
}
