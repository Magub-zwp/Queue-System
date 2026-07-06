// src/app/api/queue/route.ts
// GET  /api/queue?status=WAITING|CALLED|LAB_PENDING|DONE
// POST /api/queue  { queueType, queueNo? }

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getToday } from "@/lib/date";

const VALID_STATUSES = ["WAITING", "CALLED", "LAB_PENDING", "DONE"];

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const today  = getToday();

  if (status && !VALID_STATUSES.includes(status)) {
    return NextResponse.json(
      { error: `status must be one of: ${VALID_STATUSES.join(", ")}` },
      { status: 400 }
    );
  }

  try {
    const queues = await prisma.queue.findMany({
      where: {
        date: today,
        ...(status ? { status } : {}),
      },
      orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
    });

    return NextResponse.json(queues);
  } catch (e) {
    console.error("Error fetching queues:", e);
    return NextResponse.json({ error: "Failed to fetch queues" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const queueType: string = (body.queueType ?? "NURSE").toUpperCase();
  const manualNo: number | undefined =
    body.queueNo != null && !isNaN(Number(body.queueNo))
      ? Number(body.queueNo)
      : undefined;

  if (!["DOCTOR", "NURSE"].includes(queueType)) {
    return NextResponse.json(
      { error: "queueType must be DOCTOR or NURSE" },
      { status: 400 }
    );
  }

  if (manualNo !== undefined && (manualNo < 1 || manualNo > 999)) {
    return NextResponse.json(
      { error: "queueNo must be between 1 and 999" },
      { status: 400 }
    );
  }

  const today = getToday();

  try {
    const queue = await prisma.$transaction(async (tx) => {
      if (manualNo !== undefined) {
        const existing = await tx.queue.findFirst({
          where: { date: today, queueType, queueNo: manualNo },
        });
        if (existing) {
          throw Object.assign(new Error("duplicate"), { code: "P2002" });
        }
        return await tx.queue.create({
          data: {
            queueNo:   manualNo,
            queueType,
            status:    "WAITING",
            priority:  manualNo,  // Conditional Insertion Priority: priority = queueNo
            origin:    "OPD",
            date:      today,
          },
        });
      } else {
        const rows = await tx.$queryRaw<{ maxNo: number | null }[]>`
          SELECT MAX(queueNo) as maxNo
          FROM Queue
          WHERE date = ${today}
            AND queueType = ${queueType}
          FOR UPDATE
        `;
        const queueNo = (rows[0]?.maxNo ?? 0) + 1;

        return await tx.queue.create({
          data: {
            queueNo,
            queueType,
            status:   "WAITING",
            priority: queueNo,  // Conditional Insertion Priority: priority = queueNo
            origin:   "OPD",
            date:     today,
          },
        });
      }
    });

    return NextResponse.json(queue, { status: 201 });
  } catch (e: unknown) {
    const err = e as { code?: string };
    if (err?.code === "P2002") {
      return NextResponse.json(
        { error: "หมายเลขคิวนี้ถูกใช้ไปแล้ววันนี้" },
        { status: 409 }
      );
    }
    console.error("Error creating queue:", e);
    return NextResponse.json({ error: "Failed to create queue" }, { status: 500 });
  }
}
