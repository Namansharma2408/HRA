"use client";
import { Avatar } from "@/components/ui/kit";
import { useStore } from "@/lib/store";
import type { Employee } from "@/lib/types";

/** Nested reporting lines. Anyone whose manager is outside `people` is shown at the top level. */
export function ReportingTree({ people }: { people: Employee[] }) {
  const ids = new Set(people.map((e) => e.id));
  return <Branch nodes={people.filter((e) => !e.managerId || !ids.has(e.managerId))} people={people} />;
}

function Branch({ nodes, people }: { nodes: Employee[]; people: Employee[] }) {
  const { state } = useStore();
  return (
    <ul className="space-y-1">
      {nodes.map((e) => {
        const reports = people.filter((x) => x.managerId === e.id);
        return (
          <li key={e.id}>
            <div className="flex items-center gap-2.5 py-1.5">
              <Avatar name={e.name} />
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">{e.name}</p>
                <p className="text-xs text-muted">{state.designations.find((d) => d.id === e.designationId)?.name ?? "—"}{reports.length > 0 && ` · ${reports.length} direct report${reports.length === 1 ? "" : "s"}`}</p>
              </div>
            </div>
            {reports.length > 0 && <div className="ml-4 border-l border-line pl-3 sm:pl-5"><Branch nodes={reports} people={people} /></div>}
          </li>
        );
      })}
    </ul>
  );
}
