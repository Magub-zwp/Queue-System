"use client";

import { useState, useEffect, useCallback } from "react";

type Queue = {
  id: number; queueNo: number; queueType: string;
  status: string; priority: number; origin: string;
  createdAt: string; labRoom?: string | null;
};

type Announcement = {
  id: number; type: string; text: string; imageUrl: string | null; url: string | null; isActive: boolean;
};

export default function OPDPage() {
  const [queues,       setQueues]       = useState<Queue[]>([]);
  const [labList,      setLabList]      = useState<Queue[]>([]);
  const [loading,      setLoading]      = useState(false);
  const [labLoading,   setLabLoading]   = useState<number | null>(null);
  const [lastCreated,  setLastCreated]  = useState<Queue | null>(null);
  const [manualNo,     setManualNo]     = useState("");
  const [selectedType, setSelectedType] = useState<"DOCTOR" | "NURSE" | null>(null);
  const [fetchError,   setFetchError]   = useState<string | null>(null);
  const [activeTab,    setActiveTab]    = useState<"queue" | "lab">("queue");
  
  // V2 States
  const [selectedQueue, setSelectedQueue] = useState<Queue | null>(null);
  const [showAdModal,   setShowAdModal]   = useState(false);
  const [ads,           setAds]           = useState<Announcement[]>([]);
  
  const [adTab,         setAdTab]         = useState<"TEXT" | "IMAGE" | "ARTICLE">("TEXT");
  const [newAdText,     setNewAdText]     = useState("");
  const [scrapeUrl,     setScrapeUrl]     = useState("");
  const [selectedImage, setSelectedImage] = useState<string>("");

  const fetchQueues = useCallback(async () => {
    try {
      const [rAll, rLab] = await Promise.all([
        fetch("/api/queue"),
        fetch("/api/queue?status=LAB_PENDING"),
      ]);
      if (!rAll.ok) throw new Error("fetch failed");
      setQueues(await rAll.json());
      if (rLab.ok) setLabList(await rLab.json());
      setFetchError(null);
    } catch {
      setFetchError("ไม่สามารถโหลดข้อมูลคิวได้ กำลังลองใหม่...");
    }
  }, []);

  const fetchAds = useCallback(async () => {
    try {
      const r = await fetch("/api/announcement");
      if (r.ok) setAds(await r.json());
    } catch {}
  }, []);

  useEffect(() => {
    fetchQueues();
    fetchAds();
    const t = setInterval(fetchQueues, 5000);
    return () => clearInterval(t);
  }, [fetchQueues, fetchAds]);

  const createQueue = async (type: "DOCTOR" | "NURSE", no?: number) => {
    setLoading(true);
    try {
      const body: Record<string, unknown> = { queueType: type };
      if (no !== undefined && !isNaN(no)) body.queueNo = no;
      const r = await fetch("/api/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await r.json();
      if (r.ok) {
        setLastCreated(d);
        setManualNo("");
        setSelectedType(null);
        fetchQueues();
      } else {
        alert(d.error ?? "เกิดข้อผิดพลาด");
      }
    } catch {
      alert("ไม่สามารถเชื่อมต่อกับ server ได้");
    } finally {
      setLoading(false);
    }
  };

  const updateQueue = async (id: number, queueType?: string, status?: string) => {
    setLoading(true);
    try {
      const r = await fetch("/api/queue/update", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, queueType, status }),
      });
      if (r.ok) {
        setSelectedQueue(null);
        fetchQueues();
      } else {
        const d = await r.json();
        alert(d.error ?? "เกิดข้อผิดพลาด");
      }
    } catch {
      alert("ไม่สามารถเชื่อมต่อกับ server ได้");
    } finally {
      setLoading(false);
    }
  };

  const labRecall = async (queueId: number) => {
    setLabLoading(queueId);
    try {
      const r = await fetch("/api/queue/lab-recall", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ queueId }),
      });
      const d = await r.json();
      if (r.ok) {
        fetchQueues();
      } else {
        alert(d.error ?? "ส่งคืนหมอไม่สำเร็จ");
      }
    } catch {
      alert("ไม่สามารถเชื่อมต่อกับ server ได้");
    } finally {
      setLabLoading(null);
    }
  };

  const reset_ = async () => {
    if (!confirm("รีเซ็ตคิวทั้งหมดวันนี้?")) return;
    setLoading(true);
    try {
      const r = await fetch("/api/queue/reset", { method: "POST" });
      const d = await r.json();
      if (r.ok) { alert(d.message ?? "รีเซ็ตสำเร็จ"); fetchQueues(); }
      else { alert(d.error ?? "รีเซ็ตไม่สำเร็จ"); }
    } catch {
      alert("ไม่สามารถเชื่อมต่อกับ server ได้");
    } finally {
      setLoading(false);
    }
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) {
      alert("ขนาดไฟล์ใหญ่เกินไป (ห้ามเกิน 5MB)");
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => setSelectedImage(ev.target?.result as string);
    reader.readAsDataURL(f);
  };

  const addAd = async () => {
    setLoading(true);
    try {
      let payload: any = {};
      
      if (adTab === "TEXT") {
        if (!newAdText.trim()) { setLoading(false); return; }
        payload = { type: "TEXT", text: newAdText.trim() };
      } 
      else if (adTab === "IMAGE") {
        if (!selectedImage) { alert("กรุณาเลือกรูปภาพ"); setLoading(false); return; }
        payload = { type: "IMAGE", imageUrl: selectedImage, text: "Image Ad" };
      } 
      else if (adTab === "ARTICLE") {
        if (!scrapeUrl.trim()) { setLoading(false); return; }
        const r = await fetch("/api/announcement/scrape", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: scrapeUrl.trim() })
        });
        const d = await r.json();
        if (!r.ok) { alert(d.error); setLoading(false); return; }
        payload = { type: "ARTICLE", text: d.title || "บทความ", imageUrl: d.image || "", url: d.url };
      }

      const r = await fetch("/api/announcement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (r.ok) {
        setNewAdText(""); setScrapeUrl(""); setSelectedImage("");
        fetchAds();
      } else {
        const d = await r.json();
        alert(d.error ?? "เกิดข้อผิดพลาดในการบันทึก");
      }
    } catch {
      alert("การเชื่อมต่อมีปัญหา");
    }
    setLoading(false);
  };

  const deleteAd = async (id: number) => {
    if (!confirm("ลบสื่อ/ข้อความนี้?")) return;
    setLoading(true);
    try {
      const r = await fetch(`/api/announcement?id=${id}`, { method: "DELETE" });
      if (r.ok) fetchAds();
    } catch {}
    setLoading(false);
  };

  const waiting      = queues.filter(q => q.status === "WAITING");
  const nurseWaiting = waiting.filter(q => q.queueType === "NURSE");
  const docWaiting   = waiting.filter(q => q.queueType === "DOCTOR");
  const pad = (n: number) => String(n).padStart(3, "0");

  const todayTH = new Date().toLocaleDateString("th-TH", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });

  return (
    <main style={{ maxWidth: 1000, margin: "0 auto", padding: "32px 24px" }}>
      {/* Header */}
      <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-4" style={{ marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800, letterSpacing: "-0.02em", color: "var(--ink)" }}>
            ลงทะเบียนคิว
          </h1>
          <p style={{ fontSize: 13, color: "var(--ink-3)", marginTop: 4 }}>{todayTH}</p>
          <button 
            onClick={() => setShowAdModal(true)}
            style={{ 
              marginTop: 12, padding: "8px 16px", borderRadius: 20, 
              background: "var(--surface)", border: "2px solid var(--border)",
              color: "var(--ink-2)", fontSize: 13, fontWeight: 700,
              boxShadow: "0 2px 8px rgba(0,0,0,0.05)" 
            }}>
            📝 จัดการป้ายประกาศบนทีวี (โฆษณา/บทความ)
          </button>
        </div>

        {/* Counter badges */}
        <div className="flex flex-wrap gap-2 md:gap-3">
          {[
            { label: "พยาบาล", count: nurseWaiting.length, color: "var(--teal)", bg: "var(--teal-light)", border: "#7DD3BE" },
            { label: "แพทย์",  count: docWaiting.length,   color: "var(--red)",  bg: "var(--red-light)",  border: "#F0A0A0" },
            { label: "รอแล็บ", count: labList.length,       color: "var(--lab)",  bg: "var(--lab-light)",  border: "#C4B5FD" },
          ].map(s => (
            <div key={s.label} style={{
              background: s.bg, border: `1.5px solid ${s.border}`,
              borderRadius: "var(--r-lg)", padding: "10px 20px", textAlign: "center",
            }}>
              <p className="num" style={{ fontSize: 30, color: s.color, lineHeight: 1 }}>
                {s.count}
              </p>
              <p style={{ fontSize: 11, color: s.color, fontWeight: 700, marginTop: 3,
                letterSpacing: "0.05em", textTransform: "uppercase" }}>
                {s.label}
              </p>
            </div>
          ))}
        </div>
      </div>

      {fetchError && (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          ⚠️ {fetchError}
        </div>
      )}

      {lastCreated && (
        <div className="anim-pop flex flex-col sm:flex-row items-center sm:items-start md:items-center text-center sm:text-left gap-4 sm:gap-6" style={{
          background: "var(--teal-light)", border: "2px solid #7DD3BE",
          borderRadius: "var(--r-xl)", padding: "22px 28px", marginBottom: 24,
        }}>
          <div style={{
            background: "var(--teal)", color: "#fff", borderRadius: "var(--r-lg)", 
            padding: "16px 22px", textAlign: "center", minWidth: 100,
            boxShadow: "0 4px 14px rgba(26,158,122,0.25)",
          }}>
            <p style={{ fontSize: 10, fontWeight: 700, opacity: 0.8,
              letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 5 }}>คิวที่</p>
            <p className="num" style={{ fontSize: 50, lineHeight: 1, color: "#fff" }}>
              {pad(lastCreated.queueNo)}
            </p>
          </div>
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 11, fontWeight: 700, color: "var(--teal)",
              letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 6 }}>ออกบัตรสำเร็จ ✓</p>
            <p style={{ fontSize: 22, fontWeight: 800, color: "var(--ink)", marginBottom: 6 }}>
              {lastCreated.queueType === "DOCTOR" ? "🩺 พบแพทย์ — ห้อง 1" : "💉 พยาบาล — ห้อง 2 หรือ 3"}
            </p>
            <p style={{ fontSize: 14, color: "var(--ink-2)" }}>กรุณารอเรียกชื่อ</p>
          </div>
          <button className="btn btn-ghost" onClick={() => setLastCreated(null)}>ปิด</button>
        </div>
      )}

      <div style={{ display: "flex", gap: 4, marginBottom: 18 }}>
        {[
          { key: "queue", label: "📋 ออกบัตรคิว" },
          { key: "lab",   label: `🧪 รอผลแล็บ ${labList.length > 0 ? `(${labList.length})` : ""}` },
        ].map(t => (
          <button key={t.key} onClick={() => setActiveTab(t.key as "queue" | "lab")}
            style={{
              padding: "9px 20px", borderRadius: "var(--r)",
              border: `2px solid ${activeTab === t.key ? "var(--blue)" : "var(--border)"}`,
              background: activeTab === t.key ? "var(--blue-light)" : "var(--surface)",
              color: activeTab === t.key ? "var(--blue)" : "var(--ink-2)",
              fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "'Sarabun', sans-serif",
            }}>
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === "queue" && (
        <div className="grid grid-cols-1 md:grid-cols-[320px_1fr] gap-4 md:gap-5">
          <div className="card" style={{ padding: "24px" }}>
            <p className="label" style={{ marginBottom: 14 }}>เลือกประเภทบริการ</p>
            <div className="grid grid-cols-2 gap-2 md:gap-3" style={{ marginBottom: 20 }}>
              {(["NURSE", "DOCTOR"] as const).map(type => {
                const isNurse = type === "NURSE";
                const sel = selectedType === type;
                const c  = isNurse ? "var(--teal)" : "var(--red)";
                const bg = isNurse ? "var(--teal-light)" : "var(--red-light)";
                const bd = isNurse ? "#7DD3BE" : "#F0A0A0";
                return (
                  <button key={type} onClick={() => setSelectedType(type)} style={{
                    background: sel ? bg : "var(--surface-soft)",
                    border: `2px solid ${sel ? c : "var(--border)"}`, borderRadius: "var(--r-lg)",
                    padding: "20px 12px", cursor: "pointer", textAlign: "center", transition: "all 0.18s",
                    fontFamily: "'Sarabun', sans-serif", boxShadow: sel ? `0 3px 12px ${bd}50` : "none",
                  }}>
                    <div style={{ fontSize: 30, marginBottom: 8 }}>{isNurse ? "💉" : "🩺"}</div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: sel ? c : "var(--ink-2)" }}>{isNurse ? "พยาบาล" : "แพทย์"}</div>
                    <div style={{ fontSize: 12, color: sel ? c : "var(--ink-3)", marginTop: 3 }}>{isNurse ? "ห้อง 2, 3" : "ห้อง 1"}</div>
                  </button>
                );
              })}
            </div>

            <div className="div" />

            <p className="label" style={{ marginBottom: 10 }}>เลขคิว (ไม่ต้องกรอกก็ได้ — ระบบจะนับต่อ)</p>
            <div className="flex gap-2" style={{ marginBottom: 16 }}>
              <input className="input" type="number" min="1" max="999" placeholder="auto"
                value={manualNo} onChange={e => setManualNo(e.target.value)}
                disabled={!selectedType || loading} style={{ flex: 1, fontSize: 28 }}
              />
              <button
                onClick={() => {
                  const no = manualNo ? parseInt(manualNo) : undefined;
                  createQueue(selectedType!, no);
                }}
                disabled={!selectedType || loading}
                className={`btn ${selectedType === "NURSE" ? "btn-teal" : selectedType === "DOCTOR" ? "btn-red" : "btn-blue"}`}
                style={{ padding: "0 18px" }}>
                {loading ? "…" : "ออก"}
              </button>
            </div>

            <button className="btn btn-soft" onClick={reset_} disabled={loading}
              style={{ width: "100%", justifyContent: "center", fontSize: 12, color: "var(--ink-3)" }}>
              ↺ รีเซ็ตเลขคิววันใหม่
            </button>
          </div>

          <div className="card" style={{ padding: "22px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <p className="label">คิวรอทั้งหมด (คลิกเพื่อแก้ไข)</p>
              <span style={{ fontSize: 13, color: "var(--ink-3)" }}>{waiting.length} คน</span>
            </div>

            {waiting.length === 0 ? (
              <div style={{ textAlign: "center", padding: "48px 0" }}>
                <p style={{ fontSize: 40, marginBottom: 10 }}>🏥</p>
                <p style={{ fontSize: 14, color: "var(--ink-3)" }}>ยังไม่มีคิว</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2" style={{ maxHeight: 320, overflowY: "auto" }}>
                {[...waiting]
                  .sort((a, b) => a.priority - b.priority || a.queueNo - b.queueNo)
                  .map((q, i) => {
                    const isEsc = q.priority === 0;
                    const isDoc = q.queueType === "DOCTOR";
                    const color = isEsc ? "var(--amber)" : isDoc ? "var(--red)" : "var(--teal)";
                    const bg    = isEsc ? "var(--amber-light)" : isDoc ? "var(--red-light)" : "var(--teal-light)";
                    const bd    = isEsc ? "#F5C87A" : isDoc ? "#F0A0A0" : "#7DD3BE";
                    return (
                      <button key={q.id} 
                        onClick={() => setSelectedQueue(q)}
                        style={{
                          background: bg, border: `1.5px solid ${bd}`, borderRadius: "var(--r)",
                          padding: "14px 10px", textAlign: "center", cursor: "pointer",
                          animation: i < 3 ? "fadeUp 0.3s ease both" : "none",
                          animationDelay: `${i * 0.03}s`, transition: "transform 0.1s"
                        }}
                        className="hover:scale-105 active:scale-95"
                      >
                        <p className="num" style={{ fontSize: 26, color }}>{pad(q.queueNo)}</p>
                        <span className={`tag ${isEsc ? "tag-esc" : isDoc ? "tag-doctor" : "tag-nurse"}`}
                          style={{ marginTop: 6, fontSize: 10 }}>
                          {isEsc ? "⚑ ด่วน" : isDoc ? "แพทย์" : "พยาบาล"}
                        </span>
                      </button>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "lab" && (
        <div className="card" style={{ padding: "22px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
            <div>
              <p style={{ fontSize: 16, fontWeight: 800, color: "var(--ink)" }}>🧪 รายการรอผลแล็บ</p>
              <p style={{ fontSize: 12, color: "var(--ink-3)", marginTop: 3 }}>เมื่อ Labs นำผลมาส่ง → กด "ผลออกแล้ว ส่งคืนหมอ"</p>
            </div>
          </div>

          {labList.length === 0 ? (
            <div style={{ textAlign: "center", padding: "60px 0" }}>
              <p style={{ fontSize: 40, marginBottom: 12 }}>🧪</p>
              <p style={{ fontSize: 15, color: "var(--ink-3)" }}>ไม่มีคิวที่รอผลแล็บ</p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {labList.map(q => (
                <div key={q.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4" style={{
                  background: "var(--lab-light)", border: "1.5px solid #C4B5FD", borderRadius: "var(--r-lg)", padding: "16px 20px",
                }}>
                  <div className="flex items-center gap-4">
                    <span className="num" style={{ fontSize: 40, color: "var(--lab)" }}>{pad(q.queueNo)}</span>
                    <div>
                      <p style={{ fontSize: 13, fontWeight: 700, color: "var(--lab)" }}>🧪 รอผลแล็บ</p>
                      <p style={{ fontSize: 12, color: "var(--ink-3)", marginTop: 2 }}>
                        ส่งตรวจเมื่อ {new Date(q.createdAt).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })}
                        {q.labRoom && ` · ห้องแพทย์ ${q.labRoom}`}
                      </p>
                    </div>
                  </div>
                  <button className="btn btn-lab" disabled={labLoading === q.id} onClick={() => labRecall(q.id)} style={{ fontSize: 14 }}>
                    {labLoading === q.id ? "⏳ กำลังส่ง…" : "📋 ผลออกแล้ว — ส่งคืนหมอ"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Dialog: Edit Queue (Switch Room / Cancel) ── */}
      {selectedQueue && (
        <div style={{ position: "fixed", inset: 0, zIndex: 999, background: "rgba(26,41,64,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }} onClick={() => setSelectedQueue(null)}>
          <div className="card anim-pop" style={{ maxWidth: 400, width: "100%", padding: "28px 24px" }} onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-6">
              <div>
                <p style={{ fontSize: 17, fontWeight: 800, color: "var(--ink)", marginBottom: 6 }}>จัดการคิว {pad(selectedQueue.queueNo)}</p>
                <p style={{ fontSize: 13, color: "var(--ink-2)" }}>สถานะปัจจุบัน: {selectedQueue.queueType === "DOCTOR" ? "รอพบแพทย์" : "รอพบพยาบาล"}</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setSelectedQueue(null)}>✕</button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 20 }}>
              {selectedQueue.queueType === "NURSE" ? (
                <button onClick={() => updateQueue(selectedQueue.id, "DOCTOR")} disabled={loading} style={{ padding: "16px", borderRadius: "var(--r-lg)", border: "2px solid var(--red)", background: "var(--red-light)", textAlign: "left", cursor: "pointer", transition: "opacity 0.15s" }}>
                  <p style={{ fontSize: 15, fontWeight: 800, color: "var(--red)", marginBottom: 4 }}>➡️ เปลี่ยนเป็น "พบแพทย์"</p>
                  <p style={{ fontSize: 12, color: "var(--ink-2)" }}>ย้ายคิวนี้ไปต่อคิวห้องแพทย์ (ห้อง 1)</p>
                </button>
              ) : (
                <button onClick={() => updateQueue(selectedQueue.id, "NURSE")} disabled={loading} style={{ padding: "16px", borderRadius: "var(--r-lg)", border: "2px solid var(--teal)", background: "var(--teal-light)", textAlign: "left", cursor: "pointer", transition: "opacity 0.15s" }}>
                  <p style={{ fontSize: 15, fontWeight: 800, color: "var(--teal)", marginBottom: 4 }}>➡️ เปลี่ยนเป็น "พยาบาล"</p>
                  <p style={{ fontSize: 12, color: "var(--ink-2)" }}>ย้ายคิวนี้ไปต่อคิวห้องพยาบาล (ห้อง 2,3)</p>
                </button>
              )}
              
              <button onClick={() => { if(confirm("แน่ใจหรือไม่ที่จะยกเลิกคิวนี้?")) updateQueue(selectedQueue.id, undefined, "CANCELLED") }} disabled={loading} style={{ padding: "16px", borderRadius: "var(--r-lg)", border: "2px solid var(--border-md)", background: "var(--bg-2)", textAlign: "left", cursor: "pointer", transition: "opacity 0.15s", marginTop: 10 }}>
                <p style={{ fontSize: 15, fontWeight: 800, color: "var(--ink)", marginBottom: 4 }}>❌ ยกเลิกคิวนี้</p>
                <p style={{ fontSize: 12, color: "var(--ink-2)" }}>ลบคิวนี้ออกจากการรอเรียก</p>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Dialog: Manage Announcements ── */}
      {showAdModal && (
        <div style={{ position: "fixed", inset: 0, zIndex: 999, background: "rgba(26,41,64,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }} onClick={() => setShowAdModal(false)}>
          <div className="card anim-pop" style={{ maxWidth: 600, width: "100%", padding: "28px 24px", maxHeight: "90vh", overflowY: "auto" }} onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-6">
              <div>
                <p style={{ fontSize: 17, fontWeight: 800, color: "var(--ink)", marginBottom: 4 }}>📺 จัดการป้ายประกาศบนทีวี</p>
                <p style={{ fontSize: 13, color: "var(--ink-2)" }}>เพิ่มข้อความ, โฆษณา, หรือลิงก์ความรู้</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowAdModal(false)}>✕</button>
            </div>

            <div className="flex gap-2 mb-4">
              {(["TEXT", "IMAGE", "ARTICLE"] as const).map(tab => (
                <button key={tab} onClick={() => setAdTab(tab)} style={{
                  padding: "8px 16px", borderRadius: "var(--r)", fontSize: 13, fontWeight: 700,
                  background: adTab === tab ? "var(--blue)" : "var(--surface-soft)",
                  color: adTab === tab ? "#fff" : "var(--ink-2)", border: "none", cursor: "pointer"
                }}>
                  {tab === "TEXT" ? "📝 ข้อความสั้น" : tab === "IMAGE" ? "🖼️ รูปโฆษณา" : "🌐 ดึงจากลิงก์เว็บ"}
                </button>
              ))}
            </div>

            <div style={{ background: "var(--surface-soft)", padding: 16, borderRadius: "var(--r)", marginBottom: 20 }}>
              {adTab === "TEXT" && (
                <div className="flex gap-2">
                  <input type="text" className="input" placeholder="พิมพ์ข้อความที่นี่..." value={newAdText} onChange={e => setNewAdText(e.target.value)} style={{ flex: 1 }} onKeyDown={e => e.key === 'Enter' && addAd()} disabled={loading} />
                  <button className="btn btn-blue" onClick={addAd} disabled={loading || !newAdText.trim()}>เพิ่ม</button>
                </div>
              )}
              {adTab === "IMAGE" && (
                <div className="flex flex-col gap-3">
                  <p style={{ fontSize: 13, color: "var(--ink-2)" }}>เลือกรูปภาพ (JPG, PNG) ระบบจะแสดงภาพเต็มกล่องโฆษณา</p>
                  <input type="file" accept="image/png, image/jpeg, image/webp" onChange={handleFile} disabled={loading} />
                  {selectedImage && <img src={selectedImage} alt="preview" style={{ maxHeight: 200, objectFit: "contain", background: "#fff", borderRadius: 8 }} />}
                  <button className="btn btn-blue" onClick={addAd} disabled={loading || !selectedImage} style={{ alignSelf: "flex-start" }}>อัปโหลดและเพิ่ม</button>
                </div>
              )}
              {adTab === "ARTICLE" && (
                <div className="flex flex-col gap-3">
                  <p style={{ fontSize: 13, color: "var(--ink-2)" }}>ใส่ลิงก์เว็บ (เช่น รพ.สต., สสส.) ระบบจะดึงหัวข้อและรูปหน้าปกอัตโนมัติ</p>
                  <div className="flex gap-2">
                    <input type="url" className="input" placeholder="https://..." value={scrapeUrl} onChange={e => setScrapeUrl(e.target.value)} style={{ flex: 1 }} disabled={loading} />
                    <button className="btn btn-blue" onClick={addAd} disabled={loading || !scrapeUrl.trim()}>{loading ? "กำลังดึง..." : "ดึงข้อมูล"}</button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3">
              <p className="label">รายการที่กำลังแสดงผลบนทีวี</p>
              {ads.length === 0 ? (
                <p style={{ textAlign: "center", color: "var(--ink-3)", padding: 20 }}>ไม่มีรายการ</p>
              ) : (
                ads.map(ad => (
                  <div key={ad.id} className="flex items-center gap-3 p-3" style={{ background: "var(--surface)", borderRadius: "var(--r)", border: "1px solid var(--border)" }}>
                    <div style={{ width: 60, height: 40, background: "var(--surface-soft)", borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", flexShrink: 0 }}>
                      {ad.type === "TEXT" && <span style={{ fontSize: 12 }}>TXT</span>}
                      {ad.imageUrl && <img src={ad.imageUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ fontSize: 13, fontWeight: 700, color: "var(--ink)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{ad.text}</p>
                      <p style={{ fontSize: 11, color: "var(--ink-3)", marginTop: 2 }}>{ad.type} {ad.url && <span>· {ad.url}</span>}</p>
                    </div>
                    <button className="btn btn-ghost" style={{ color: "red", padding: "6px 10px", fontSize: 12 }} onClick={() => deleteAd(ad.id)} disabled={loading}>ลบ</button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
