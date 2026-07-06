"use client";
// src/components/Navbar.tsx

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const NAV_ITEMS = [
  { href: "/opd",    label: "ลงทะเบียน", icon: "📋" },
  { href: "/room/1", label: "ห้อง 1",    icon: "🩺" },
  { href: "/room/2", label: "ห้อง 2",    icon: "💉" },
  { href: "/room/3", label: "ห้อง 3",    icon: "💉" },
  { href: "/display",label: "จอแสดงคิว", icon: "📺" },
];

export default function Navbar() {
  const pathname = usePathname();
  const [labCount, setLabCount] = useState(0);

  // polling LAB_PENDING count สำหรับ badge แจ้งเตือน
  useEffect(() => {
    const fetchLab = async () => {
      try {
        const r = await fetch("/api/queue?status=LAB_PENDING");
        if (!r.ok) return;
        const d = await r.json();
        setLabCount(Array.isArray(d) ? d.length : 0);
      } catch {
        // silent fail
      }
    };
    fetchLab();
    const t = setInterval(fetchLab, 10000);
    return () => clearInterval(t);
  }, []);

  if (pathname?.startsWith("/display")) return null;

  return (
    <header style={{
      background: "var(--surface)",
      borderBottom: "1px solid var(--border)",
      position: "sticky", top: 0, zIndex: 50,
      boxShadow: "0 1px 12px rgba(43,127,190,0.07)",
    }}>
      <div style={{
        maxWidth: 1100, margin: "0 auto",
        padding: "0 28px", height: 60,
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        {/* Logo — solid color, no gradient */}
        <Link href="/opd" style={{
          display: "flex", alignItems: "center", gap: 12,
          textDecoration: "none",
        }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            background: "var(--blue-dark)",         // solid, no gradient
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "0 2px 8px rgba(43,127,190,0.25)",
          }}>
            <span style={{
              fontFamily: "'DM Mono', monospace",
              fontSize: 15, fontWeight: 500, color: "#fff",
            }}>Q</span>
          </div>
          <div>
            <div style={{
              fontSize: 15, fontWeight: 800, color: "var(--ink)",
              letterSpacing: "-0.01em", lineHeight: 1.2,
            }}>
              คิว OPD
            </div>
            <div style={{ fontSize: 11, color: "var(--ink-3)", fontWeight: 500 }}>
              ระบบจัดคิวผู้ป่วยนอก
            </div>
          </div>
        </Link>

        {/* Nav */}
        <nav style={{ display: "flex", gap: 4, alignItems: "center" }}>
          {NAV_ITEMS.map(({ href, label, icon }) => {
            const active = pathname === href || pathname?.startsWith(href + "/");
            const isOpd  = href === "/opd";
            return (
              <Link key={href} href={href} style={{
                display: "flex", alignItems: "center", gap: 5,
                padding: "7px 13px", borderRadius: 10,
                fontSize: 13, fontWeight: 600,
                color: active ? "var(--blue)" : "var(--ink-2)",
                background: active ? "var(--blue-light)" : "transparent",
                textDecoration: "none",
                transition: "background 0.15s, color 0.15s",
                border: active
                  ? "1.5px solid rgba(43,127,190,0.2)"
                  : "1.5px solid transparent",
                position: "relative",
              }}>
                <span style={{ fontSize: 14 }}>{icon}</span>
                {label}
                {/* Badge แจ้ง LAB_PENDING เฉพาะ link ลงทะเบียน */}
                {isOpd && labCount > 0 && (
                  <span style={{
                    position: "absolute", top: 2, right: 2,
                    background: "var(--lab)", color: "#fff",
                    borderRadius: 999, fontSize: 10, fontWeight: 800,
                    minWidth: 16, height: 16,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    padding: "0 4px",
                    boxShadow: "0 1px 4px rgba(0,0,0,0.2)",
                  }}>
                    {labCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
