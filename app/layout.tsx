import type { Metadata, Viewport } from "next"
import { Geist, JetBrains_Mono } from "next/font/google"
import { cn } from "cn"

import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"

const fontSans = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export const metadata: Metadata = {
  title: {
    default: "UniConnect | UTHM Student Services Portal",
    template: "%s | UniConnect Student Portal",
  },
  description:
    "Secure university student services portal for medical leave certificates, welfare aid requests, supporting documents, and staff administration.",
}

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#102A43" },
    { media: "(prefers-color-scheme: dark)", color: "#0B1929" },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("antialiased", fontSans.variable, jetbrainsMono.variable)}
    >
      <body className="min-h-dvh bg-background font-sans text-foreground">
        <ThemeProvider defaultTheme="light" enableSystem={false}>
          <TooltipProvider>
            {children}
            <Toaster
              position="bottom-right"
              offset={{ bottom: 84, right: 24 }}
              mobileOffset={{ top: 68, right: 12, left: 12 }}
              richColors
              closeButton
            />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
