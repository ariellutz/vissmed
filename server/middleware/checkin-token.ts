import crypto from "crypto";

const SECRET = process.env.SESSION_SECRET;
if (!SECRET) {
  throw new Error("SESSION_SECRET is required for checkin tokens");
}

// 2h window: token is valid for current epoch + previous (so up to ~4h max from issuance).
const WINDOW_MS = 2 * 60 * 60 * 1000;

function compute(appointmentId: string, epoch: number): string {
  return crypto
    .createHmac("sha256", SECRET as string)
    .update(`checkin:${appointmentId}:${epoch}`)
    .digest("hex")
    .slice(0, 32);
}

export function generateCheckinToken(appointmentId: string): string {
  const epoch = Math.floor(Date.now() / WINDOW_MS);
  return compute(appointmentId, epoch);
}

export function verifyCheckinToken(appointmentId: string, token: string): boolean {
  if (!token || token.length !== 32) return false;
  const current = Math.floor(Date.now() / WINDOW_MS);
  for (const epoch of [current, current - 1]) {
    const expected = compute(appointmentId, epoch);
    try {
      if (
        crypto.timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(token, "utf8"))
      ) {
        return true;
      }
    } catch {
      // length mismatch
    }
  }
  return false;
}
