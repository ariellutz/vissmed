import express, { type Request, Response, NextFunction } from "express";
import helmet from "helmet";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import fs from "fs";
import { Server as SocketIOServer } from "socket.io";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { RedisStore } from "connect-redis";
import { createAdapter } from "@socket.io/redis-adapter";
import cron from "node-cron";
import { storage, pool, db } from "./storage";
import { eq, and, isNotNull, lte } from "drizzle-orm";
import { appointments } from "@shared/schema";
import { seedMedications } from "./seed-medications";
import { seedDefaultUsers } from "./seed-users";
import { runAppMigrations } from "./db/run-migrations";
import { processAppointmentReminder, sendConfirmationNotification, sendReminderNotification, sendCheckinRequestNotification, sendTelemedicineLinkNotification } from "./whatsapp-service";
import { runMigrations } from 'stripe-replit-sync';
import { getStripeSync } from './stripeClient';
import { WebhookHandlers } from './webhookHandlers';
import { getRedisClient, getRedisPub, getRedisSub, isRedisEnabled, closeRedis } from "./redis";
import { logger } from "./logger";
import { recordRequest, getMetrics, getPrometheusMetrics, startMonitoring, stopMonitoring } from "./monitoring";

const app = express();

app.use(
  helmet({
    contentSecurityPolicy: process.env.NODE_ENV === 'production' ? {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://js.stripe.com"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        imgSrc: ["'self'", "data:", "blob:", "https:"],
        connectSrc: ["'self'", "wss:", "ws:", "https://api.stripe.com"],
        frameSrc: ["'self'", "https://js.stripe.com", "https://drive.google.com", "https://*.google.com", "https://www.youtube.com", "https://www.youtube-nocookie.com"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    } : false,
    crossOriginEmbedderPolicy: false,
    hsts: process.env.NODE_ENV === 'production' ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false,
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    xContentTypeOptions: true,
    xFrameOptions: { action: "deny" },
    xXssProtection: true,
    permittedCrossDomainPolicies: { permittedPolicies: "none" },
  })
);

// Trust proxy for production (Replit uses HTTPS proxy)
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

const httpServer = createServer(app);

const PgSession = connectPgSimple(session);

if (!process.env.SESSION_SECRET) {
  logger.error('SESSION_SECRET environment variable is not defined. Server cannot start.', 'session');
  process.exit(1);
}

function createSessionStore() {
  const redis = getRedisClient();
  if (redis) {
    logger.info("Using Redis session store", "session");
    return new RedisStore({ client: redis, prefix: "sess:" });
  }
  logger.info("Using PostgreSQL session store (Redis not configured)", "session");
  return new PgSession({
    pool,
    tableName: 'user_sessions',
    createTableIfMissing: true,
  });
}

const sessionMiddleware = session({
  store: createSessionStore(),
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    sameSite: 'lax',
  },
});

app.use(sessionMiddleware);

const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim())
  : (process.env.NODE_ENV === 'production'
    ? ['https://sistema.vissmed.com.br']
    : [/^https?:\/\/localhost(:\d+)?$/, /\.replit\.dev$/]);

export const io = new SocketIOServer(httpServer, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
    credentials: true,
  },
});

if (isRedisEnabled()) {
  const pub = getRedisPub();
  const sub = getRedisSub();
  if (pub && sub) {
    io.adapter(createAdapter(pub, sub));
    logger.info("Using Redis adapter for cross-instance events", "socket.io");
  }
}

io.engine.use(sessionMiddleware);

app.set('io', io);

const redis = getRedisClient();

async function addRoomUser(role: "patient" | "doctor", roomId: string, userId: string) {
  if (redis) {
    await redis.sadd(`room:${role}s:${roomId}`, userId);
    await redis.expire(`room:${role}s:${roomId}`, 86400);
  } else {
    const map = role === "patient" ? roomPatientsFallback : roomDoctorsFallback;
    if (!map.has(roomId)) map.set(roomId, new Set());
    map.get(roomId)!.add(userId);
  }
}

