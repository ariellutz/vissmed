import crypto from "crypto";

const SECRET = process.env.SESSION_SECRET!;

export type ActionKind = "wl" | "ap";

export function signActionToken(kind: ActionKind, id: string): string {
  return crypto
    .createHmac("sha256", SECRET)
    .update(`${kind}:${id}`)
    .digest("hex")
    .slice(0, 32);
}

export function verifyActionToken(kind: ActionKind, id: string, token: string | undefined | null): boolean {
  if (!token || token.length !== 32) return false;
  const expected = signActionToken(kind, id);
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(token, "utf8"));
  } catch {
    return false;
  }
}

export function verifyAnyActionToken(id: string, token: string | undefined | null): ActionKind | null {
  if (verifyActionToken("wl", id, token)) return "wl";
  if (verifyActionToken("ap", id, token)) return "ap";
  return null;
}
