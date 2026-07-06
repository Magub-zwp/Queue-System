"use client";
// src/app/room/[id]/room-page.tsx

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams } from "next/navigation";

const playNotificationSound = () => {
  try {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    
    const playTone = (freq: number, startTime: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, startTime);
      
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.15, startTime + 0.05);
      gain.gain.linearRampToValueAtTime(0, startTime + duration);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration);
    };

    const now = ctx.currentTime;
    playTone(659.25, now, 0.2);       // E5
    playTone(783.99, now + 0.15, 0.3); // G5
  } catch (e) {
    console.error("Audio play failed", e);
  }
};

type Queue = {
  id: number; queueNo: number; queueType: string;
  status: string; priority: number; origin: string;
  calledRoom: string | null; updatedAt: string;
};

const ROOMS: Record<string, { name: string; role: "DOCTOR" | "NURSE"; sub: string }> = {
  "1": { name: "ห้อง 1 — แพทย์",  role: "DOCTOR", sub: "เรียกคิว DOCTOR ก่อน, fallback NURSE" },
  "2": { name: "ห้อง 2 — พยาบาล", role: "NURSE",  sub: "เรียกคิว NURSE เท่านั้น" },
  "3": { name: "ห้อง 3 — พยาบาล", role: "NURSE",  sub: "เรียกคิว NURSE เท่านั้น" },
};

