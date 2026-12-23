"use client";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ComponentProps, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Inbox, X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/domain";
import type { Result } from "@/lib/types";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const variants = {
  primary: "bg-primary text-white hover:bg-primary-dark",
  secondary: "border border-line bg-white text-ink hover:bg-canvas",
  ghost: "text-muted hover:bg-canvas hover:text-ink",
  danger: "bg-danger text-white hover:opacity-90",
};
export function Button({ variant = "primary", size = "md", className, type = "button", ...p }:
  ComponentProps<"button"> & { variant?: keyof typeof variants; size?: "sm" | "md" }) {
  return <button type={type} className={cn("inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50",
    size === "sm" ? "h-8 px-2.5 text-xs" : "h-9 px-3.5 text-sm", variants[variant], focus, className)} {...p} />;
}
const control = cn("w-full rounded-lg border border-line bg-white px-3 text-sm text-ink placeholder:text-muted disabled:bg-canvas disabled:text-muted", focus);
export const Input = ({ className, ...p }: ComponentProps<"input">) => <input className={cn(control, "h-9", className)} {...p} />;
export const Select = ({ className, ...p }: ComponentProps<"select">) => <select className={cn(control, "h-9", className)} {...p} />;
export const Textarea = ({ className, ...p }: ComponentProps<"textarea">) => <textarea rows={3} className={cn(control, "py-2", className)} {...p} />;
/** Wraps one control in its label, so no ids are needed. */
export const Field = ({ label, hint, required, className, children }: { label: string; hint?: string; required?: boolean; className?: string; children: ReactNode }) => (
  <label className={cn("block space-y-1.5", className)}>
    <span className="block text-xs font-medium text-ink">{label}{required && <span className="text-danger"> *</span>}</span>
    {children}
    {hint && <span className="block text-xs text-muted">{hint}</span>}
  </label>
);
export const FormError = ({ children }: { children?: ReactNode }) =>
  children ? <p role="alert" className="rounded-lg bg-danger-tint px-3 py-2 text-sm text-danger">{children}</p> : null;

export const Card = ({ className, ...p }: ComponentProps<"section">) =>
  <section className={cn("min-w-0 rounded-2xl border border-line bg-white p-5", className)} {...p} />;
