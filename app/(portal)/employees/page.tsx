"use client";
import { useState } from "react";
import { Archive, Eye, Pencil, Plus } from "lucide-react";
import { Avatar, Button, Card, ConfirmDialog, DataTable, EmptyState, Field, Input, PageHeader, Select, StatusBadge, type Column } from "@/components/ui/kit";
import { EmployeeFormDialog } from "@/components/hr/employee-form-dialog";
import { EmployeeDetailsDialog } from "@/components/hr/employment-details";
import { formatDate } from "@/lib/domain";
import { directoryEmployees, isHr } from "@/lib/permissions";
import { actions, useStore } from "@/lib/store";
import type { Employee } from "@/lib/types";

const DEFAULTS = { q: "", dept: "", status: "active" };
type Open = { kind: "add" } | { kind: "view" | "edit" | "archive"; id: string };

export default function EmployeesPage() {
  const { state, me } = useStore();
  const [filters, setFilters] = useState(DEFAULTS);
  const [open, setOpen] = useState<Open | null>(null);
  const hr = isHr(me);
  const people = directoryEmployees(state, me);
  const deptName = (id: string) => state.departments.find((d) => d.id === id)?.name ?? "—";
  const departments = state.departments.filter((d) => (hr && !d.archived) || people.some((e) => e.departmentId === d.id));
  const q = filters.q.trim().toLowerCase();
  const rows = people.filter((e) =>
    (!q || [e.name, e.email, e.code].some((v) => v.toLowerCase().includes(q))) &&
    (!filters.dept || e.departmentId === filters.dept) &&
    (filters.status === "all" || e.status === filters.status));
  const filtered = q !== "" || filters.dept !== DEFAULTS.dept || filters.status !== DEFAULTS.status;
  const clear = <Button variant="secondary" disabled={!filtered} onClick={() => setFilters(DEFAULTS)}>Clear filters</Button>;
  const close = () => setOpen(null);
  const selected = open && open.kind !== "add" ? people.find((e) => e.id === open.id) : undefined;

  const columns: Column<Employee>[] = [
    { header: "ID", cell: (e) => <span className="tabular-nums text-muted">{e.code}</span> },
    { header: "Name and email", cell: (e) => <span className="flex items-center gap-2.5 font-medium"><Avatar name={e.name} /><span>{e.name}<span className="block text-xs font-normal text-muted">{e.email}</span></span></span> },
    { header: "Department", cell: (e) => deptName(e.departmentId) },
    { header: "Designation", cell: (e) => state.designations.find((d) => d.id === e.designationId)?.name ?? "—" },
    { header: "Manager", cell: (e) => state.employees.find((m) => m.id === e.managerId)?.name ?? "—" },
    { header: "Joined", cell: (e) => formatDate(e.joinedOn) },
    { header: "Status", cell: (e) => <StatusBadge status={e.status} /> },
    {
      header: "Actions", align: "right", cell: (e) => (
        <span className="inline-flex">
          <Button size="sm" variant="ghost" className="px-1.5" title="View" aria-label={`View ${e.name}`} onClick={() => setOpen({ kind: "view", id: e.id })}><Eye aria-hidden className="size-4" /></Button>
          {hr && e.status === "active" && (
            <>
              <Button size="sm" variant="ghost" className="px-1.5" title="Edit" aria-label={`Edit ${e.name}`} onClick={() => setOpen({ kind: "edit", id: e.id })}><Pencil aria-hidden className="size-4" /></Button>
              {e.id !== me.id && (e.role !== "admin" || me.role === "admin") &&
                <Button size="sm" variant="ghost" className="px-1.5" title="Archive" aria-label={`Archive ${e.name}`} onClick={() => setOpen({ kind: "archive", id: e.id })}><Archive aria-hidden className="size-4" /></Button>}
            </>
          )}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={hr ? "Employees" : "My team"} description={hr ? "Employee directory and records" : "People who report to you"}
        actions={hr && <Button onClick={() => setOpen({ kind: "add" })}><Plus aria-hidden className="size-4" />Add employee</Button>} />
      <Card className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]">
        <Field label="Search"><Input type="search" placeholder="Name, email or ID" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} /></Field>
        <Field label="Department">
          <Select value={filters.dept} onChange={(e) => setFilters({ ...filters, dept: e.target.value })}>
            <option value="">All departments</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
        </Field>
        <Field label="Status">
          <Select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="active">Active</option><option value="archived">Archived</option><option value="all">All</option>
          </Select>
        </Field>
        {clear}
      </Card>
      <Card className="overflow-hidden p-0">
        <DataTable key={`${q}|${filters.dept}|${filters.status}`} caption="Employee directory" columns={columns} rows={rows}
          empty={<EmptyState title="No employees found" description={filtered ? "Try a different search or filter." : "Nobody is listed here yet."} action={filtered && clear} />} />
      </Card>
      {open?.kind === "add" && <EmployeeFormDialog onClose={close} />}
      {open?.kind === "view" && selected && <EmployeeDetailsDialog employee={selected} onClose={close} />}
      {hr && open?.kind === "edit" && selected && <EmployeeFormDialog employee={selected} onClose={close} />}
      {hr && open?.kind === "archive" && selected && (
        <ConfirmDialog danger title={`Archive ${selected.name}?`} confirmLabel="Archive" success="Employee archived"
          description="They will lose access and their pending requests will be cancelled. History is kept. This cannot be undone in the demo."
          action={() => actions.archiveEmployee(selected.id)} onClose={close} />
      )}
    </div>
  );
}
