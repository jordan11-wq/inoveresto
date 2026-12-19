"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import { playAlert, unlockAudio } from "@/lib/utils/sound";
import { cn } from "@/lib/utils/cn";

export function SoundToggleButton({ className }: { className?: string }) {
  const { soundEnabled, setSoundEnabled } = useInovResto();

  const toggle = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (next) {
      unlockAudio();
      playAlert("success", true);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold transition active:scale-95",
        soundEnabled
          ? "border-brand-200 bg-brand-50 text-brand-800"
          : "border-[#E5E7E6] bg-white text-ink-500",
        className
      )}
      title={soundEnabled ? "Son & vibration actifs" : "Son coupé"}
    >
      {soundEnabled ? (
        <Volume2 className="h-4 w-4 text-brand-700" />
      ) : (
        <VolumeX className="h-4 w-4 text-ink-400" />
      )}
      <span className="hidden sm:inline">
        {soundEnabled ? "Son actif" : "Son coupé"}
      </span>
    </button>
  );
}
