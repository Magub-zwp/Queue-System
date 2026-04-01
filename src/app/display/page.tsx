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
      className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 text-white p-6 flex flex-col"
      style={{ fontFamily: '"Segoe UI", sans-serif' }}
    >
      {/* Room Table — Current Being Served */}
      <div className="mb-8 overflow-x-auto">
        <div className="inline-block w-full min-w-max">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-slate-700">
                <th className="border-2 border-slate-600 px-6 py-4 text-lg font-bold text-left">ห้องบริการ</th>
                <th className="border-2 border-slate-600 px-6 py-4 text-lg font-bold text-center">คิวปัจจุบัน</th>
                <th className="border-2 border-slate-600 px-6 py-4 text-lg font-bold text-center">สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {ROOMS.map((room) => {
                const q = getCalledForRoom(room.id);
                return (
                  <tr key={room.id} className="hover:bg-slate-700/50 transition-colors">
                    <td className="border-2 border-slate-600 px-6 py-6">
                      <div className="flex items-center gap-3">
                        <span className="text-4xl">{room.icon}</span>
                        <div>
                          <div className="font-bold text-2xl text-white">{room.label}</div>
                          <div className="text-slate-400 text-sm">{room.role}</div>
                        </div>
                      </div>
                    </td>
                    <td className="border-2 border-slate-600 px-6 py-6 text-center">
                      {q ? (
                        <div>
                          <div className="text-8xl font-black text-white leading-none">{q.queueNo}</div>
                          {q.priority === 0 && (
                            <span className="mt-2 inline-block bg-orange-500 text-white text-xs font-bold px-4 py-1 rounded-full">
                              🚨 เร่งด่วน
                            </span>
                          )}
                          {q.origin === "NURSE_ESCALATION" && (
                            <span className="mt-2 inline-block bg-purple-500 text-white text-xs font-bold px-4 py-1 rounded-full">
                              ส่งต่อจากพยาบาล
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="text-7xl font-black text-slate-600">—</div>
                      )}
                    </td>
                    <td className="border-2 border-slate-600 px-6 py-6 text-center">
                      {q ? (
                        <span className="inline-block bg-green-600 text-white font-bold px-6 py-2 rounded-lg text-lg">
                          กำลังให้บริการ
                        </span>
                      ) : (
                        <span className="inline-block bg-slate-700 text-slate-400 font-bold px-6 py-2 rounded-lg text-lg">
                          รอคิว
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Waiting Queue List */}
      <div className="flex-1">
        <div className="bg-slate-800 rounded-2xl p-8">
          <h2 className="text-2xl md:text-3xl font-bold mb-6">
            📋 คิวที่กำลังรอ — {waitingQueues.length} คน
          </h2>

          {waitingQueues.length === 0 ? (
            <p className="text-slate-500 text-center py-16 text-2xl">ไม่มีคิวในขณะนี้</p>
          ) : (
            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-4">
              {waitingQueues.slice(0, 16).map((q) => (
                <div
                  key={q.id}
                  className={`rounded-xl p-4 text-center font-bold aspect-square flex flex-col items-center justify-center text-2xl md:text-3xl ${
                    q.priority === 0
                      ? "bg-orange-500/30 border-2 border-orange-500 text-orange-300"
                      : q.queueType === "DOCTOR"
                      ? "bg-rose-900/50 border-2 border-rose-700 text-rose-300"
                      : "bg-teal-900/50 border-2 border-teal-700 text-teal-300"
                  }`}
                >
                  <span className="text-3xl md:text-4xl">{q.queueNo}</span>
                  <span className="text-xs mt-1">
                    {q.queueType === "DOCTOR" ? "🩺" : "💉"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
