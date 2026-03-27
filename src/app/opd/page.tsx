"use client";
// src/app/opd/page.tsx

import { useState, useEffect } from "react";

type Queue = {
  id: number;
  queueNo: number;
  queueType: string;
  status: string;
  priority: number;
  origin: string;
  createdAt: string;
};

export default function OPDPage() {
  const [queues, setQueues] = useState<Queue[]>([]);
  const [loading, setLoading] = useState(false);
  const [lastCreated, setLastCreated] = useState<Queue | null>(null);

  const fetchQueues = async () => {
    const res = await fetch("/api/queue");
    const data = await res.json();
    setQueues(data);
  };

  useEffect(() => {
    fetchQueues();
    const interval = setInterval(fetchQueues, 5000);
    return () => clearInterval(interval);
  }, []);

  const createQueue = async (queueType: "DOCTOR" | "NURSE") => {
    setLoading(true);
    try {
      const res = await fetch("/api/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ queueType }),
      });
      const data = await res.json();
      if (res.ok) {
        setLastCreated(data);
        fetchQueues();
      } else {
        alert(data.error ?? "เกิดข้อผิดพลาด");
      }
    } finally {
      setLoading(false);
    }
  };

  const doctorWaiting = queues.filter((q) => q.queueType === "DOCTOR" && q.status === "WAITING");
  const nurseWaiting = queues.filter((q) => q.queueType === "NURSE" && q.status === "WAITING");

  return (
    <main className="min-h-screen bg-slate-50 p-6">
      {/* Header */}
      <div className="max-w-4xl mx-auto">
        <div className="bg-blue-700 text-white rounded-2xl p-6 mb-6 shadow-lg">
          <h1 className="text-3xl font-bold tracking-tight">🏥 OPD — ลงทะเบียนคิว</h1>
          <p className="text-blue-200 mt-1 text-sm">
            วันที่ {new Date().toLocaleDateString("th-TH", { dateStyle: "full" })}
          </p>
        </div>

        {/* Last created ticket */}
        {lastCreated && (
          <div className="bg-green-50 border-2 border-green-400 rounded-2xl p-6 mb-6 text-center shadow">
            <p className="text-green-600 font-semibold text-lg mb-1">✅ ออกบัตรคิวสำเร็จ</p>
            <p className="text-6xl font-black text-green-700">{lastCreated.queueNo}</p>
            <p className="text-green-600 mt-2 text-xl font-bold">
              {lastCreated.queueType === "DOCTOR" ? "🩺 พบแพทย์" : "💉 พยาบาล"}
            </p>
            <button
              onClick={() => setLastCreated(null)}
              className="mt-3 text-sm text-green-500 underline"
            >
              ปิด
            </button>
          </div>
        )}

        {/* Action buttons */}
        <div className="grid grid-cols-2 gap-4 mb-8">
          <button
            onClick={() => createQueue("NURSE")}
            disabled={loading}
            className="bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white rounded-2xl p-8 text-center shadow-lg transition-all active:scale-95"
          >
            <div className="text-5xl mb-3">💉</div>
            <div className="text-2xl font-bold">คิวพยาบาล</div>
            <div className="text-sm text-teal-200 mt-1">ห้อง 2, 3</div>
            <div className="mt-3 bg-teal-700 rounded-xl px-3 py-1 inline-block text-teal-100 text-sm">
              รอ {nurseWaiting.length} คน
            </div>
          </button>

          <button
            onClick={() => createQueue("DOCTOR")}
            disabled={loading}
            className="bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-2xl p-8 text-center shadow-lg transition-all active:scale-95"
          >
            <div className="text-5xl mb-3">🩺</div>
            <div className="text-2xl font-bold">คิวแพทย์</div>
            <div className="text-sm text-rose-200 mt-1">ห้อง 1</div>
            <div className="mt-3 bg-rose-700 rounded-xl px-3 py-1 inline-block text-rose-100 text-sm">
              รอ {doctorWaiting.length} คน
            </div>
          </button>
        </div>

        {/* Queue list */}
        <div className="bg-white rounded-2xl shadow p-5">
          <h2 className="text-lg font-bold text-slate-700 mb-4">
            📋 คิวรอวันนี้ ({queues.filter((q) => q.status === "WAITING").length} คน)
          </h2>

          {queues.filter((q) => q.status === "WAITING").length === 0 ? (
            <p className="text-slate-400 text-center py-6">ยังไม่มีคิว</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-100 text-slate-600">
                    <th className="p-3 text-left rounded-l-lg">คิวที่</th>
                    <th className="p-3 text-left">ประเภท</th>
                    <th className="p-3 text-left">Priority</th>
                    <th className="p-3 text-left rounded-r-lg">ที่มา</th>
                  </tr>
                </thead>
                <tbody>
                  {queues
                    .filter((q) => q.status === "WAITING")
                    .map((q) => (
                      <tr key={q.id} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="p-3 font-bold text-2xl text-slate-800">{q.queueNo}</td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-1 rounded-lg text-xs font-bold ${
                              q.queueType === "DOCTOR"
                                ? "bg-rose-100 text-rose-700"
                                : "bg-teal-100 text-teal-700"
                            }`}
                          >
                            {q.queueType}
                          </span>
                        </td>
                        <td className="p-3">
                          {q.priority === 0 ? (
                            <span className="bg-orange-100 text-orange-700 px-2 py-1 rounded text-xs font-bold">
                              🚨 ESCALATED
                            </span>
                          ) : (
                            <span className="text-slate-400">ปกติ</span>
                          )}
                        </td>
                        <td className="p-3 text-slate-400 text-xs">
                          {q.origin === "NURSE_ESCALATION" ? "🔺 ส่งต่อจากพยาบาล" : "OPD"}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
