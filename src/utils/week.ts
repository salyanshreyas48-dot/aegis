/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Computes the ISO-8601 week ID (e.g., "2026-W50") in the user's local timezone.
 * Weeks start on Monday. Uses UTC date math after normalizing local calendar day to avoid DST drift.
 */
export function getWeekId(date: Date = new Date()): string {
  const utcDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = utcDate.getUTCDay() || 7; // Monday = 1 ... Sunday = 7
  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - dayNum); // Nearest Thursday determines ISO year & week
  const yearStart = new Date(Date.UTC(utcDate.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utcDate.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${utcDate.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getPreviousWeekId(date: Date = new Date()): string {
  const prev = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 7);
  return getWeekId(prev);
}

/**
 * Returns formatted Monday–Sunday date range string for the ISO week containing `date`.
 */
export function getWeekDateRange(date: Date = new Date()): string {
  const dayNum = date.getDay() || 7; // Monday = 1 ... Sunday = 7
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - (dayNum - 1));
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  const fmt = (d: Date) =>
    d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return `${fmt(monday)} – ${fmt(sunday)}`;
}

/**
 * Returns human-readable time remaining until next Monday 00:00:00 in local timezone.
 */
export function getTimeUntilMondayReset(now: Date = new Date()): string {
  const day = now.getDay(); // 0=Sun, 1=Mon, ... 6=Sat
  const daysUntilMonday = day === 0 ? 1 : 8 - day;
  const nextMonday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysUntilMonday,
    0,
    0,
    0,
    0
  );
  const diffMs = Math.max(0, nextMonday.getTime() - now.getTime());
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  return `${days}d ${hours}h ${mins}m`;
}
