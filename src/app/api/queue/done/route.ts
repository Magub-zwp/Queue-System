// src/app/api/queue/done/route.ts

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// POST /api/queue/done
// Body: { queueId: number }
export async function POST(req: NextRequest) {
  const body = await req.json();
  const queueId: number = Number(body.queueId);

  if (!queueId) {
    return NextResponse.json({ error: "queueId is required" }, { status: 400 });
  }

  const queue = await prisma.queue.findUnique({ where: { id: queueId } });
  if (!queue) {
    return NextResponse.json({ error: "Queue not found" }, { status: 404 });
  }

  const updated = await prisma.queue.update({
    where: { id: queueId },
    data: { status: "DONE" },
  });

  return NextResponse.json(updated);
}
