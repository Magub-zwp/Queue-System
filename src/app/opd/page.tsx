"use client";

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
  const [manualQueueNo, setManualQueueNo] = useState("");
  const [selectedType, setSelectedType] = useState<"DOCTOR" | "NURSE" | null>(
    null
  );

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

  const createQueue = async (
    queueType: "DOCTOR" | "NURSE",
    queueNo?: number
  ) => {
    setLoading(true);
    try {
      const res = await fetch("/api/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ queueType, queueNo }),
      });
      const data = await res.json();
      if (res.ok) {
        setLastCreated(data);
        setManualQueueNo("");
        setSelectedType(null);
        fetchQueues();
      } else {
        alert(data.error ?? "เกิดข้อผิดพลาด");
      }
    } finally {
      setLoading(false);
    }
  };

  const resetQueueNumbers = async () => {
    if (
      confirm(
        "ต้องการรีเซ็ตเลขคิวทั้งหมดสำหรับวันใหม่ใช่หรือไม่?"
      )
    ) {
      setLoading(true);
      try {
        const res = await fetch("/api/queue/reset", { method: "POST" });
        if (res.ok) {
          alert("รีเซ็ตเลขคิวสำเร็จ");
          fetchQueues();
        } else {
          alert("ไม่สามารถรีเซ็ตได้");
        }
      } finally {
        setLoading(false);
      }
    }
  };

  const doctorWaiting = queues.filter(
    (q) => q.queueType === "DOCTOR" && q.status === "WAITING"
  );
  const nurseWaiting = queues.filter(
    (q) => q.queueType === "NURSE" && q.status === "WAITING"
  );

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4 md:p-8">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-3xl p-8 mb-8 shadow-2xl text-center">
        <h1 className="text-6xl md:text-7xl font-black mb-2">🏥</h1>
        <h2 className="text-5xl md:text-6xl font-bold mb-1">OPD</h2>
        <p className="text-2xl md:text-3xl font-semibold mb-4">
          ลงทะเบียนคิว
        </p>
        <p className="text-blue-100 text-lg">
          {new Date().toLocaleDateString("th-TH", { dateStyle: "full" })}
        </p>
      </div>

      {/* Main Grid - Horizontal Layout (Left: Form, Right: Stats & Queue) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* LEFT COLUMN - Registration Form */}
        <div className="space-y-6">
          {/* Last Created Successfully */}
          {lastCreated && (
            <div className="bg-gradient-to-br from-green-50 to-emerald-50 border-4 border-green-500 rounded-3xl p-8 text-center shadow-2xl">
              <p className="text-green-600 font-semibold text-2xl mb-4">
                ✅ ออกบัตรคิวสำเร็จ!
              </p>
              <p className="text-9xl font-black text-green-700 mb-4 leading-none">
                {lastCreated.queueNo}
              </p>
              <p className="text-3xl md:text-4xl font-bold text-green-600 mb-6">
                {lastCreated.queueType === "DOCTOR" ? "🩺 พบแพทย์" : "💉 พยาบาล"}
              </p>
              <button
                onClick={() => setLastCreated(null)}
                className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-8 rounded-xl text-lg"
              >
                ปิด
              </button>
            </div>
          )}

          {/* Registration Form Card */}
          <div className="bg-white rounded-3xl shadow-2xl p-8">
            <h3 className="text-3xl font-bold text-slate-800 mb-8 text-center">
              📝 ลงทะเบียนคิว
            </h3>

            <div className="space-y-6">
              {/* Queue Type Selection */}
              <div>
                <p className="font-bold text-xl text-slate-700 mb-4 text-center">
                  เลือกห้องบริการ
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <label className="flex items-center gap-4 p-6 border-2 border-teal-400 rounded-2xl cursor-pointer hover:bg-teal-50">
                    <input
                      type="radio"
                      name="queueType"
                      value="NURSE"
                      checked={selectedType === "NURSE"}
                      onChange={() => setSelectedType("NURSE")}
                      className="w-7 h-7"
                    />
                    <span className="text-2xl text-teal-700 font-bold">
                      💉 พยาบาล
                    </span>
                  </label>
                  <label className="flex items-center gap-4 p-6 border-2 border-rose-400 rounded-2xl cursor-pointer hover:bg-rose-50">
                    <input
                      type="radio"
                      name="queueType"
                      value="DOCTOR"
                      checked={selectedType === "DOCTOR"}
                      onChange={() => setSelectedType("DOCTOR")}
                      className="w-7 h-7"
                    />
                    <span className="text-2xl text-rose-700 font-bold">
                      🩺 แพทย์
                    </span>
                  </label>
                </div>
              </div>

              {/* Queue Number Input */}
              <div>
                <p className="font-bold text-xl text-slate-700 mb-4 text-center">
                  กรอกเลขคิว
                </p>
                <div className="flex gap-3">
                  <input
                    type="number"
                    min="1"
                    max="999"
                    value={manualQueueNo}
                    onChange={(e) => setManualQueueNo(e.target.value)}
                    placeholder="เช่น 1"
                    disabled={!selectedType || loading}
                    className="flex-1 px-6 py-4 text-3xl font-bold border-2 border-slate-300 rounded-2xl focus:outline-none focus:border-blue-500 disabled:bg-slate-100"
                  />
                  <button
                    onClick={() =>
                      createQueue(selectedType!, parseInt(manualQueueNo))
                    }
                    disabled={!selectedType || !manualQueueNo || loading}
                    className="bg-gradient-to-br from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 disabled:opacity-50 text-white font-bold px-8 py-4 rounded-2xl text-lg min-w-fit"
                  >
                    {loading ? "..." : "➕ เพิ่มคิว"}
                  </button>
                </div>
              </div>

              {/* Reset Button */}
              <button
                onClick={resetQueueNumbers}
                disabled={loading}
                className="w-full bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 disabled:opacity-50 text-white font-bold py-4 rounded-2xl text-xl"
              >
                🔄 รีเซ็ตเลขคิวใหม่
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN - Stats Cards & Queue List */}
        <div className="space-y-6">
          {/* Stats Cards */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-gradient-to-br from-teal-50 to-teal-100 rounded-2xl p-6 text-center border-2 border-teal-300 shadow-lg">
              <div className="text-lg text-teal-700 font-bold mb-2">
                บริการพยาบาล
              </div>
              <div className="text-6xl font-black text-teal-700">
                {nurseWaiting.length}
              </div>
              <div className="text-sm text-teal-600 mt-2">รออยู่</div>
            </div>
            <div className="bg-gradient-to-br from-rose-50 to-rose-100 rounded-2xl p-6 text-center border-2 border-rose-300 shadow-lg">
              <div className="text-lg text-rose-700 font-bold mb-2">
                บริการแพทย์
              </div>
              <div className="text-6xl font-black text-rose-700">
                {doctorWaiting.length}
              </div>
              <div className="text-sm text-rose-600 mt-2">รออยู่</div>
            </div>
          </div>

          {/* Queue List */}
          <div className="bg-white rounded-3xl shadow-2xl p-8">
            <h3 className="text-2xl font-bold text-slate-800 mb-6 text-center">
              📋 คิวรอวันนี้ ({queues.filter((q) => q.status === "WAITING").length} คน)
            </h3>

            {queues.filter((q) => q.status === "WAITING").length === 0 ? (
              <p className="text-slate-400 text-center py-8 text-xl">
                ยังไม่มีคิว
              </p>
            ) : (
              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
                {queues
                  .filter((q) => q.status === "WAITING")
                  .sort((a, b) => a.queueNo - b.queueNo)
                  .map((q) => (
                    <div
                      key={q.id}
                      className="flex items-center justify-center p-3 bg-slate-50 rounded-xl border-2 border-slate-200 hover:border-blue-400 aspect-square"
                    >
                      <div className="text-2xl font-black text-blue-600">
                        {q.queueNo}
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
