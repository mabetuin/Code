/**
 * The eight chapters of the common core (cahier §5, following annex II of
 * Directive (EU) 2025/2205). Lessons and questions belong to one of them;
 * national contents too, so that practice by theme mixes both.
 */
export const THEMES = [
  "traffic",
  "driver",
  "road",
  "users",
  "accident",
  "vehicle",
  "environment",
  "assistance",
] as const;

export type Theme = (typeof THEMES)[number];

export function isTheme(value: string): value is Theme {
  return (THEMES as readonly string[]).includes(value);
}
