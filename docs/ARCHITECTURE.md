# Sayso: architecture and project notes

Last updated: 2026-10-24. Work lives on the `redesign` branch (not yet merged to `master` or deployed).

## 1. What the product does

1. **Build** a form: 15 field types, sections (pages), themes, two layouts. Or describe it and **Create with AI** drafts it.
2. **Share** a public link (`/f/<slug>`). Respondents need no account.
3. **Understand** responses: per-question summaries, paginated and searchable responses, CSV export, **Ask AI** (answers cite and highlight real quotes), **Insights** (themes, sentiment, next steps).

Free beta: 5 forms per user (`src/lib/plans.ts`); responses and AI unlimited for now.

## 2. Folder structure

```
src/
├── app/                              Next.js App Router
│   ├── page.tsx                      Landing page (hero demo, how it works, why Sayso)
│   ├── layout.tsx                    Fonts, metadata, toaster
│   ├── icon.svg, opengraph-image.tsx Favicon and social preview image
│   ├── (auth)/                       Login, signup, forgot-password (+ shared auth-form.tsx with the code step)
│   ├── f/[slug]/page.tsx             Public form (renders FormRenderer in "live" mode)
│   ├── app/                          Signed-in area (protected by middleware + requireUser)
│   │   ├── layout.tsx, sidebar.tsx   App shell: sidebar, recent forms, usage meter, account card
│   │   ├── page.tsx                  Home dashboard (stats, 30-day chart, checklist/insight, forms, latest responses)
│   │   ├── actions.ts                Server actions: save/publish/delete form, generate form, ask, insights
│   │   └── forms/
│   │       ├── new/page.tsx          Template picker + Create with AI (or limit-reached page)
│   │       ├── form-builder.tsx      Editor: Questions / Design / Settings tabs + live preview
│   │       ├── builder/              Field card, add-question palette, design + settings panels, controls
│   │       ├── templates.ts          Starter templates
│   │       └── [id]/                 Form page: Summary / Responses / Ask AI / Insights tabs, edit, CSV export
│   └── api/
│       ├── auth/                     NextAuth handler, signup, send-code, verify-email, reset-password
│       └── f/[slug]/route.ts         Public submission endpoint (validates, saves, embeds)
├── components/
│   ├── form-renderer/                Themed renderer for every field type, classic + one-at-a-time layouts
│   ├── ui/                           Button, Input, Dialog, Switch, OtpInput, …
│   ├── brand.tsx                     Logo mark + wordmark
│   ├── field-icons.tsx               Icon per field type
│   └── local-time.tsx                Client-side dates/relative times (avoids hydration mismatch)
├── lib/
│   ├── db/schema.ts, db/index.ts     Drizzle schema + Neon pool
│   ├── forms/fields.ts               ★ Field registry: types, settings schemas, answer validation, text export
│   ├── forms/design.ts               Theme + form settings schemas, presets, color helpers
│   ├── forms/stats.ts                Turns SQL aggregates into a text digest for AI prompts
│   ├── data/                         All DB access (ownership checks live here)
│   │   ├── forms.ts                  CRUD, sidebar data, 5-form limit (row lock)
│   │   ├── responses.ts              Submit, paginated/searchable list, keyset iterator for export
│   │   ├── aggregates.ts             Per-field SQL aggregates (distributions, picks, rankings, samples)
│   │   ├── dashboard.ts              Home dashboard queries
│   │   └── ask-history.ts            Saved Ask AI questions/answers
│   ├── ai/
│   │   ├── gemini.ts                 REST client: embed() and generateJSON() with schema
│   │   ├── embeddings.ts             embedPending(): batch-embed responses missing vectors
│   │   ├── ask.ts                    RAG pipeline for Ask AI
│   │   ├── insights.ts               Insights generation + caching on the form
│   │   └── generate-form.ts          Create with AI
│   ├── auth.ts                       NextAuth config, providers, requireUser()
│   ├── codes.ts, email.ts            6-digit email codes, SMTP sending + email template
│   ├── validators.ts                 Zod schemas (auth, form input)
│   ├── plans.ts, site.ts, utils.ts   Plan limits, brand name/URL, helpers
├── middleware.ts                     Redirects signed-out users away from /app (not the security boundary)
drizzle/                              SQL migrations (0000–0008) + snapshots
```

## 3. Data model (Postgres)

