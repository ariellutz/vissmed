import type { Express, Request, Response } from "express";
import { db } from "../db/drizzle";
import { shortLinks } from "@shared/schema";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";

const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

function generateCode(len = 6): string {
  let out = "";
  for (let i = 0; i < len; i++) {
    out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return out;
}

const createSchema = z.object({
  url: z.string().url(),
});

export function registerShortLinkRoutes(app: Express) {
  app.post("/api/short-links", async (req: Request, res: Response) => {
    try {
      const parsed = createSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "URL inválida" });
      }
      const { url } = parsed.data;
      const user = req.session?.user;
      const clinicId = user?.clinicId ?? null;

      const existing = await db
        .select()
        .from(shortLinks)
        .where(
          clinicId
            ? sql`${shortLinks.originalUrl} = ${url} AND ${shortLinks.clinicId} = ${clinicId}`
            : sql`${shortLinks.originalUrl} = ${url} AND ${shortLinks.clinicId} IS NULL`
        )
        .limit(1);

      let code: string;
      if (existing.length > 0) {
        code = existing[0].code;
      } else {
        let attempts = 0;
        while (true) {
          code = generateCode(6);
          const collision = await db
            .select({ code: shortLinks.code })
            .from(shortLinks)
            .where(eq(shortLinks.code, code))
            .limit(1);
          if (collision.length === 0) break;
          attempts++;
          if (attempts > 10) {
            code = generateCode(8);
            break;
          }
        }
        await db.insert(shortLinks).values({
          code,
          originalUrl: url,
          clinicId,
          createdBy: user?.id ?? null,
        });
      }

      const host = (req.headers["x-forwarded-host"] as string) || req.headers.host || "";
      const proto = (req.headers["x-forwarded-proto"] as string) || (req.secure ? "https" : "http");
      const shortUrl = `${proto}://${host}/s/${code}`;

      res.json({ code, shortUrl });
    } catch (err) {
      console.error("[short-links] create error:", err);
      res.status(500).json({ error: "Erro ao criar link curto" });
    }
  });

  app.get("/s/:code", async (req: Request, res: Response) => {
    try {
      const code = req.params.code;
      const rows = await db
        .select()
        .from(shortLinks)
        .where(eq(shortLinks.code, code))
        .limit(1);
      if (rows.length === 0) {
        return res.status(404).send("Link não encontrado");
      }
      const link = rows[0];
      db.update(shortLinks)
        .set({ clickCount: sql`${shortLinks.clickCount} + 1` })
        .where(eq(shortLinks.code, code))
        .catch((e) => console.error("[short-links] click count error:", e));
      res.redirect(302, link.originalUrl);
    } catch (err) {
      console.error("[short-links] redirect error:", err);
      res.status(500).send("Erro ao redirecionar");
    }
  });
}
