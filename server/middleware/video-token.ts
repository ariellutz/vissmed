import crypto from "crypto";
import type { Request, Response, NextFunction } from "express";

const VIDEO_SECRET = process.env.SESSION_SECRET!;

export function generateVideoToken(roomId: string): string {
  return crypto
    .createHmac("sha256", VIDEO_SECRET)
    .update(roomId)
    .digest("hex")
    .slice(0, 32);
}

export function verifyVideoToken(roomId: string, token: string): boolean {
  const expected = generateVideoToken(roomId);
  return crypto.timingSafeEqual(
    Buffer.from(expected, "utf8"),
    Buffer.from(token.slice(0, 32).padEnd(32, "0"), "utf8")
  );
}

export function validateVideoToken(req: Request, res: Response, next: NextFunction) {
  if (req.session?.userId) {
    return next();
  }

  const roomId = req.params.roomId;
  const token = (req.query.token as string) || (req.headers["x-video-token"] as string);

  if (!token || !verifyVideoToken(roomId, token)) {
    return res.status(403).json({ error: "Token de acesso inválido" });
  }

  next();
}
