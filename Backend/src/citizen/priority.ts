export const PRIORITY_ORDER = ['Low', 'Medium', 'High', 'Urgent'] as const;
export type Priority = (typeof PRIORITY_ORDER)[number];

/** Days allowed to fix a complaint of each priority */
export const DUE_DAYS: Record<Priority, number> = {
  Urgent: 2,
  High: 5,
  Medium: 10,
  Low: 20,
};

export const isPriority = (p: unknown): p is Priority =>
  typeof p === 'string' && (PRIORITY_ORDER as readonly string[]).includes(p);

/** Today's date in Dhaka (YYYY-MM-DD). Due dates are calendar dates there. */
export function dhakaToday(offsetDays = 0): string {
  const d = new Date(Date.now() + 6 * 3_600_000 + offsetDays * 86_400_000);
  return d.toISOString().slice(0, 10);
}

/** Default target date for a priority, counted from today. */
export function defaultDueDate(priority: string | undefined | null): string {
  return dhakaToday(DUE_DAYS[isPriority(priority) ? priority : 'Medium']);
}

/** Default target date for a priority, counted from the day a complaint was reported. */
export function defaultDueDateFrom(
  priority: string | undefined | null,
  reportedAt: Date,
): string {
  const days = DUE_DAYS[isPriority(priority) ? priority : 'Medium'];
  const d = new Date(
    new Date(reportedAt).getTime() + 6 * 3_600_000 + days * 86_400_000,
  );
  return d.toISOString().slice(0, 10);
}

/** The next level up, or null at Urgent. */
export function nextPriority(
  priority: string | undefined | null,
): Priority | null {
  const i = PRIORITY_ORDER.indexOf(isPriority(priority) ? priority : 'Medium');
  return i < PRIORITY_ORDER.length - 1 ? PRIORITY_ORDER[i + 1] : null;
}
