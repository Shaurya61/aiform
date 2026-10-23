import type { Metadata } from "next";
import { JetBrains_Mono, Nunito, Schibsted_Grotesk, Source_Serif_4 } from "next/font/google";
import { Toaster } from "sonner";
import { site } from "@/lib/site";
import "./globals.css";

const sans = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-sans" });
const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-serif", style: ["normal", "italic"] });
// Form theme fonts; only downloaded when a form uses them.
const rounded = Nunito({ subsets: ["latin"], variable: "--font-rounded", preload: false });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", preload: false });

export const metadata: Metadata = {
  title: { default: site.name, template: `%s – ${site.name}` },
  description: site.description,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} ${rounded.variable} ${mono.variable}`}>
      <body className="min-h-screen font-sans text-base">
        {children}
        <Toaster position="bottom-right" toastOptions={{ className: "font-sans text-sm" }} />
      </body>
    </html>
  );
}
