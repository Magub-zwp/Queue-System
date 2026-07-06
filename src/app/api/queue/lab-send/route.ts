// src/app/api/queue/lab-send/route.ts
// POST /api/queue/lab-send
// Body: { queueId: number }
//
// Flow:
//  1. ตรวจสอบว่าคิวนั้น status = CALLED เท่านั้น
//  2. เปลี่ยนสถานะเป็น LAB_PENDING
//  3. บันทึก labRoom = ห้องที่กำลังให้บริการ (เพื่อ recall กลับห้องเดิม)

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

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

    if (queue.status !== "CALLED") {
      return NextResponse.json(
        {
          error:
            queue.status === "WAITING"
              ? "คิวนี้ยังไม่ถูกเรียก ต้องเรียกคิวก่อนจึงจะส่งแล็บได้"
              : queue.status === "LAB_PENDING"
              ? "คิวนี้อยู่ระหว่างรอผลแล็บอยู่แล้ว"
              : "คิวนี้เสร็จสิ้นแล้ว ไม่สามารถส่งแล็บได้",
        },
        { status: 409 }
      );
    }

    const updated = await prisma.queue.update({
      where: { id: queueId },
      data: {
        status: "LAB_PENDING",
        labRoom: queue.calledRoom, // จำห้องเดิมไว้ส่ง recall กลับ
      },
    });

    return NextResponse.json(updated);
  } catch (e) {
    console.error("Error sending to lab:", e);
    return NextResponse.json({ error: "Failed to send to lab" }, { status: 500 });
  }
}
