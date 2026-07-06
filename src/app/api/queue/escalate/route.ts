// src/app/api/queue/escalate/route.ts
// POST /api/queue/escalate
// Body: { queueId: number, urgency?: "URGENT" | "NORMAL" }
//
// Conditional Insertion Priority Algorithm:
//
//   urgency = "URGENT"
//     → priority = 0.0  (ขึ้นหน้าสุด ใช้เฉพาะฉุกเฉินจริงๆ)
//
//   urgency = "NORMAL" (default)
//     → กรณี A: ไม่มีคิวที่กำลัง CALLED
//         priority = original.queueNo   เช่น ส่งคิว 016 → priority 16.0
//         ผล: เรียง 012, 013, [016], 017, 018 ✅
//
//     → กรณี B: มีคิวกำลัง CALLED อยู่ (หมอกำลังตรวจ)
//         base     = max(calledQueue.priority, original.queueNo - 1)
//         priority = base + 0.5
//         เช่น CALLED=017(17.0), ส่ง 016 → max(17.0, 15)+0.5 = 17.5
//         ผล: เรียง [017 CALLED], [016 → 17.5], 018, 019 ✅
//
// Flow:
//  1. ตรวจสอบว่าคิวนั้น status = CALLED และเป็น NURSE type
//  2. คำนวณ priority ด้วย Algorithm ด้านบน
//  3. Mark original NURSE queue เป็น DONE
//  4. สร้าง DOCTOR queue ใหม่ด้วย queueNo เดิม + priority ที่คำนวณได้

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getToday } from "@/lib/date";

// ─── Helper: Conditional Insertion Priority ──────────────────────────────────
//
// คืนค่า priority (Float) ที่ถูกต้องสำหรับ NURSE_ESCALATION แบบ NORMAL
// โดยอ่านคิว DOCTOR ที่กำลัง CALLED อยู่ในปัจจุบัน (ถ้ามี)
async function calcNormalEscalationPriority(
  queueNo: number,
  today: string
): Promise<number> {
  // หาคิว DOCTOR ที่ CALLED ล่าสุด (priority สูงสุด = ตัวเลขมากที่สุดที่ถูกเรียก)
  const calledQueue = await prisma.queue.findFirst({
    where: {
      date:      today,
      queueType: "DOCTOR",
      status:    "CALLED",
    },
    orderBy: { priority: "desc" }, // หากมีหลายห้อง ให้ใช้ตัวที่มี priority สูงสุด
  });

  if (!calledQueue) {
    // กรณี A: ไม่มีใครกำลังตรวจ → ใช้ queueNo ตรงๆ
    // ตัวอย่าง: ส่งคิว 016 ขณะคิวรอ 017, 018
    //   priority = 16.0 → เรียง: 016(16.0), 017(17.0), 018(18.0) ✅
    return queueNo;
  }

  // กรณี B: มีคิวกำลัง CALLED อยู่
  // base = ค่าที่มากกว่าระหว่าง priority ของคิวที่กำลังตรวจ กับ queueNo-1
  //   → ป้องกันกรณีที่ queueNo น้อยกว่าคิวที่กำลังตรวจ
  //      เช่น ส่งคิว 016 ขณะ CALLED=017 → max(17.0, 15)+0.5 = 17.5 (หลัง 017)
  //   → และกรณีที่ queueNo มากกว่า เช่น ส่งคิว 020 ขณะ CALLED=017
  //      → max(17.0, 19)+0.5 = 19.5 (อยู่หลัง 019 ที่รออยู่) ✅
  const base = Math.max(calledQueue.priority as number, queueNo - 1);
  return base + 0.5;
}

// ─── Route Handler ────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const body = await req.json();
  const queueId: number = Number(body.queueId);
  const urgency: "URGENT" | "NORMAL" =
    body.urgency === "URGENT" ? "URGENT" : "NORMAL";

  if (!queueId || isNaN(queueId)) {
    return NextResponse.json({ error: "queueId is required" }, { status: 400 });
  }

  try {
    const original = await prisma.queue.findUnique({ where: { id: queueId } });

    if (!original) {
      return NextResponse.json({ error: "Queue not found" }, { status: 404 });
    }

    if (original.queueType === "DOCTOR") {
      return NextResponse.json(
        { error: "คิวนี้เป็นประเภทแพทย์อยู่แล้ว" },
        { status: 400 }
      );
    }

    if (original.status !== "CALLED") {
      return NextResponse.json(
        {
          error:
            original.status === "WAITING"
              ? "คิวนี้ยังไม่ถูกเรียก ต้องเรียกคิวก่อนจึงจะส่งต่อได้"
              : "คิวนี้เสร็จสิ้นแล้ว ไม่สามารถส่งต่อได้",
        },
        { status: 409 }
      );
    }

    const today = getToday();

    // ── คำนวณ priority ด้วย Conditional Insertion Priority ──────────────────
    let priority: number;

    if (urgency === "URGENT") {
      // ฉุกเฉินจริงๆ → ขึ้นหน้าสุด
      priority = 0.0;
    } else {
      // NORMAL → คำนวณตาม queueNo และสถานะคิวปัจจุบัน
      priority = await calcNormalEscalationPriority(original.queueNo, today);
    }

    // ── Transaction: DONE original + CREATE doctor queue ─────────────────────
    const [, escalated] = await prisma.$transaction([
      prisma.queue.update({
        where: { id: original.id },
        data:  { status: "DONE" },
      }),
      prisma.queue.create({
        data: {
          queueNo:   original.queueNo,
          queueType: "DOCTOR",
          status:    "WAITING",
          priority,
          origin:    "NURSE_ESCALATION",
          date:      today,
        },
      }),
    ]);

    return NextResponse.json(
      { ...escalated, urgency, priority },
      { status: 201 }
    );
  } catch (e: unknown) {
    console.error("Error escalating queue:", e);
    const err = e as { code?: string };
    if (err?.code === "P2002") {
      return NextResponse.json(
        { error: "มีคิวแพทย์หมายเลขนี้อยู่แล้ววันนี้" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Failed to escalate queue" }, { status: 500 });
  }
}
