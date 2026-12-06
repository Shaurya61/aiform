import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { isUuid } from "@/lib/utils";

const TTL_MS = 60 * 60 * 1000;

const sign = (body: string) =>
  createHmac("sha256", process.env.NEXTAUTH_SECRET ?? "dev-secret").update(`follow-up:${body}`).digest("base64url");

/** Lets the person who just submitted a response (and nobody else) add to it for an hour. */
export function followUpToken(responseId: string) {
  const body = `${responseId}.${Date.now() + TTL_MS}`;
  return `${body}.${sign(body)}`;
}

/** The response id, or null if the token is forged or expired. */
export function readFollowUpToken(token: string): string | null {
  const [id, expires, signature, ...rest] = token.split(".");
  if (!id || !expires || !signature || rest.length || !isUuid(id)) return null;
  const expected = Buffer.from(sign(`${id}.${expires}`));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return Number(expires) > Date.now() ? id : null;
}
