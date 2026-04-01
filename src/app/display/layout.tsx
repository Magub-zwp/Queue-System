import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Display Board - Queue System',
  description: 'Hospital queue display board',
}

export default function DisplayLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      {children}
    </>
  )
}
