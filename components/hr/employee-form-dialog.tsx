"use client";
import { useState, type FormEvent } from "react";
import { Button, Dialog, DialogActions, Field, FormError, Input, Select, toast } from "@/components/ui/kit";
import { createsCycle, rupeesToPaise, todayKey } from "@/lib/domain";
import { ROLE_LABEL } from "@/lib/permissions";
import { actions, useStore } from "@/lib/store";
import type { Employee, EmploymentType, Role } from "@/lib/types";

const TYPES: EmploymentType[] = ["Full-time", "Part-time", "Contract", "Intern"];
const ROLES: Role[] = ["employee", "manager", "hr", "admin"];

/** Omit `employee` to add a new one. */
export function EmployeeFormDialog({ employee, onClose }: { employee?: Employee; onClose: () => void }) {
  const { state, me } = useStore();
  const [f, setF] = useState(() => ({
    name: employee?.name ?? "", email: employee?.email ?? "",
    departmentId: employee?.departmentId ?? "", designationId: employee?.designationId ?? "",
    managerId: employee?.managerId ?? "", joinedOn: employee?.joinedOn ?? todayKey(),
    role: employee?.role ?? ("employee" as Role), employmentType: employee?.employmentType ?? ("Full-time" as EmploymentType),
    base: employee ? String(employee.monthlyBasePaise / 100) : "", allowance: employee ? String(employee.monthlyAllowancePaise / 100) : "",
  }));
  const [error, setError] = useState("");
  const set = (patch: Partial<typeof f>) => setF((prev) => ({ ...prev, ...patch }));

  const designations = state.designations.filter((d) => d.departmentId === f.departmentId);
  const managers = state.employees.filter((e) => e.status === "active" && e.id !== employee?.id && !(employee && createsCycle(state.employees, employee.id, e.id)));
  const roles = ROLES.filter((r) => r !== "admin" || me.role === "admin" || employee?.role === "admin");
  const roleLocked = employee?.id === me.id || (employee?.role === "admin" && me.role !== "admin");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const { base, allowance, ...rest } = f;
    const monthlyBasePaise = rupeesToPaise(base), monthlyAllowancePaise = rupeesToPaise(allowance);
    if (monthlyBasePaise === null || monthlyAllowancePaise === null) return setError("Enter salary amounts in rupees, zero or more, with up to 2 decimals.");
    const r = actions.saveEmployee({ ...rest, managerId: f.managerId || undefined, monthlyBasePaise, monthlyAllowancePaise }, employee?.id);
    if (!r.ok) return setError(r.error);
    toast(employee ? "Employee updated" : "Employee added");
    onClose();
  };

  return (
    <Dialog wide title={employee ? `Edit ${employee.name}` : "Add employee"} description="Use fictional details only." onClose={onClose}>
      <form noValidate className="space-y-4" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" required><Input value={f.name} onChange={(e) => set({ name: e.target.value })} maxLength={80} /></Field>
          <Field label="Work email" required><Input type="email" value={f.email} onChange={(e) => set({ email: e.target.value })} maxLength={120} /></Field>
          <Field label="Department" required>
            <Select value={f.departmentId} onChange={(e) => set({ departmentId: e.target.value, designationId: "" })}>
              <option value="">Select department</option>
              {state.departments.filter((d) => !d.archived).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </Field>
          <Field label="Designation" required hint={f.departmentId && !designations.length ? "Add a designation for this department in Organization." : undefined}>
            <Select value={f.designationId} disabled={!f.departmentId} onChange={(e) => set({ designationId: e.target.value })}>
              <option value="">{f.departmentId ? "Select designation" : "Choose a department first"}</option>
              {designations.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </Field>
          <Field label="Reporting manager">
            <Select value={f.managerId} onChange={(e) => set({ managerId: e.target.value })}>
              <option value="">No manager</option>
              {managers.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.code})</option>)}
            </Select>
          </Field>
          <Field label="Joining date" required><Input type="date" value={f.joinedOn} onChange={(e) => set({ joinedOn: e.target.value })} /></Field>
          <Field label="Employment type" required>
            <Select value={f.employmentType} onChange={(e) => set({ employmentType: e.target.value as EmploymentType })}>
              {TYPES.map((t) => <option key={t}>{t}</option>)}
            </Select>
          </Field>
          <Field label="Portal role" required hint={roleLocked ? "You cannot change this role." : undefined}>
            <Select value={f.role} disabled={roleLocked} onChange={(e) => set({ role: e.target.value as Role })}>
              {roles.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </Select>
          </Field>
          <Field label="Monthly base (₹)"><Input inputMode="decimal" placeholder="0" value={f.base} onChange={(e) => set({ base: e.target.value })} /></Field>
          <Field label="Monthly allowance (₹)"><Input inputMode="decimal" placeholder="0" value={f.allowance} onChange={(e) => set({ allowance: e.target.value })} /></Field>
        </div>
        <FormError>{error}</FormError>
        <DialogActions><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit">{employee ? "Save changes" : "Add employee"}</Button></DialogActions>
      </form>
    </Dialog>
  );
}
