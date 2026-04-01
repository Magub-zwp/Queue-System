// src/app/api/queue/escalate/route.ts

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getToday } from "@/lib/date";

// POST /api/queue/escalate
// Body: { queueId: number }
//
// Flow:
//  1. Mark original NURSE queue as DONE
//  2. Create a new DOCTOR queue with same queueNo and priority = 0 (highest)
export async function POST(req: NextRequest) {
  const body = await req.json();
  const queueId: number = Number(body.queueId);

  if (!queueId) {
    return NextResponse.json({ error: "queueId is required" }, { status: 400 });
  }

  const original = await prisma.queue.findUnique({ where: { id: queueId } });

  if (!original) {
    return NextResponse.json({ error: "Queue not found" }, { status: 404 });
  }

  if (original.queueType === "DOCTOR") {
    return NextResponse.json({ error: "Queue is already a DOCTOR type" }, { status: 400 });
  }

  const today = getToday();

  try {
    // Use a transaction to ensure both operations succeed together
    const [, escalated] = await prisma.$transaction([
      // Mark original as DONE
      prisma.queue.update({
        where: { id: original.id },
        data: { status: "DONE" },
      }),
      // Create new DOCTOR queue with priority 0 = highest
      prisma.queue.create({
        data: {
          queueNo: original.queueNo,
          queueType: "DOCTOR",
          status: "WAITING",
          priority: 0,           // 0 = escalated, highest priority
          origin: "NURSE_ESCALATION",
          date: today,
        },
      }),
    ]);

    return NextResponse.json(escalated, { status: 201 });
  } catch (e: any) {
    console.error("Error escalating queue:", e);
    
    if (e?.code === "P2002") {
      return NextResponse.json(
        { error: "DOCTOR queue with this number already exists today" },
        { status: 409 }
      );
    }
    
    return NextResponse.json(
      { error: "Failed to escalate queue" },
      { status: 500 }
    );
  }
}
