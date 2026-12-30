import type { Metadata } from "next";
import { Epilogue, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";
import { DisclaimerBanner, DisclaimerFooter } from "@/components/Disclaimer";

const epilogue = Epilogue({
  variable: "--font-epilogue",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400"],
});

/** Runs before first paint so a dark-mode reader never sees a white flash. */
const themeScript = `(function(){var t;try{t=localStorage.getItem("theme")}catch(e){}if(t!=="dark"&&t!=="light")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t})()`;

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "NEET PG Priorities",
  description:
    "High-yield topic priorities, due-for-return watchlists, and similar past questions from 15+ years of memory-based NEET PG / AIPGMEE papers.",
  openGraph: {
    title: "NEET PG Priorities — Next exam topic list",
    description:
      "Must-study and due-for-return topics from ~18k memory-based past questions. Not official NBE papers.",
    images: [{ url: "/api/og/priorities", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/api/og/priorities"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${epilogue.variable} ${plexMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <DisclaimerBanner />
        <SiteHeader />
        <main className="container-page min-h-[70vh] pt-12">{children}</main>
        <DisclaimerFooter />
      </body>
    </html>
  );
}
