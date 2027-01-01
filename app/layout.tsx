import type { Metadata, Viewport } from 'next'
import { Archivo, Figtree } from 'next/font/google'
import { INTRO_SCRIPT } from '@/lib/intro-script'
import './globals.css'

const titre = Archivo({ subsets: ['latin'], variable: '--f-titre', weight: 'variable', axes: ['wdth'] })
const texte = Figtree({ subsets: ['latin'], variable: '--f-texte', weight: 'variable' })

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? 'http://localhost:3000'),
  title: { default: 'Market Home : boutiques, repas et services en Côte d’Ivoire', template: '%s · Market Home' },
  description: 'Boutiques, repas et services numériques réunis au même endroit, partout en Côte d’Ivoire.',
  applicationName: 'Market Home',
  openGraph: { siteName: 'Market Home', locale: 'fr_CI', type: 'website' },
  twitter: { card: 'summary_large_image' },
}
export const viewport: Viewport = { themeColor: '#062016', viewportFit: 'cover' }

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr-CI" className={`${titre.variable} ${texte.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} /></head>
      <body>{children}</body>
    </html>
  )
}
