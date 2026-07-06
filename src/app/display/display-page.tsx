"use client";

import { useState, useEffect, useRef } from "react";

type Queue = {
  id: number; queueNo: number; queueType: string;
  status: string; priority: number; origin: string;
  calledRoom: string | null; updatedAt: string;
};

type Announcement = {
  id: number; text: string; isActive: boolean;
  type?: string; imageUrl?: string; url?: string;
};

const ROOM_LABEL: Record<string, string> = {
  "1": "ห้อง 1 — แพทย์",
  "2": "ห้อง 2 — พยาบาล",
  "3": "ห้อง 3 — พยาบาล",
};

const ROOM_WORD: Record<string, string> = {
  "1": "หนึ่ง",
  "2": "สอง",
  "3": "สาม",
};

const CLINIC_NAME = "Queue Display System";
const CLINIC_SUB  = "โรงพยาบาลส่งเสริมสุขภาพตำบลบ้านต้นเปา";

export default function DisplayPage() {
  const [started,  setStarted]  = useState(false);
  const [called,   setCalled]   = useState<Queue[]>([]);
  const [waiting,  setWaiting]  = useState<Queue[]>([]);
  const [ads,      setAds]      = useState<Announcement[]>([]);
  const [now,      setNow]      = useState(new Date());
  const [fetchErr, setFetchErr] = useState<string | null>(null);

  const spokenKeys = useRef<Set<string>>(new Set());
  const isFirstFetch = useRef(true);

  const [currentAdIndex, setCurrentAdIndex] = useState(0);

  useEffect(() => {
    if (ads.length <= 1) return;
    const t = setInterval(() => {
      setCurrentAdIndex(prev => (prev + 1) % ads.length);
    }, 12000);
    return () => clearInterval(t);
  }, [ads.length]);

  // ── TTS Audio Queueing ──
  const audioQueue = useRef<Array<{ url: string }>>([]);
  const isPlaying = useRef(false);

  const playNextAudio = () => {
    if (isPlaying.current || audioQueue.current.length === 0) return;
    isPlaying.current = true;
    const item = audioQueue.current.shift()!;
    
    const audio1 = new Audio(item.url);
    audio1.play().catch(() => { isPlaying.current = false; playNextAudio(); });
    
    audio1.onended = () => {
      setTimeout(() => {
        const audio2 = new Audio(item.url);
        audio2.play().catch(() => { isPlaying.current = false; playNextAudio(); });
        audio2.onended = () => {
          isPlaying.current = false;
          playNextAudio();
        };
      }, 800); // delay before second announcement
    };
  };

  const queueSpeak = (queueNo: number, room: string, origin: string) => {
    const roomWord = ROOM_WORD[room] ?? room;
    const numWord  = String(queueNo);
    const text = `เชิญหมายเลข ${numWord} ที่ห้องเบอร์ ${roomWord} ค่ะ`;
    const url = `/api/tts?q=${encodeURIComponent(text)}`;
    
    audioQueue.current.push({ url });
    playNextAudio();
  };
  // ────────────────────────

  const fetchData = async () => {
    try {
      const [c, w, a] = await Promise.all([
        fetch("/api/queue?status=CALLED"),
        fetch("/api/queue?status=WAITING"),
        fetch("/api/announcement"),
      ]);
      if (!c.ok || !w.ok) throw new Error("fetch failed");
      const calledData: Queue[] = await c.json();
      setCalled(calledData);
      setWaiting(await w.json());
      
      if (a.ok) {
        const adsData: Announcement[] = await a.json();
        setAds(adsData.filter(ad => ad.isActive));
      }
      setFetchErr(null);

      // Using id + updatedAt as a unique key for TTS
      if (isFirstFetch.current) {
        isFirstFetch.current = false;
        for (const q of calledData) {
          spokenKeys.current.add(`${q.id}-${q.updatedAt}`);
        }
      } else {
        for (const q of calledData) {
          const key = `${q.id}-${q.updatedAt}`;
          if (!spokenKeys.current.has(key) && q.calledRoom) {
            spokenKeys.current.add(key);
            if (started) {
              queueSpeak(q.queueNo, q.calledRoom, q.origin);
            }
          }
        }
      }
    } catch {
      setFetchErr("ไม่สามารถโหลดข้อมูลได้ กำลังลองใหม่...");
    }
    setNow(new Date());
  };

  useEffect(() => {
    fetchData();
    const t   = setInterval(fetchData, 3000);
    const clk = setInterval(() => setNow(new Date()), 1000);
    return () => { clearInterval(t); clearInterval(clk); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started]); 

  if (!started) {
    return (
      <div style={{
        minHeight: "100vh", display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
        background: "var(--bg)", gap: 16,
      }}>
        <div style={{ width: 80, height: 80, marginBottom: 10 }}>
          <img src="/logo.png" alt="Logo" style={{ width: "100%", height: "100%", objectFit: "contain" }} 
            onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.parentElement!.innerHTML = '<div style="font-size:48px;text-align:center;">🏥</div>'; }} />
        </div>
        <p style={{ fontSize: 22, fontWeight: 700, color: "var(--ink)" }}>{CLINIC_NAME}</p>
        <p style={{ fontSize: 14, color: "var(--ink-3)", marginBottom: 8 }}>{CLINIC_SUB}</p>
        <button
          onClick={() => setStarted(true)}
          style={{
            padding: "18px 48px", fontSize: 20, fontWeight: 700,
            background: "var(--blue-dark)", color: "#fff",
            border: "none", borderRadius: 14, cursor: "pointer",
            boxShadow: "0 4px 16px rgba(28,95,150,0.3)",
          }}
        >
          🔊 เริ่มระบบแสดงคิว
        </button>
        <p style={{ fontSize: 12, color: "var(--ink-3)" }}>กดเพื่อเปิดใช้งานเสียงประกาศ</p>
      </div>
    );
  }

  const recentCalled = [...called]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 6);

  const pad = (n: number) => String(n).padStart(3, "0");

  const nurseWaiting  = waiting.filter(q => q.queueType === "NURSE").length;
  const doctorWaiting = waiting.filter(q => q.queueType === "DOCTOR").length;
  const labPending    = waiting.filter(q => q.status === "LAB_PENDING").length;
  const escWaiting    = waiting.filter(q => q.priority === 0).length;

  const dateTH = now.toLocaleDateString("th-TH", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });
  const timeTH = now.toLocaleTimeString("th-TH", {
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });



  const currentAd = ads[currentAdIndex];

  return (
    <div style={{
      minHeight: "100vh", background: "var(--bg)", display: "flex", flexDirection: "column",
      fontFamily: "'Sarabun', sans-serif",
    }}>
      <style>{`
        .anim-fade-in {
          animation: fadeIn 0.8s ease;
        }
        @keyframes fadeIn {
          0% { opacity: 0; transform: scale(0.98); }
          100% { opacity: 1; transform: scale(1); }
        }
      `}</style>

      {fetchErr && (
        <div style={{
          position: "fixed", top: 0, left: 0, right: 0, zIndex: 100,
          background: "var(--amber-light)", borderBottom: "2px solid #F5C87A",
          padding: "10px 28px", textAlign: "center", fontSize: 14, fontWeight: 700, color: "#92400E",
        }}>⚠️ {fetchErr}</div>
      )}

      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between px-6 py-4 md:py-0 md:h-20 gap-4 md:gap-0" style={{
        background: "var(--blue-dark)", borderBottom: "3px solid #14487A",
      }}>
        <div className="flex flex-col md:flex-row items-center gap-2 md:gap-4 text-center md:text-left justify-center md:justify-start">
          <div style={{
            width: 50, height: 50, borderRadius: 14, background: "rgba(255,255,255,0.15)",
            border: "2px solid rgba(255,255,255,0.3)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden"
          }}>
            <img src="/logo.png" alt="Logo" style={{ width: "100%", height: "100%", objectFit: "contain" }} 
              onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.parentElement!.innerHTML = '<span style="font-size:24px;">🏥</span>'; }} />
          </div>
          <div>
            <p style={{ fontSize: 13, color: "rgba(255,255,255,0.70)", fontWeight: 500, marginBottom: 2 }}>{CLINIC_SUB}</p>
            <h1 style={{ fontSize: 26, fontWeight: 800, color: "#fff", letterSpacing: "-0.01em", lineHeight: 1 }}>{CLINIC_NAME}</h1>
          </div>
        </div>

        <div style={{ textAlign: "center" }}>
          <p style={{ fontSize: 22, fontWeight: 800, color: "#fff", letterSpacing: "0.02em" }}>คิวผู้ป่วยลงทะเบียนทั่วไป</p>
        </div>

        <div className="text-center md:text-right">
          <p style={{ fontSize: 13, color: "rgba(255,255,255,0.70)", marginBottom: 4 }}>{dateTH}</p>
          <p style={{ fontFamily: "'DM Mono', monospace", fontSize: 28, fontWeight: 500, color: "#fff", lineHeight: 1 }}>{timeTH}</p>
          <div className="flex items-center justify-center md:justify-end gap-2 mt-2">
            <span className="blink" style={{ width: 7, height: 7, borderRadius: "50%", background: "#7DFFB3", display: "inline-block" }} />
            <span style={{ fontSize: 12, color: "#7DFFB3", fontWeight: 700 }}>Live</span>
          </div>
        </div>
      </div>

      {/* MAIN CONTENT */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[1fr_360px] p-4 sm:p-6 gap-4 sm:gap-5">
        
        {/* LEFT: Queue Table */}
        <div style={{
          background: "var(--surface)", borderRadius: 20, border: "1px solid var(--border)",
          overflow: "hidden", boxShadow: "0 2px 16px rgba(43,127,190,0.07)",
        }}>
          <div className="hidden sm:grid grid-cols-[1fr_1fr_200px] bg-[var(--blue-dark)] px-6 py-3">
            {["ช่องบริการ", "หมายเลขคิว", "สถานะ"].map((t, i) => (
              <p key={t} style={{
                fontSize: 18, fontWeight: 800, color: "#fff", letterSpacing: "0.04em",
                textAlign: i === 0 ? "left" : "center",
              }}>{t}</p>
            ))}
          </div>

          <div>
            {recentCalled.length === 0 ? (
              <div style={{ textAlign: "center", padding: "60px 0", color: "var(--ink-3)", fontSize: 18 }}>
                <p style={{ fontSize: 40, marginBottom: 12 }}>🔔</p>
                ยังไม่มีการเรียกคิว
              </div>
            ) : (
              recentCalled.map((q, i) => {
                const isFirst     = i === 0;
                const isDoc       = q.queueType === "DOCTOR";
                const isEsc       = q.priority === 0;
                const isLabRecall = q.origin === "LAB_RECALL";
                const roomLabel   = ROOM_LABEL[q.calledRoom ?? ""] ?? `ห้อง ${q.calledRoom}`;

                let numColor = isDoc ? "var(--red)" : "var(--teal)";
                if (isLabRecall) numColor = "var(--lab)";

                return (
                  <div key={q.id} className="flex flex-col sm:grid sm:grid-cols-[1fr_1fr_200px] px-6 py-4 sm:py-0 sm:items-center gap-4 sm:gap-0" style={{
                    background: isFirst ? "var(--teal-light)" : i % 2 === 0 ? "var(--surface-soft)" : "var(--surface)",
                    borderBottom: "1px solid var(--bg-2)", minHeight: isFirst ? 110 : 80,
                    transition: "background 0.3s", animation: isFirst ? "slideIn 0.3s ease" : "none",
                  }}>
                    <div className="text-center sm:text-left">
                      <p style={{
                        fontSize: isFirst ? 42 : 26, // Increased font size significantly
                        fontWeight: 800,
                        color: isFirst ? "var(--teal-dark)" : "var(--ink-2)",
                        letterSpacing: "-0.02em",
                      }}>
                        {roomLabel}
                      </p>
                    </div>

                    <div className="text-center">
                      <span className="num" style={{
                        fontSize: isFirst ? 80 : 50, color: isFirst ? numColor : "var(--ink-3)",
                        lineHeight: 1, fontWeight: isFirst ? 700 : 400, transition: "all 0.3s",
                      }}>
                        {pad(q.queueNo)}
                      </span>
                      {isFirst && (
                        <div style={{ display: "flex", gap: 6, justifyContent: "center", marginTop: 6 }}>
                          {isEsc && <span className="tag tag-esc">⚑ เร่งด่วน</span>}
                          {isLabRecall && <span className="tag tag-lab">🧪 ผลแล็บ</span>}
                        </div>
                      )}
                    </div>

                    <div className="text-center">
                      {isFirst ? (
                        <span style={{
                          display: "inline-flex", alignItems: "center", gap: 6, background: "var(--teal)", color: "#fff",
                          padding: "10px 22px", borderRadius: 999, fontSize: 16, fontWeight: 700,
                          boxShadow: "0 2px 8px rgba(26,158,122,0.25)",
                        }}>
                          <span className="blink" style={{ width: 8, height: 8, borderRadius: "50%", background: "#fff", display: "inline-block" }} />
                          กำลังให้บริการ
                        </span>
                      ) : (
                        <span style={{
                          display: "inline-block", background: "var(--bg-2)", color: "var(--ink-3)",
                          padding: "8px 18px", borderRadius: 999, fontSize: 15, fontWeight: 600,
                        }}>เสร็จสิ้น</span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT: Stats panel & Ads */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          
          <div style={{
            background: "var(--surface)", borderRadius: 20, border: "1px solid var(--border)",
            overflow: "hidden", boxShadow: "0 2px 16px rgba(43,127,190,0.07)",
          }}>
            <div style={{ background: "var(--teal-dark)", padding: "12px 18px" }}>
              <p style={{ fontSize: 14, fontWeight: 800, color: "#fff" }}>📊 คิวที่รอบริการ</p>
            </div>
            <div style={{ padding: "16px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <div style={{ background: "var(--teal-light)", borderRadius: 12, padding: "14px", textAlign: "center", border: "1px solid #7DD3BE" }}>
                  <p className="num" style={{ fontSize: 40, color: "var(--teal)" }}>{nurseWaiting}</p>
                  <p style={{ fontSize: 12, color: "var(--teal)", fontWeight: 700, marginTop: 4 }}>💉 พยาบาล</p>
                </div>
                <div style={{ background: "var(--red-light)", borderRadius: 12, padding: "14px", textAlign: "center", border: "1px solid #F0A0A0" }}>
                  <p className="num" style={{ fontSize: 40, color: "var(--red)" }}>{doctorWaiting}</p>
                  <p style={{ fontSize: 12, color: "var(--red)", fontWeight: 700, marginTop: 4 }}>🩺 แพทย์</p>
                </div>
              </div>
              {escWaiting > 0 && (
                <div style={{ marginTop: 8, background: "var(--amber-light)", border: "1px solid #F5C87A", borderRadius: 10, padding: "10px", textAlign: "center" }}>
                  <p style={{ fontSize: 14, color: "var(--amber)", fontWeight: 700 }}>⚑ เร่งด่วน {escWaiting} คิว</p>
                </div>
              )}
              {labPending > 0 && (
                <div style={{ marginTop: 8, background: "var(--lab-light)", border: "1px solid #C4B5FD", borderRadius: 10, padding: "10px", textAlign: "center" }}>
                  <p style={{ fontSize: 14, color: "var(--lab)", fontWeight: 700 }}>🧪 รอผลแล็บ {labPending} คิว</p>
                </div>
              )}
            </div>
          </div>

          <div style={{
            flex: 1, background: "var(--surface)", borderRadius: 20, border: "1px solid var(--border)",
            overflow: "hidden", boxShadow: "0 2px 16px rgba(43,127,190,0.07)", display: "flex", flexDirection: "column"
          }}>
            <div style={{ background: "var(--blue)", padding: "12px 18px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <p style={{ fontSize: 14, fontWeight: 800, color: "#fff" }}>📰 ข่าวสาร / ความรู้</p>
              {ads.length > 1 && <span style={{ fontSize: 11, color: "rgba(255,255,255,0.7)" }}>{currentAdIndex + 1}/{ads.length}</span>}
            </div>
            <div style={{ flex: 1, position: "relative", background: "var(--bg-2)" }}>
              {currentAd ? (
                <div key={currentAd.id} className="anim-fade-in" style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column" }}>
                  {(!currentAd.type || currentAd.type === "TEXT") && (
                    <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 24, textAlign: "center", background: "var(--surface)" }}>
                      <p style={{ fontSize: 32, fontWeight: 800, color: "var(--blue)", lineHeight: 1.4 }}>{currentAd.text}</p>
                    </div>
                  )}
                  {currentAd.type === "IMAGE" && currentAd.imageUrl && (
                    <div style={{ flex: 1, backgroundImage: `url(${currentAd.imageUrl})`, backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat" }} />
                  )}
                  {currentAd.type === "ARTICLE" && (
                    <div style={{ flex: 1, display: "flex", flexDirection: "column", background: "var(--surface)" }}>
                      {currentAd.imageUrl && (
                        <div style={{ flex: 1, backgroundImage: `url(${currentAd.imageUrl})`, backgroundSize: "cover", backgroundPosition: "center", borderBottom: "3px solid var(--blue)" }} />
                      )}
                      <div style={{ padding: "16px", height: currentAd.imageUrl ? 110 : "100%", display: "flex", flexDirection: "column", justifyContent: "center" }}>
                        <p style={{ fontSize: 18, fontWeight: 700, color: "var(--ink)", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", lineHeight: 1.3 }}>{currentAd.text}</p>
                        {currentAd.url && (
                          <p style={{ fontSize: 12, color: "var(--ink-3)", marginTop: 6, textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap" }}>
                            🔗 {(() => { try { return new URL(currentAd.url).hostname } catch { return currentAd.url } })()}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ padding: "32px 20px", textAlign: "center", display: "flex", flexDirection: "column", justifyContent: "center", height: "100%", background: "var(--surface)" }}>
                  <div style={{ width: 64, height: 64, borderRadius: "50%", background: "var(--blue-light)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30, margin: "0 auto 16px" }}>📝</div>
                  <p style={{ fontSize: 16, fontWeight: 700, color: "var(--blue)", marginBottom: 8 }}>ยังไม่มีประกาศ</p>
                </div>
              )}
            </div>
          </div>

        </div>
      </div>

      {/* BOTTOM BAR */}
      <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-8 px-6 py-4" style={{
        background: "var(--ink)", borderTop: "2px solid #0F1B2D",
      }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.5)", letterSpacing: "0.04em", textTransform: "uppercase", flexShrink: 0 }}>
          คิวที่รอรับบริการ
        </span>
        <div className="flex flex-wrap justify-center gap-4 sm:gap-6 items-center">
          <span style={{ fontSize: 16, fontWeight: 700, color: "#5BBDA0" }}>💉 พยาบาล = {nurseWaiting}</span>
          <span style={{ fontSize: 16, fontWeight: 700, color: "#E87070" }}>🩺 แพทย์ = {doctorWaiting}</span>
          {escWaiting > 0 && <span style={{ fontSize: 16, fontWeight: 700, color: "#F5C87A" }}>⚑ เร่งด่วน = {escWaiting}</span>}
          {labPending > 0 && <span style={{ fontSize: 16, fontWeight: 700, color: "#C4B5FD" }}>🧪 รอผลแล็บ = {labPending}</span>}
        </div>
        <div className="sm:ml-auto text-xs text-white/35 mt-2 sm:mt-0">อัปเดตทุก 3 วินาที</div>
      </div>
    </div>
  );
}
