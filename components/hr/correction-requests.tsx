"use client";
import { useState } from "react";
import { Button, Card, ConfirmDialog, DataTable, EmptyState, StatusBadge, type Column } from "@/components/ui/kit";
import { formatDate, formatTime } from "@/lib/domain";
import { isHr } from "@/lib/permissions";
import { actions, useStore } from "@/lib/store";
import type { Correction } from "@/lib/types";

export function CorrectionRequests() {
  const { state, me } = useStore();
  const [decision, setDecision] = useState<{ item: Correction; approve: boolean } | null>(null);
  const hr = isHr(me);
  const nameOf = (id?: string) => state.employees.find((e) => e.id === id)?.name ?? "Unknown";
  const rows = state.corrections
    .filter((c) => hr || c.employeeId === me.id)
    .sort((a, b) => Number(b.status === "Pending") - Number(a.status === "Pending") || b.submittedAt.localeCompare(a.submittedAt));

  const columns: Column<Correction>[] = [
    ...(hr ? [{ header: "Employee", cell: (c: Correction) => <span className="font-medium">{nameOf(c.employeeId)}</span> }] : []),
    { header: "Date", cell: (c) => formatDate(c.workDate) },
    { header: "Proposed time", cell: (c) => `${formatTime(c.proposedInAt)} – ${formatTime(c.proposedOutAt)}` },
    { header: "Reason", className: "min-w-48 whitespace-normal", cell: (c) => c.reason },
    { header: "Status", cell: (c) => <StatusBadge status={c.status} /> },
    {
      header: "Decision", className: "min-w-44 whitespace-normal", cell: (c) => c.decidedBy
        ? <><span className="block">{nameOf(c.decidedBy)}</span>{c.decisionReason && <span className="block text-xs text-muted">{c.decisionReason}</span>}</>
        : "—",
    },
    ...(hr ? [{
      header: "Actions", align: "right" as const, cell: (c: Correction) => c.status === "Pending" && c.employeeId !== me.id
        ? <div className="flex justify-end gap-2">
            <Button size="sm" onClick={() => setDecision({ item: c, approve: true })}>Approve</Button>
            <Button size="sm" variant="secondary" onClick={() => setDecision({ item: c, approve: false })}>Reject</Button>
          </div>
        : "—",
    }] : []),
  ];

  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold text-ink">{hr ? "Correction requests" : "My correction requests"}</h2>
      <Card className="overflow-hidden p-0">
        <DataTable caption="Attendance correction requests" columns={columns} rows={rows} pageSize={5}
          empty={<EmptyState title="No correction requests" />} />
      </Card>
      {decision && (
        <ConfirmDialog
          title={decision.approve ? "Approve correction" : "Reject correction"}
          description={`${nameOf(decision.item.employeeId)}, ${formatDate(decision.item.workDate)}: ${formatTime(decision.item.proposedInAt)} – ${formatTime(decision.item.proposedOutAt)}.${decision.approve ? " This updates the attendance record." : ""}`}
          confirmLabel={decision.approve ? "Approve" : "Reject"}
          danger={!decision.approve}
          reasonLabel={decision.approve ? undefined : "Reason"}
          success={decision.approve ? "Correction approved" : "Correction rejected"}
          action={(reason) => actions.decideCorrection(decision.item.id, decision.approve, reason)}
          onClose={() => setDecision(null)}
        />
      )}
    </section>
  );
}
