"use client";

import { useEffect, useRef, useState } from "react";
import { formatFCFA } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

interface AnimatedCounterProps {
  value: number;
  isCurrency?: boolean;
  suffix?: string;
  durationMs?: number;
  className?: string;
}

export function AnimatedCounter({
  value,
  isCurrency = false,
  suffix = "",
  durationMs = 950,
  className,
}: AnimatedCounterProps) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(0);
  const mountedRef = useRef(false);

  useEffect(() => {
    const startVal = mountedRef.current ? prevRef.current : 0;
    mountedRef.current = true;
    const endVal = value;
    prevRef.current = value;

    if (startVal === endVal) {
      setDisplay(endVal);
      return;
    }

    let frameId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // easeOutExpo pour une décélération douce et luxueuse
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      setDisplay(Math.round(startVal + (endVal - startVal) * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value, durationMs]);

  return (
    <span className={cn("data-num", className)}>
      {isCurrency ? formatFCFA(display) : display}
      {suffix}
    </span>
  );
}
