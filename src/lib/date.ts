// src/lib/date.ts

/**
 * Returns today's date in YYYY-MM-DD format using local server time
 * NOTE: For hospital deployments, ensure server timezone is set correctly
 * Use TZ environment variable to set hospital's timezone, e.g., TZ=Asia/Bangkok
 */
export function getToday(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
