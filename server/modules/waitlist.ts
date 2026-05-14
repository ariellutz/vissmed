import type { Express } from "express";
import { storage } from "../storage";
import { emitUpdate } from "../index";
import { insertWaitingListSchema } from "@shared/schema";
import { z } from "zod";
import { processWaitlistNotification, sendConfirmationNotification } from "../whatsapp-service";
import { sendingNotifications } from "./shared";
import { getRedisClient } from "../redis";

import crypto from "crypto";

let retryInProgressFallback = false;
const syncingWaitlistIdsFallback = new Set<string>();

const RELEASE_IF_OWNER_LUA = `if redis.call("get",KEYS[1])==ARGV[1] then return redis.call("del",KEYS[1]) else return 0 end`;

let retryLockToken: string | null = null;
const syncLockTokens = new Map<string, string>();

async function acquireRetryLock(): Promise<boolean> {
  const redis = getRedisClient();
  if (redis) {
    try {
      const token = crypto.randomUUID();
      const result = await redis.set("waitlist:retry:lock", token, "EX", 120, "NX");
      if (result === "OK") { retryLockToken = token; return true; }
      return false;
    } catch {
      if (retryInProgressFallback) return false;
      retryInProgressFallback = true;
      return true;
    }
  }
  if (retryInProgressFallback) return false;
  retryInProgressFallback = true;
  return true;
}

async function releaseRetryLock(): Promise<void> {
  const redis = getRedisClient();
  if (redis && retryLockToken) {
    try { await redis.eval(RELEASE_IF_OWNER_LUA, 1, "waitlist:retry:lock", retryLockToken); } catch {}
    retryLockToken = null;
  }
  retryInProgressFallback = false;
}

async function acquireSyncLock(id: string): Promise<boolean> {
  const redis = getRedisClient();
  if (redis) {
    try {
      const token = crypto.randomUUID();
      const result = await redis.set(`waitlist:sync:${id}`, token, "EX", 300, "NX");
      if (result === "OK") { syncLockTokens.set(id, token); return true; }
      return false;
    } catch {
      if (syncingWaitlistIdsFallback.has(id)) return false;
      syncingWaitlistIdsFallback.add(id);
      return true;
    }
  }
  if (syncingWaitlistIdsFallback.has(id)) return false;
  syncingWaitlistIdsFallback.add(id);
  return true;
}

async function releaseSyncLock(id: string): Promise<void> {
  const redis = getRedisClient();
  const token = syncLockTokens.get(id);
  if (redis && token) {
    try { await redis.eval(RELEASE_IF_OWNER_LUA, 1, `waitlist:sync:${id}`, token); } catch {}
    syncLockTokens.delete(id);
  }
  syncingWaitlistIdsFallback.delete(id);
}

