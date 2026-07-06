// src/app/api/tts/route.ts
// browser ขอ /api/tts?q=... → server ดึงจาก Google → ส่ง audio กลับ

import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const text = req.nextUrl.searchParams.get("q");
  if (!text) {
    return NextResponse.json({ error: "q is required" }, { status: 400 });
  }

  const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=th&client=tw-ob&q=${encodeURIComponent(text)}`;

  const res = await fetch(url, {
    headers: {
      // ต้องส่ง User-Agent ให้ดูเหมือน browser ไม่งั้น Google ส่ง 403
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36",
      "Referer": "https://translate.google.com/",
    },
  });

  if (!res.ok) {
    return NextResponse.json({ error: "TTS fetch failed" }, { status: 502 });
  }

  const audio = await res.arrayBuffer();

  return new NextResponse(audio, {
    status: 200,
    headers: {
      "Content-Type": "audio/mpeg",
      "Cache-Control": "public, max-age=3600", // cache เสียงเดิม 1 ชม.
    },
  });
}