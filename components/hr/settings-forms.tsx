"use client";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, Card, CardHeader, Field, FormError, Input, toast } from "@/components/ui/kit";
import { actions, useStore } from "@/lib/store";

export function CompanyForm() {
  const { state: { company } } = useStore();
  const [name, setName] = useState(company.name);
  const [rows, setRows] = useState(() => company.holidays.map((h, id) => ({ ...h, id })));
  const [nextId, setNextId] = useState(company.holidays.length);
  const [error, setError] = useState("");
  const edit = (id: number, patch: { date?: string; name?: string }) => setRows(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  return (
    <Card>
      <CardHeader title="Company" description="Used across attendance, leave and payroll" />
      <form className="space-y-5" onSubmit={(e) => {
        e.preventDefault();
        const r = actions.saveCompany({ name, holidays: rows.map((h) => ({ date: h.date, name: h.name })) });
        if (r.ok) { setError(""); toast("Company settings saved"); } else setError(r.error);
      }}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Company name" required><Input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Working days"><Input value="Monday to Friday" disabled /></Field>
          <Field label="Timezone"><Input value={company.timezone} disabled /></Field>
        </div>
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">Holidays</legend>
          <p className="text-xs text-muted">Changes apply to new leave requests. Refresh payroll drafts after editing.</p>
          {!rows.length && <p className="text-sm text-muted">No holidays added.</p>}
          {rows.map((h) => (
            <div key={h.id} className="flex flex-wrap items-center gap-2">
              <Input type="date" aria-label="Holiday date" className="w-40" value={h.date} onChange={(e) => edit(h.id, { date: e.target.value })} />
              <Input aria-label="Holiday name" placeholder="Holiday name" className="min-w-32 flex-1" maxLength={60} value={h.name} onChange={(e) => edit(h.id, { name: e.target.value })} />
              <Button variant="ghost" aria-label={`Remove ${h.name || "holiday"}`} onClick={() => setRows(rows.filter((r) => r.id !== h.id))}><Trash2 aria-hidden className="size-4" /></Button>
            </div>
          ))}
          <Button size="sm" variant="secondary" onClick={() => { setRows([...rows, { id: nextId, date: "", name: "" }]); setNextId(nextId + 1); }}><Plus aria-hidden className="size-4" />Add holiday</Button>
        </fieldset>
        <FormError>{error}</FormError>
        <div className="flex justify-end"><Button type="submit">Save company settings</Button></div>
      </form>
    </Card>
  );
}

export function PolicyForm() {
  const { state: { policies } } = useStore();
  const paid = policies.filter((p) => p.paid);
  const [days, setDays] = useState<Record<string, string>>(() => Object.fromEntries(paid.map((p) => [p.id, String(p.annualDays)])));
  const [error, setError] = useState("");
  return (
    <Card>
      <CardHeader title="Leave policy" description="Paid days per calendar year. Unpaid leave has no limit." />
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault();
        const parsed = Object.fromEntries(Object.entries(days).map(([id, v]) => [id, v.trim() ? Number(v) : NaN]));
        const r = actions.savePolicies(parsed);
        if (r.ok) { setError(""); toast("Leave policy saved"); } else setError(r.error);
      }}>
        <div className="grid gap-4 sm:grid-cols-3">
          {paid.map((p) => (
            <Field key={p.id} label={`${p.name} (days)`}><Input inputMode="numeric" value={days[p.id] ?? ""} onChange={(e) => setDays({ ...days, [p.id]: e.target.value })} /></Field>
          ))}
        </div>
        <FormError>{error}</FormError>
        <div className="flex justify-end"><Button type="submit">Save leave policy</Button></div>
      </form>
    </Card>
  );
}
