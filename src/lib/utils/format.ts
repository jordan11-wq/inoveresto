/**
 * Formatage des montants en FCFA (Côte d'Ivoire)
 * Exemple : 15000 -> "15 000 F"
 */
export function formatFCFA(amount: number, showSuffix = true): string {
  const rounded = Math.round(amount);
  const formatted = rounded
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, "\u202F");
  return showSuffix ? `${formatted} F` : formatted;
}

export function formatTime(isoDate?: string | null): string {
  if (!isoDate) return "—";
  const d = new Date(isoDate);
  return d.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDateTime(isoDate?: string | null): string {
  if (!isoDate) return "—";
  const d = new Date(isoDate);
  return d.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatElapsed(fromIso: string, nowMs: number = Date.now()): {
  label: string;
  minutes: number;
  seconds: number;
} {
  const diffSec = Math.max(
    0,
    Math.floor((nowMs - new Date(fromIso).getTime()) / 1000)
  );
  const minutes = Math.floor(diffSec / 60);
  const seconds = diffSec % 60;
  const label = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(
    2,
    "0"
  )}`;
  return { label, minutes, seconds };
}

export function generateId(prefix = "id"): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 11)}_${Date.now().toString(36)}`;
}
