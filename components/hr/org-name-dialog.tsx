"use client";
import { useState, type FormEvent } from "react";
import { Button, Dialog, DialogActions, Field, FormError, Input, Select, toast } from "@/components/ui/kit";
import { actions, useStore } from "@/lib/store";
import type { Department, Designation } from "@/lib/types";

export type OrgItem = { kind: "department"; item?: Department } | { kind: "designation"; item?: Designation };

/** Adds or renames a department or designation. */
export function OrgNameDialog({ target, onClose }: { target: OrgItem; onClose: () => void }) {
  const { state } = useStore();
  const { kind, item } = target;
  const [name, setName] = useState(item?.name ?? "");
  const [departmentId, setDepartmentId] = useState(target.kind === "designation" ? target.item?.departmentId ?? "" : "");
  const [error, setError] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = kind === "department" ? actions.saveDepartment(name, item?.id) : actions.saveDesignation(name, departmentId, item?.id);
    if (!r.ok) return setError(r.error);
    toast(`${kind === "department" ? "Department" : "Designation"} ${item ? "renamed" : "added"}`);
    onClose();
  };
  return (
    <Dialog title={`${item ? "Rename" : "Add"} ${kind}`} onClose={onClose}>
      <form noValidate className="space-y-4" onSubmit={submit}>
        {kind === "designation" && !item && (
          <Field label="Department" required>
            <Select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
              <option value="">Select department</option>
              {state.departments.filter((d) => !d.archived).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Name" required><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} /></Field>
        <FormError>{error}</FormError>
        <DialogActions><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit">Save</Button></DialogActions>
      </form>
    </Dialog>
  );
}
