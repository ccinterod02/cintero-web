import { getBaseURL } from "@lib/util/env"
import { ErrorReporter } from "@modules/errors/containers/error-reporter"
import { parseDsn } from "@modules/errors/lib/dsn"
import { Metadata } from "next"
import { NextIntlClientProvider } from "next-intl"
import { getLocale } from "next-intl/server"
import { Fraunces, Instrument_Sans } from "next/font/google"
import "styles/globals.css"

const displayFont = Fraunces({
  subsets: ["latin"],
  weight: ["600"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
})

const sansFont = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
  display: "swap",
})

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
}

export default async function RootLayout(props: {
  children: React.ReactNode
}) {
  const locale = await getLocale()
  const errorProject = parseDsn(process.env.GLITCHTIP_DSN)

  return (
    <html
      lang={locale}
      data-mode="light"
      data-scroll-behavior="smooth"
      className={`${displayFont.variable} ${sansFont.variable}`}
    >
      <head>
        <link rel="ucp" href="/.well-known/ucp" />
      </head>
      <body className="bg-surface font-sans text-ink antialiased">
        <NextIntlClientProvider>
          <main className="relative">{props.children}</main>
        </NextIntlClientProvider>
        {errorProject && <ErrorReporter {...errorProject} />}
      </body>
    </html>
  )
}
