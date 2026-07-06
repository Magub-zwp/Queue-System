// src/app/api/queue/lab-recall/route.ts
// POST /api/queue/lab-recall
// Body: { queueId: number }
//
// Conditional Insertion Priority สำหรับ LAB_RECALL:
//   ใช้ logic เดียวกับ NURSE_ESCALATION แบบ NORMAL
//   → หาคิว DOCTOR ที่กำลัง CALLED อยู่ (ถ้ามี) แล้วคำนวณตำแหน่งที่เหมาะสม
//   → ไม่ขึ้นหน้าสุด และไม่แซงคิวที่รออยู่โดยไม่จำเป็น
//
// Flow (OPD กดเมื่อผลแล็บออก):
//  1. ตรวจสอบว่าคิวนั้น status = LAB_PENDING เท่านั้น
//  2. คำนวณ priority ด้วย Conditional Insertion Priority
//  3. Mark original queue เป็น DONE
//  4. สร้าง DOCTOR queue ใหม่ด้วย queueNo เดิม
//     origin    = "LAB_RECALL"
//     calledRoom = labRoom เดิม (hint ห้องเดิมสำหรับ display)

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getToday } from "@/lib/date";

// ─── Helper: Conditional Insertion Priority (shared logic กับ escalate) ───────
async function calcRecallPriority(queueNo: number, queueType: string, today: string): Promise<number> {
  const calledQueue = await prisma.queue.findFirst({
    where: {
      date:      today,
      queueType: queueType,
      status:    "CALLED",
    },
    orderBy: { priority: "desc" },
  });

  if (!calledQueue) {
    // ไม่มีใครกำลังตรวจ → ใช้ queueNo ตรงๆ
    return queueNo;
  }

  // มีคิวกำลัง CALLED → แทรกหลัง
  const base = Math.max(calledQueue.priority as number, queueNo - 1);
  return base + 0.5;
}

// ─── Route Handler ────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const body = await req.json();
  const queueId: number = Number(body.queueId);

  if (!queueId || isNaN(queueId)) {
    return NextResponse.json({ error: "queueId is required" }, { status: 400 });
  }

  try {
    const original = await prisma.queue.findUnique({ where: { id: queueId } });

    if (!original) {
      return NextResponse.json({ error: "Queue not found" }, { status: 404 });
    }

    if (original.status !== "LAB_PENDING") {
      return NextResponse.json(
        {
          error:
            original.status === "WAITING"
              ? "คิวนี้ยังไม่ได้ส่งแล็บ"
              : original.status === "CALLED"
              ? "คิวนี้กำลังให้บริการอยู่"
              : "คิวนี้เสร็จสิ้นแล้ว",
        },
        { status: 409 }
      );
    }

    const today = getToday();

    // คำนวณ priority ด้วย Conditional Insertion Priority
    const priority = await calcRecallPriority(original.queueNo, original.queueType, today);

    const [, recalled] = await prisma.$transaction([
      // Mark original เป็น DONE
      prisma.queue.update({
        where: { id: original.id },
        data:  { status: "DONE" },
      }),
      // สร้างคิวใหม่ด้วย queueType เดิม และ priority ที่คำนวณได้
      prisma.queue.create({
        data: {
          queueNo:    original.queueNo,
          queueType:  original.queueType,
          status:     "WAITING",
          priority,
          origin:     "LAB_RECALL",
          calledRoom: original.labRoom ?? null, // hint ห้องเดิม
          date:       today,
        },
      }),
    ]);

    return NextResponse.json(recalled, { status: 201 });
  } catch (e: unknown) {
    console.error("Error recalling lab queue:", e);
    const err = e as { code?: string };
    if (err?.code === "P2002") {
      return NextResponse.json(
        { error: "มีคิวแพทย์หมายเลขนี้อยู่แล้ววันนี้" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Failed to recall lab queue" }, { status: 500 });
  }
}
