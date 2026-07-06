import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { url } = await req.json();
    if (!url) return NextResponse.json({ error: "Missing url" }, { status: 400 });

    const r = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36"
      },
      signal: AbortSignal.timeout(5000)
    });
    const html = await r.text();

    let title = "";
    let image = "";
    let desc = "";

    const ogTitle = html.match(/<meta[^>]*property="og:title"[^>]*content="([^"]+)"/i) || html.match(/<meta[^>]*content="([^"]+)"[^>]*property="og:title"/i);
    const ogImage = html.match(/<meta[^>]*property="og:image"[^>]*content="([^"]+)"/i) || html.match(/<meta[^>]*content="([^"]+)"[^>]*property="og:image"/i);
    const ogDesc = html.match(/<meta[^>]*property="og:description"[^>]*content="([^"]+)"/i) || html.match(/<meta[^>]*content="([^"]+)"[^>]*property="og:description"/i);
    const titleTag = html.match(/<title>([^<]+)<\/title>/i);

    if (ogTitle) title = ogTitle[1];
    else if (titleTag) title = titleTag[1];

    if (ogImage) image = ogImage[1];
    if (ogDesc) desc = ogDesc[1];

    // Decode HTML entities roughly
    title = title.replace(/&#(\d+);/g, (m, d) => String.fromCharCode(d)).replace(/&amp;/g, "&").replace(/&quot;/g, '"');
    desc = desc.replace(/&#(\d+);/g, (m, d) => String.fromCharCode(d)).replace(/&amp;/g, "&").replace(/&quot;/g, '"');

    if (!title && !image) {
      return NextResponse.json({ error: "ไม่พบข้อมูลที่ดึงได้จากลิงก์นี้ (หน้าเว็บอาจบล็อกการดึงข้อมูล)" }, { status: 400 });
    }

    return NextResponse.json({ title, image, desc, url });
  } catch (e: any) {
    return NextResponse.json({ error: "ดึงข้อมูลล้มเหลว หรือลิงก์ไม่ถูกต้อง" }, { status: 500 });
  }
}
