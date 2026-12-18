import '@fontsource-variable/outfit'
import './style.css'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Vyapaar Empire · Metro India',
  description:
    'A local property-trading game for one to four friends. Buy districts, build your portfolio and race to the top.',
}
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
