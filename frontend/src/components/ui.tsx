import React from "react";
import { cn } from "@/lib/utils";

export function SurfaceCard({
  className,
  elevated = false,
  children,
}: {
  className?: string;
  elevated?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-[var(--border-subtle)] p-5 shadow-sm shadow-black/15 transition-all duration-200",
        elevated ? "bg-[var(--bg-elevated)]" : "bg-[var(--bg-card)]",
        className
      )}
    >
      {children}
    </div>
  );
}

type BadgeTone = "lime" | "emerald" | "amber" | "danger" | "neutral";

const TONE_MAP: Record<BadgeTone, string> = {
  lime: "border-[#B9F568]/30 bg-[#B9F568]/10 text-[#B9F568]",
  emerald: "border-[#10B981]/30 bg-[#10B981]/15 text-[#10B981]",
  amber: "border-[#D9B878]/35 bg-[#D9B878]/15 text-[#D9B878]",
  danger: "border-red-500/35 bg-red-500/15 text-red-400",
  neutral: "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]",
};

export function StatusBadge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide",
        TONE_MAP[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const BTN_MAP: Record<ButtonVariant, string> = {
  primary:
    "bg-[#B9F568] text-[#081510] hover:bg-[#a6e650] font-semibold shadow-sm",
  secondary:
    "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[#10B981]/60",
  ghost:
    "text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]",
  danger:
    "border border-red-500/40 bg-red-500/15 text-red-300 hover:bg-red-500/25",
};

export function ActionButton({
  variant = "primary",
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
}) {
  return (
    <button
      className={cn(
        "inline-flex min-h-[38px] items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm transition-all disabled:cursor-not-allowed disabled:opacity-50 sm:px-4",
        BTN_MAP[variant],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function MetricTile({
  label,
  value,
  sublabel,
  accent = "default",
  icon,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  accent?: "default" | "lime" | "emerald" | "amber";
  icon?: React.ReactNode;
}) {
  const valueColor =
    accent === "lime"
      ? "text-[#B9F568]"
      : accent === "emerald"
        ? "text-[#10B981]"
        : accent === "amber"
          ? "text-[#D9B878]"
          : "text-[var(--text-primary)]";

  return (
    <SurfaceCard className="min-w-0 p-4">
      <div className="flex items-center justify-between gap-2 text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
        <span className="truncate">{label}</span>
        {icon && <span className="shrink-0 opacity-80">{icon}</span>}
      </div>
      <div className={cn("font-display mt-2 text-xl font-bold tracking-tight xl:text-2xl", valueColor)}>
        {value}
      </div>
      {sublabel && <p className="mt-1 text-xs text-[var(--text-muted)]">{sublabel}</p>}
    </SurfaceCard>
  );
}