export default function RoomPage() {
  const { id } = useParams() as { id: string };
  const cfg      = ROOMS[id] ?? ROOMS["2"];
  const isDoctor = cfg.role === "DOCTOR";

  const [current,   setCurrent]   = useState<Queue | null>(null);
  const [waiting,   setWaiting]   = useState<Queue[]>([]);
  const [history,   setHistory]   = useState<Queue[]>([]);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState<string | null>(null);
  const [escalOk,   setEscalOk]   = useState(false);
  const [labOk,     setLabOk]     = useState(false);
  const [fetchErr,  setFetchErr]  = useState<string | null>(null);

  const [helpDoctorMode, setHelpDoctorMode] = useState(false);
  const [showEscalDialog, setShowEscalDialog] = useState(false);

  const prevWaitingCountRef = useRef<number>(0);

  const color   = isDoctor ? "var(--red)"       : "var(--teal)";
  const colorBg = isDoctor ? "var(--red-light)"  : "var(--teal-light)";
  const bd      = isDoctor ? "#F0A0A0"           : "#7DD3BE";
  const pad = (n: number) => String(n).padStart(3, "0");

  const fetchW = useCallback(async () => {
    try {
      const r = await fetch("/api/queue");
      if (!r.ok) throw new Error("fetch failed");
      const d: Queue[] = await r.json();
      
      const w = d.filter(q => q.status === "WAITING");
      setWaiting(
        isDoctor 
          ? w 
          : w.filter(q => q.queueType === "NURSE" || (helpDoctorMode && q.queueType === "DOCTOR"))
      );

      const h = d.filter(q => (q.status === "DONE" || q.status === "CALLED") && q.calledRoom === id && q.id !== current?.id);
      h.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      setHistory(h.slice(0, 5));

      setFetchErr(null);
    } catch {
      setFetchErr("ไม่สามารถโหลดข้อมูลได้");
    }
  }, [isDoctor, helpDoctorMode, id, current]);

  useEffect(() => {
    fetchW();
    const t = setInterval(fetchW, 4000);
    return () => clearInterval(t);
  }, [fetchW]);

  useEffect(() => {
    if (prevWaitingCountRef.current === 0 && waiting.length > 0) {
      playNotificationSound();
    }
    prevWaitingCountRef.current = waiting.length;
  }, [waiting.length]);

  const callNext = async () => {
    setLoading(true); setError(null); setEscalOk(false); setLabOk(false);
    try {
      const r = await fetch("/api/queue/call", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ room: id, role: cfg.role, helpDoctor: helpDoctorMode }),
      });
      const d = await r.json();
      if (r.ok) { setCurrent(d); fetchW(); }
      else { setError(d.error ?? "ไม่มีคิวในขณะนี้"); setCurrent(null); }
    } catch {
      setError("ไม่สามารถเชื่อมต่อกับ server ได้");
    } finally { setLoading(false); }
  };

  const markDone = async () => {
    if (!current) return;
    setLoading(true); setError(null);
    try {
      const r = await fetch("/api/queue/done", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ queueId: current.id }),
      });
      const d = await r.json();
      if (r.ok) { setCurrent(null); fetchW(); }
      else { setError(d.error ?? "ไม่สามารถ mark เสร็จสิ้นได้"); }
    } catch {
      setError("ไม่สามารถเชื่อมต่อกับ server ได้");
    } finally { setLoading(false); }
  };

  const repeatCall = async () => {
    if (!current) return;
    setLoading(true); setError(null);
    try {
      await fetch("/api/queue/repeat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: current.id }),
      });
      // The display page will detect the updatedAt change and speak automatically
    } catch {
      setError("เรียกซ้ำไม่สำเร็จ");
    } finally { setLoading(false); }
  };

  const recallQueue = async (qId: number) => {
    if (!confirm("เรียกคิวนี้กลับมาเข้าห้องคุณอีกครั้งแน่ใจหรือไม่?")) return;
    setLoading(true); setError(null);
    try {
      await fetch("/api/queue/recall", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: qId }),
      });
      fetchW();
    } catch {
      setError("ดึงคิวกลับไม่สำเร็จ");
    } finally { setLoading(false); }
  };

  const sendLab = async () => {
    if (!current) return;
    setLoading(true); setError(null);
    try {
      const r = await fetch("/api/queue/lab-send", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ queueId: current.id }),
      });
      const d = await r.json();
      if (r.ok) {
        setLabOk(true);
        setCurrent(null);
        fetchW();
      } else {
        setError(d.error ?? "ส่งแล็บไม่สำเร็จ");
      }
    } catch {
      setError("ไม่สามารถเชื่อมต่อกับ server ได้");
    } finally { setLoading(false); }
  };

  const escalate = async (urgency: "URGENT" | "NORMAL") => {
    if (!current) return;
    setShowEscalDialog(false);
    setLoading(true); setError(null); setEscalOk(false);
    try {
      const r = await fetch("/api/queue/escalate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ queueId: current.id, urgency }),
      });
      const d = await r.json();
      if (r.ok) { setEscalOk(true); setCurrent(null); fetchW(); }
      else { setError(d.error ?? "ส่งต่อไม่สำเร็จ"); }
    } catch {
      setError("ไม่สามารถเชื่อมต่อกับ server ได้");
    } finally { setLoading(false); }
  };

  const preview = [...waiting]
    .sort((a, b) => a.priority - b.priority || a.queueNo - b.queueNo)
    .slice(0, 6);

  return (
    <main className="w-full max-w-[940px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 lg:gap-8">
        
        {/* === Left Column === */}
        <div className="flex flex-col">
      {/* Room header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4" style={{ marginBottom: 24 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 14, height: 14, borderRadius: 4, background: color, flexShrink: 0, boxShadow: `0 2px 6px ${bd}80` }} />
            <h1 style={{ fontSize: 20, fontWeight: 800, letterSpacing: "-0.02em", color: "var(--ink)" }}>
              {cfg.name}
            </h1>
          </div>
          <p style={{ fontSize: 12, color: "var(--ink-3)", paddingLeft: 24, marginTop: 3 }}>
            {cfg.sub}
          </p>
        </div>

        <div style={{ background: colorBg, border: `2px solid ${bd}`, borderRadius: "var(--r-lg)", padding: "10px 18px", textAlign: "center" }}>
          <p className="num" style={{ fontSize: 30, color, lineHeight: 1 }}>{waiting.length}</p>
          <p style={{ fontSize: 11, color, fontWeight: 700, marginTop: 2, letterSpacing: "0.05em", textTransform: "uppercase" }}>คนรอ</p>
        </div>
      </div>

      {/* Help Doctor Toggle (เฉพาะพยาบาล) */}
      {!isDoctor && (
        <div style={{
          marginBottom: 20, padding: "14px 18px", borderRadius: "var(--r)", border: `2px solid ${helpDoctorMode ? "var(--amber)" : "var(--border)"}`,
          background: helpDoctorMode ? "var(--amber-light)" : "var(--bg)", display: "flex", alignItems: "center", justifyContent: "space-between",
          boxShadow: helpDoctorMode ? "0 0 15px rgba(245, 158, 11, 0.5)" : "none", transition: "all 0.3s ease"
        }}>
          <div>
            <p style={{ fontWeight: 800, color: helpDoctorMode ? "var(--amber)" : "var(--ink-2)", fontSize: 16 }}>
              🤝 โหมดช่วยหมอตรวจ {helpDoctorMode && <span className="animate-pulse ml-2 text-red-500">⚠️ (เปิดใช้งานอยู่)</span>}
            </p>
            <p style={{ fontSize: 12, color: helpDoctorMode ? "var(--amber)" : "var(--ink-3)", marginTop: 2 }}>
              {helpDoctorMode ? "คิวแพทย์จะถูกดึงมาเข้าห้องนี้ หากคิวพยาบาลว่าง (อย่าลืมปิดเมื่อไม่ใช้งาน)" : "เปิดโหมดนี้เพื่อช่วยดึงคิวแพทย์เข้าห้องพยาบาล"}
            </p>
          </div>
          <button 
            onClick={() => setHelpDoctorMode(!helpDoctorMode)}
            style={{ padding: "10px 20px", borderRadius: 20, fontWeight: 800, fontSize: 14, background: helpDoctorMode ? "var(--amber)" : "var(--surface)", color: helpDoctorMode ? "#fff" : "var(--ink-2)", border: `1px solid ${helpDoctorMode ? "var(--amber)" : "var(--border-md)"}`, cursor: "pointer", transition: "all 0.2s" }}>
            {helpDoctorMode ? "ปิดโหมด" : "เปิดโหมด"}
          </button>
        </div>
      )}

      {fetchErr && (
        <div className="alert alert-error" style={{ marginBottom: 12, fontSize: 13 }}>⚠️ {fetchErr} — ระบบกำลังลองใหม่...</div>
      )}

      {/* Queue display card */}
      <div className="card" style={{
        padding: "36px 28px", marginBottom: 14, textAlign: "center", minHeight: 220, display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center", background: current ? colorBg : "var(--surface)", borderColor: current ? bd : "var(--border)",
        borderWidth: current ? "2px" : "1px", transition: "all 0.3s ease",
      }}>
        {current ? (
          <div className="anim-pop" style={{ width: "100%" }}>
            <p className="label" style={{ marginBottom: 16 }}>กำลังให้บริการ</p>
            <p className="num" style={{ fontSize: 110, color: "var(--ink)", lineHeight: 1, marginBottom: 16, filter: `drop-shadow(0 4px 16px ${bd}50)` }}>
              {pad(current.queueNo)}
            </p>
            <div style={{ display: "flex", gap: 6, justifyContent: "center", marginBottom: 24 }}>
              <span className={`tag ${current.queueType === "DOCTOR" ? "tag-doctor" : "tag-nurse"}`}>
                {current.queueType === "DOCTOR" ? "🩺 แพทย์" : "💉 พยาบาล"}
              </span>
              {current.priority === 0 && <span className="tag tag-esc">⚑ เร่งด่วน</span>}
              {current.origin === "NURSE_ESCALATION" && <span className="tag tag-lab" style={{ background: "#EDE9FE", color: "#5B21B6", borderColor: "#C4B5FD" }}>ส่งต่อจากพยาบาล</span>}
              {current.origin === "LAB_RECALL" && <span className="tag tag-lab">🧪 ผลแล็บ</span>}
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              <button className="btn btn-ghost" onClick={markDone} disabled={loading} style={{ fontSize: 14 }}>✓ เสร็จสิ้น</button>
              <button className="btn btn-blue" onClick={repeatCall} disabled={loading} style={{ fontSize: 14 }}>🔊 เรียกซ้ำ</button>
              <button className="btn btn-lab" onClick={sendLab} disabled={loading} style={{ fontSize: 14 }}>🧪 ส่งแล็บ</button>
              {!isDoctor && current.queueType === "NURSE" && (
                <button className="btn btn-amber" onClick={() => setShowEscalDialog(true)} disabled={loading} style={{ fontSize: 14 }}>⚑ ส่งต่อแพทย์</button>
              )}
            </div>
          </div>
        ) : (
          <div>
            <p style={{ fontSize: 56, marginBottom: 10 }}>{isDoctor ? "🩺" : "💉"}</p>
            <p className="num" style={{ fontSize: 64, color: "var(--border-md)", letterSpacing: "0.06em" }}>— — —</p>
            <p style={{ fontSize: 14, color: "var(--ink-3)", marginTop: 10 }}>กดปุ่มเรียกคิวถัดไป</p>
          </div>
        )}
      </div>

      {error   && <div className="alert alert-error anim-up" style={{ marginBottom: 12 }}>{error}</div>}
      {escalOk && <div className="alert alert-warning anim-up" style={{ marginBottom: 12 }}>⚑ ส่งต่อให้แพทย์สำเร็จ</div>}
      {labOk   && <div className="alert alert-lab anim-up" style={{ marginBottom: 12 }}>🧪 ส่งตรวจแล็บสำเร็จ — หมอเรียกคิวถัดไปได้เลย</div>}

      <button onClick={callNext} disabled={loading} className={isDoctor ? "btn-call btn-call-red" : "btn-call btn-call-teal"} style={{ marginBottom: 18 }}>
        {loading ? "⏳ กำลังเรียก…" : "▶  เรียกคิวถัดไป"}
      </button>

      {/* Next preview */}
      {preview.length > 0 && (
        <div className="card" style={{ padding: "16px 18px", marginBottom: 14 }}>
          <p className="label" style={{ marginBottom: 10 }}>คิวถัดไป</p>
          <div className="flex flex-wrap gap-2">
            {preview.map((q, i) => (
              <div key={q.id} style={{
                background: i === 0 ? colorBg : "var(--bg)", border: `1.5px solid ${i === 0 ? bd : "var(--border)"}`, borderRadius: "var(--r)",
                padding: "10px 14px", textAlign: "center", minWidth: 60, boxShadow: i === 0 ? `0 3px 10px ${bd}40` : "none",
              }}>
                <span className="num" style={{ fontSize: 20, color: i === 0 ? color : "var(--ink-3)", fontWeight: i === 0 ? 600 : 400 }}>{pad(q.queueNo)}</span>
                {q.priority === 0 && <p style={{ fontSize: 9, color: "var(--amber)", fontWeight: 700, marginTop: 2 }}>⚑</p>}
              </div>
            ))}
          </div>
        </div>
      )}
      
        </div> {/* End Left Column */}

        {/* === Right Column === */}
        <div className="flex flex-col">
          {/* History & Recall */}
          <div className="card" style={{ padding: "16px 18px", flex: 1 }}>
            <p className="label" style={{ marginBottom: 10 }}>ประวัติคิวที่ตรวจเสร็จแล้ว (ดึงกลับได้)</p>
            {history.length > 0 ? (
              <div className="flex flex-col gap-2">
                {history.map(q => (
                  <div key={q.id} className="flex justify-between items-center" style={{ background: "var(--surface-soft)", padding: "10px 14px", borderRadius: "var(--r)", border: "1px solid var(--border)" }}>
                    <div className="flex items-center gap-3">
                      <span className="num" style={{ fontSize: 24, color: "var(--ink)" }}>{pad(q.queueNo)}</span>
                      <div>
                        <p style={{ fontSize: 12, color: "var(--ink-2)", fontWeight: 700 }}>{q.queueType === "DOCTOR" ? "แพทย์" : "พยาบาล"}</p>
                        <p style={{ fontSize: 11, color: "var(--ink-3)" }}>
                          {new Date(q.updatedAt).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                        </p>
                      </div>
                    </div>
                    <button className="btn btn-ghost" style={{ padding: "6px 12px", fontSize: 12 }} onClick={() => recallQueue(q.id)} disabled={loading}>
                      ↺ เรียกกลับ
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: "center", padding: "40px 0", color: "var(--ink-3)" }}>
                <p style={{ fontSize: 30, marginBottom: 8 }}>🕒</p>
                <p style={{ fontSize: 14 }}>ยังไม่มีประวัติคิว</p>
              </div>
            )}
          </div>
        </div> {/* End Right Column */}

      </div> {/* End Grid */}

      {/* Dialog: เลือก Urgency ตอน Escalate */}
      {showEscalDialog && current && (
        <div style={{ position: "fixed", inset: 0, zIndex: 999, background: "rgba(26,41,64,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }} onClick={() => setShowEscalDialog(false)}>
          <div className="card anim-pop" style={{ maxWidth: 400, width: "100%", padding: "28px 24px" }} onClick={e => e.stopPropagation()}>
            <p style={{ fontSize: 17, fontWeight: 800, color: "var(--ink)", marginBottom: 6 }}>⚑ ส่งต่อแพทย์ — คิว {pad(current.queueNo)}</p>
            <p style={{ fontSize: 13, color: "var(--ink-2)", marginBottom: 20 }}>เลือกความเร่งด่วนในการเข้าคิวแพทย์</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 20 }}>
              <button onClick={() => escalate("NORMAL")} style={{ padding: "16px 18px", borderRadius: "var(--r-lg)", border: "2px solid var(--blue)", background: "var(--blue-light)", textAlign: "left", cursor: "pointer", fontFamily: "'Sarabun', sans-serif", transition: "opacity 0.15s" }}>
                <p style={{ fontSize: 15, fontWeight: 800, color: "var(--blue)", marginBottom: 4 }}>ต่อคิวปกติ</p>
                <p style={{ fontSize: 12, color: "var(--ink-2)" }}>เข้าคิวต่อหลังคนที่รออยู่ — ใช้ในกรณีทั่วไป</p>
              </button>
              <button onClick={() => escalate("URGENT")} style={{ padding: "16px 18px", borderRadius: "var(--r-lg)", border: "2px solid var(--amber)", background: "var(--amber-light)", textAlign: "left", cursor: "pointer", fontFamily: "'Sarabun', sans-serif", transition: "opacity 0.15s" }}>
                <p style={{ fontSize: 15, fontWeight: 800, color: "var(--amber)", marginBottom: 4 }}>⚑ เร่งด่วน (ขึ้นหน้าสุด)</p>
                <p style={{ fontSize: 12, color: "var(--ink-2)" }}>คิวนี้จะขึ้นก่อนทุกคน — ใช้เฉพาะกรณีฉุกเฉิน</p>
              </button>
            </div>
            <button className="btn btn-ghost" onClick={() => setShowEscalDialog(false)} style={{ width: "100%", justifyContent: "center", fontSize: 14 }}>ยกเลิก</button>
          </div>
        </div>
      )}
    </main>
  );
}
