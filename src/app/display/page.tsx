"use client";
// src/app/display/page.tsx
// TV Display — auto-refreshes every 3 seconds

import { useState, useEffect } from "react";

type Queue = {
  id: number;
  queueNo: number;
  queueType: string;
  status: string;
  priority: number;
  origin: string;
  calledRoom: string | null;
  updatedAt: string;
};

const ROOMS = [
  { id: "1", label: "ห้อง 1", role: "แพทย์", color: "bg-rose-700", icon: "🩺" },
  { id: "2", label: "ห้อง 2", role: "พยาบาล", color: "bg-teal-700", icon: "💉" },
  { id: "3", label: "ห้อง 3", role: "พยาบาล", color: "bg-teal-700", icon: "💉" },
];

export default function DisplayPage() {
  const [calledQueues, setCalledQueues] = useState<Queue[]>([]);
  const [waitingQueues, setWaitingQueues] = useState<Queue[]>([]);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const fetchData = async () => {
    const [calledRes, waitingRes] = await Promise.all([
      fetch("/api/queue?status=CALLED"),
      fetch("/api/queue?status=WAITING"),
    ]);
    const called: Queue[] = await calledRes.json();
    const waiting: Queue[] = await waitingRes.json();
    setCalledQueues(called);
    setWaitingQueues(waiting);
    setLastUpdated(new Date());
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 3000);
    return () => clearInterval(interval);
  }, []);

  // Get the most recently called queue for each room
  const getCalledForRoom = (roomId: string): Queue | undefined => {
    return calledQueues
      .filter((q) => q.calledRoom === roomId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0];
  };

  // Next few waiting queues
  const nextWaiting = waitingQueues.slice(0, 8);

  return (
    <main
      className="min-h-screen bg-slate-900 text-white p-8 flex flex-col"
      style={{ fontFamily: "'Segoe UI', sans-serif" }}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-4xl font-black tracking-tight">🏥 คลินิก OPD — จอแสดงคิว</h1>
          <p className="text-slate-400 text-sm mt-1">
            {new Date().toLocaleDateString("th-TH", { dateStyle: "full" })}
          </p>
        </div>
        <div className="text-right">
          <div className="text-slate-400 text-sm">อัปเดตล่าสุด</div>
          <div className="text-white font-mono text-lg">
            {lastUpdated.toLocaleTimeString("th-TH")}
          </div>
          <div className="flex items-center gap-2 justify-end mt-1">
            <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse inline-block" />
            <span className="text-green-400 text-xs">Live</span>
          </div>
        </div>
      </div>

      {/* Room cards — current being served */}
      <div className="grid grid-cols-3 gap-6 mb-8">
        {ROOMS.map((room) => {
          const q = getCalledForRoom(room.id);
          return (
            <div
              key={room.id}
              className={`${room.color} rounded-2xl p-6 text-center shadow-xl flex flex-col items-center justify-center min-h-[220px]`}
            >
              <div className="text-4xl mb-2">{room.icon}</div>
              <div className="text-white/80 font-semibold text-lg">{room.label}</div>
              <div className="text-white/60 text-sm mb-4">{room.role}</div>
              {q ? (
                <>
                  <div className="text-8xl font-black leading-none text-white">{q.queueNo}</div>
                  {q.priority === 0 && (
                    <span className="mt-2 bg-orange-400 text-white text-xs font-bold px-3 py-1 rounded-full">
                      🚨 เร่งด่วน
                    </span>
                  )}
                  {q.origin === "NURSE_ESCALATION" && q.queueType === "DOCTOR" && (
                    <span className="mt-1 bg-purple-400 text-white text-xs px-3 py-1 rounded-full">
                      ส่งต่อจากพยาบาล
                    </span>
                  )}
                </>
              ) : (
                <div className="text-6xl font-black text-white/30">—</div>
              )}
            </div>
          );
        })}
      </div>

      {/* Waiting queue list */}
      <div className="bg-slate-800 rounded-2xl p-6 flex-1">
        <h2 className="text-xl font-bold text-slate-300 mb-4">
          📋 คิวที่กำลังรอ ({waitingQueues.length} คน)
        </h2>

        {nextWaiting.length === 0 ? (
          <p className="text-slate-500 text-center py-8 text-lg">ไม่มีคิวในขณะนี้</p>
        ) : (
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-3">
            {nextWaiting.map((q) => (
              <div
                key={q.id}
                className={`rounded-xl p-3 text-center ${
                  q.priority === 0
                    ? "bg-orange-500/20 border border-orange-500"
                    : q.queueType === "DOCTOR"
                    ? "bg-rose-900/50 border border-rose-700"
                    : "bg-teal-900/50 border border-teal-700"
                }`}
              >
                <div className="text-2xl font-black text-white">{q.queueNo}</div>
                <div
                  className={`text-xs font-semibold mt-1 ${
                    q.queueType === "DOCTOR" ? "text-rose-300" : "text-teal-300"
                  }`}
                >
                  {q.queueType}
                </div>
                {q.priority === 0 && <div className="text-orange-400 text-xs">🚨</div>}
              </div>
            ))}
            {waitingQueues.length > 8 && (
              <div className="rounded-xl p-3 text-center bg-slate-700 flex items-center justify-center">
                <span className="text-slate-400 text-sm font-semibold">
                  +{waitingQueues.length - 8} คน
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
