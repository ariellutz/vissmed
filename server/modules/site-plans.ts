import type { Express, Request, Response } from "express";
import { db } from "../db/drizzle";
import { landingPlans, landingAddons } from "@shared/schema";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";

const featureSchema = z.object({
  text: z.string().min(1).max(200),
  included: z.boolean(),
});

const planSchema = z.object({
  slug: z.string().min(1).max(60),
  name: z.string().min(1).max(60),
  tagline: z.string().max(120).default(""),
  description: z.string().max(200).default(""),
  priceMonthly: z.coerce.number().int().min(0),
  priceAnnual: z.coerce.number().int().min(0),
  discount: z.coerce.number().int().min(0).max(100).default(0),
  popular: z.boolean().default(false),
  iconName: z.enum(["Zap", "Star", "Rocket"]).default("Zap"),
  highlights: z.string().max(200).default(""),
  features: z.array(featureSchema).max(20).default([]),
  sortOrder: z.coerce.number().int().default(0),
  active: z.boolean().default(true),
});

const addonSchema = z.object({
  label: z.string().min(1).max(120),
  price: z.string().min(1).max(60),
  sortOrder: z.coerce.number().int().default(0),
  active: z.boolean().default(true),
});

function requireMaster(req: Request, res: Response): boolean {
  const user = req.session?.user;
  if (!user || user.role !== "master") {
    res.status(403).json({ error: "Acesso negado" });
    return false;
  }
  return true;
}

const DEFAULT_PLANS = [
  {
    slug: "basico",
    name: "Básico",
    tagline: "Comece com o essencial",
    description: "Para consultórios pequenos",
    priceMonthly: 197,
    priceAnnual: 167,
    discount: 15,
    popular: false,
    iconName: "Zap",
    highlights: "Até 3 profissionais · Prontuário + Agenda",
    sortOrder: 1,
    active: true,
    features: [
      { text: "Até 3 profissionais", included: true },
      { text: "Pacientes e agendamentos ilimitados", included: true },
      { text: "Prontuário geral + Painel TV", included: true },
      { text: "50 créditos IA + 100 WhatsApp/mês", included: true },
      { text: "Telemedicina", included: false },
      { text: "Pagamento online", included: false },
      { text: "IA Psicologia", included: false },
    ],
  },
  {
    slug: "premium",
    name: "Premium",
    tagline: "O mais escolhido",
    description: "Para clínicas em crescimento",
    priceMonthly: 397,
    priceAnnual: 327,
    discount: 18,
    popular: true,
    iconName: "Star",
    highlights: "Até 10 profissionais · Telemedicina + IA",
    sortOrder: 2,
    active: true,
    features: [
      { text: "Até 10 profissionais", included: true },
      { text: "Tudo do Básico, ilimitado", included: true },
      { text: "Telemedicina + pagamento online", included: true },
      { text: "Assinatura digital", included: true },
      { text: "IA Psicologia + chat por voz", included: true },
      { text: "500 créditos IA + 500 WhatsApp/mês", included: true },
      { text: "Suporte WhatsApp 24h", included: true },
    ],
  },
  {
    slug: "enterprise",
    name: "Enterprise",
    tagline: "Para escalar sem limites",
    description: "Para redes multi-unidade",
    priceMonthly: 697,
    priceAnnual: 547,
    discount: 22,
    popular: false,
    iconName: "Rocket",
    highlights: "Profissionais ilimitados · Multi-clínica",
    sortOrder: 3,
    active: true,
    features: [
      { text: "Profissionais ilimitados", included: true },
      { text: "Tudo do Premium +", included: true },
      { text: "Dashboard multi-clínica + repasses", included: true },
      { text: "API REST com keys ilimitadas", included: true },
      { text: "2.000 créditos IA + 2.000 WhatsApp/mês", included: true },
      { text: "Onboarding e treinamento incluso", included: true },
      { text: "Suporte prioritário (SLA 4h)", included: true },
    ],
  },
];

const DEFAULT_ADDONS = [
  { label: "+100 créditos IA", price: "R$ 49,90", sortOrder: 1, active: true },
  { label: "+200 créditos WhatsApp", price: "R$ 39,90", sortOrder: 2, active: true },
  { label: "Profissional adicional", price: "a partir de R$ 29,90/mês", sortOrder: 3, active: true },
];

let seeded = false;
async function ensureSeed() {
  if (seeded) return;
  try {
    const existingPlans = await db.select().from(landingPlans).limit(1);
    if (existingPlans.length === 0) {
      for (const p of DEFAULT_PLANS) {
        await db.insert(landingPlans).values(p as any);
      }
    }
    const existingAddons = await db.select().from(landingAddons).limit(1);
    if (existingAddons.length === 0) {
      for (const a of DEFAULT_ADDONS) {
        await db.insert(landingAddons).values(a);
      }
    }
    seeded = true;
  } catch (err) {
    console.error("[site-plans] seed error:", err);
  }
}