async function removeRoomUser(role: "patient" | "doctor", roomId: string, userId: string) {
  if (redis) {
    await redis.srem(`room:${role}s:${roomId}`, userId);
  } else {
    const map = role === "patient" ? roomPatientsFallback : roomDoctorsFallback;
    const s = map.get(roomId);
    if (s) { s.delete(userId); if (s.size === 0) map.delete(roomId); }
  }
}

async function getRoomUsers(role: "patient" | "doctor", roomId: string): Promise<string[]> {
  if (redis) {
    return redis.smembers(`room:${role}s:${roomId}`);
  }
  const map = role === "patient" ? roomPatientsFallback : roomDoctorsFallback;
  return Array.from(map.get(roomId) || []);
}

async function isRoomOccupied(role: "patient" | "doctor", roomId: string): Promise<boolean> {
  if (redis) {
    const count = await redis.scard(`room:${role}s:${roomId}`);
    return count > 0;
  }
  const map = role === "patient" ? roomPatientsFallback : roomDoctorsFallback;
  return (map.get(roomId)?.size || 0) > 0;
}

const roomPatientsFallback: Map<string, Set<string>> = new Map();
const roomDoctorsFallback: Map<string, Set<string>> = new Map();

io.on("connection", (socket) => {
  log(`Socket connected: ${socket.id}`, "socket.io");
  
  socket.on("join-room", async (roomId: string, userId: string) => {
    log(`User ${userId} joining room ${roomId}`, "webrtc");
    socket.join(roomId);
    socket.to(roomId).emit("user-connected", userId);

    try {
      if (userId.startsWith("patient_")) {
        await addRoomUser("patient", roomId, userId);
        const doctors = await getRoomUsers("doctor", roomId);
        for (const doctorId of doctors) {
          socket.emit("user-connected", doctorId);
        }
        io.emit("patient-online", { roomId, online: true });
        log(`Patient ${userId} is now online in room ${roomId}`, "webrtc");
      } else if (userId.startsWith("user_")) {
        await addRoomUser("doctor", roomId, userId);
        const patients = await getRoomUsers("patient", roomId);
        for (const patientId of patients) {
          socket.emit("user-connected", patientId);
        }
        log(`Doctor ${userId} is now online in room ${roomId}`, "webrtc");
      }
    } catch (err) {
      logger.error(`Room join tracking error: ${err}`, "webrtc");
    }

    socket.on("disconnect", async () => {
      socket.to(roomId).emit("user-disconnected", userId);
      try {
        if (userId.startsWith("patient_")) {
          await removeRoomUser("patient", roomId, userId);
          const stillOnline = await isRoomOccupied("patient", roomId);
          if (!stillOnline) io.emit("patient-online", { roomId, online: false });
        } else if (userId.startsWith("user_")) {
          await removeRoomUser("doctor", roomId, userId);
        }
      } catch (err) {
        logger.error(`Room leave tracking error: ${err}`, "webrtc");
      }
      log(`User ${userId} left room ${roomId}`, "webrtc");
    });
  });

  socket.on("check-patient-online", async (roomId: string) => {
    const online = await isRoomOccupied("patient", roomId);
    socket.emit("patient-online", { roomId, online });
  });
  
  socket.on("offer", (roomId: string, offer: any, fromUserId: string) => {
    log(`Offer from ${fromUserId} in room ${roomId}`, "webrtc");
    socket.to(roomId).emit("offer", offer, fromUserId);
  });
  
  socket.on("answer", (roomId: string, answer: any, fromUserId: string) => {
    log(`Answer from ${fromUserId} in room ${roomId}`, "webrtc");
    socket.to(roomId).emit("answer", answer, fromUserId);
  });
  
  socket.on("ice-candidate", (roomId: string, candidate: any, fromUserId: string) => {
    socket.to(roomId).emit("ice-candidate", candidate, fromUserId);
  });

  socket.on("document-generated", (roomId: string, documentInfo: { type: string; name: string; id: string }) => {
    log(`Document generated in room ${roomId}: ${documentInfo.type} - ${documentInfo.name}`, "webrtc");
    socket.to(roomId).emit("document-generated", documentInfo);
  });
  
  socket.on("disconnect", () => {
    log(`Socket disconnected: ${socket.id}`, "socket.io");
  });
});