| Table | Key columns | Notes |
|---|---|---|
| `users` | email (unique), name, image, password_hash (null for social-only), email_verified_at | |
| `forms` | owner_id → users, slug (unique), title, description, published, theme jsonb, settings jsonb, insights jsonb | theme/settings parsed through zod on read so missing keys get defaults |
| `questions` | form_id → forms, type (text), label, description, settings jsonb, required, position | "fields" in code; settings shape depends on type (see field registry) |
| `responses` | form_id → forms, content (flattened text), search tsvector (generated), embedding vector(768), embed_status, follow_ups jsonb, tagged_at | content is what gets embedded and keyword-searched |
| `answers` | response_id → responses, question_id → questions, value jsonb | unique (response_id, question_id) |
| `ask_history` | form_id, user_id, question, result jsonb | saved Ask AI turns |
| `themes` | form_id, title, detail, position | replaced as a set by "Find new themes" |
| `response_themes` | (response_id, theme_id), sentiment, quote | every theme number is counted from here |
| `email_codes` | email, purpose (verify_email/reset_password), code_hash, attempts, expires_at | one live code per email+purpose |
| `rate_limits` | key (hashed), count, reset_at | fixed-window counters; finished windows are swept occasionally |

Indexes: HNSW on `responses.embedding` (cosine), GIN on `responses.search`, `(form_id, submitted_at)` on responses. All child rows cascade on delete.

**Changing the schema:** edit `src/lib/db/schema.ts` → `npm run db:generate` → review the SQL in `drizzle/` → `npm run db:migrate`. If drizzle-kit asks an interactive rename question, split the change into two migrations (add, then drop).

## 4. Key flows

### Field registry (`src/lib/forms/fields.ts`)
Single source of truth for every field type: its settings schema (zod), metadata (label, group), `parseAnswer()` (validation + normalisation, used on both client and server), and `answerToText()` (CSV + AI document). **To add a field type:** add it to `FIELD_TYPES`, `settingsSchemas`, `FIELD_META`, the `fieldVariants` union, `parseAnswer`/`answerToText`, an input in `components/form-renderer/field-input.tsx`, an icon in `field-icons.tsx`, settings UI in `builder/field-card.tsx`, and a summary in `forms/[id]/page.tsx` + `data/aggregates.ts` if it needs one.

### Submitting a response
`POST /api/f/[slug]` → honeypot check → `submitResponse()` validates every answer with `parseAnswer`, builds `content`, inserts response + answers in a transaction → `embedPending(formId)` embeds it right away (failures are retried later).

### Ask AI (RAG) — `src/lib/ai/ask.ts`
1. Check ownership; compute exact per-field aggregates in SQL (`getAggregates`).
2. `embedPending` (catch up on missing vectors).
3. ≤15 responses: use all. Otherwise **hybrid retrieval**: pgvector cosine top 30 + Postgres full-text top 30, merged with **reciprocal rank fusion**, keep 15.
4. Prompt = statistics digest (exact counts, averages, NPS) + numbered responses + question. Gemini returns JSON `{lead, points[{text, cites}], citations[{n, quote}]}`.
5. Validate: drop citations to non-existent responses; keep a quote only if it appears verbatim in that response (so highlights never lie). Save to `ask_history`.

### Insights — `src/lib/ai/insights.ts`
AI names and sorts; Postgres counts. The Insights tab drives three server actions:
1. **Start**: if the form has no `themes` (or the owner clicks "Find new themes"), Gemini names up to 8 from a random sample of 400 responses. Otherwise themes are kept, so trends stay comparable.
2. **Tag** (repeated): responses with `tagged_at IS NULL` are sorted into themes, 3 parallel batches of 25 per call, into `response_themes` (sentiment + verified quote). Resumable: finished batches are saved.
3. **Finish**: `getThemeReport` counts shares and week-over-week change in SQL; Gemini writes only the summary and next steps, cached in `forms.insights`.

### AI follow-up questions — `src/lib/ai/follow-up.ts`
Off by default (`settings.followUps`: 0–2). The response is saved **first**; if it has a long-text answer, the submit endpoint returns a signed 1-hour token and the form calls `POST /api/f/[slug]/follow-up`. The server generates and stores each question on `responses.follow_ups`, so clients can't invent one. Any failure, timeout (6 s) or rate limit ends at the normal thank-you screen. An answer is appended to `content` and the response is re-embedded and re-tagged.

### Create with AI — `src/lib/ai/generate-form.ts`
Gemini with a JSON schema restricted to the field registry's types and theme preset names → each field validated with `fieldSchema` (invalid ones dropped) → opens in the editor (nothing saved until the user saves).

