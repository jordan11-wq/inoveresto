"use client";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function unlockAudio(): boolean {
  const ctx = getAudioContext();
  if (!ctx) return false;
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
  return true;
}

export type AlertTone = "new_order" | "ready" | "payment" | "success";

export function playAlert(tone: AlertTone, enabled = true): void {
  if (typeof window === "undefined") return;

  // Vibration mobile (très utile dans la poche du serveur en maquis bruyant)
  if ("vibrate" in navigator) {
    try {
      if (tone === "ready") {
        navigator.vibrate([220, 90, 220, 90, 300]);
      } else if (tone === "new_order" || tone === "payment") {
        navigator.vibrate([180, 80, 180]);
      } else {
        navigator.vibrate(80);
      }
    } catch {
      // Ignore sur navigateurs ne supportant pas vibrate
    }
  }

  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const sequences: Record<AlertTone, Array<{ freq: number; start: number; dur: number }>> = {
    new_order: [
      { freq: 659.25, start: 0, dur: 0.14 },
      { freq: 880, start: 0.16, dur: 0.22 },
    ],
    ready: [
      { freq: 783.99, start: 0, dur: 0.12 },
      { freq: 987.77, start: 0.14, dur: 0.12 },
      { freq: 1174.66, start: 0.28, dur: 0.28 },
    ],
    payment: [
      { freq: 523.25, start: 0, dur: 0.1 },
      { freq: 659.25, start: 0.11, dur: 0.1 },
      { freq: 1046.5, start: 0.22, dur: 0.25 },
    ],
    success: [{ freq: 740, start: 0, dur: 0.14 }],
  };

  for (const note of sequences[tone]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(note.freq, now + note.start);
    gain.gain.setValueAtTime(0.001, now + note.start);
    gain.gain.exponentialRampToValueAtTime(0.22, now + note.start + 0.02);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      now + note.start + note.dur
    );
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + note.start);
    osc.stop(now + note.start + note.dur + 0.02);
  }
}
