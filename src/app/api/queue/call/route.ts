// src/app/api/queue/call/route.ts

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getToday } from "@/lib/date";

// POST /api/queue/call
// Body: { room: string, role: "DOCTOR" | "NURSE" }
//
// Doctor logic: ลองหา DOCTOR queue ก่อน → ถ้าไม่มีค่อย fallback ไป NURSE
// Nurse logic:  NURSE queue เท่านั้น
//
// BUG-06 fix: ใช้ transaction + optimistic lock ป้องกันห้อง 2 และ 3 เรียกคิวเดียวกัน
export async function POST(req: NextRequest) {
  const body = await req.json();
  const room: string = String(body.room ?? "").trim();
  const role: string = (body.role ?? "NURSE").toUpperCase();
  const helpDoctor: boolean = body.helpDoctor === true;

  if (!room) {
    return NextResponse.json({ error: "room is required" }, { status: 400 });
  }
  if (!["DOCTOR", "NURSE"].includes(role)) {
    return NextResponse.json({ error: "role must be DOCTOR or NURSE" }, { status: 400 });
  }

  const today = getToday();
  const baseOrder = [{ priority: "asc" as const }, { createdAt: "asc" as const }];

  try {
    const updated = await prisma.$transaction(async (tx) => {
      let queue = null;

      if (role === "DOCTOR") {
        // ลองหา DOCTOR ก่อน
        queue = await tx.queue.findFirst({
          where: { date: today, status: "WAITING", queueType: "DOCTOR" },
          orderBy: baseOrder,
        });
        // Fallback → NURSE ถ้า DOCTOR ว่าง
        if (!queue) {
          queue = await tx.queue.findFirst({
            where: { date: today, status: "WAITING", queueType: "NURSE" },
            orderBy: baseOrder,
          });
        }
      } else {
        // Nurse logic
        queue = await tx.queue.findFirst({
          where: { date: today, status: "WAITING", queueType: "NURSE" },
          orderBy: baseOrder,
        });
        
        // ถ้าเปิดโหมดช่วยหมอ (helpDoctor) และคิว NURSE ว่าง -> ไปดึง DOCTOR
        if (!queue && helpDoctor) {
          queue = await tx.queue.findFirst({
            where: { date: today, status: "WAITING", queueType: "DOCTOR" },
            orderBy: baseOrder,
          });
        }
      }

      if (!queue) return null;

      // Optimistic lock: update เฉพาะถ้า status ยังเป็น WAITING อยู่
      // ถ้า row นี้ถูกห้องอื่นแย่งไปก่อน → updateMany จะได้ count = 0
      const result = await tx.queue.updateMany({
        where: { id: queue.id, status: "WAITING" },
        data: { status: "CALLED", calledRoom: room },
      });

      if (result.count === 0) {
        // ถูก race แล้ว — return null ให้ retry หรือแจ้ง error
        return null;
      }

      // คืน record ที่ update แล้ว
      return await tx.queue.findUnique({ where: { id: queue.id } });
    });

    if (!updated) {
      return NextResponse.json(
        { error: "ไม่มีคิวในขณะนี้ หรือคิวถูกเรียกไปแล้ว กรุณาลองใหม่" },
        { status: 404 }
      );
    }

    return NextResponse.json(updated);
  } catch (e) {
    console.error("Error calling queue:", e);
    return NextResponse.json({ error: "Failed to call queue" }, { status: 500 });
  }
}