### Auth — `src/lib/auth.ts`, `src/lib/codes.ts`
- Email/password: signup creates an unverified user and emails a 6-digit code; login throws `EMAIL_NOT_VERIFIED` until verified and the UI switches to the code step. Codes: HMAC-hashed, 10 min TTL, 5 attempts, 60 s resend cooldown.
- Forgot password: same code mechanism with `reset_password` purpose.
- Social (Google, GitHub): enabled by env vars; only provider-verified emails may link/create accounts (GitHub uses the verified primary email from `/user/emails`).
- Sessions are JWTs; `token.uid` is our user id. `requireUser()` in every server component/action; data functions re-check ownership.

### Rate limits — `src/lib/rate-limit.ts`
All limits are in `LIMITS`: AI calls (per user and app-wide), public submissions (per IP and per form) and auth (per IP and per email). Counted in Postgres with one atomic upsert; falls back to in-memory counts if that fails. Call `spendAI(userId)` before any new AI request, `tooMany([...])` in API routes.

### Scale decisions
- Summaries and dashboard use SQL aggregates, never "load all responses".
- Responses tab: offset pagination (25/page) + full-text search via `?q=`.
- CSV export streams with keyset pagination (batches of 2,000).
- Load-tested with 10,000 responses: each tab ~50–100 KB HTML, <1.5 s in dev; export of 10k rows ≈1.4 s.

## 5. Conventions

- Server-only modules start with `import "server-only"`; client components must import only **types** from them. Shared, client-safe logic lives in `lib/forms/*` and `lib/ai/*-types.ts`.
- Validate input with zod at the boundary (actions/routes); validate route params with `isUuid()` before querying.
- Ownership checks belong in `lib/data/*`, not only in pages.
- Dates/relative times on client components go through `components/local-time.tsx`.
- Light/dark: tokens in `globals.css` (`:root` and `.dark`), toggled by `components/theme.tsx` (Light/Dark/System, stored in localStorage, applied before paint by an inline script). Use tokens (`bg-card`, `text-foreground`, …), never raw colors; text on yellow uses `text-highlight-foreground`. Public forms ignore the app theme and use the owner's form theme.
- Design system: CSS variables in `globals.css` (ink/paper/highlighter yellow), Schibsted Grotesk for UI, Source Serif 4 (`.voice`) only for respondents' words, `.mark` highlight reserved for cited evidence. Public forms use their own `--f-*` theme variables.
- Commit per feature; run `npm run typecheck && npm run lint` before committing.

## 6. Known gaps / tech debt

- **AI cost**: requests are capped (see Rate limits), but there is no token logging or caching.
- **No automated tests or evals** (testing so far was manual + Playwright scripts).
- **Not deployed**: `redesign` isn't merged; the old Vercel deployment still serves the previous app.
- JWT sessions can't be revoked (a password reset doesn't log out other sessions).
- Theme tagging runs while the Insights tab is open (it resumes on the next Update); a background worker would remove that.
- Embedding happens in the request path; no background worker/queue yet.
- Brand name is still provisional (current: "Sayso"; "TellOwl" was a candidate with free .com/.app). Name lives in `src/lib/site.ts`.
- `email_codes` rows are never cleaned up (tiny table; add a periodic delete of expired rows eventually).
- Demo data in the owner account: "Demo: Product feedback" (24 seeded responses) and "Apply: Frontend Engineer".

## 7. Roadmap / learning plan

| Step | Build | Learn |
|---|---|---|
| 1 | Token/latency/cost logging for every AI call + AI usage page | Measuring before optimising |
| 2 | Eval set (30–50 questions with expected facts) for Ask AI | Evals, regression-proof prompting |
| 3 | Redis: rate limiting, cached aggregates/dashboard, exact + semantic AI cache | Caching, invalidation, sliding-window limits |
| 4 | BullMQ worker: embeddings, emails, insights off the request path | Async jobs, retries, idempotency |
| 5 | Query routing (SQL vs RAG), query rewriting, model tiering | Prompting, cost/quality trade-offs |
| 6 | Embedding model versioning + background re-embedding | Managing embeddings at scale |
| 7 | Kafka (`response.submitted` → embedder, alerts, analytics, webhooks; DLQ; replay) | Event-driven architecture |
| 8 | EC2: Docker Compose (app, worker, Redis, Kafka/Redpanda, Nginx, TLS), GitHub Actions deploys | Infra, deploys, observability |
| 9 | Product: AI follow-up questions, weekly digest, alerts, embed widget, conditional logic, billing, teams | Shipping features users pay for |

Measure each step (p95 latency, tokens/question, cost per 1k questions, eval score) and keep the before/after numbers.
