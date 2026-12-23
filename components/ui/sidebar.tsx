"use client";
// Aceternity UI "Sidebar" (ui.aceternity.com), adapted: explicit toggle instead of hover, Lucide icons,
// next/link, and a native <dialog> drawer on mobile for focus trapping and Escape.
import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface SidebarState { open: boolean; setOpen: (open: boolean) => void; mobileOpen: boolean; setMobileOpen: (open: boolean) => void }
const SidebarContext = createContext<SidebarState | null>(null);
const useSidebar = () => {
  const c = useContext(SidebarContext);
  if (!c) throw new Error("Sidebar parts must be used inside <Sidebar>");
  return c;
};
export const Sidebar = ({ children, ...value }: SidebarState & { children: ReactNode }) => <SidebarContext value={value}>{children}</SidebarContext>;

/** `children` receives whether labels should be shown. */
export function SidebarBody({ children }: { children: (expanded: boolean) => ReactNode }) {
  const { open, mobileOpen } = useSidebar();
  const reduce = useReducedMotion();
  return (
    <>
      <motion.aside initial={false} animate={{ width: open ? 248 : 68 }} transition={{ duration: reduce ? 0 : 0.2 }}
        className="sticky top-0 hidden h-dvh shrink-0 flex-col overflow-x-hidden overflow-y-auto border-r border-line bg-white p-3 lg:flex print:hidden">
        {children(open)}
      </motion.aside>
      {mobileOpen && <MobileDrawer>{children(true)}</MobileDrawer>}
    </>
  );
}
function MobileDrawer({ children }: { children: ReactNode }) {
  const { setMobileOpen } = useSidebar();
  const ref = useRef<HTMLDialogElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);
  return (
    <dialog ref={ref} aria-label="Navigation" onCancel={(e) => { e.preventDefault(); setMobileOpen(false); }}
      onClick={(e) => { if (e.target === e.currentTarget) setMobileOpen(false); }}
      className="m-0 h-dvh max-h-none w-72 max-w-[85vw] bg-transparent p-0 backdrop:bg-ink/40 lg:hidden">
      <motion.div initial={reduce ? false : { x: "-100%" }} animate={{ x: 0 }} transition={{ duration: 0.2 }} className="relative flex h-full flex-col overflow-y-auto bg-white p-3">
        <button type="button" aria-label="Close navigation" onClick={() => setMobileOpen(false)} className="absolute top-4 right-3 rounded-lg p-2 text-muted hover:bg-canvas"><X className="size-4" /></button>
        {children}
      </motion.div>
    </dialog>
  );
}
export function SidebarLink({ href, label, icon: Icon, active, expanded }: { href: string; label: string; icon: LucideIcon; active: boolean; expanded: boolean }) {
  const { setMobileOpen } = useSidebar();
  return (
    <Link href={href} onClick={() => setMobileOpen(false)} aria-current={active ? "page" : undefined} aria-label={label} title={expanded ? undefined : label}
      className={cn("flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary",
        active ? "bg-primary-tint text-primary" : "text-muted hover:bg-canvas hover:text-ink")}>
      <Icon aria-hidden className="size-[18px] shrink-0" />{expanded && <span className="whitespace-nowrap">{label}</span>}
    </Link>
  );
}
