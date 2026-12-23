"use client";
import { useState, type FormEvent } from "react";
import { Button, Dialog, DialogActions, Field, FormError, Input, Select, Textarea, toast } from "@/components/ui/kit";
import { findAttendance, timeInputValue, todayKey } from "@/lib/domain";
import { actions, useStore } from "@/lib/store";
import type { DemoState } from "@/lib/types";

const recordedTimes = (s: DemoState, employeeId: string, date: string) => {
  const a = findAttendance(s, employeeId, date);
  return { inTime: timeInputValue(a?.clockInAt), outTime: timeInputValue(a?.clockOutAt) };
};

/** HR/Admin. Pass employeeId to edit one person's day; omit it to add a record. */
export function ManualAttendanceDialog({ employeeId: fixedId, date, onClose }: { employeeId?: string; date: string; onClose: () => void }) {
  const { state, me } = useStore();
  const [employeeId, setEmployeeId] = useState(fixedId ?? "");
  const [workDate, setWorkDate] = useState(date);
  const [times, setTimes] = useState(() => recordedTimes(state, fixedId ?? "", date));
  const [error, setError] = useState("");
  const people = state.employees.filter((e) => e.id !== me.id);
  const existing = !fixedId && findAttendance(state, employeeId, workDate);

  const pick = (id: string, day: string) => {
    setEmployeeId(id);
    setWorkDate(day);
    setTimes(recordedTimes(state, id, day));
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = actions.saveManualAttendance(employeeId, { workDate, ...times });
    if (!r.ok) return setError(r.error);
    toast("Attendance saved");
    onClose();
  };
  return (
    <Dialog title={fixedId ? "Edit attendance" : "Add manual record"} onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <Field label="Employee" required>
          <Select value={employeeId} disabled={!!fixedId} onChange={(e) => pick(e.target.value, workDate)}>
            <option value="">Select employee</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.code}){p.status === "archived" ? " – archived" : ""}</option>)}
          </Select>
        </Field>
        <Field label="Date" required>
          <Input type="date" max={todayKey()} value={workDate} disabled={!!fixedId} onChange={(e) => pick(employeeId, e.target.value)} />
        </Field>
        <TimeFields times={times} onChange={setTimes} />
        {existing && <p className="text-xs text-muted">A record already exists for this date. Saving replaces it.</p>}
        <FormError>{error}</FormError>
        <DialogActions><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit">Save</Button></DialogActions>
      </form>
    </Dialog>
  );
}

export function CorrectionDialog({ onClose }: { onClose: () => void }) {
  const { state, me } = useStore();
  const [workDate, setWorkDate] = useState(todayKey);
  const [times, setTimes] = useState(() => recordedTimes(state, me.id, workDate));
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = actions.requestCorrection({ workDate, ...times, reason });
    if (!r.ok) return setError(r.error);
    toast("Correction requested");
    onClose();
  };
  return (
    <Dialog title="Request correction" description="HR reviews the request before your record changes." onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <Field label="Date" required>
          <Input type="date" max={todayKey()} value={workDate}
            onChange={(e) => { setWorkDate(e.target.value); setTimes(recordedTimes(state, me.id, e.target.value)); }} />
        </Field>
        <TimeFields times={times} onChange={setTimes} />
        <Field label="Reason" required><Textarea value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} /></Field>
        <FormError>{error}</FormError>
        <DialogActions><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit">Submit request</Button></DialogActions>
      </form>
    </Dialog>
  );
}

interface Times { inTime: string; outTime: string }
const TimeFields = ({ times, onChange }: { times: Times; onChange: (t: Times) => void }) => (
  <div className="grid grid-cols-2 gap-3">
    <Field label="Clock in" required><Input type="time" value={times.inTime} onChange={(e) => onChange({ ...times, inTime: e.target.value })} /></Field>
    <Field label="Clock out" required><Input type="time" value={times.outTime} onChange={(e) => onChange({ ...times, outTime: e.target.value })} /></Field>
  </div>
);
