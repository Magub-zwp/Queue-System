import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Queue Display System รพ.สต.บ้านต้นเปา",
  description: "ระบบจัดคิวผู้ป่วยนอก",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" suppressHydrationWarning>
      <body>
        {/* Navbar ซ่อนตัวเองอัตโนมัติในหน้า /display */}
        <Navbar />
        {children}
        
        {/* Credit */}
        <div className="fixed bottom-1 right-2 text-[10px] text-gray-400 opacity-50 z-50 pointer-events-none">
          © Copyright Zuwapit.P
        </div>
      </body>
    </html>
  );
}
