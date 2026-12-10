import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'

import './globals.css'

/**
 * One family, committed to `src/fonts` rather than fetched from Google at build
 * time. `next/font/google` downloads the file during the build, which made
 * every production build depend on fonts.gstatic.com being reachable from
 * inside the Docker builder - and when it was not, the build failed outright
 * rather than degrading to a fallback face. See `src/fonts/README.md`.
 *
 * Manrope carries everything: headings, prose and every figure. Its tabular
 * figures line up in columns, so the ledger needs no separate monospace face.
 */
const sans = localFont({
  src: '../fonts/manrope-latin-200-800.woff2',
  weight: '200 800',
  style: 'normal',
  variable: '--font-sans',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Ledger',
  description: 'What I actually spend, after the money that only looks like spending.',
  applicationName: 'Ledger',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    title: 'Ledger',
    // Not `black-translucent`, which draws the page under the status bar and
    // would need every top edge padded by hand. `default` keeps the page below
    // it and lets iOS fill that strip from `themeColor`, the page's own ground.
    statusBarStyle: 'default',
  },
  // A home-screen launch is not a browser tab: there is no address bar to select
  // from, so a phone number or a date read as a tappable link is a mis-tap
  // waiting to happen on a screen that is mostly figures.
  formatDetection: { telephone: false, date: false, address: false },
}

export const viewport: Viewport = {
  // `cover` is what makes env(safe-area-inset-*) report real numbers; without it
  // iOS letterboxes the page inside the safe area and the tab bar floats above
  // the home indicator with a band of background under it.
  viewportFit: 'cover',
  // The app is dark only, so the chrome around a standalone window is painted
  // from the one ground whatever the system's light or dark setting.
  themeColor: '#0c0d0d',
  colorScheme: 'dark',
}

/**
 * Document, fonts and stylesheet, and deliberately nothing else.
 *
 * The nav rail reports how many transactions there are and whether the ledger
 * reconciles. In a root layout those figures would render on the login page -
 * the one page a stranger can reach - so the shell lives in `(app)/layout.tsx`,
 * one level below this, and the login page sits outside it. Route groups do not
 * appear in URLs, so nothing moved as far as the browser is concerned.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-NZ" className={sans.variable}>
      <body>{children}</body>
    </html>
  )
}
