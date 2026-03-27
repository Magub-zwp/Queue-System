"use client";
// src/app/room/[id]/page.tsx

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";

type Queue = {
  id: number;
  queueNo: number;
  queueType: string;
  status: string;
  priority: number;
  origin: string;
  calledRoom: string | null;
};

// Room 1 = Doctor, Room 2 & 3 = Nurse
function getRoleFromRoom(roomId: string): "DOCTOR" | "NURSE" {
  const validRooms = ["1", "2", "3"];
  if (!validRooms.includes(roomId)) {
    console.warn(`Invalid room ID: ${roomId}, defaulting to NURSE`);
  }
  return roomId === "1" ? "DOCTOR" : "NURSE";
}

export default function RoomPage() {
  const params = useParams();
  const roomId = String(params.id);
  const role = getRoleFromRoom(roomId);
  const isDoctor = role === "DOCTOR";

  const [currentQueue, setCurrentQueue] = useState<Queue | null>(null);
  const [waitingCount, setWaitingCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [escalateSuccess, setEscalateSuccess] = useState(false);

  const fetchWaitingCount = useCallback(async () => {
    const res = await fetch("/api/queue?status=WAITING");
    const data: Queue[] = await res.json();
    
    // Logic must match /api/queue/call logic:
    // Doctor: Looks for DOCTOR first, then NURSE if empty
    // Nurse: Looks for NURSE only
    let relevant: Queue[];
    if (isDoctor) {
      // Doctor can handle both DOCTOR and NURSE, but prioritizes DOCTOR
      // Count only what they would actually call
      const doctorQueues = data.filter((q) => q.queueType === "DOCTOR");
      if (doctorQueues.length > 0) {
        relevant = doctorQueues;
      } else {
        relevant = data.filter((q) => q.queueType === "NURSE");
      }
    } else {
      // Nurse can only handle NURSE
      relevant = data.filter((q) => q.queueType === "NURSE");
    }
    setWaitingCount(relevant.length);
  }, [isDoctor]);

  useEffect(() => {
    fetchWaitingCount();
    const interval = setInterval(fetchWaitingCount, 4000);
    return () => clearInterval(interval);
  }, [fetchWaitingCount]);

  const callNext = async () => {
    setLoading(true);
    setError(null);
    setEscalateSuccess(false);

    try {
      const res = await fetch("/api/queue/call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ room: roomId, role }),
      });
      const data = await res.json();

      if (res.ok) {
        setCurrentQueue(data);
        fetchWaitingCount();
      } else {
        setError(data.error ?? "ไม่มีคิวในขณะนี้");
        setCurrentQueue(null);
      }
    } finally {
      setLoading(false);
    }
  };

  const markDone = async () => {
    if (!currentQueue) return;
    setLoading(true);
    try {
      await fetch("/api/queue/done", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ queueId: currentQueue.id }),
      });
      setCurrentQueue(null);
      fetchWaitingCount();
    } finally {
      setLoading(false);
    }
  };

  const escalate = async () => {
    if (!currentQueue) return;
    setLoading(true);
    setEscalateSuccess(false);
    setError(null);
    
    try {
      const res = await fetch("/api/queue/escalate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ queueId: currentQueue.id }),
      });
      const data = await res.json();
      
      if (res.ok) {
        setEscalateSuccess(true);
        setCurrentQueue(null);
        fetchWaitingCount();
      } else {
        // Provide specific error messages
        if (res.status === 409) {
          setError("⚠️ มีคิวแพทย์เลขนี้อยู่แล้ว ไม่สามารถส่งต่อได้");
        } else {
          setError(data.error ?? "ไม่สามารถส่งต่อให้แพทย์ได้");
        }
      }
    } catch (err) {
      console.error("Escalate error:", err);
      setError("เกิดข้อผิดพลาดในการส่งต่อ");
    } finally {
      setLoading(false);
    }
  };

  const roomColor = isDoctor
    ? { bg: "bg-rose-700", light: "bg-rose-50", text: "text-rose-700", border: "border-rose-300" }
    : { bg: "bg-teal-700", light: "bg-teal-50", text: "text-teal-700", border: "border-teal-300" };

  return (
    <main className="min-h-screen bg-slate-100 flex flex-col items-center justify-start p-6">
      <div className="w-full max-w-lg">
        {/* Header */}
        <div className={`${roomColor.bg} text-white rounded-2xl p-5 mb-5 shadow-lg text-center`}>
          <h1 className="text-3xl font-black tracking-tight">
            {isDoctor ? "🩺 ห้องแพทย์" : "💉 ห้องพยาบาล"} — ห้อง {roomId}
          </h1>
          <p className="text-white/70 text-sm mt-1">
            {isDoctor ? "เรียกคิว DOCTOR → fallback NURSE" : "เรียกคิว NURSE เท่านั้น"}
          </p>
        </div>

        {/* Waiting count */}
        <div className={`${roomColor.light} ${roomColor.border} border-2 rounded-xl p-4 mb-5 text-center`}>
          <span className={`${roomColor.text} font-semibold`}>
            คิวรอในระบบ:{" "}
            <span className="text-2xl font-black">{waitingCount}</span> คน
          </span>
        </div>

        {/* Current queue display */}
        {currentQueue ? (
          <div className="bg-white rounded-2xl shadow-xl p-8 mb-5 text-center border-2 border-slate-200">
            <p className="text-slate-500 text-sm mb-1 font-semibold uppercase tracking-widest">
              กำลังให้บริการ
            </p>
            <p className="text-8xl font-black text-slate-800 leading-none my-4">
              {currentQueue.queueNo}
            </p>
            <div className="flex justify-center gap-2 mb-4">
              <span
                className={`px-3 py-1 rounded-full text-sm font-bold ${
                  currentQueue.queueType === "DOCTOR"
                    ? "bg-rose-100 text-rose-700"
                    : "bg-teal-100 text-teal-700"
                }`}
              >
                {currentQueue.queueType}
              </span>
              {currentQueue.priority === 0 && (
                <span className="px-3 py-1 rounded-full text-sm font-bold bg-orange-100 text-orange-700">
                  🚨 ESCALATED
                </span>
              )}
              {currentQueue.origin === "NURSE_ESCALATION" && (
                <span className="px-3 py-1 rounded-full text-xs bg-purple-100 text-purple-700">
                  ส่งต่อจากพยาบาล
                </span>
              )}
            </div>

            {/* Action buttons */}
            <div className="flex gap-3 justify-center">
              <button
                onClick={markDone}
                disabled={loading}
                className="bg-slate-700 hover:bg-slate-800 disabled:opacity-50 text-white font-bold py-3 px-6 rounded-xl transition-all active:scale-95"
              >
                ✅ เสร็จสิ้น
              </button>

              {/* Escalate: only for nurse rooms on NURSE queues */}
              {!isDoctor && currentQueue.queueType === "NURSE" && (
                <button
                  onClick={escalate}
                  disabled={loading}
                  className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold py-3 px-6 rounded-xl transition-all active:scale-95"
                >
                  🚨 ส่งต่อแพทย์
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow p-10 mb-5 text-center text-slate-400">
            <p className="text-6xl mb-3">—</p>
            <p className="font-medium">ยังไม่ได้เรียกคิว</p>
          </div>
        )}

        {/* Error / success messages */}
        {error && (
          <div className="bg-red-50 border border-red-300 text-red-700 rounded-xl p-4 mb-4 text-center text-sm font-medium">
            ⚠️ {error}
          </div>
        )}
        {escalateSuccess && (
          <div className="bg-orange-50 border border-orange-300 text-orange-700 rounded-xl p-4 mb-4 text-center text-sm font-medium">
            🚨 Escalate สำเร็จ — คิวถูกส่งต่อให้แพทย์แล้ว (priority สูงสุด)
          </div>
        )}

        {/* Call next button */}
        <button
          onClick={callNext}
          disabled={loading}
          className={`w-full ${roomColor.bg} hover:opacity-90 disabled:opacity-50 text-white text-2xl font-black py-6 rounded-2xl shadow-lg transition-all active:scale-95`}
        >
          {loading ? "⏳ กำลังโหลด..." : "▶ เรียกคิวถัดไป"}
        </button>
      </div>
    </main>
  );
}
