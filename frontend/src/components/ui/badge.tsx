import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "outline" | "danger";
}

export function Badge({ className, variant = "outline", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider",
        variant === "default" && "bg-ink text-bg border border-ink",
        variant === "outline" && "bg-elevated text-muted border border-line",
        variant === "danger" && "bg-danger/10 text-danger border border-danger/40",
        className,
      )}
      {...props}
    />
  );
}
