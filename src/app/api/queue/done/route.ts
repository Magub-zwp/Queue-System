// src/app/api/queue/done/route.ts

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// POST /api/queue/done
// Body: { queueId: number }
// เปลี่ยน status ของคิวเป็น DONE — ทำได้เฉพาะเมื่อ status เป็น CALLED
export async function POST(req: NextRequest) {
  const body = await req.json();
  const queueId: number = Number(body.queueId);

  if (!queueId || isNaN(queueId)) {
    return NextResponse.json({ error: "queueId is required" }, { status: 400 });
  }

  try {
    const queue = await prisma.queue.findUnique({ where: { id: queueId } });

    if (!queue) {
      return NextResponse.json({ error: "Queue not found" }, { status: 404 });
    }

    // BUG-05 fix: ตรวจสอบ status ก่อน — ควรเป็น CALLED เท่านั้น
    if (queue.status === "DONE") {
      return NextResponse.json(
        { error: "คิวนี้เสร็จสิ้นแล้ว" },
        { status: 409 }
      );
    }

    if (queue.status === "WAITING") {
      return NextResponse.json(
        { error: "คิวนี้ยังไม่ถูกเรียก ไม่สามารถ mark DONE ได้" },
        { status: 409 }
      );
    }

    const updated = await prisma.queue.update({
      where: { id: queueId },
      data: { status: "DONE" },
    });

    return NextResponse.json(updated);
  } catch (e) {
    console.error("Error marking done:", e);
    return NextResponse.json({ error: "Failed to mark queue as done" }, { status: 500 });
  }
}
