"use client";
import { useState } from "react";
import { Banknote, FileCheck2, RefreshCw, Wallet } from "lucide-react";
import { MonthSelect } from "@/components/hr/month-select";
import { EditDraftDialog, StatementDialog } from "@/components/hr/payroll-dialogs";
import { Button, Card, ConfirmDialog, DataTable, EmptyState, PageHeader, StatCard, StatusBadge, toastResult, type Column } from "@/components/ui/kit";
import { formatINR, formatMonth, monthOf, todayKey } from "@/lib/domain";
import { isHr, visiblePayroll } from "@/lib/permissions";
import { actions, useStore } from "@/lib/store";
import type { PayrollStatement } from "@/lib/types";

type Open = { kind: "view" | "edit" | "approve"; id: string };

export default function PayrollPage() {
  const { state, me } = useStore();
  const [month, setMonth] = useState(() => monthOf(todayKey()));
  const [open, setOpen] = useState<Open | null>(null);
  const hr = isHr(me);
  const employeeOf = (id: string) => state.employees.find((e) => e.id === id);
  const nameOf = (p: PayrollStatement) => employeeOf(p.employeeId)?.name ?? "Unknown";
  const visible = visiblePayroll(state, me);
  const rows = hr
    ? visible.filter((p) => p.month === month).sort((a, b) => nameOf(a).localeCompare(nameOf(b)))
    : [...visible].sort((a, b) => b.month.localeCompare(a.month));
  const sum = (f: (p: PayrollStatement) => number) => rows.reduce((n, p) => n + f(p), 0);
  const approved = rows.filter((p) => p.status === "Approved").length;
  const selected = open && visible.find((p) => p.id === open.id);
  const employee = selected && employeeOf(selected.employeeId);
  const close = () => setOpen(null);

  const columns: Column<PayrollStatement>[] = [
    hr
      ? { header: "Employee", cell: (p) => <><p className="font-medium">{nameOf(p)}</p><p className="text-xs text-muted">{employeeOf(p.employeeId)?.code}</p></> }
      : { header: "Month", cell: (p) => <span className="font-medium">{formatMonth(p.month)}</span> },
    { header: "Gross", align: "right", cell: (p) => formatINR(p.basePaise + p.allowancePaise) },
    { header: "Bonus", align: "right", cell: (p) => formatINR(p.bonusPaise) },
    { header: "Deductions", align: "right", cell: (p) => formatINR(p.manualDeductionPaise) },
    { header: "Unpaid adjustment", align: "right", cell: (p) => formatINR(p.unpaidDeductionPaise) },
    { header: "Net", align: "right", className: "font-semibold", cell: (p) => formatINR(p.netPaise) },
    { header: "Status", cell: (p) => <StatusBadge status={p.status} /> },
    {
      header: "Actions", cell: (p) => (
        <div className="flex gap-1.5">
          <Button size="sm" variant="secondary" aria-label={`View ${nameOf(p)}'s ${formatMonth(p.month)} statement`} onClick={() => setOpen({ kind: "view", id: p.id })}>View</Button>
          {hr && p.status === "Draft" && <>
            <Button size="sm" variant="secondary" aria-label={`Edit ${nameOf(p)}'s draft`} onClick={() => setOpen({ kind: "edit", id: p.id })}>Edit</Button>
            <Button size="sm" aria-label={`Approve ${nameOf(p)}'s statement`} onClick={() => setOpen({ kind: "approve", id: p.id })}>Approve</Button>
          </>}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Payroll"
        description={hr ? "Illustrative monthly estimates. Taxes and statutory contributions are not included." : "Your approved demo pay statements."}
        actions={hr && <>
          <MonthSelect value={month} onChange={setMonth} />
          <Button onClick={() => toastResult(actions.generatePayroll(month), `Drafts ready for ${formatMonth(month)}`)}><RefreshCw aria-hidden className="size-4" />Generate / refresh drafts</Button>
        </>} />
      {hr && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Gross" value={formatINR(sum((p) => p.basePaise + p.allowancePaise))} icon={Banknote} />
          <StatCard label="Bonus" value={formatINR(sum((p) => p.bonusPaise))} icon={Banknote} />
          <StatCard label="Net estimate" value={formatINR(sum((p) => p.netPaise))} hint={`After ${formatINR(sum((p) => p.manualDeductionPaise + p.unpaidDeductionPaise))} in deductions and unpaid leave`} icon={Wallet} />
          <StatCard label="Approved" value={`${approved} of ${rows.length}`} hint="Approved statements are locked" icon={FileCheck2} />
        </div>
      )}
      <Card className="overflow-hidden p-0">
        <DataTable key={hr ? month : me.id} caption="Pay statements" columns={columns} rows={rows}
          empty={hr
            ? <EmptyState title={`No statements for ${formatMonth(month)}`} description="Generate drafts to prepare estimates for everyone employed that month." />
            : <EmptyState title="No approved statements yet" description="Statements appear here once HR approves them." />} />
      </Card>
      {selected && employee && open.kind === "view" && <StatementDialog statement={selected} employee={employee} onClose={close} />}
      {selected && employee && open.kind === "edit" && <EditDraftDialog statement={selected} employee={employee} onClose={close} />}
      {selected && employee && open.kind === "approve" && (
        <ConfirmDialog title="Approve statement" confirmLabel="Approve" success="Statement approved"
          description={`Approve ${employee.name}'s ${formatMonth(selected.month)} estimate of ${formatINR(selected.netPaise)}? It cannot be changed afterwards, and the employee will be able to see it.`}
          action={() => actions.approvePayroll(selected.id)} onClose={close} />
      )}
    </div>
  );
}
