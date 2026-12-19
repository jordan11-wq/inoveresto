"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { formatElapsed } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

interface ElapsedTimerProps {
  fromIso: string;
  warnMinutes?: number;
  dangerMinutes?: number;
  className?: string;
}

export function ElapsedTimer({
  fromIso,
  warnMinutes = 12,
  dangerMinutes = 22,
  className,
}: ElapsedTimerProps) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (now === null) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border border-[#E5E7E6] bg-[#F3F5F4] text-ink-500 px-2.5 py-1 text-xs font-bold tabular-nums",
          className
        )}
      >
        <Clock className="h-3.5 w-3.5" />
        --:--
      </span>
    );
  }

  const { label, minutes } = formatElapsed(fromIso, now);
  const tone =
    minutes >= dangerMinutes
      ? "bg-[#FEECEB] text-[#DC2626] border-[#FCA5A5]"
      : minutes >= warnMinutes
        ? "bg-[#FEF6E6] text-[#B45309] border-[#FCD34D]"
        : "bg-[#F3F5F4] text-ink-700 border-[#E5E7E6]";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold tabular-nums",
        tone,
        className
      )}
    >
      <Clock className="h-3.5 w-3.5" />
      {label}
    </span>
  );
}
