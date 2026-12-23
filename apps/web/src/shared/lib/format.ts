export const LOCALE = "id-ID";

const dateFormat = new Intl.DateTimeFormat(LOCALE, {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const dateTimeFormat = new Intl.DateTimeFormat(LOCALE, {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** "2026-10-09" → "09 Okt 2026". Read as a local date, not UTC, so the day never shifts. */
export function formatDate(value: string): string {
  return dateFormat.format(new Date(`${value}T00:00:00`));
}

/** An ISO timestamp from the API → "09 Okt 2026, 14.30" in the browser's time zone. */
export function formatDateTime(value: string): string {
  return dateTimeFormat.format(new Date(value));
}

/** Avatar initials: the first letter of the first two words, "?" for a blank name. */
export function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?"
  );
}
