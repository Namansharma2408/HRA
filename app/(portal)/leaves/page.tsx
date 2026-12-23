"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { LeaveCalendar } from "@/components/hr/leave-calendar";
import { LeaveList } from "@/components/hr/leave-list";
import { LeaveRequestDialog } from "@/components/hr/leave-request-dialog";
import { ViewToggle } from "@/components/hr/view-toggle";
import { Button, Card, PageHeader } from "@/components/ui/kit";
import { leaveBalances, todayKey } from "@/lib/domain";
import { useStore } from "@/lib/store";

export default function LeavesPage() {
  const { state, me } = useStore();
  const [tab, setTab] = useState<"requests" | "calendar">("requests");
  const [requesting, setRequesting] = useState(false);
  return (
    <div className="space-y-6">
      <PageHeader title="Leave" description={`Your ${todayKey().slice(0, 4)} balances and requests.`}
        actions={<Button onClick={() => setRequesting(true)}><Plus aria-hidden className="size-4" />Request leave</Button>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {leaveBalances(state, me.id).map((b) => (
          <Card key={b.policy.id}>
            <h2 className="text-sm font-medium text-ink">{b.policy.name}</h2>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-ink">
              {b.policy.paid ? <>{b.available} <span className="text-sm font-normal text-muted">available</span></> : <span className="text-lg">No limit</span>}
            </p>
            <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs">
              {b.policy.paid && <Stat label="Entitlement" value={b.entitlement} />}
              <Stat label="Approved" value={b.approved} />
              <Stat label="Pending" value={b.pending} />
            </dl>
          </Card>
        ))}
      </div>

      <ViewToggle label="Leave view" value={tab} onChange={setTab} options={[{ value: "requests", label: "Requests" }, { value: "calendar", label: "Calendar" }]} />
      {tab === "requests" ? <LeaveList /> : <LeaveCalendar />}
      {requesting && <LeaveRequestDialog onClose={() => setRequesting(false)} />}
    </div>
  );
}

const Stat = ({ label, value }: { label: string; value: number }) => (
  <div><dt className="text-muted">{label}</dt><dd className="mt-0.5 font-medium tabular-nums text-ink">{value}</dd></div>
);
