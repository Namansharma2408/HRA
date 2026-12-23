"use client";
import { useState, type ReactNode } from "react";
import { Printer } from "lucide-react";
import { Button, Dialog, DialogActions, Field, FormError, Input, StatusBadge, toast } from "@/components/ui/kit";
import { computePayroll, formatDateTime, formatINR, formatMonth, payrollInputs, rupeesToPaise } from "@/lib/domain";
import { actions, useStore } from "@/lib/store";
import type { Employee, PayrollStatement } from "@/lib/types";

const Line = ({ label, strong, children }: { label: string; strong?: boolean; children: ReactNode }) => (
  <div className={`flex justify-between gap-4 py-2 text-sm ${strong ? "font-semibold text-ink" : ""}`}>
    <dt className={strong ? "" : "text-muted"}>{label}</dt><dd className="text-right tabular-nums">{children}</dd>
  </div>
);

export function StatementDialog({ statement: p, employee, onClose }: { statement: PayrollStatement; employee: Employee; onClose: () => void }) {
  const { state } = useStore();
  const designation = state.designations.find((d) => d.id === employee.designationId)?.name;
  const department = state.departments.find((d) => d.id === employee.departmentId)?.name;
  const approver = state.employees.find((e) => e.id === p.approvedBy)?.name;
  return (
    <Dialog title="Pay statement" description={`${employee.name}, ${formatMonth(p.month)}`} onClose={onClose} wide>
      <div className="print-area space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-lg font-semibold">{state.company.name}</p>
            <p className="text-sm text-muted">Pay statement for {formatMonth(p.month)}</p>
          </div>
          <StatusBadge status={p.status} />
        </div>
        <p className="rounded-lg border border-warning/30 bg-warning-tint px-3 py-2 text-sm font-medium text-warning">Fictional demo estimate, not a legally valid payslip</p>
        <div className="text-sm">
          <p className="font-medium">{employee.name} <span className="font-normal text-muted">({employee.code})</span></p>
          <p className="text-muted">{[designation, department].filter(Boolean).join(", ")}</p>
        </div>
        <dl className="divide-y divide-line border-y border-line">
          <Line label="Monthly base">{formatINR(p.basePaise)}</Line>
          <Line label="Monthly allowance">{formatINR(p.allowancePaise)}</Line>
          <Line label="Gross" strong>{formatINR(p.basePaise + p.allowancePaise)}</Line>
          <Line label="Bonus">+ {formatINR(p.bonusPaise)}</Line>
          <Line label="Manual deductions">− {formatINR(p.manualDeductionPaise)}</Line>
          <Line label={`Unpaid leave (${p.unpaidDays} of ${p.scheduledDays} scheduled days)`}>− {formatINR(p.unpaidDeductionPaise)}</Line>
          <Line label="Net estimate" strong>{formatINR(p.netPaise)}</Line>
        </dl>
        <p className="text-xs text-muted">
          {p.approvedAt ? `Approved ${formatDateTime(p.approvedAt)}${approver ? ` by ${approver}` : ""}. ` : "Draft, not yet approved. "}
          Taxes and statutory contributions are not calculated.
        </p>
      </div>
      <div className="mt-4">
        <DialogActions>
          <Button variant="secondary" onClick={onClose}>Close</Button>
          <Button onClick={() => window.print()}><Printer aria-hidden className="size-4" />Print / save as PDF</Button>
        </DialogActions>
      </div>
    </Dialog>
  );
}

export function EditDraftDialog({ statement: p, employee, onClose }: { statement: PayrollStatement; employee: Employee; onClose: () => void }) {
  const { state } = useStore();
  const [bonus, setBonus] = useState(String(p.bonusPaise / 100));
  const [deductions, setDeductions] = useState(String(p.manualDeductionPaise / 100));
  const [error, setError] = useState("");
  const bonusPaise = rupeesToPaise(bonus), manualDeductionPaise = rupeesToPaise(deductions);
  const inputs = payrollInputs(state, employee, p.month);
  const live = bonusPaise === null || manualDeductionPaise === null ? null : computePayroll({ ...inputs, bonusPaise, manualDeductionPaise });
  return (
    <Dialog title="Edit draft" description={`${employee.name}, ${formatMonth(p.month)}`} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault();
        if (bonusPaise === null || manualDeductionPaise === null) return setError("Enter amounts of zero or more, with up to two decimals.");
        const r = actions.updatePayrollDraft(p.id, bonusPaise, manualDeductionPaise);
        if (!r.ok) return setError(r.error);
        toast("Draft updated");
        onClose();
      }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Bonus (₹)"><Input inputMode="decimal" value={bonus} onChange={(e) => setBonus(e.target.value)} /></Field>
          <Field label="Deductions (₹)"><Input inputMode="decimal" value={deductions} onChange={(e) => setDeductions(e.target.value)} /></Field>
        </div>
        <dl className="divide-y divide-line rounded-lg bg-canvas px-3">
          <Line label="Gross">{formatINR(inputs.basePaise + inputs.allowancePaise)}</Line>
          <Line label={`Unpaid leave (${inputs.unpaidDays} of ${inputs.scheduledDays} days)`}>{live ? `− ${formatINR(live.unpaidDeductionPaise)}` : "—"}</Line>
          <Line label="Net estimate" strong>{live ? formatINR(live.netPaise) : "—"}</Line>
        </dl>
        <FormError>{error}</FormError>
        <DialogActions><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit">Save draft</Button></DialogActions>
      </form>
    </Dialog>
  );
}
