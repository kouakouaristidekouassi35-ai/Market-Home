import type { Metadata, Viewport } from 'next'
import { DM_Sans, Manrope, Sora } from 'next/font/google'
import { INTRO_SCRIPT } from '@/lib/intro-script'
import './globals.css'

const sora = Sora({ subsets: ['latin'], variable: '--f-sora', weight: 'variable' })
const manrope = Manrope({ subsets: ['latin'], variable: '--f-manrope', weight: 'variable' })
const dm = DM_Sans({ subsets: ['latin'], variable: '--f-dm', weight: 'variable', preload: false })

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? 'http://localhost:3000'),
  title: { default: 'Market Home : courses et repas en ligne en Côte d’Ivoire', template: '%s · Market Home' },
  description: 'Vos courses du quotidien et vos repas préférés, accessibles en quelques clics partout en Côte d’Ivoire.',
  applicationName: 'Market Home',
  openGraph: { siteName: 'Market Home', locale: 'fr_CI', type: 'website' },
  twitter: { card: 'summary_large_image' },
}
export const viewport: Viewport = { themeColor: '#123D2B', viewportFit: 'cover' }

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr-CI" className={`${sora.variable} ${manrope.variable} ${dm.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} /></head>
      <body>{children}</body>
    </html>
  )
}
