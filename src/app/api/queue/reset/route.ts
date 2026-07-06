// src/app/api/queue/reset/route.ts

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getToday } from "@/lib/date";

// POST /api/queue/reset
// รีเซ็ตคิวทั้งหมดของวันนี้ (ใช้สำหรับเริ่มต้นวันใหม่)
export async function POST() {
  const today = getToday();

  try {
    const deleted = await prisma.queue.deleteMany({
      where: { date: today },
    });

    return NextResponse.json({
      message: `รีเซ็ตคิววันที่ ${today} สำเร็จ`,
      deleted: deleted.count,
    });
  } catch (e) {
    console.error("Error resetting queue:", e);
    return NextResponse.json({ error: "Failed to reset queue" }, { status: 500 });
  }
}
