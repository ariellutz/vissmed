import crypto from "crypto";
import type { Request, Response, NextFunction } from "express";
import { storage } from "../storage";
import { RESOURCE_NOT_FOUND } from "../modules/shared";

const VIDEO_SECRET = process.env.SESSION_SECRET!;
const TOKEN_TTL_MS = 10 * 60 * 1000;

export function generateVideoToken(roomId: string): string {
  const epoch = Math.floor(Date.now() / TOKEN_TTL_MS);
  const payload = `${roomId}:${epoch}`;
  return crypto
    .createHmac("sha256", VIDEO_SECRET)
    .update(payload)
    .digest("hex")
    .slice(0, 32);
}

export function verifyVideoToken(roomId: string, token: string): boolean {
  const currentEpoch = Math.floor(Date.now() / TOKEN_TTL_MS);
  for (const epoch of [currentEpoch, currentEpoch - 1]) {
    const payload = `${roomId}:${epoch}`;
    const expected = crypto
      .createHmac("sha256", VIDEO_SECRET)
      .update(payload)
      .digest("hex")
      .slice(0, 32);
    if (
      token.length === 32 &&
      crypto.timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(token, "utf8"))
    ) {
      return true;
    }
  }
  return false;
}

export async function validateVideoToken(req: Request, res: Response, next: NextFunction) {
  const roomId = req.params.roomId;

  if (req.session?.userId) {
    const clinicId = req.session.user?.clinicId;
    if (clinicId) {
      const appointment = await storage.getAppointmentByRoomId(roomId);
      if (!appointment || appointment.clinicId !== clinicId) {
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
    }
    return next();
  }

  const token = (req.query.token as string) || (req.headers["x-video-token"] as string);

  if (!token || !verifyVideoToken(roomId, token)) {
    return res.status(403).json({ error: "Token de acesso inválido ou expirado" });
  }

  next();
}
