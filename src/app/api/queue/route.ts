// src/app/api/queue/route.ts

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getToday } from "@/lib/date";

// GET /api/queue
// Returns all queues for today (optionally filter by status)
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status"); // optional filter: WAITING | CALLED | DONE
  const today = getToday();

  const queues = await prisma.queue.findMany({
    where: {
      date: today,
      ...(status ? { status } : {}),
    },
    orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
  });

  return NextResponse.json(queues);
}

// POST /api/queue
// Body: { queueType: "DOCTOR" | "NURSE" }
// Creates a new queue for today — duplicate queueNo per day is prevented by DB constraint
export async function POST(req: NextRequest) {
  const body = await req.json();
  const queueType: string = (body.queueType ?? "NURSE").toUpperCase();

  if (!["DOCTOR", "NURSE"].includes(queueType)) {
    return NextResponse.json({ error: "queueType must be DOCTOR or NURSE" }, { status: 400 });
  }

  const today = getToday();

  // Use transaction to atomically get next queueNo and create queue
  // This prevents race condition where two requests get the same queueNo
  try {
    const queue = await prisma.$transaction(async (tx) => {
      // Lock query: get the last queue number for today of this type
      const lastQueue = await tx.queue.findFirst({
        where: { date: today, queueType },
        orderBy: { queueNo: "desc" },
        select: { queueNo: true },
      });

      const queueNo = (lastQueue?.queueNo ?? 0) + 1;

      // Create new queue
      return await tx.queue.create({
        data: {
          queueNo,
          queueType,
          status: "WAITING",
          priority: 100,
          origin: "OPD",
          date: today,
        },
      });
    });

    return NextResponse.json(queue, { status: 201 });
  } catch (e: any) {
    // P2002 = unique constraint violation (duplicate)
    if (e?.code === "P2002") {
      return NextResponse.json({ error: "Queue number already exists for today" }, { status: 409 });
    }
    console.error("Error creating queue:", e);
    return NextResponse.json({ error: "Failed to create queue" }, { status: 500 });
  }
}
