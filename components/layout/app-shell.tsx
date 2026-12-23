"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Bell, Building2, CalendarDays, ChevronDown, Clock, LayoutDashboard, Menu, PanelLeft, Settings, UserRound, Users, Wallet, X, type LucideIcon } from "lucide-react";
import { Sidebar, SidebarBody, SidebarLink } from "@/components/ui/sidebar";
import { Avatar, Button, EmptyState, Field, Select, Toaster, toast, toastResult } from "@/components/ui/kit";
import { formatDateTime } from "@/lib/domain";
import { canAccessRoute, ROLE_LABEL } from "@/lib/permissions";
import { actions, dismissRecovery, useMaybeStore, useRecoveryMessage, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { Role } from "@/lib/types";

const NAV: { group: string; items: [href: string, label: string, icon: LucideIcon][] }[] = [
  { group: "Overview", items: [["/", "Dashboard", LayoutDashboard]] },
  { group: "People", items: [["/employees", "Employees", Users], ["/organization", "Organization", Building2]] },
  { group: "Operations", items: [["/attendance", "Attendance", Clock], ["/leaves", "Leaves", CalendarDays], ["/payroll", "Payroll", Wallet]] },
  { group: "Insights", items: [["/reports", "Reports", BarChart3]] },
];
const BOTTOM: [string, string, LucideIcon][] = [["/settings", "Settings", Settings], ["/profile", "My profile", UserRound]];
const TITLES = new Map([...NAV.flatMap((g) => g.items), ...BOTTOM].map(([href, label]) => [href, label]));

export function AppShell({ children }: { children: ReactNode }) {
  const state = useMaybeStore();
  if (!state) return <div role="status" className="grid min-h-dvh place-items-center text-sm text-muted">Loading PeopleDesk…</div>;
  return <Shell>{children}</Shell>;
}

function Shell({ children }: { children: ReactNode }) {
  const { state, me } = useStore();
  const pathname = usePathname();
  const recovery = useRecoveryMessage();
  const [open, setOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const allowed = canAccessRoute(me.role, pathname);
  const title = TITLES.get(pathname) ?? "PeopleDesk";
  const nav = (expanded: boolean) => (
    <>
      <div className="mb-5 flex h-10 items-center gap-3 px-1.5">
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-sm font-bold text-white">P</span>
        {expanded && <div className="min-w-0"><p className="text-sm font-semibold">PeopleDesk</p><p className="truncate text-xs text-muted">{state.company.name}</p></div>}
      </div>
      <nav aria-label="Main" className="flex flex-1 flex-col gap-4">
        {NAV.map((g) => {
          const items = g.items.filter(([href]) => canAccessRoute(me.role, href));
          return items.length > 0 && (
            <div key={g.group} className="space-y-0.5">
              {expanded && <p className="px-3 pb-1 text-xs text-muted">{g.group}</p>}
              {items.map(([href, label, icon]) => <SidebarLink key={href} href={href} label={label} icon={icon} active={pathname === href} expanded={expanded} />)}
            </div>
          );
        })}
        <div className="mt-auto space-y-0.5 border-t border-line pt-3">
          {BOTTOM.map(([href, label, icon]) => <SidebarLink key={href} href={href} label={label} icon={icon} active={pathname === href} expanded={expanded} />)}
        </div>
      </nav>
    </>
  );
  return (
    <Sidebar open={open} setOpen={setOpen} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen}>
      <div className="flex min-h-dvh">
        <SidebarBody>{nav}</SidebarBody>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-white px-4 lg:px-6 print:hidden">
            <Button variant="ghost" size="sm" className="lg:hidden" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu className="size-5" /></Button>
            <Button variant="ghost" size="sm" className="hidden lg:inline-flex" aria-label={open ? "Collapse sidebar" : "Expand sidebar"} aria-expanded={open} onClick={() => setOpen(!open)}><PanelLeft className="size-4" /></Button>
            <p className="truncate text-sm font-medium">{title}</p>
            <Link href="/settings" className="ml-1 rounded-full bg-warning-tint px-2 py-0.5 text-xs font-medium whitespace-nowrap text-warning">Demo data</Link>
            <div className="ml-auto flex items-center gap-1"><Notifications /><IdentityMenu /></div>
          </header>
          {recovery && (
            <div role="alert" className="flex items-center justify-between gap-3 bg-warning-tint px-4 py-2 text-sm text-warning lg:px-6">
              {recovery}<Button size="sm" variant="ghost" aria-label="Dismiss message" onClick={dismissRecovery}><X className="size-4" /></Button>
            </div>
          )}
          {/* Keyed by identity so filters and open dialogs never leak between demo users. */}
          <main key={me.id} className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-6 lg:p-8">
            {allowed ? children : (
              <EmptyState title="Not available for this role" description={`${ROLE_LABEL[me.role]} users cannot open ${title}.`}
                action={<Link href="/" className="text-sm font-medium text-primary underline">Go to dashboard</Link>} />
            )}
          </main>
        </div>
      </div>
      <Toaster />
    </Sidebar>
  );
}

/** Button + panel that closes on outside click, Escape, or when `close` is called. */
function Popover({ label, trigger, children, className }: { label: string; trigger: ReactNode; children: (close: () => void) => ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const click = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); ref.current?.querySelector("button")?.focus(); } };
    document.addEventListener("pointerdown", click);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", click); document.removeEventListener("keydown", key); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <Button variant="ghost" className="px-2" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)}>{trigger}</Button>
      {open && <div className={cn("absolute top-full right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-white shadow-lg", className)}>{children(() => setOpen(false))}</div>}
    </div>
  );
}

