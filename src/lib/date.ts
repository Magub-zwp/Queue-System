// src/lib/date.ts

/**
 * คืนวันที่ปัจจุบันในรูปแบบ YYYY-MM-DD โดย lock timezone เป็น Asia/Bangkok
 * ป้องกันปัญหาวันผิดเมื่อ deploy บน server ที่ timezone ไม่ใช่ไทย
 */
export function getToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  // → "2026-05-01"
}