export function emitUpdate(event: string, data?: any) {
  io.emit(event, data);
  log(`Emitted ${event}`, "socket.io");
}

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

// Stripe Integration - Initialize schema and sync
async function initStripe() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    logger.error('DATABASE_URL not set, skipping Stripe init', 'stripe');
    return;
  }
  try {
    logger.info('Initializing Stripe schema...', 'stripe');
    await runMigrations({ databaseUrl, schema: 'stripe' });
    logger.info('Stripe schema ready', 'stripe');
    const stripeSync = await getStripeSync();
    const customDomain = process.env.CUSTOM_DOMAIN;
    const webhookBaseUrl = customDomain ? `https://${customDomain}` : `https://${process.env.REPLIT_DOMAINS?.split(',')[0]}`;
    try {
      const result = await stripeSync.findOrCreateManagedWebhook(
        `${webhookBaseUrl}/api/stripe/webhook`
      );
      if (result?.webhook?.url) {
        logger.info(`Stripe webhook configured: ${result.webhook.url}`, 'stripe');
      } else {
        logger.info('Stripe webhook setup completed (no URL returned)', 'stripe');
      }
    } catch (webhookErr) {
      logger.warn('Stripe webhook setup failed (non-critical)', 'stripe');
    }
    stripeSync.syncBackfill()
      .then(() => logger.info('Stripe data synced', 'stripe'))
      .catch((err: any) => logger.error(`Error syncing Stripe data: ${err.message}`, 'stripe'));
  } catch (error: any) {
    logger.error(`Failed to initialize Stripe: ${error.message}`, 'stripe');
  }
}

// Initialize Stripe (non-blocking)
initStripe();

// Stripe webhook route - MUST be BEFORE express.json()
app.post(
  '/api/stripe/webhook',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    const signature = req.headers['stripe-signature'];
    if (!signature) {
      return res.status(400).json({ error: 'Missing stripe-signature' });
    }
    try {
      const sig = Array.isArray(signature) ? signature[0] : signature;
      if (!Buffer.isBuffer(req.body)) {
        logger.error('req.body is not a Buffer', 'stripe-webhook');
        return res.status(500).json({ error: 'Webhook processing error' });
      }
      await WebhookHandlers.processWebhook(req.body as Buffer, sig);
      res.status(200).json({ received: true });
    } catch (error: any) {
      logger.error(`Webhook error: ${error.message}`, 'stripe-webhook');
      res.status(400).json({ error: 'Webhook processing error' });
    }
  }
);