function Notifications() {
  const { state, me } = useStore();
  const mine = state.notifications.filter((n) => n.recipientId === me.id);
  const unread = mine.filter((n) => !n.readAt).length;
  return (
    <Popover label={`Notifications, ${unread} unread`} className="max-sm:-right-16" trigger={
      <span className="relative"><Bell className="size-[18px]" />{unread > 0 && <span className="absolute -top-2 -right-2 grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] text-white">{unread}</span>}</span>}>
      {(close) => (
        <>
          <div className="flex h-12 items-center justify-between border-b border-line px-4">
            <p className="text-sm font-semibold">Notifications</p>
            {unread > 0 && <Button size="sm" variant="ghost" onClick={() => toastResult(actions.markRead(), "All marked as read")}>Mark all read</Button>}
          </div>
          {mine.length === 0 ? <EmptyState title="No notifications" /> : (
            <ul className="max-h-80 divide-y divide-line overflow-y-auto">
              {mine.slice(0, 20).map((n) => (
                <li key={n.id}>
                  <Link href={n.href} onClick={() => { actions.markRead(n.id); close(); }} className={cn("block px-4 py-3 text-sm hover:bg-canvas", n.readAt ? "text-muted" : "font-medium")}>
                    {n.message}{!n.readAt && <span className="sr-only"> (unread)</span>}
                    <span className="mt-0.5 block text-xs font-normal text-muted">{formatDateTime(n.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Popover>
  );
}

function IdentityMenu() {
  const { state, me } = useStore();
  const active = state.employees.filter((e) => e.status === "active");
  return (
    <Popover label={`Account menu, ${me.name}`} trigger={
      <><Avatar name={me.name} className="size-7" /><span className="hidden text-left sm:block"><span className="block text-xs text-ink">{me.name}</span></span><ChevronDown className="size-3.5" /></>}>
      {(close) => (
        <div className="space-y-4 p-4">
          <div className="flex items-center gap-3"><Avatar name={me.name} /><div className="min-w-0"><p className="truncate text-sm font-semibold">{me.name}</p><p className="text-xs text-muted">{ROLE_LABEL[me.role]}</p></div></div>
          <Field label="View demo as" hint="Fictional identities. This is not a login.">
            <Select value={me.id} onChange={(e) => {
              const r = actions.switchIdentity(e.target.value);
              if (r.ok) { toast(`Now viewing as ${e.target.selectedOptions[0]?.text ?? "selected user"}`); close(); } else toast(r.error, true);
            }}>
              {(["admin", "hr", "manager", "employee"] as Role[]).map((role) => (
                <optgroup key={role} label={ROLE_LABEL[role]}>{active.filter((e) => e.role === role).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</optgroup>
              ))}
            </Select>
          </Field>
          <div className="flex gap-4 border-t border-line pt-3 text-sm font-medium text-primary"><Link href="/profile" onClick={close}>My profile</Link><Link href="/settings" onClick={close}>Settings</Link></div>
        </div>
      )}
    </Popover>
  );
}
