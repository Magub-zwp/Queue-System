import type { Metadata } from 'next'
import Link from 'next/link'
import './globals.css'

export const metadata: Metadata = {
  title: 'Queue System',
  description: 'Hospital queue management system',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="bg-slate-50">
        {/* Navigation Bar */}
        <nav className="bg-blue-700 text-white shadow-lg sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
            <h1 className="text-xl font-bold">🏥 Queue System</h1>
            
            <div className="hidden md:flex gap-1">
              <Link 
                href="/opd" 
                className="px-4 py-2 rounded-lg hover:bg-blue-600 transition-colors text-sm font-semibold"
              >
                จัดการคิว
              </Link>
              <Link 
                href="/room/1" 
                className="px-4 py-2 rounded-lg hover:bg-blue-600 transition-colors text-sm font-semibold"
              >
                ห้องแพทย์
              </Link>
              <Link 
                href="/room/2" 
                className="px-4 py-2 rounded-lg hover:bg-blue-600 transition-colors text-sm font-semibold"
              >
                พยาบาล 2
              </Link>
              <Link 
                href="/room/3" 
                className="px-4 py-2 rounded-lg hover:bg-blue-600 transition-colors text-sm font-semibold"
              >
                พยาบาล 3
              </Link>
              <Link 
                href="/display" 
                className="px-4 py-2 rounded-lg hover:bg-blue-600 transition-colors text-sm font-semibold"
              >
                จอแสดงคิว
              </Link>
            </div>

            {/* Mobile Menu */}
            <div className="md:hidden">
              <details className="dropdown">
                <summary className="btn btn-ghost text-white">☰ เมนู</summary>
                <ul className="dropdown-content z-[1] menu p-2 shadow bg-blue-600 rounded-box w-52">
                  <li><Link href="/opd">จัดการคิว</Link></li>
                  <li><Link href="/room/1">ห้องแพทย์</Link></li>
                  <li><Link href="/room/2">พยาบาล 2</Link></li>
                  <li><Link href="/room/3">พยาบาล 3</Link></li>
                  <li><Link href="/display">จอแสดงคิว</Link></li>
                </ul>
              </details>
            </div>
          </div>
        </nav>

        {/* Main Content */}
        {children}
      </body>
    </html>
  )
}