export function registerSitePlansRoutes(app: Express) {
  // Public: read plans + addons for landing page
  app.get("/api/site-plans", async (_req: Request, res: Response) => {
    try {
      await ensureSeed();
      const [plans, addons] = await Promise.all([
        db.select().from(landingPlans).orderBy(asc(landingPlans.sortOrder)),
        db.select().from(landingAddons).orderBy(asc(landingAddons.sortOrder)),
      ]);
      res.json({
        plans: plans.filter((p) => p.active),
        addons: addons.filter((a) => a.active),
      });
    } catch (err) {
      console.error("[site-plans] public list error:", err);
      res.status(500).json({ error: "Erro ao carregar planos" });
    }
  });

  // Master: list all (including inactive)
  app.get("/api/master/site-plans", async (req: Request, res: Response) => {
    if (!requireMaster(req, res)) return;
    try {
      await ensureSeed();
      const [plans, addons] = await Promise.all([
        db.select().from(landingPlans).orderBy(asc(landingPlans.sortOrder)),
        db.select().from(landingAddons).orderBy(asc(landingAddons.sortOrder)),
      ]);
      res.json({ plans, addons });
    } catch (err) {
      console.error("[site-plans] master list error:", err);
      res.status(500).json({ error: "Erro ao carregar" });
    }
  });

  // Master: update plan
  app.patch("/api/master/site-plans/:id", async (req: Request, res: Response) => {
    if (!requireMaster(req, res)) return;
    try {
      const parsed = planSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Dados inválidos", details: parsed.error.flatten() });
      }
      await db
        .update(landingPlans)
        .set({ ...(parsed.data as any), updatedAt: new Date() })
        .where(eq(landingPlans.id, req.params.id));
      res.json({ ok: true });
    } catch (err) {
      console.error("[site-plans] update plan error:", err);
      res.status(500).json({ error: "Erro ao atualizar plano" });
    }
  });

  // Master: create plan
  app.post("/api/master/site-plans", async (req: Request, res: Response) => {
    if (!requireMaster(req, res)) return;
    try {
      const parsed = planSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Dados inválidos", details: parsed.error.flatten() });
      }
      const [row] = await db.insert(landingPlans).values(parsed.data as any).returning();
      res.json(row);
    } catch (err: any) {
      console.error("[site-plans] create plan error:", err);
      if (err?.code === "23505") {
        return res.status(409).json({ error: "Já existe um plano com esse identificador" });
      }
      res.status(500).json({ error: "Erro ao criar plano" });
    }
  });

  // Master: delete plan
  app.delete("/api/master/site-plans/:id", async (req: Request, res: Response) => {
    if (!requireMaster(req, res)) return;
    try {
      await db.delete(landingPlans).where(eq(landingPlans.id, req.params.id));
      res.json({ ok: true });
    } catch (err) {
      console.error("[site-plans] delete plan error:", err);
      res.status(500).json({ error: "Erro ao excluir plano" });
    }
  });

  // Master: addons CRUD
  app.post("/api/master/site-addons", async (req: Request, res: Response) => {
    if (!requireMaster(req, res)) return;
    try {
      const parsed = addonSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Dados inválidos" });
      }
      const [row] = await db.insert(landingAddons).values(parsed.data).returning();
      res.json(row);
    } catch (err) {
      console.error("[site-plans] create addon error:", err);
      res.status(500).json({ error: "Erro ao criar add-on" });
    }
  });

  app.patch("/api/master/site-addons/:id", async (req: Request, res: Response) => {
    if (!requireMaster(req, res)) return;
    try {
      const parsed = addonSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Dados inválidos" });
      }
      await db.update(landingAddons).set(parsed.data).where(eq(landingAddons.id, req.params.id));
      res.json({ ok: true });
    } catch (err) {
      console.error("[site-plans] update addon error:", err);
      res.status(500).json({ error: "Erro ao atualizar add-on" });
    }
  });

  app.delete("/api/master/site-addons/:id", async (req: Request, res: Response) => {
    if (!requireMaster(req, res)) return;
    try {
      await db.delete(landingAddons).where(eq(landingAddons.id, req.params.id));
      res.json({ ok: true });
    } catch (err) {
      console.error("[site-plans] delete addon error:", err);
      res.status(500).json({ error: "Erro ao excluir add-on" });
    }
  });
}
