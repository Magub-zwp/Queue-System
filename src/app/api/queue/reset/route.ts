// src/app/api/queue/reset/route.ts

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getToday } from "@/lib/date";

// POST /api/queue/reset
// Deletes all queues for today to reset queue numbers
export async function POST(req: NextRequest) {
  const today = getToday();

  try {
    const deleted = await prisma.queue.deleteMany({
      where: { date: today },
    });

    return NextResponse.json({
      message: `Reset successful. Deleted ${deleted.count} queues for ${today}. Queue numbers will restart from 1.`,
      deletedCount: deleted.count,
    });
  } catch (e: any) {
    console.error("Error resetting queues:", e);
    return NextResponse.json({ error: "Failed to reset queues" }, { status: 500 });
  }
}
