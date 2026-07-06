import type { Metadata } from "next";
export const metadata: Metadata = { title: "จอแสดงคิว OPD" };

export default function DisplayLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "#EEF4FB",
        zIndex: 9999,
        overflow: "auto",
      }}
    >
      {children}
    </div>
  );
}
