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
// Body: { queueType: "DOCTOR" | "NURSE", queueNo?: number }
// Creates a new queue for today
export async function POST(req: NextRequest) {
  const body = await req.json();
  const queueType: string = (body.queueType ?? "NURSE").toUpperCase();
  const manualQueueNo: number | undefined = body.queueNo;

  if (!["DOCTOR", "NURSE"].includes(queueType)) {
    return NextResponse.json({ error: "queueType must be DOCTOR or NURSE" }, { status: 400 });
  }

  const today = getToday();

  try {
    const queue = await prisma.$transaction(async (tx) => {
      // If manual queue number provided, use it
      if (manualQueueNo !== undefined) {
        // Check if this queue number already exists for this queueType on this date
        const existingQueue = await tx.queue.findFirst({
          where: {
            queueNo: manualQueueNo,
            queueType,
            date: today,
          },
        });

        if (existingQueue) {
          throw new Error(`Queue number ${manualQueueNo} already exists`);
        }

        return await tx.queue.create({
          data: {
            queueNo: manualQueueNo,
            queueType,
            status: "WAITING",
            priority: 100,
            origin: "OPD",
            date: today,
          },
        });
      }

      // Otherwise auto-increment
      const lastQueue = await tx.queue.findFirst({
        where: { date: today, queueType },
        orderBy: { queueNo: "desc" },
        select: { queueNo: true },
      });

      const queueNo = (lastQueue?.queueNo ?? 0) + 1;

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
    if (e.message.includes("Queue number")) {
      return NextResponse.json({ error: e.message }, { status: 409 });
    }
    console.error("Error creating queue:", e);
    return NextResponse.json({ error: "Failed to create queue" }, { status: 500 });
  }
}
