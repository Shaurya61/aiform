import "server-only";
import { createHmac } from "crypto";
import { lt, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { AIError } from "@/lib/ai/gemini";
import { db, schema } from "@/lib/db";

const { rateLimits } = schema;

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

type Rule = { max: number; window: number };

/** Every limit in the app. `max` requests per `window` seconds. */
export const LIMITS = {
  // AI: per signed-in user, plus one ceiling for the whole app that caps the Gemini bill.
  aiMinute: { max: 10, window: MINUTE },
  aiDay: { max: 100, window: DAY },
  insightsDay: { max: 20, window: DAY },
  tagUserDay: { max: 400, window: DAY }, // batches of 25 responses sorted into themes
  aiAppDay: { max: 3000, window: DAY },

  // Public form submissions. Generous per IP: an office or classroom can share one.
  submitIp: { max: 40, window: 10 * MINUTE },
  submitForm: { max: 200, window: MINUTE },
  // AI follow-up questions to respondents. Over the limit, the form just ends normally.
  followUpIp: { max: 120, window: 10 * MINUTE },
  followUpFormDay: { max: 500, window: DAY },
  followUpAppDay: { max: 2000, window: DAY },
  embedAppDay: { max: 10_000, window: DAY },

  // Auth.
  loginEmailIp: { max: 10, window: 15 * MINUTE },
  loginIp: { max: 50, window: 15 * MINUTE },
  loginEmail: { max: 50, window: HOUR }, // guesses at one account spread over many IPs
  signupIp: { max: 10, window: HOUR },
  sendCodeIp: { max: 20, window: HOUR },
  sendCodeEmail: { max: 6, window: HOUR },
  checkCodeIp: { max: 30, window: 15 * MINUTE },
  checkCodeEmail: { max: 15, window: 15 * MINUTE },
} satisfies Record<string, Rule>;

export type LimitName = keyof typeof LIMITS;

/** Counts one request and returns 0 if it's allowed, otherwise the seconds until it would be. */
async function hit(name: LimitName, subject: string): Promise<number> {
  const { max, window } = LIMITS[name];
  // Subjects can be emails or IPs; store only a keyed hash of them.
  const key = `${name}:${createHmac("sha256", process.env.NEXTAUTH_SECRET ?? "dev-secret").update(subject).digest("base64url").slice(0, 32)}`;

  let count: number;
  let wait: number;
  try {
    // One atomic statement, so parallel requests can't slip past the limit.
    const expired = sql`${rateLimits.resetAt} <= now()`;
    const resetAt = sql`now() + make_interval(secs => ${window}::int)`;
    const [row] = await db
      .insert(rateLimits)
      .values({ key, count: 1, resetAt })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          count: sql`CASE WHEN ${expired} THEN 1 ELSE ${rateLimits.count} + 1 END`,
          resetAt: sql`CASE WHEN ${expired} THEN ${resetAt} ELSE ${rateLimits.resetAt} END`,
        },
      })
      .returning({ count: rateLimits.count, wait: sql<number>`ceil(extract(epoch FROM ${rateLimits.resetAt} - now()))::int` });
    ({ count, wait } = row);
    // Now and then, sweep out finished windows.
    if (Math.random() < 0.01) await db.delete(rateLimits).where(lt(rateLimits.resetAt, sql`now()`));
  } catch (error) {
    // Database trouble must neither lock everyone out nor leave the AI unmetered.
    console.error("Rate limit store unavailable, counting in memory", error);
    ({ count, wait } = hitMemory(key, window));
  }
  if (count <= max) return 0;
  if (count === max + 1) console.warn(`Rate limit reached: ${name}`);
  return Math.max(1, Number(wait));
}

const memory = new Map<string, { count: number; resetAt: number }>();

function hitMemory(key: string, window: number) {
  const now = Date.now();
  if (memory.size > 10_000) for (const [k, v] of memory) if (v.resetAt <= now) memory.delete(k);
  const old = memory.get(key);
  const entry = old && old.resetAt > now ? old : { count: 0, resetAt: now + window * 1000 };
  entry.count++;
  memory.set(key, entry);
  return { count: entry.count, wait: Math.ceil((entry.resetAt - now) / 1000) };
}

export type Check = [name: LimitName, subject: string];

/** Runs checks in order and stops at the first one over its limit. Put the narrowest first. */
export async function rateLimit(checks: Check[]): Promise<{ name: LimitName; retryAfter: number } | null> {
  for (const [name, subject] of checks) {
    const retryAfter = await hit(name, subject);
    if (retryAfter) return { name, retryAfter };
  }
  return null;
}

/** The caller's IP. Vercel sets these headers itself; behind another proxy, make sure it overwrites them too. */
export function clientIp() {
  const h = headers();
  const ip = (h.get("x-vercel-forwarded-for") ?? h.get("x-real-ip") ?? h.get("x-forwarded-for") ?? "").split(",")[0].trim();
  if (!ip) return "unknown";
  // One IPv6 customer usually holds a whole /64, so count that as one caller. (::ffff:1.2.3.4 is really IPv4.)
  if (!ip.includes(":") || ip.includes(".")) return ip.replace(/^::ffff:/i, "");
  const [head, tail = ""] = ip.split("::");
  const left = head.split(":").filter(Boolean);
  const right = tail.split(":").filter(Boolean);
  const full = ip.includes("::") ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right] : left;
  return full.slice(0, 4).join(":");
}

export function waitText(seconds: number) {
  if (seconds < 90) return `${seconds} second${seconds === 1 ? "" : "s"}`;
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 90) return `${minutes} minutes`;
  return `${Math.ceil(minutes / 60)} hours`;
}

/** For API routes: a 429 response if any check is over its limit, otherwise null. */
export async function tooMany(checks: Check[]) {
  const blocked = await rateLimit(checks);
  if (!blocked) return null;
  const { retryAfter } = blocked;
  return NextResponse.json(
    { message: `Too many attempts. Try again in ${waitText(retryAfter)}.`, retryAfter },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  );
}

/** Call before any AI request made for a user. Throws an AIError with a message to show them. */
export async function spendAI(userId: string, kind: "standard" | "insights" = "standard") {
  const blocked = await rateLimit([
    ["aiMinute", userId],
    ...(kind === "insights" ? ([["insightsDay", userId]] as Check[]) : []),
    ["aiDay", userId],
    ["aiAppDay", "app"],
  ]);
  if (!blocked) return;
  const wait = waitText(blocked.retryAfter);
  switch (blocked.name) {
    case "aiMinute":
      throw new AIError(`You’re going a bit fast. Try again in ${wait}.`);
    case "insightsDay":
      throw new AIError(`You’ve refreshed insights ${LIMITS.insightsDay.max} times today. Try again in ${wait}.`);
    case "aiDay":
      throw new AIError(`You’ve used all ${LIMITS.aiDay.max} AI requests for today. Try again in ${wait}.`);
    default:
      throw new AIError("The AI is at capacity right now. Please try again later.");
  }
}
