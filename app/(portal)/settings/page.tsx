"use client";
import { useState } from "react";
import { Check, RotateCcw } from "lucide-react";
import { CompanyForm, PolicyForm } from "@/components/hr/settings-forms";
import { Avatar, Button, Card, CardHeader, ConfirmDialog, PageHeader, toastResult } from "@/components/ui/kit";
import { isHr, ROLE_LABEL } from "@/lib/permissions";
import { actions, useStore } from "@/lib/store";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";

const ROLES: Role[] = ["admin", "hr", "manager", "employee"];

export default function SettingsPage() {
  const { state, me } = useStore();
  const [confirming, setConfirming] = useState(false);
  const [resets, setResets] = useState(0);
  // Remounts the forms after a save, a reset or an identity switch, so they always start from stored values.
  const formKey = `${me.id}-${resets}`;
  const active = state.employees.filter((e) => e.status === "active");
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description={isHr(me) ? "Demo identity, company and leave policy" : "Demo identity and data"} />
      <Card>
        <CardHeader title="Demo identity" description="View the portal as someone else. This is a walkthrough aid, not a login." />
        <div className="space-y-4">
          {ROLES.map((role) => {
            const people = active.filter((e) => e.role === role);
            return people.length > 0 && (
              <div key={role}>
                <h3 className="mb-2 text-xs font-medium text-muted">{ROLE_LABEL[role]}</h3>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {people.map((e) => (
                    <button key={e.id} type="button" aria-pressed={e.id === me.id}
                      onClick={() => { if (e.id !== me.id) toastResult(actions.switchIdentity(e.id), `Viewing as ${e.name}`); }}
                      className={cn("flex items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                        e.id === me.id ? "border-primary bg-primary-tint" : "border-line hover:bg-canvas")}>
                      <Avatar name={e.name} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{e.name}</span>
                        <span className="block truncate text-xs text-muted">{state.designations.find((d) => d.id === e.designationId)?.name}</span>
                      </span>
                      {e.id === me.id && <Check aria-hidden className="size-4 text-primary" />}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
      {isHr(me) && <>
        <CompanyForm key={`company-${formKey}-${JSON.stringify(state.company)}`} />
        <PolicyForm key={`policy-${formKey}-${JSON.stringify(state.policies)}`} />
      </>}
      <Card>
        <CardHeader title="Demo data" description="All people and figures are fictional."
          action={me.role === "admin" && <Button variant="danger" onClick={() => setConfirming(true)}><RotateCcw aria-hidden className="size-4" />Reset demo data</Button>} />
        <p className="text-sm text-muted">Everything is stored only in this browser and is not secure: anyone using this browser can read or change it. Do not enter real employee information.{me.role !== "admin" && " Switch to an Admin identity to reset the data."}</p>
      </Card>
      {confirming && (
        <ConfirmDialog danger title="Reset demo data" confirmLabel="Reset data" success="Demo data reset"
          description="This deletes every change made in this browser and restores the original sample data. It cannot be undone."
          action={() => { const r = actions.resetDemo(); if (r.ok) setResets(resets + 1); return r; }}
          onClose={() => setConfirming(false)} />
      )}
    </div>
  );
}
