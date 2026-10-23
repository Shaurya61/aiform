import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoMark, Wordmark } from "@/components/brand";
import { ThemeToggle } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { site } from "@/lib/site";

const citations = [
  {
    n: 1,
    rating: 2,
    date: "Oct 12",
    before: "Loved the idea but ",
    marked: "I never got my calendar to sync",
    after: ", so I stopped opening it.",
  },
  {
    n: 2,
    rating: 3,
    date: "Oct 15",
    before: "",
    marked: "The trial ran out while I was still moving our old data over.",
    after: " Would have paid otherwise.",
  },
  {
    n: 3,
    rating: 2,
    date: "Oct 19",
    before: "Setup took an afternoon. ",
    marked: "The Google Calendar step failed twice",
    after: " before it worked.",
  },
];

const steps = [
  { title: "Create a form", body: "Describe what you want to learn and Sayso drafts it, or start from a template. 15 question types, your colors, your logo." },
  { title: "Share the link", body: "Customers answer from any device, on one page or one question at a time. No account needed." },
  { title: "Ask Sayso", body: "Ask anything in plain language. Every answer shows the exact responses behind it." },
];

const reasons = [
  {
    title: "Every answer has receipts",
    body: "Claims link to the customer quotes they came from, highlighted. Quotes are checked against the real responses, so nothing is made up.",
  },
  {
    title: "Real numbers, not guesses",
    body: "Counts, averages and NPS are calculated from every response, not estimated from a sample.",
  },
  {
    title: "Themes without the spreadsheet",
    body: "Insights groups open-ended answers into themes, shows how people feel about each, and suggests what to do next.",
  },
];

function Cite({ n }: { n: number }) {
  return (
    <sup className="ml-0.5 rounded-sm bg-highlight px-1 py-px text-[0.65rem] font-semibold not-italic text-highlight-foreground">
      {n}
    </sup>
  );
}

function Demo() {
  return (
    <figure className="rounded-lg border bg-card" aria-label="Example: asking a question about feedback">
      <div className="flex items-center gap-3 border-b px-5 py-4">
        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <LogoMark className="size-4 text-foreground" />
          Ask
        </span>
        <p className="font-medium">Why are people cancelling after the first month?</p>
      </div>

      <div className="space-y-5 px-5 py-5">
        <p className="max-w-[60ch] leading-relaxed">
          Mostly onboarding, not price. Two of the lowest setup ratings say the calendar connection failed
          <Cite n={1} />
          <Cite n={3} />, and one says the trial ended before they finished importing
          <Cite n={2} />.
        </p>

        <ol className="space-y-4 border-t pt-5">
          {citations.map((c, i) => (
            <li key={c.n} className="grid grid-cols-[1.25rem_1fr] gap-x-2">
              <span className="pt-1 text-xs font-semibold text-muted-foreground">{c.n}</span>
              <div>
                <blockquote className="voice">
                  {c.before}
                  <span className="mark mark-sweep" style={{ animationDelay: `${500 + i * 350}ms` }}>
                    {c.marked}
                  </span>
                  {c.after}
                </blockquote>
                <p className="mt-1 flex gap-3 text-xs text-muted-foreground">
                  <span>Rated {c.rating} of 5</span>
                  <span>{c.date}</span>
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <figcaption className="border-t px-5 py-3 text-xs text-muted-foreground">
        Answer drawn from 3 of 214 responses to “Onboarding check-in”
      </figcaption>
    </figure>
  );
}

export default async function LandingPage() {
  if (await getCurrentUser()) redirect("/app");

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-5 sm:px-8">
      <header className="flex h-16 items-center justify-between">
        <Wordmark className="text-lg" />
        <nav className="flex items-center gap-2">
          <ThemeToggle compact className="mr-1 hidden sm:inline-flex" />
          <Button asChild variant="ghost" size="sm">
            <Link href="/login">Log in</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/signup">Start free</Link>
          </Button>
        </nav>
      </header>

      <main className="flex-1">
        <section className="grid items-start gap-12 pb-24 pt-14 md:pt-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div className="lg:pt-6">
            <h1 className="text-3xl font-semibold md:text-4xl">Know what your customers are really saying.</h1>
            <p className="mt-6 max-w-[44ch] text-lg text-muted-foreground">
              Sayso is a form builder with an AI analyst built in. Collect feedback, ask questions in plain language, and
              get answers backed by your customers’ own words.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link href="/signup">Start free</Link>
              </Button>
              <span className="text-sm text-muted-foreground">Free during beta, up to 5 forms</span>
            </div>
          </div>
          <Demo />
        </section>

        <section className="border-t py-20" aria-labelledby="how">
          <h2 id="how" className="text-xl font-semibold">
            How it works
          </h2>
          <ol className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
            {steps.map((s, i) => (
              <li key={s.title} className="max-w-[34ch]">
                <span className="text-2xl font-semibold text-muted-foreground/50">{i + 1}</span>
                <h3 className="mt-3 font-semibold">{s.title}</h3>
                <p className="mt-2 text-muted-foreground">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-t py-20" aria-labelledby="why">
          <h2 id="why" className="text-xl font-semibold">
            Why teams use {site.name}
          </h2>
          <div className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
            {reasons.map((r) => (
              <div key={r.title} className="max-w-[36ch] border-t-2 border-foreground pt-4">
                <h3 className="font-semibold">{r.title}</h3>
                <p className="mt-2 text-muted-foreground">{r.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-col items-start gap-6 border-t py-20 md:flex-row md:items-center md:justify-between">
          <p className="max-w-[30ch] text-2xl font-semibold">Stop guessing what your customers think.</p>
          <Button asChild size="lg">
            <Link href="/signup">Start free</Link>
          </Button>
        </section>
      </main>

      <footer className="flex h-16 items-center justify-between border-t text-sm text-muted-foreground">
        <span>
          © {new Date().getFullYear()} {site.name}
        </span>
        <Link href="/login" className="rounded-sm hover:text-foreground">
          Log in
        </Link>
      </footer>
    </div>
  );
}
