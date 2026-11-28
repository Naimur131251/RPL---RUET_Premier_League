import type { MessageKey } from "@/components/language/LanguageProvider";

/** Translate a status value (tournament/match) via the status_* keys. */
export function statusLabel(
  t: (key: MessageKey) => string,
  status: string | null | undefined
): string {
  if (!status) return "—";
  const key = `status_${status}` as MessageKey;
  const label = t(key);
  // t() falls back to the key itself when missing — detect that.
  return label === key ? status : label;
}

export function statusBadgeClass(status: string | null | undefined): string {
  switch (status) {
    case "live":
    case "registration_open":
    case "published":
      return "bg-status-green text-white";
    case "scheduled":
    case "registration_closed":
      return "bg-status-amber text-white";
    case "cancelled":
      return "bg-status-red text-white";
    case "completed":
      return "bg-navy-900 text-white dark:bg-card-elevated dark:text-foreground";
    default:
      return "bg-card-elevated text-foreground";
  }
}

/** Locale-aware date formatting (bn-BD by default); falls back to the raw value. */
export function formatDate(
  value: string | null | undefined,
  lang: string
): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  try {
    return new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", {
      dateStyle: "medium",
    }).format(date);
  } catch {
    return value;
  }
}

/** Render a verified-result score, whatever shape the result doc stored. */
export function scoreText(score: unknown): string {
  if (score == null) return "—";
  if (typeof score === "string" || typeof score === "number") return String(score);
  if (typeof score === "object") {
    const s = score as Record<string, unknown>;
    if ("teamA" in s || "teamB" in s) {
      return `${String(s.teamA ?? "—")} – ${String(s.teamB ?? "—")}`;
    }
    if ("runs" in s || "wickets" in s) {
      const parts: string[] = [];
      if (s.runs != null) parts.push(String(s.runs));
      if (s.wickets != null) parts.push(`/ ${String(s.wickets)}`);
      if (parts.length) return parts.join(" ");
    }
    try {
      return JSON.stringify(score);
    } catch {
      return "—";
    }
  }
  return String(score);
}
