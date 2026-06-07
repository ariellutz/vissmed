---
name: WhatsApp config — adding a new template field
description: Every place that must change when adding a column to whatsapp_api_config (per-clinic WhatsApp template config)
---

# Adding a new config field to whatsapp_api_config

The PUT `/api/whatsapp/config` route does **explicit field destructuring** from `req.body` and rebuilds a `dataToSave` object field-by-field (server/modules/whatsapp.ts). It does NOT spread the body. So a new column will silently fail to persist unless you add it to BOTH the destructure list AND `dataToSave`.

**Why:** The route hand-picks fields (with `|| null` / `?? default` coercion) instead of passing the whole body, so storage's `upsertWhatsappApiConfig` (which does `set({...data})`) never sees fields the route dropped.

**How to apply — touch all of these for one new field:**
1. `shared/schema.ts` → add column to `whatsappApiConfig` table (insert schema is auto via `createInsertSchema`).
2. `server/db/run-migrations.ts` → new migration with `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` (additive + idempotent; runs at startup).
3. `server/modules/whatsapp.ts` PUT route → add to the destructure block AND to `dataToSave`.
4. `client/.../whatsapp-config-modal.tsx` → `WhatsappConfig` interface, `defaultConfig`, `loadConfig` mapping, and `handleSave` payload (all four — they mirror each other).
5. If the field is testable via the "Enviar Mensagem de Teste" flow, add a `case` to the switch in the `/api/whatsapp/send-test` route (keyed by `activeSubTab` value).

`storage.upsertWhatsappApiConfig` needs NO change — it spreads `...data`.
