"use client";
import { useState } from "react";
import { Archive, Pencil, Plus } from "lucide-react";
import { Button, Card, CardHeader, ConfirmDialog, EmptyState, PageHeader } from "@/components/ui/kit";
import { OrgNameDialog, type OrgItem } from "@/components/hr/org-name-dialog";
import { ReportingTree } from "@/components/hr/reporting-tree";
import { isHr, visibleEmployees } from "@/lib/permissions";
import { actions, useStore } from "@/lib/store";
import type { Department } from "@/lib/types";

export default function OrganizationPage() {
  const { state, me } = useStore();
  const [editing, setEditing] = useState<OrgItem | null>(null);
  const [archiving, setArchiving] = useState<Department | null>(null);
  const hr = isHr(me);
  // For managers this is themselves plus their direct reports.
  const people = visibleEmployees(state, me).filter((e) => e.status === "active");
  const count = (key: "departmentId" | "designationId", id: string) => people.filter((e) => e[key] === id).length;
  const departments = state.departments.filter((d) => !d.archived && (hr || count("departmentId", d.id) > 0));
  const designations = state.designations.filter((d) => hr || count("designationId", d.id) > 0);
  const archived = hr ? state.departments.filter((d) => d.archived) : [];
  const addButton = (kind: OrgItem["kind"]) => hr && <Button size="sm" variant="secondary" onClick={() => setEditing({ kind })}><Plus aria-hidden className="size-4" />Add {kind}</Button>;

  return (
    <div className="space-y-6">
      <PageHeader title="Organization" description={hr ? "Departments, designations and reporting lines" : "Your team's structure"} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Departments" description={hr ? "Active headcount" : "Headcount in your team"} action={addButton("department")} />
          {departments.length ? (
            <ul className="divide-y divide-line">
              {departments.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div><p className="text-sm font-medium text-ink">{d.name}</p><p className="text-xs text-muted">{count("departmentId", d.id)} active</p></div>
                  {hr && (
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" aria-label={`Rename ${d.name}`} onClick={() => setEditing({ kind: "department", item: d })}><Pencil aria-hidden className="size-4" />Rename</Button>
                      <Button size="sm" variant="ghost" aria-label={`Archive ${d.name}`} onClick={() => setArchiving(d)}><Archive aria-hidden className="size-4" />Archive</Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : <EmptyState title="No departments yet" />}
          {archived.length > 0 && <p className="mt-3 border-t border-line pt-3 text-xs text-muted">Archived: {archived.map((d) => d.name).join(", ")}</p>}
        </Card>
        <Card>
          <CardHeader title="Designations" description="Grouped by department" action={addButton("designation")} />
          <div className="space-y-5">
            {departments.map((d) => {
              const items = designations.filter((x) => x.departmentId === d.id);
              return (
                <section key={d.id}>
                  <h3 className="text-xs font-medium text-muted">{d.name}</h3>
                  {items.length ? (
                    <ul className="divide-y divide-line">
                      {items.map((x) => (
                        <li key={x.id} className="flex items-center justify-between gap-2 py-2">
                          <p className="text-sm text-ink">{x.name} <span className="text-xs text-muted">· {count("designationId", x.id)} active</span></p>
                          {hr && <Button size="sm" variant="ghost" aria-label={`Rename ${x.name}`} onClick={() => setEditing({ kind: "designation", item: x })}><Pencil aria-hidden className="size-4" />Rename</Button>}
                        </li>
                      ))}
                    </ul>
                  ) : <p className="py-2 text-sm text-muted">No designations yet.</p>}
                </section>
              );
            })}
          </div>
        </Card>
      </div>
      <Card>
        <CardHeader title="Reporting structure" description={hr ? "Change a manager from the employee's record" : "You and your direct reports"} />
        <ReportingTree people={people} />
      </Card>
      {hr && editing && <OrgNameDialog target={editing} onClose={() => setEditing(null)} />}
      {hr && archiving && (
        <ConfirmDialog danger title={`Archive ${archiving.name}?`} description="It will no longer be available for new assignments. This cannot be undone in the demo."
          confirmLabel="Archive" success="Department archived" action={() => actions.archiveDepartment(archiving.id)} onClose={() => setArchiving(null)} />
      )}
    </div>
  );
}