export function registerWaitlistRoutes(app: Express) {
  app.get("/api/waitlist", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { doctorId } = req.query;
      const entries = await storage.getWaitingList(clinicId, doctorId as string | undefined);
      res.json(entries);
    } catch (error) {
      console.error("Error fetching waiting list:", error);
      res.status(500).json({ error: "Failed to fetch waiting list" });
    }
  });

  // GET /api/waitlist/notifications - Get pending notifications (MUST be before :id route)
  app.get("/api/waitlist/notifications", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const notifications = await storage.getPendingNotifications(clinicId);
      res.json(notifications);

      acquireRetryLock().then(acquired => {
        if (!acquired) return;
        (async () => {
        try {
          const pendingOnly = notifications.filter(n => n.status === 'pending');
          if (pendingOnly.length === 0) return;
          const effectiveClinicId = clinicId || undefined;
          let config = await storage.getWhatsappApiConfig(effectiveClinicId);
          if (!config) config = await storage.getFirstWhatsappApiConfig();
          if (!config || !config.isActive || !config.autoSendOnAvailability) return;

          const MAX_RETRIES = 3;
          let sentCount = 0;
          for (const notification of pendingOnly) {
            try {
              const alreadySent = await storage.getWhatsappMessageByNotificationId(notification.id);
              if (alreadySent && alreadySent.status === 'sent') continue;
              const attemptCount = await storage.getWhatsappMessageCountByNotificationId(notification.id);
              if (attemptCount >= MAX_RETRIES) {
                console.log(`[WhatsApp Retry] Max retries (${MAX_RETRIES}) reached for ${notification.patientName}, skipping`);
                continue;
              }
              const acquired = await sendingNotifications.add(notification.id);
              if (!acquired) continue;
              console.log(`[WhatsApp Retry] Sending to ${notification.patientName} (${notification.contactPhone}) for ${notification.availableDate} ${notification.availableTime} (attempt ${attemptCount + 1}/${MAX_RETRIES})`);
              const result = await processWaitlistNotification(storage, notification, notification.clinicId || effectiveClinicId);
              await sendingNotifications.delete(notification.id);
              if (result.success) {
                sentCount++;
              }
            } catch (err) {
              await sendingNotifications.delete(notification.id);
              console.error(`[WhatsApp Retry] Error for ${notification.patientName}:`, err);
            }
          }
          if (sentCount > 0) {
            emitUpdate('notifications:updated');
          }
        } catch (retryErr) {
          console.error("[WhatsApp Retry] Background retry error:", retryErr);
        } finally {
          await releaseRetryLock();
        }
      })();
      });
    } catch (error) {
      console.error("Error fetching notifications:", error);
      res.status(500).json({ error: "Failed to fetch notifications" });
    }
  });

  // GET /api/waitlist/availability - Check availability for all active waitlist entries
  app.get("/api/waitlist/availability", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const results = await storage.checkAllWaitlistAvailability(clinicId);
      res.json(results);
    } catch (error) {
      console.error("Error checking waitlist availability:", error);
      res.status(500).json({ error: "Failed to check waitlist availability" });
    }
  });

  // GET /api/waitlist/:id - Get single waiting list entry
  app.get("/api/waitlist/:id", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const entry = await storage.getWaitingListEntry(req.params.id, clinicId);
      if (!entry) {
        return res.status(404).json({ error: "Waiting list entry not found" });
      }
      res.json(entry);
    } catch (error) {
      console.error("Error fetching waiting list entry:", error);
      res.status(500).json({ error: "Failed to fetch waiting list entry" });
    }
  });

  // POST /api/waitlist - Add to waiting list
  app.post("/api/waitlist", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const validatedData = insertWaitingListSchema.parse({ ...req.body, clinicId });

      // Auto-create patient if not already registered in clinic (matched by phone or name)
      if (clinicId && validatedData.patientName && validatedData.contactPhone) {
        try {
          const existingClient = await storage.findClientByNameOrPhone(
            validatedData.patientName,
            validatedData.contactPhone,
            clinicId,
          );
          if (!existingClient) {
            await storage.createClient({
              clinicId,
              fullName: validatedData.patientName,
              phone: validatedData.contactPhone,
            } as any);
          }
        } catch (clientErr) {
          console.error('[waitlist] Could not auto-create client:', clientErr);
        }
      }

      const entry = await storage.createWaitingListEntry(validatedData);
      emitUpdate('waitlist:created');
      res.status(201).json(entry);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid waiting list data", details: error.errors });
      }
      console.error("Error creating waiting list entry:", error);
      res.status(500).json({ error: "Failed to create waiting list entry" });
    }
  });

  // PATCH /api/waitlist/:id - Update waiting list entry
  app.patch("/api/waitlist/:id", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { clinicId: _stripClinicId, ...bodyWithoutClinicId } = req.body || {};
      const entry = await storage.updateWaitingListEntry(req.params.id, bodyWithoutClinicId, clinicId);
      if (!entry) {
        return res.status(404).json({ error: "Waiting list entry not found" });
      }
      if (req.body.status === 'scheduled' || req.body.status === 'cancelled') {
        await storage.dismissNotificationsForWaitlistEntry(req.params.id);
        emitUpdate('notifications:updated');
      }
      emitUpdate('waitlist:updated');
      res.json(entry);
    } catch (error) {
      console.error("Error updating waiting list entry:", error);
      res.status(500).json({ error: "Failed to update waiting list entry" });
    }
  });

  // DELETE /api/waitlist/:id - Remove from waiting list
  app.delete("/api/waitlist/:id", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const success = await storage.deleteWaitingListEntry(req.params.id, clinicId);
      if (!success) {
        return res.status(404).json({ error: "Waiting list entry not found" });
      }
      emitUpdate('waitlist:deleted');
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting waiting list entry:", error);
      res.status(500).json({ error: "Failed to delete waiting list entry" });
    }
  });

  // POST /api/waitlist/notifications/sync - Create notifications for entries with availability
  app.post("/api/waitlist/notifications/sync", async (req, res) => {
    const idsToProcess: string[] = [];
    try {
      const { availabilities } = req.body; // Array of { waitlistId, date, time, doctorId, doctorName }
      
      if (!Array.isArray(availabilities)) {
        return res.status(400).json({ error: "availabilities must be an array" });
      }
      
      const allCandidateIds = availabilities.map(a => a.waitlistId as string);
      for (const id of allCandidateIds) {
        const locked = await acquireSyncLock(id);
        if (locked) idsToProcess.push(id);
      }

      if (idsToProcess.length === 0) {
        return res.json({ created: 0, sent: 0, skipped: true });
      }
      
      const filteredAvailabilities = availabilities.filter(a => idsToProcess.includes(a.waitlistId));
      
      const createdNotifications = [];
      
      for (const avail of filteredAvailabilities) {
        const clinicId = req.session.user?.clinicId;
        const entry = await storage.getWaitingListEntry(avail.waitlistId, clinicId);
        if (!entry || entry.status !== 'waiting') continue;
        
        // Check if the doctor has an active break covering this time slot
        const isDuringBreak = await storage.isTimeDuringBreak(avail.doctorId || entry.doctorId, avail.date, avail.time);
        if (isDuringBreak) continue;
        
        // Check if notification already exists for this exact slot (any status)
        const exists = await storage.notificationExists(avail.waitlistId, avail.date, avail.time);
        
        if (!exists) {
          const notification = await storage.createNotification({
            clinicId: entry.clinicId || '',
            waitingListId: entry.id,
            patientName: entry.patientName,
            contactPhone: entry.contactPhone,
            doctorId: avail.doctorId || entry.doctorId,
            doctorName: avail.doctorName || entry.doctorName,
            specialty: entry.specialty || undefined,
            availableDate: avail.date,
            availableTime: avail.time,
            status: 'pending'
          });
          createdNotifications.push(notification);
        }
      }
      
      if (createdNotifications.length > 0) {
        emitUpdate('notifications:updated');
      }
      
      // Auto-send WhatsApp only for newly created notifications to avoid duplicates
      let sentCount = 0;
      for (const notification of createdNotifications) {
        try {
          const clinicId = notification.clinicId || undefined;
          const config = await storage.getWhatsappApiConfig(clinicId);
          if (!config || !config.isActive || !config.autoSendOnAvailability) continue;

          const alreadySent = await storage.getWhatsappMessageByNotificationId(notification.id);
          if (alreadySent) continue;

          const acquired = await sendingNotifications.add(notification.id);
          if (!acquired) continue;
          console.log(`[WhatsApp Auto Sync] Sending to ${notification.patientName} (${notification.contactPhone}) for ${notification.availableDate} ${notification.availableTime}`);
          await processWaitlistNotification(storage, notification, clinicId);
          await sendingNotifications.delete(notification.id);
          sentCount++;
        } catch (whatsappError) {
          await sendingNotifications.delete(notification.id);
          console.error("[WhatsApp Auto Sync] Error:", whatsappError);
        }
      }
      
      if (sentCount > 0) {
        emitUpdate('notifications:updated');
      }
      
      res.json({ created: createdNotifications.length, sent: sentCount });
    } catch (error) {
      console.error("Error syncing notifications:", error);
      res.status(500).json({ error: "Failed to sync notifications" });
    } finally {
      for (const id of idsToProcess) {
        await releaseSyncLock(id);
      }
    }
  });
  
  // POST /api/waitlist/notifications/:id/confirm - Confirm a notification (slot taken)
  app.post("/api/waitlist/notifications/:id/confirm", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const notification = await storage.confirmNotification(req.params.id, clinicId);
      if (!notification) {
        return res.status(404).json({ error: "Notification not found" });
      }
      // Mark the waiting list entry as scheduled
      await storage.updateWaitingListEntry(notification.waitingListId, { status: 'scheduled' });
      emitUpdate('notifications:updated');
      res.json(notification);
    } catch (error) {
      console.error("Error confirming notification:", error);
      res.status(500).json({ error: "Failed to confirm notification" });
    }
  });

  // POST /api/waitlist/notifications/:id/dismiss - Dismiss a notification
  app.post("/api/waitlist/notifications/:id/dismiss", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const notification = await storage.dismissNotification(req.params.id, clinicId);
      if (!notification) {
        return res.status(404).json({ error: "Notification not found" });
      }
      emitUpdate('notifications:updated');
      res.json(notification);
    } catch (error) {
      console.error("Error dismissing notification:", error);
      res.status(500).json({ error: "Failed to dismiss notification" });
    }
  });
}
