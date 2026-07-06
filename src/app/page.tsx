// src/app/page.tsx
// Redirect root "/" ไปที่ "/opd" โดยอัตโนมัติ

import { redirect } from "next/navigation";

export default function Home() {
  redirect("/opd");
}
