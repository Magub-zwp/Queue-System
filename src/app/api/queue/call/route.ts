// src/app/api/queue/call/route.ts

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getToday } from "@/lib/date";

// POST /api/queue/call
// Body: { room: string, role: "DOCTOR" | "NURSE" }
//
// Doctor logic: try DOCTOR queue first → fallback to NURSE if empty
// Nurse logic:  NURSE queue only
export async function POST(req: NextRequest) {
  const body = await req.json();
  const room: string = body.room;
  const role: string = (body.role ?? "NURSE").toUpperCase();

  if (!room) {
    return NextResponse.json({ error: "room is required" }, { status: 400 });
  }

  const today = getToday();
  const baseFilter = { date: today, status: "WAITING" };
  const baseOrder = [{ priority: "asc" as const }, { createdAt: "asc" as const }];

  let queue = null;

  if (role === "DOCTOR") {
    // Step 1: Try DOCTOR queue
    queue = await prisma.queue.findFirst({
      where: { ...baseFilter, queueType: "DOCTOR" },
      orderBy: baseOrder,
    });

    // Step 2: Fallback to NURSE if no DOCTOR queue
    if (!queue) {
      queue = await prisma.queue.findFirst({
        where: { ...baseFilter, queueType: "NURSE" },
        orderBy: baseOrder,
      });
    }
  } else {
    // Nurse: NURSE only
    queue = await prisma.queue.findFirst({
      where: { ...baseFilter, queueType: "NURSE" },
      orderBy: baseOrder,
    });
  }

  if (!queue) {
    return NextResponse.json({ error: "No queue available" }, { status: 404 });
  }

  const updated = await prisma.queue.update({
    where: { id: queue.id },
    data: {
      status: "CALLED",
      calledRoom: room,
    },
  });

  return NextResponse.json(updated);
}
