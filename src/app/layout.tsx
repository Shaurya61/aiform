import type { Metadata } from "next";
import { JetBrains_Mono, Nunito, Schibsted_Grotesk, Source_Serif_4 } from "next/font/google";
import { Toaster } from "sonner";
import { themeScript } from "@/components/theme";
import { site } from "@/lib/site";
import "./globals.css";

const sans = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-sans" });
const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-serif", style: ["normal", "italic"] });
// Form theme fonts; only downloaded when a form uses them.
const rounded = Nunito({ subsets: ["latin"], variable: "--font-rounded", preload: false });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name}: ${site.tagline}`, template: `%s – ${site.name}` },
  description: site.description,
  applicationName: site.name,
  openGraph: { type: "website", siteName: site.name, title: `${site.name}: ${site.tagline}`, description: site.description },
  twitter: { card: "summary_large_image", title: `${site.name}: ${site.tagline}`, description: site.description },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} ${rounded.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        {/* Sets the theme class before paint so there is no flash. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen font-sans text-base">
        {children}
        <Toaster position="bottom-right" theme="system" toastOptions={{ className: "font-sans text-sm" }} />
      </body>
    </html>
  );
}
