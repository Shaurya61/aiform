# Sayso

Feedback forms with an AI analyst built in. Build a form (or describe it and let AI draft it), share the link, then ask questions about the responses and get answers backed by the exact customer quotes they came from.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for how everything fits together, what was built, and what's next.

## Stack

- **Next.js 14** (App Router, server components, server actions), TypeScript, Tailwind
- **Postgres on Neon** with **pgvector** (embeddings) and full-text search, via **Drizzle ORM**
- **NextAuth** (email/password with email verification, Google, GitHub)
- **Gemini** REST API (`gemini-2.5-flash` for generation, `gemini-embedding-001` at 768 dims)
- **Nodemailer** over SMTP for verification and reset codes

## Getting started

```bash
npm install
cp .env.example .env      # then fill in the values (see below)
npm run db:migrate        # apply migrations in drizzle/ to your database
npm run dev               # http://localhost:3000
```

### Environment variables

| Variable | Required | What it's for |
|---|---|---|
| `DATABASE_URL` | yes | Neon Postgres connection string (pooled) |
| `NEXTAUTH_SECRET` | yes | Signs sessions and hashes email codes (`openssl rand -base64 32`) |
| `NEXTAUTH_URL`, `NEXT_PUBLIC_APP_URL` | yes | Public base URL (used for auth redirects and share links) |
| `GEMINI_API_KEY` | for AI | Create with AI, Ask AI, Insights, embeddings |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | prod | Sending codes. In dev, leave `SMTP_HOST` empty and codes print in the `npm run dev` terminal |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | optional | "Continue with Google" appears when set |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | optional | "Continue with GitHub" appears when set |

## Scripts

| Command | Does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run db:generate` | Create a migration from changes in `src/lib/db/schema.ts` |
| `npm run db:migrate` | Apply pending migrations |
| `npm run db:studio` | Browse the database in Drizzle Studio |
