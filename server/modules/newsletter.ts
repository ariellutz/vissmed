import type { Express, Request, Response } from "express";
import { db } from "../db/drizzle";
import { newsletterSubscribers } from "@shared/schema";
import { desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { publicLimiter } from "../middleware/rate-limiter";

const subscribeSchema = z.object({
  email: z.string().email().max(254).transform((v) => v.trim().toLowerCase()),
});

function requireMaster(req: Request, res: Response): boolean {
  const user = req.session?.user;
  if (!user || user.role !== "master") {
    res.status(403).json({ error: "Acesso negado" });
    return false;
  }
  return true;
}

export function registerNewsletterRoutes(app: Express) {
  // Public subscribe endpoint
  app.post("/api/newsletter/subscribe", publicLimiter, async (req: Request, res: Response) => {
    try {
      const parsed = subscribeSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "E-mail inválido" });
      }
      const { email } = parsed.data;
      const ipAddress =
        (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
        req.ip ||
        null;
      const userAgent = (req.headers["user-agent"] as string) || null;

      const existing = await db
        .select()
        .from(newsletterSubscribers)
        .where(eq(newsletterSubscribers.email, email))
        .limit(1);

      if (existing.length > 0) {
        if (existing[0].status === "unsubscribed") {
          await db
            .update(newsletterSubscribers)
            .set({ status: "active", unsubscribedAt: null })
            .where(eq(newsletterSubscribers.email, email));
        }
        return res.json({ ok: true, already: true });
      }

      await db.insert(newsletterSubscribers).values({
        email,
        source: "landing_footer",
        ipAddress: ipAddress || undefined,
        userAgent: userAgent || undefined,
      });

      return res.json({ ok: true });
    } catch (err) {
      console.error("[newsletter] subscribe error:", err);
      return res.status(500).json({ error: "Erro ao inscrever" });
    }
  });

  // Master: list subscribers
  app.get("/api/newsletter/subscribers", async (req: Request, res: Response) => {
    if (!requireMaster(req, res)) return;
    try {
      const rows = await db
        .select()
        .from(newsletterSubscribers)
        .orderBy(desc(newsletterSubscribers.createdAt));
      const total = rows.length;
      const active = rows.filter((r) => r.status === "active").length;
      res.json({ subscribers: rows, total, active });
    } catch (err) {
      console.error("[newsletter] list error:", err);
      res.status(500).json({ error: "Erro ao listar inscritos" });
    }
  });

  // Master: delete subscriber
  app.delete("/api/newsletter/subscribers/:id", async (req: Request, res: Response) => {
    if (!requireMaster(req, res)) return;
    try {
      await db.delete(newsletterSubscribers).where(eq(newsletterSubscribers.id, req.params.id));
      res.json({ ok: true });
    } catch (err) {
      console.error("[newsletter] delete error:", err);
      res.status(500).json({ error: "Erro ao excluir" });
    }
  });

  // Master: toggle unsubscribe / re-activate
  app.patch("/api/newsletter/subscribers/:id", async (req: Request, res: Response) => {
    if (!requireMaster(req, res)) return;
    try {
      const status = req.body?.status === "unsubscribed" ? "unsubscribed" : "active";
      await db
        .update(newsletterSubscribers)
        .set({
          status,
          unsubscribedAt: status === "unsubscribed" ? new Date() : null,
        })
        .where(eq(newsletterSubscribers.id, req.params.id));
      res.json({ ok: true });
    } catch (err) {
      console.error("[newsletter] patch error:", err);
      res.status(500).json({ error: "Erro ao atualizar" });
    }
  });

  // Master: export CSV
  app.get("/api/newsletter/export.csv", async (req: Request, res: Response) => {
    if (!requireMaster(req, res)) return;
    try {
      const rows = await db
        .select()
        .from(newsletterSubscribers)
        .orderBy(desc(newsletterSubscribers.createdAt));
      const header = "email,status,source,createdAt\n";
      const body = rows
        .map(
          (r) =>
            `${r.email},${r.status},${r.source},${r.createdAt.toISOString()}`,
        )
        .join("\n");
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="newsletter-${new Date().toISOString().slice(0, 10)}.csv"`,
      );
      res.send(header + body);
    } catch (err) {
      console.error("[newsletter] export error:", err);
      res.status(500).json({ error: "Erro ao exportar" });
    }
  });

  // Master: send campaign — placeholder until Resend is configured
  app.post("/api/newsletter/send", async (req: Request, res: Response) => {
    if (!requireMaster(req, res)) return;
    return res.status(501).json({
      error:
        "Envio ainda não configurado. Conecte a integração Resend para habilitar o disparo de campanhas.",
    });
  });
}
