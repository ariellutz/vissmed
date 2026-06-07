---
name: NFS-e (Focus NFe) integration
description: Production rules for the Focus NFe NFS-e module in Vissmed — idempotency, multi-tenant status checks, per-clinic config.
---

# NFS-e / Focus NFe

- **Idempotency is by `referencia` (ref).** Focus NFe dedupes emissions by the `ref` string. Any emit path MUST derive a *stable* ref or it will create duplicate fiscal notes on retry/double-click.
  - Transaction-based emit: `nfse-<clinicId8>-<transactionId8>` (deterministic).
  - Manual emit (no transactionId): hash of `clinicId|cpf|valor|discriminacao|YYYY-MM-DD` — stable within a day, allows a genuinely new note next day.
  - **Why:** `Date.now()` refs caused non-idempotent manual emissions (duplicate notes).

- **Status route must require a local emission row owned by the clinic.** `GET /api/nfse/status/:ref` must 404 (generic) unless `nfse_emissions` has the ref AND `emission.clinicId === session clinicId`. Never fall through to Focus on an unknown ref — that's a cross-tenant enumeration vector.

- **Per-clinic fiscal config lives on `clinics`:** `nfseAmbiente` (homologacao|producao), `nfseAliquotaIss`, `nfseItemListaServico`, `nfseCodigoTributarioMunicipio`. These MUST be returned by `GET /api/clinic-settings` (both the team-member and admin branches) or the frontend silently falls back to defaults and can emit with wrong tax data.

- **Status reconciliation** runs via cron every 3 min (`runNfseReconcile`): listPending -> fetchNfseStatus -> updateNfseEmissionByRef. Portal/admin financeiro read status + urlPdf from the persisted `nfse_emissions` row, not live Focus calls.
