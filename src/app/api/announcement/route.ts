import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET() {
  try {
    const announcements = await prisma.announcement.findMany({
      orderBy: { createdAt: 'desc' }
    });
    return NextResponse.json(announcements);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { text, isActive, type, imageUrl, url } = await req.json();
    const announcement = await prisma.announcement.create({
      data: { text, isActive: isActive ?? true, type, imageUrl, url }
    });
    return NextResponse.json(announcement);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const { id, text, isActive, type, imageUrl, url } = await req.json();
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
    
    const data: any = {};
    if (text !== undefined) data.text = text;
    if (isActive !== undefined) data.isActive = isActive;
    if (type !== undefined) data.type = type;
    if (imageUrl !== undefined) data.imageUrl = imageUrl;
    if (url !== undefined) data.url = url;

    const announcement = await prisma.announcement.update({
      where: { id },
      data
    });
    return NextResponse.json(announcement);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
    
    await prisma.announcement.delete({ where: { id: parseInt(id) } });
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
