"use client";
import { useState, type FormEvent } from "react";
import { ActivityList, RecentAttendance } from "@/components/hr/employee-history";
import { EmploymentDetails } from "@/components/hr/employment-details";
import { Button, Card, CardHeader, Field, FormError, Input, PageHeader, toast } from "@/components/ui/kit";
import { actions, useStore } from "@/lib/store";

export default function ProfilePage() {
  const { state, me } = useStore();
  const activity = state.activities.filter((a) => a.actorId === me.id || a.subjectId === me.id).slice(0, 5);
  return (
    <div className="space-y-6">
      <PageHeader title="My profile" description="Your contact details and employment record" />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <ProfileForm key={me.id} />
        <Card><CardHeader title="Employment" description="Contact HR to change these details" /><EmploymentDetails employee={me} /></Card>
        <Card><CardHeader title="Recent attendance" /><RecentAttendance employee={me} /></Card>
        <Card><CardHeader title="Recent activity" /><ActivityList items={activity} /></Card>
      </div>
    </div>
  );
}

function ProfileForm() {
  const { me } = useStore();
  const [name, setName] = useState(me.name);
  const [phone, setPhone] = useState(me.phone ?? "");
  const [error, setError] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = actions.updateProfile({ name, phone });
    setError(r.ok ? "" : r.error);
    if (r.ok) toast("Profile updated");
  };
  return (
    <Card>
      <CardHeader title="Contact details" description="Use fictional details only" />
      <form noValidate className="space-y-4" onSubmit={submit}>
        <Field label="Full name" required><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></Field>
        <Field label="Phone" hint="Optional"><Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={18} /></Field>
        <FormError>{error}</FormError>
        <Button type="submit">Save changes</Button>
      </form>
    </Card>
  );
}