export const CardHeader = ({ title, description, action }: { title: string; description?: string; action?: ReactNode }) => (
  <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
    <div><h2 className="text-base font-semibold text-ink">{title}</h2>{description && <p className="mt-0.5 text-xs text-muted">{description}</p>}</div>
    {action}
  </div>
);
export const PageHeader = ({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) => (
  <div className="flex flex-wrap items-end justify-between gap-4">
    <div><h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>{description && <p className="mt-1 text-sm text-muted">{description}</p>}</div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);
export const StatCard = ({ label, value, hint, icon: Icon }: { label: string; value: ReactNode; hint?: string; icon: LucideIcon }) => (
  <Card>
    <div className="flex items-center justify-between gap-2"><p className="text-xs font-medium text-muted">{label}</p><Icon aria-hidden className="size-4 text-primary" /></div>
    <p className="mt-3 text-2xl font-semibold tabular-nums text-ink">{value}</p>
    {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
  </Card>
);
export const Avatar = ({ name, className }: { name: string; className?: string }) => (
  <span aria-hidden className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-tint text-xs font-semibold text-primary", className)}>{initials(name)}</span>
);
const TONES: Record<string, string> = {
  Present: "ok", Approved: "ok", active: "ok", Pending: "warn", Draft: "warn", "In progress": "info", "On leave": "info",
  Unrecorded: "warn", Absent: "bad", Rejected: "bad",
};
const TONE_CLASS: Record<string, string> = { ok: "bg-success-tint text-success", warn: "bg-warning-tint text-warning", bad: "bg-danger-tint text-danger", info: "bg-primary-tint text-primary" };
export const StatusBadge = ({ status }: { status: string }) => (
  <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap capitalize", TONE_CLASS[TONES[status] ?? ""] ?? "bg-slate-100 text-muted")}>{status}</span>
);
export const EmptyState = ({ title, description, action }: { title: string; description?: string; action?: ReactNode }) => (
  <div className="flex flex-col items-center gap-1 px-4 py-10 text-center">
    <Inbox aria-hidden className="mb-2 size-6 text-muted" /><p className="text-sm font-medium text-ink">{title}</p>
    {description && <p className="text-xs text-muted">{description}</p>}{action && <div className="mt-3">{action}</div>}
  </div>
);

export interface Column<T> { header: string; cell: (row: T) => ReactNode; align?: "right"; className?: string }
/** Scrolls horizontally inside itself and paginates. Put it in <Card className="p-0 overflow-hidden">. */
export function DataTable<T extends { id: string }>({ columns, rows, empty, pageSize = 10, caption }:
  { columns: Column<T>[]; rows: T[]; empty: ReactNode; pageSize?: number; caption: string }) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const at = Math.min(page, pages - 1);
  if (!rows.length) return <>{empty}</>;
  return (
    <div>
      <div className="relative overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="border-b border-line bg-canvas text-xs text-muted">
            <tr>{columns.map((c, i) => <th key={i} scope="col" className={cn("px-4 py-2.5 font-medium whitespace-nowrap", c.align === "right" && "text-right")}>{c.header}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.slice(at * pageSize, (at + 1) * pageSize).map((r) => (
              <tr key={r.id} className="hover:bg-canvas/60">
                {columns.map((c, i) => <td key={i} className={cn("px-4 py-3 whitespace-nowrap text-ink", c.align === "right" && "text-right tabular-nums", c.className)}>{c.cell(r)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-xs text-muted">
          <span>{at * pageSize + 1}–{Math.min(rows.length, (at + 1) * pageSize)} of {rows.length}</span>
          <div className="flex gap-1">
            <Button size="sm" variant="secondary" aria-label="Previous page" disabled={at === 0} onClick={() => setPage(at - 1)}><ChevronLeft className="size-4" /></Button>
            <Button size="sm" variant="secondary" aria-label="Next page" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}><ChevronRight className="size-4" /></Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Mount conditionally: {open && <Dialog …/>}. That also resets form state on each open. */
export function Dialog({ title, description, onClose, children, wide }: { title: string; description?: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { if (e.target !== e.currentTarget) return; e.preventDefault(); onClose(); }}
      className={cn("m-auto max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl border border-line bg-white p-0 text-ink shadow-xl backdrop:bg-ink/40", wide ? "max-w-2xl" : "max-w-md")}>
      <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 print:hidden">
        <div><h2 id={id} className="text-base font-semibold">{title}</h2>{description && <p className="mt-0.5 text-xs text-muted">{description}</p>}</div>
        <Button size="sm" variant="ghost" aria-label="Close dialog" onClick={onClose}><X className="size-4" /></Button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  );
}
export const DialogActions = ({ children }: { children: ReactNode }) => <div className="flex justify-end gap-2 pt-2 print:hidden">{children}</div>;
/** Runs `action`; shows its error inline or closes and toasts. `reasonLabel` adds a required text box passed to `action`. */
export function ConfirmDialog({ title, description, confirmLabel, danger, reasonLabel, success, action, onClose }: {
  title: string; description: string; confirmLabel: string; danger?: boolean; reasonLabel?: string; success: string; action: (reason: string) => Result; onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  return (
    <Dialog title={title} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const r = action(reason); if (r.ok) { toast(success); onClose(); } else setError(r.error); }}>
        <p className="text-sm text-muted">{description}</p>
        {reasonLabel && <Field label={reasonLabel} required><Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} /></Field>}
        <FormError>{error}</FormError>
        <DialogActions><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" variant={danger ? "danger" : "primary"}>{confirmLabel}</Button></DialogActions>
      </form>
    </Dialog>
  );
}

// ---------- Toasts ----------
interface Toast { id: number; message: string; error: boolean }
let toasts: Toast[] = [];
let nextId = 0;
const NONE: Toast[] = [];
const subs = new Set<() => void>();
const setToasts = (t: Toast[]) => { toasts = t; subs.forEach((f) => f()); };
export function toast(message: string, error = false) {
  const id = nextId++;
  setToasts([...toasts, { id, message, error }].slice(-3));
  setTimeout(() => setToasts(toasts.filter((t) => t.id !== id)), 4000);
}
/** For one-click actions: toast either the success message or the error. */
export const toastResult = (r: Result, success: string) => (r.ok ? toast(success) : toast(r.error, true));
export function Toaster() {
  const list = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => toasts, () => NONE);
  return (
    <div role="status" className="pointer-events-none fixed right-4 bottom-4 left-4 z-50 flex flex-col items-end gap-2 print:hidden">
      {list.map((t) => <p key={t.id} className={cn("max-w-sm rounded-lg px-4 py-2.5 text-sm text-white shadow-lg", t.error ? "bg-danger" : "bg-ink")}>{t.message}</p>)}
    </div>
  );
}
