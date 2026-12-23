"use client";
import { useState, type FormEvent } from "react";
import { Button, Dialog, DialogActions, Field, FormError, Input, Select, Textarea, toast } from "@/components/ui/kit";
import { validateLeave } from "@/lib/domain";
import { actions, useStore } from "@/lib/store";

export function LeaveRequestDialog({ onClose }: { onClose: () => void }) {
  const { state, me } = useStore();
  const [form, setForm] = useState({ leaveTypeId: state.policies[0]?.id ?? "", from: "", to: "", reason: "" });
  const [error, setError] = useState("");
  const set = (patch: Partial<typeof form>) => { setForm({ ...form, ...patch }); setError(""); };
  const preview = form.from && form.to ? validateLeave(state, me.id, form) : null;
  const previewError = preview && "error" in preview ? preview.error : "";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = actions.requestLeave(form);
    if (!r.ok) return setError(r.error);
    toast("Leave requested");
    onClose();
  };
  return (
    <Dialog title="Request leave" onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <Field label="Leave type" required>
          <Select value={form.leaveTypeId} onChange={(e) => set({ leaveTypeId: e.target.value })}>
            {state.policies.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Start date" required><Input type="date" value={form.from} onChange={(e) => set({ from: e.target.value, to: form.to || e.target.value })} /></Field>
          <Field label="End date" required><Input type="date" min={form.from} value={form.to} onChange={(e) => set({ to: e.target.value })} /></Field>
        </div>
        {preview && "workdates" in preview && (
          <p role="status" className="rounded-lg bg-primary-tint px-3 py-2 text-sm text-primary">
            {preview.workdates.length} working {preview.workdates.length === 1 ? "day" : "days"}, excluding weekends and holidays.
          </p>
        )}
        <Field label="Reason" required><Textarea value={form.reason} maxLength={300} onChange={(e) => set({ reason: e.target.value })} /></Field>
        <FormError>{previewError || error}</FormError>
        <DialogActions><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={!!previewError}>Submit request</Button></DialogActions>
      </form>
    </Dialog>
  );
}
