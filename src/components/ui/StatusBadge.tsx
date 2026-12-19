"use client";

import { cn } from "@/lib/utils/cn";

interface StatusBadgeProps {
  label: string;
  bg?: string;
  text?: string;
  dot?: string;
  pulse?: boolean;
  className?: string;
}

export function StatusBadge({
  label,
  bg = "bg-[#E6F6EC]",
  text = "text-[#15803D]",
  dot = "bg-[#16A34A]",
  pulse = false,
  className,
}: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap",
        bg,
        text,
        className
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full shrink-0",
          dot,
          pulse && "animate-ping"
        )}
      />
      {label}
    </span>
  );
}
