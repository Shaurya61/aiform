"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { FileText, Share2, Brain, Menu, X, ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";

/**
 * FormMaster – Polished landing page
 * - Clean, airy spacing with consistent section rhythm
 * - Accessible nav with mobile menu
 * - Strong visual hierarchy (xl headline, subdued body)
 * - Clear CTAs using shadcn Button (asChild + Link)
 * - Subtle motion; no heavy parallax
 * - Better information scent: hero → social proof → features → how it works → AI showcase → FAQ → CTA → footer
 */

export default function LandingPage() {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();

  const NavLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
    <Link
      href={href}
      className={`text-sm font-medium transition-colors hover:text-gray-900 ${
        pathname === href ? "text-gray-900" : "text-gray-600"
      }`}
      onClick={() => setOpen(false)}
    >
      {children}
    </Link>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[radial-gradient(60%_100%_at_0%_0%,#f5f3ff_0%,#ffffff_60%),radial-gradient(60%_100%_at_100%_0%,#eff6ff_0%,#ffffff_60%)]">
      {/* --- Header --- */}
      <header className="sticky top-0 z-40 backdrop-blur supports-[backdrop-filter]:bg-white/70 bg-white/90 border-b border-gray-100">
        <div className="mx-auto max-w-7xl px-6 md:px-8">
          <div className="h-16 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-purple-600 to-indigo-600 text-white">
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="text-lg md:text-xl font-bold tracking-tight text-gray-900">FormMaster</span>
            </Link>

            {/* Desktop nav */}
            <nav className="hidden md:flex items-center gap-8">
              <NavLink href="/features">Features</NavLink>
              <NavLink href="/pricing">Pricing</NavLink>
              <NavLink href="/blog">Blog</NavLink>
              <NavLink href="/support">Support</NavLink>
              <Button asChild className="rounded-full px-5">
                <Link href="/auth/login">Get Started</Link>
              </Button>
            </nav>

            {/* Mobile menu button */}
            <button
              className="md:hidden inline-flex items-center justify-center rounded-md p-2 text-gray-700 hover:bg-gray-100"
              aria-label="Toggle menu"
              onClick={() => setOpen((o) => !o)}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile drawer */}
        {open && (
          <div className="md:hidden border-t border-gray-100 bg-white">
            <div className="mx-auto max-w-7xl px-6 py-4 flex flex-col gap-3">
              <NavLink href="/features">Features</NavLink>
              <NavLink href="/pricing">Pricing</NavLink>
              <NavLink href="/blog">Blog</NavLink>
              <NavLink href="/support">Support</NavLink>
              <Button asChild className="mt-2 rounded-full">
                <Link href="/auth/login">Get Started</Link>
              </Button>
            </div>
          </div>
        )}
      </header>

      {/* --- Hero --- */}
      <section className="relative overflow-hidden">
        {/* Decorative grid */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 opacity-50 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]">
          <svg className="h-full w-full text-gray-100" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path d="M 32 0 L 0 0 0 32" fill="none" stroke="currentColor" strokeWidth="0.5" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid)" />
          </svg>
        </div>

        <div className="mx-auto max-w-7xl px-6 md:px-8 pt-16 md:pt-24 lg:pt-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <motion.div
              className="lg:col-span-7"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1 text-xs md:text-sm text-gray-700 shadow-sm">
                <Sparkles className="h-3.5 w-3.5" /> AI Forms that analyze themselves
              </span>
              <h1 className="mt-5 text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-gray-900">
                Create, share & <span className="bg-gradient-to-r from-purple-600 to-indigo-600 bg-clip-text text-transparent">understand</span> your surveys in minutes.
              </h1>
              <p className="mt-4 text-base md:text-lg text-gray-600 max-w-2xl">
                FormMaster turns messy responses into clear insights—automatic summaries, trends, and sentiment without spreadsheets.
              </p>

              <div className="mt-8 flex flex-col sm:flex-row gap-3">
                <Button asChild className="rounded-full px-6 py-6">
                  <Link href="/auth/signup" aria-label="Start free">
                    Start for free
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline" className="rounded-full px-6 py-6">
                  <Link href="/features">See features</Link>
                </Button>
              </div>

              <div className="mt-6 text-xs md:text-sm text-gray-500">
                No credit card required · Free plan available
              </div>
            </motion.div>

            <motion.div
              className="lg:col-span-5"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
            >
              <div className="relative mx-auto max-w-md lg:max-w-none">
                <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                  <Image
                    src="/AIForm2.svg"
                    alt="AI Survey Analysis Illustration"
                    width={800}
                    height={600}
                    className="rounded-xl w-full h-auto"
                    priority
                  />
                </div>
              </div>
            </motion.div>
          </div>

          {/* Social proof */}
          <div className="mt-12 md:mt-16">
            <p className="text-xs md:text-sm text-gray-500">Trusted by teams at</p>
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-6 opacity-70">
              {["Acme", "Globex", "Initech", "Soylent", "Umbrella"].map((brand) => (
                <div key={brand} className="text-center text-sm text-gray-500">{brand}</div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* --- Features --- */}
      <section className="py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-6 md:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
            {[
              {
                icon: <FileText className="h-5 w-5" />, title: "Create everything",
                desc: "Design polished forms in minutes with blocks, validation, and themes."
              },
              {
                icon: <Share2 className="h-5 w-5" />, title: "Share instantly",
                desc: "One secure link or embed anywhere. No login required for respondents."
              },
              {
                icon: <Brain className="h-5 w-5" />, title: "AI analysis",
                desc: "Automatic summaries, trend detection, and sentiment insights—no formulas."
              },
            ].map((f) => (
              <Card key={f.title} className="rounded-2xl">
                <CardContent className="p-6">
                  <div className="flex items-center gap-2 text-purple-600">{f.icon}<span className="font-semibold text-gray-900">{f.title}</span></div>
                  <p className="mt-3 text-gray-600 text-sm md:text-base">{f.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* --- How it works --- */}
      <section className="py-16 md:py-24 bg-gradient-to-b from-white to-gray-50">
        <div className="mx-auto max-w-7xl px-6 md:px-8">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 tracking-tight text-center">How it works</h2>
          <p className="mt-3 text-gray-600 text-center max-w-2xl mx-auto">Three simple steps from idea to insights.</p>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
            {[
              { step: "01", title: "Create", desc: "Use the drag‑and‑drop builder with templates to get started fast." },
              { step: "02", title: "Share", desc: "Send a link or embed. Responses stream in real‑time." },
              { step: "03", title: "Analyze", desc: "AI summarizes, scores sentiment, and surfaces trends automatically." },
            ].map((s) => (
              <div key={s.title} className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-purple-100 text-purple-700 font-semibold">{s.step}</div>
                <h3 className="mt-4 text-lg font-semibold text-gray-900">{s.title}</h3>
                <p className="mt-2 text-gray-600 text-sm md:text-base">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* --- AI Showcase --- */}
      <section className="py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-6 md:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div>
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900">AI‑Powered response analysis</h2>
              <p className="mt-3 text-gray-600">Turn raw answers into decisions with automatic summaries and metrics.</p>
              <ul className="mt-6 space-y-3">
                {[
                  "Automatic key‑point summaries with counts and charts",
                  "Trend & correlation detection across questions",
                  "Sentiment for open‑ended responses",
                ].map((t) => (
                  <li key={t} className="flex gap-3 text-gray-700 text-sm md:text-base">
                    <span className="mt-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-purple-100 text-purple-600 text-xs">✓</span>
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-6">
                <Button asChild variant="secondary" className="rounded-full">
                  <Link href="/features#analysis">Explore analysis</Link>
                </Button>
              </div>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-purple-50 to-blue-50 p-6 border border-gray-200">
              <Image
                src="/placeholder.svg?height=420&width=560"
                alt="AI Analysis Dashboard"
                width={560}
                height={420}
                className="w-full h-auto rounded-xl"
              />
            </div>
          </div>
        </div>
      </section>

      {/* --- FAQ --- */}
      <section className="py-16 md:py-24 bg-gray-50">
        <div className="mx-auto max-w-5xl px-6 md:px-8">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 text-center">Frequently asked questions</h2>
          <p className="mt-3 text-gray-600 text-center">Short, honest answers to common questions.</p>

          <div className="mt-8">
            <Accordion type="single" collapsible>
              <AccordionItem value="item-1">
                <AccordionTrigger>Is there a free plan?</AccordionTrigger>
                <AccordionContent>
                  Yes—get unlimited forms with basic analytics. Upgrade for advanced AI and exports.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="item-2">
                <AccordionTrigger>Do respondents need an account?</AccordionTrigger>
                <AccordionContent>
                  No. Share a secure link; responses are collected without login.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="item-3">
                <AccordionTrigger>Can I export results?</AccordionTrigger>
                <AccordionContent>
                  Absolutely. Export to CSV/JSON, or sync to Sheets via integrations.
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </div>
      </section>

      {/* --- Final CTA --- */}
      <section className="py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-6 md:px-8">
          <div className="relative overflow-hidden rounded-3xl border border-gray-200 bg-gradient-to-br from-gray-900 to-gray-800 text-white p-8 md:p-12">
            <div className="absolute -left-20 -top-20 h-56 w-56 rounded-full bg-purple-600/20 blur-3xl" />
            <div className="absolute -right-16 -bottom-24 h-72 w-72 rounded-full bg-indigo-600/20 blur-3xl" />

            <div className="relative grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
              <div>
                <h2 className="text-3xl md:text-4xl font-bold">Start creating AI‑powered forms today</h2>
                <p className="mt-2 text-gray-300 max-w-xl">Join thousands who moved from spreadsheets to instant insights.</p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 justify-end">
                <Button asChild variant="secondary" className="rounded-full">
                  <Link href="/auth/signup">Get started free</Link>
                </Button>
                <Button asChild className="rounded-full bg-white text-gray-900 hover:bg-gray-100">
                  <Link href="/enterprise">Talk to sales</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* --- Footer --- */}
      <footer className="border-t border-gray-100 bg-white">
        <div className="mx-auto max-w-7xl px-6 md:px-8 py-12">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-8">
            <div className="col-span-2 md:col-span-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-purple-600 to-indigo-600 text-white">
                  <Sparkles className="h-4 w-4" />
                </span>
                <span className="text-lg font-semibold text-gray-900">FormMaster</span>
              </div>
              <p className="mt-3 text-sm text-gray-600 max-w-sm">AI‑powered forms to create, share, and analyze surveys with ease.</p>
              <p className="mt-6 text-xs text-gray-500">© {new Date().getFullYear()} FormMaster. All rights reserved.</p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-gray-900">Product</h3>
              <ul className="mt-3 space-y-2 text-sm text-gray-600">
                <li><Link className="hover:text-gray-900" href="/features">Features</Link></li>
                <li><Link className="hover:text-gray-900" href="/pricing">Pricing</Link></li>
                <li><Link className="hover:text-gray-900" href="/enterprise">Enterprise</Link></li>
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-900">Company</h3>
              <ul className="mt-3 space-y-2 text-sm text-gray-600">
                <li><Link className="hover:text-gray-900" href="/about">About</Link></li>
                <li><Link className="hover:text-gray-900" href="/blog">Blog</Link></li>
                <li><Link className="hover:text-gray-900" href="/careers">Careers</Link></li>
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-900">Legal</h3>
              <ul className="mt-3 space-y-2 text-sm text-gray-600">
                <li><Link className="hover:text-gray-900" href="/privacy">Privacy</Link></li>
                <li><Link className="hover:text-gray-900" href="/terms">Terms</Link></li>
              </ul>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
