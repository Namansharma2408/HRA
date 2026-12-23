"use client";
// Aceternity UI "Background Gradient" (ui.aceternity.com), recoloured to the app's indigo accent.
import type { ReactNode } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

const GRADIENT = "bg-[radial-gradient(circle_farthest-side_at_0_100%,#a5b4fc,transparent),radial-gradient(circle_farthest-side_at_100%_0,#818cf8,transparent),radial-gradient(circle_farthest-side_at_100%_100%,#c7d2fe,transparent),radial-gradient(circle_farthest-side_at_0_0,#4f46e5,#a5b4fc)]";

export function BackgroundGradient({ children, className, containerClassName, animate = true }: {
  children?: ReactNode; className?: string; containerClassName?: string; animate?: boolean;
}) {
  const motionProps = animate ? {
    initial: { backgroundPosition: "0 50%" },
    animate: { backgroundPosition: ["0 50%", "100% 50%", "0 50%"] },
    transition: { duration: 5, repeat: Infinity, repeatType: "reverse" as const },
    style: { backgroundSize: "400% 400%" },
  } : {};
  return (
    <div className={cn("group relative p-0.5", containerClassName)}>
      <motion.div aria-hidden {...motionProps} className={cn("absolute inset-0 rounded-2xl opacity-20 blur-lg", GRADIENT)} />
      <motion.div aria-hidden {...motionProps} className={cn("absolute inset-0 rounded-2xl", GRADIENT)} />
      <div className={cn("relative rounded-[14px] bg-white", className)}>{children}</div>
    </div>
  );
}