app.use(
  express.json({
    limit: '5mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false, limit: '5mb' }));

app.get("/healthz", (_req, res) => {
  res.status(200).json({ status: "ok", timestamp: Date.now() });
});

app.get("/readyz", async (_req, res) => {
  const checks: Record<string, string> = {};
  try {
    await pool.query("SELECT 1");
    checks.database = "ok";
  } catch {
    checks.database = "error";
  }

  if (isRedisEnabled()) {
    const rc = getRedisClient();
    if (rc) {
      try {
        await rc.ping();
        checks.redis = "ok";
      } catch {
        checks.redis = "error";
      }
    } else {
      checks.redis = "not_connected";
    }
  } else {
    checks.redis = "not_configured";
  }

  const allOk = Object.values(checks).every(v => v === "ok" || v === "not_configured");
  res.status(allOk ? 200 : 503).json({ status: allOk ? "ready" : "not_ready", checks, timestamp: Date.now() });
});

app.get("/metrics", (_req, res) => {
  res.json(getMetrics());
});

app.get("/metrics/prometheus", (_req, res) => {
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.send(getPrometheusMetrics());
});

import { globalApiLimiter, clinicLimiter } from "./middleware/rate-limiter";
app.use("/api", globalApiLimiter);
app.use("/api", clinicLimiter);

import { isMaintenanceMode } from "./feature-flags";
app.use("/api", (req, res, next) => {
  if (isMaintenanceMode() && !req.path.startsWith("/auth/") && !req.path.startsWith("/master/")) {
    return res.status(503).json({ error: "Sistema em manutenção. Tente novamente em alguns minutos." });
  }
  next();
});

export function log(message: string, source = "express") {
  logger.info(message, source);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  const SENSITIVE_PATHS = ["/api/clients", "/api/attendance-records", "/api/patient-notes", "/api/medical-documents", "/api/consultation-recordings"];

  res.on("finish", () => {
    const duration = Date.now() - start;
    recordRequest(req.method, path, res.statusCode, duration);
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      const isSensitive = SENSITIVE_PATHS.some(sp => path.startsWith(sp));
      if (capturedJsonResponse && !isSensitive) {
        let responseStr = JSON.stringify(capturedJsonResponse);
        if (responseStr.length > 2000) {
          responseStr = responseStr.substring(0, 2000) + `... [truncated ${responseStr.length} chars]`;
        }
        logLine += ` :: ${responseStr}`;
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  await registerRoutes(httpServer, app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  const { initFlags } = await import("./feature-flags");
  await initFlags();
  log('Feature flags initialized before server listen', 'init');

  try {
    const { isQueueAvailable } = await import("./queue/index");
    if (isQueueAvailable()) {
      const { initWorkers } = await import("./queue/workers");
      initWorkers();
      log('BullMQ workers initialized', 'queue');
    } else {
      log('BullMQ not available (Redis not configured), using sync processing', 'queue');
    }
  } catch (err) {
    log(`Failed to initialize BullMQ workers: ${err}`, 'queue');
  }

  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    async () => {
      log(`serving on port ${port}`);
      startMonitoring();
      
      try {
        await runAppMigrations();
        log('App SQL migrations applied', 'migrations');
      } catch (error) {
        log(`Error applying migrations: ${error}`, 'migrations');
      }

      try {
        await seedMedications();
        log('Medications database initialized', 'seed');
      } catch (error) {
        log(`Error seeding medications: ${error}`, 'seed');
      }
      
      try {
        await seedDefaultUsers();
        log('Default users initialized', 'seed');
      } catch (error) {
        log(`Error seeding default users: ${error}`, 'seed');
      }
      
      async function withCronLock(name: string, ttlSeconds: number, fn: () => Promise<void>): Promise<void> {
        const rc = getRedisClient();
        if (rc) {
          try {
            const acquired = await rc.set(`cron:lock:${name}`, process.pid.toString(), "EX", ttlSeconds, "NX");
            if (acquired !== "OK") return;
          } catch {}
        }
        await fn();
      }

      const runNoShowCheck = async () => {
        try {
          const updated = await storage.markNoShowAppointments(40);
          if (updated > 0) {
            log(`Auto-updated ${updated} appointment(s) to no-show status`, 'cron');
            emitUpdate('appointments:updated');
          } else {
            log(`No-show check completed (0 appointments updated)`, 'cron');
          }
        } catch (error) {
          log(`Error updating no-show appointments: ${error}`, 'cron');
        }
      };
      
      await withCronLock("noshow", 240, runNoShowCheck);
      
      cron.schedule('*/5 * * * *', () => withCronLock("noshow", 240, runNoShowCheck));
      
      log('No-show auto-update cron job scheduled (runs immediately + every 5 minutes)', 'cron');
      
      const runInactiveClientsCheck = async () => {
        try {
          const cutoffDate = new Date();
          cutoffDate.setMonth(cutoffDate.getMonth() - 3);
          const cutoffStr = cutoffDate.toISOString().split('T')[0];
          
          const deactivated = await storage.deactivateInactiveClients(cutoffStr);
          if (deactivated > 0) {
            log(`Auto-deactivated ${deactivated} client(s) due to 3+ months of inactivity`, 'cron');
            emitUpdate('clients:updated');
          } else {
            log('Inactive clients check completed (0 clients deactivated)', 'cron');
          }
        } catch (error) {
          log(`Error deactivating inactive clients: ${error}`, 'cron');
        }
      };
      
      await withCronLock("inactive", 3600, runInactiveClientsCheck);
      
      cron.schedule('0 2 * * *', () => withCronLock("inactive", 3600, runInactiveClientsCheck), {
        timezone: 'America/Sao_Paulo'
      });
      
      log('Inactive clients auto-deactivation cron job scheduled (runs daily at 02:00 BRT)', 'cron');

      // Credits Reset Cron Job - runs daily at 00:05 BRT to reset credits for clinics on their reset day
      const runCreditsReset = async () => {
        try {
          const resetCount = await storage.resetCreditsForToday();
          if (resetCount > 0) {
            log(`Reset credits for ${resetCount} clinic(s)`, 'cron');
          } else {
            log('Credits reset check completed (no clinics to reset today)', 'cron');
          }
        } catch (error) {
          log(`Error resetting credits: ${error}`, 'cron');
        }
      };
      
      await withCronLock("credits", 3600, runCreditsReset);
      
      cron.schedule('5 0 * * *', () => withCronLock("credits", 3600, runCreditsReset), {
        timezone: 'America/Sao_Paulo'
      });
      
      log('Credits auto-reset cron job scheduled (runs daily at 00:05 BRT)', 'cron');

      const runAppointmentReminders = async () => {
        try {
          const reminders = await storage.getAppointmentReminders();
          const activeReminders = reminders.filter(r => r.isActive);
          if (activeReminders.length === 0) return;

          const nowUtc = Date.now();
          const brtOffsetMs = -3 * 60 * 60 * 1000;
          const nowBrtMs = nowUtc + brtOffsetMs + (new Date().getTimezoneOffset() * 60000);
          
          const maxMinutesBefore = Math.max(...activeReminders.map(r => r.minutesBefore));
          
          const pad = (n: number) => String(n).padStart(2, '0');
          const nowBrt = new Date(nowBrtMs);
          const futureMs = nowBrtMs + (maxMinutesBefore + 10) * 60000;
          const futureBrt = new Date(futureMs);
          
          const fromStr = `${nowBrt.getUTCFullYear()}-${pad(nowBrt.getUTCMonth() + 1)}-${pad(nowBrt.getUTCDate())}`;
          const toStr = `${futureBrt.getUTCFullYear()}-${pad(futureBrt.getUTCMonth() + 1)}-${pad(futureBrt.getUTCDate())}`;
          
          const upcomingAppointments = await storage.getUpcomingAppointmentsForReminders(fromStr, toStr);
          if (upcomingAppointments.length === 0) return;

          let sentCount = 0;
          for (const appointment of upcomingAppointments) {
            if (!appointment.patientPhone) continue;
            
            const [y, mo, d] = appointment.date.split('-').map(Number);
            const [h, mi] = appointment.time.split(':').map(Number);
            const apptMs = Date.UTC(y, mo - 1, d, h, mi);
            
            for (const reminder of activeReminders) {
              const triggerMs = apptMs - (reminder.minutesBefore * 60000);
              
              if (nowBrtMs >= triggerMs && nowBrtMs <= triggerMs + (10 * 60000)) {
                const existing = await storage.getSentReminderByAppointmentAndReminder(appointment.id, reminder.id);
                if (!existing) {
                  const result = await processAppointmentReminder(
                    storage,
                    appointment,
                    reminder.id,
                    appointment.clinicId || undefined
                  );
                  if (result.success) sentCount++;
                }
              }
            }
          }
          
          if (sentCount > 0) {
            log(`Sent ${sentCount} appointment reminder(s)`, 'cron');
          }
        } catch (error) {
          log(`Error processing appointment reminders: ${error}`, 'cron');
        }
      };

      cron.schedule('*/5 * * * *', () => withCronLock("reminders", 240, runAppointmentReminders), {
        timezone: 'America/Sao_Paulo'
      });
      
      log('Appointment reminders cron job scheduled (every 5 minutes)', 'cron');

      const runCashSync = async () => {
        try {
          const { syncCashRegisterWithAppointments } = await import("./modules/finance");
          const allSessions = await storage.getAllOpenCashSessions();
          for (const session of allSessions) {
            if (session.clinicId) {
              await syncCashRegisterWithAppointments(session, session.clinicId);
            }
          }
          if (allSessions.length > 0) {
            log(`Cash register synced for ${allSessions.length} open session(s)`, 'cron');
          }
        } catch (error) {
          log(`Error syncing cash register: ${error}`, 'cron');
        }
      };

      cron.schedule('*/2 * * * *', () => withCronLock("cashsync", 180, runCashSync), {
        timezone: 'America/Sao_Paulo'
      });
      log('Cash register sync cron job scheduled (every 2 minutes)', 'cron');

      const runAppointmentConfirmations = async () => {
        const debugLog = (msg: string, data?: any) => {
          const ts = new Date().toISOString();
          const line = `${ts} [CRON confirmations] ${msg}${data !== undefined ? ' ' + JSON.stringify(data) : ''}\n`;
          try { fs.appendFileSync('/tmp/whatsapp-debug.log', line); } catch {}
        };
        try {
          const allConfigs = await storage.getAllWhatsappApiConfigs();
          log(`Appointment confirmations check: found ${allConfigs.length} config(s)`, 'cron');
          debugLog('Found configs', allConfigs.map(c => ({
            id: c.id,
            clinicId: c.clinicId,
            confirmationIsActive: c.confirmationIsActive,
            confirmationTemplateId: c.confirmationTemplateId,
            confirmationApiUrl: c.confirmationApiUrl,
            confirmationDaysBefore: c.confirmationDaysBefore,
          })));
          
          for (const config of allConfigs) {
            if (!config.confirmationIsActive || !config.confirmationTemplateId) {
              log(`Confirmation skipped for clinic ${config.clinicId || 'default'}: active=${config.confirmationIsActive}, templateId=${config.confirmationTemplateId || 'none'}`, 'cron');
              debugLog('Skipping config', { clinicId: config.clinicId, confirmationIsActive: config.confirmationIsActive, confirmationTemplateId: config.confirmationTemplateId });
              continue;
            }
            
            const daysBefore = config.confirmationDaysBefore || 1;
            
            const now = new Date();
            const brtNow = new Date(now.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
            const pad = (n: number) => String(n).padStart(2, '0');

            const todayStr = `${brtNow.getFullYear()}-${pad(brtNow.getMonth() + 1)}-${pad(brtNow.getDate())}`;
            const targetDate = new Date(brtNow);
            targetDate.setDate(targetDate.getDate() + daysBefore);
            const targetDateStr = `${targetDate.getFullYear()}-${pad(targetDate.getMonth() + 1)}-${pad(targetDate.getDate())}`;
            
            log(`Confirmation range: from ${todayStr} to ${targetDateStr} (daysBefore=${daysBefore})`, 'cron');
            debugLog('Date range', { todayStr, targetDateStr, daysBefore, clinicId: config.clinicId });
            
            const upcomingAppointments = await storage.getUpcomingAppointmentsForReminders(todayStr, targetDateStr);
            
            const clinicAppointments = config.clinicId 
              ? upcomingAppointments.filter((a: any) => a.clinicId === config.clinicId)
              : upcomingAppointments;
            
            log(`Found ${clinicAppointments.length} appointment(s) in confirmation range for clinic ${config.clinicId || 'default'}`, 'cron');
            debugLog('Appointments found', { total: upcomingAppointments.length, filtered: clinicAppointments.length });
            
            let sentCount = 0;
            for (const appointment of clinicAppointments) {
              if (!appointment.patientPhone) continue;
              
              const result = await sendConfirmationNotification(storage, {
                id: appointment.id,
                clinicId: appointment.clinicId,
                patientName: appointment.patientName,
                patientPhone: appointment.patientPhone,
                date: appointment.date,
                time: appointment.time,
                doctor: appointment.doctor,
                specialty: appointment.specialty,
              });
              if (result.success) {
                sentCount++;
              } else {
                log(`Confirmation not sent for appointment ${appointment.id}: ${result.error}`, 'cron');
                debugLog('Confirmation failed', { appointmentId: appointment.id, error: result.error });
              }
            }
            
            log(`Sent ${sentCount} appointment confirmation(s) for clinic ${config.clinicId || 'default'}`, 'cron');
            debugLog('Sent confirmations', { sentCount, clinicId: config.clinicId });
          }
        } catch (error) {
          log(`Error processing appointment confirmations: ${error}`, 'cron');
          debugLog('ERROR', { message: (error as Error).message, stack: (error as Error).stack });
        }
      };

      cron.schedule('*/5 * * * *', () => withCronLock("confirmations", 240, runAppointmentConfirmations), {
        timezone: 'America/Sao_Paulo'
      });
      withCronLock("confirmations", 240, runAppointmentConfirmations);
      log('Appointment confirmations cron job scheduled (runs every 5 minutes)', 'cron');

      const runWhatsappReminders = async () => {
        try {
          const allConfigs = await storage.getAllWhatsappApiConfigs();
          
          for (const config of allConfigs) {
            if (!config.reminderIsActive || !config.reminderTemplateId) {
              continue;
            }
            
            const hoursBefore = config.reminderHoursBefore || 5;
            
            const now = new Date();
            const brtNow = new Date(now.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
            const pad = (n: number) => String(n).padStart(2, '0');

            const todayStr = `${brtNow.getFullYear()}-${pad(brtNow.getMonth() + 1)}-${pad(brtNow.getDate())}`;
            const futureDate = new Date(brtNow);
            futureDate.setHours(futureDate.getHours() + hoursBefore + 1);
            const futureDateStr = `${futureDate.getFullYear()}-${pad(futureDate.getMonth() + 1)}-${pad(futureDate.getDate())}`;
            
            const upcomingAppointments = await storage.getUpcomingAppointmentsForReminders(todayStr, futureDateStr);
            
            const clinicAppointments = config.clinicId 
              ? upcomingAppointments.filter((a: any) => a.clinicId === config.clinicId)
              : upcomingAppointments;
            
            let sentCount = 0;
            for (const appointment of clinicAppointments) {
              if (!appointment.patientPhone) continue;
              if (appointment.status !== 'confirmed') continue;
              
              const [y, mo, d] = appointment.date.split('-').map(Number);
              const [h, mi] = appointment.time.split(':').map(Number);
              const apptDateTime = new Date(y, mo - 1, d, h, mi);
              
              const diffMs = apptDateTime.getTime() - brtNow.getTime();
              const diffHours = diffMs / (1000 * 60 * 60);
              
              if (diffHours > 0 && diffHours <= hoursBefore) {
                const result = await sendReminderNotification(storage, {
                  id: appointment.id,
                  clinicId: appointment.clinicId,
                  patientName: appointment.patientName,
                  patientPhone: appointment.patientPhone,
                  date: appointment.date,
                  time: appointment.time,
                  doctor: appointment.doctor,
                  specialty: appointment.specialty,
                });
                if (result.success) {
                  sentCount++;
                } else {
                  log(`Reminder not sent for appointment ${appointment.id}: ${result.error}`, 'cron');
                }
              }
            }
            
            if (sentCount > 0) {
              log(`Sent ${sentCount} WhatsApp reminder(s) for clinic ${config.clinicId || 'default'}`, 'cron');
            }
          }
        } catch (error) {
          log(`Error processing WhatsApp reminders: ${error}`, 'cron');
        }
      };

      cron.schedule('*/5 * * * *', () => withCronLock("whatsapp", 240, runWhatsappReminders), {
        timezone: 'America/Sao_Paulo'
      });
      withCronLock("whatsapp", 240, runWhatsappReminders);
      log('WhatsApp reminders cron job scheduled (runs every 5 minutes)', 'cron');

      const runTelemedicineCleanup = async () => {
        try {
          const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
          const result = await db.update(appointments)
            .set({ telemedicineRoomId: null })
            .where(
              and(
                eq(appointments.telemedicineCallEnded, true),
                isNotNull(appointments.telemedicineCallEndedAt),
                lte(appointments.telemedicineCallEndedAt, twentyFourHoursAgo)
              )
            );
          if (result.rowCount && result.rowCount > 0) {
            log(`Cleaned up ${result.rowCount} expired telemedicine room ID(s)`, 'cron');
          }
        } catch (error) {
          log(`Error cleaning up telemedicine rooms: ${error}`, 'cron');
        }
      };

      cron.schedule('0 * * * *', () => withCronLock("telecleanup", 3000, runTelemedicineCleanup), {
        timezone: "America/Sao_Paulo"
      });
      log('Telemedicine room cleanup cron job scheduled (runs every hour)', 'cron');

      // Check-in request: ask presencial patients to confirm arrival when their appointment time arrives.
      // Runs every 5 minutes; sends a one-time WhatsApp link to appointments scheduled within the last 10 min.
      const runCheckinRequests = async () => {
        try {
          const now = new Date();
          const brtNow = new Date(now.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
          const pad = (n: number) => String(n).padStart(2, '0');
          const todayStr = `${brtNow.getFullYear()}-${pad(brtNow.getMonth() + 1)}-${pad(brtNow.getDate())}`;

          const appointments = await storage.getUpcomingAppointmentsForReminders(todayStr, todayStr);
          let sentCount = 0;

          for (const appointment of appointments) {
            if (!appointment.patientPhone) continue;
            if (!['scheduled', 'confirmed'].includes(appointment.status || '')) continue;

            const [h, mi] = (appointment.time || '00:00').split(':').map(Number);
            const apptDateTime = new Date(brtNow.getFullYear(), brtNow.getMonth(), brtNow.getDate(), h, mi);
            const diffMin = (brtNow.getTime() - apptDateTime.getTime()) / (1000 * 60);

            const attendanceType = appointment.attendanceType || 'presencial';

            if (attendanceType === 'telemedicina') {
              // Telemedicina: send video link from 5 min before until 10 min after scheduled time.
              if (diffMin < -5 || diffMin > 10) continue;
              const result = await sendTelemedicineLinkNotification(storage, {
                id: appointment.id,
                clinicId: appointment.clinicId,
                patientName: appointment.patientName,
                patientPhone: appointment.patientPhone,
                date: appointment.date,
                time: appointment.time,
                doctor: appointment.doctor,
                telemedicineRoomId: appointment.telemedicineRoomId,
              });
              if (result.success && !result.skipped) sentCount++;
              else if (!result.success && !result.skipped) {
                log(`Telemedicine link not sent for appointment ${appointment.id}: ${result.error}`, 'cron');
              }
            } else {
              // Presencial: ask the patient to confirm arrival from the appointment time onward.
              if (diffMin < 0 || diffMin > 10) continue;
              const result = await sendCheckinRequestNotification(storage, {
                id: appointment.id,
                clinicId: appointment.clinicId,
                patientName: appointment.patientName,
                patientPhone: appointment.patientPhone,
                date: appointment.date,
                time: appointment.time,
                doctor: appointment.doctor,
              });
              if (result.success && !result.skipped) sentCount++;
              else if (!result.success && !result.skipped) {
                log(`Checkin request not sent for appointment ${appointment.id}: ${result.error}`, 'cron');
              }
            }
          }

          if (sentCount > 0) log(`Sent ${sentCount} arrival/telemedicine notification(s)`, 'cron');
        } catch (error) {
          log(`Error processing checkin requests: ${error}`, 'cron');
        }
      };

      cron.schedule('*/5 * * * *', () => withCronLock("checkinreq", 240, runCheckinRequests), {
        timezone: "America/Sao_Paulo"
      });
      log('Check-in request cron job scheduled (runs every 5 minutes)', 'cron');
    },
  );
})();

let shuttingDown = false;

async function gracefulShutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  log(`${signal} received — starting graceful shutdown`, "shutdown");
  stopMonitoring();

  const forceTimeout = setTimeout(() => {
    log("Forced shutdown after timeout", "shutdown");
    process.exit(1);
  }, 15000);
  forceTimeout.unref();

  try {
    io.close();
    log("Socket.IO closed", "shutdown");
  } catch {}

  await new Promise<void>((resolve) => {
    httpServer.close(() => {
      log("HTTP server closed", "shutdown");
      resolve();
    });
  });

  try {
    const { shutdownQueues } = await import("./queue/index");
    await shutdownQueues();
    log("BullMQ queues closed", "shutdown");
  } catch {}

  try {
    await closeRedis();
    log("Redis connections closed", "shutdown");
  } catch {}

  try {
    await pool.end();
    log("Database pool closed", "shutdown");
  } catch {}

  log("Graceful shutdown complete", "shutdown");
  process.exit(0);
}

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));
