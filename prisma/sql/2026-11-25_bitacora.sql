-- Bitácora de servicios (ServiceLog). Revisar antes de aplicar.
-- Aplicar SOLO con aprobación de Majo y con respaldo de la base de datos.
-- Equivale a lo que haría `prisma db push` para este modelo; no toca otras tablas.

CREATE TABLE IF NOT EXISTS "ServiceLog" (
  "id"          TEXT         NOT NULL,
  "agencySlug"  TEXT         NOT NULL DEFAULT 'streamersfederation',
  "creatorId"   TEXT         NOT NULL,
  "type"        TEXT         NOT NULL,
  "channel"     TEXT         NOT NULL DEFAULT 'whatsapp',
  "note"        TEXT,
  "evidenceUrl" TEXT,
  "occurredAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "source"      TEXT         NOT NULL DEFAULT 'manual',
  "batchId"     TEXT,
  "createdById" TEXT,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ServiceLog_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ServiceLog_creatorId_fkey" FOREIGN KEY ("creatorId")
    REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "ServiceLog_creatorId_occurredAt_idx" ON "ServiceLog"("creatorId", "occurredAt");
CREATE INDEX IF NOT EXISTS "ServiceLog_agencySlug_occurredAt_idx" ON "ServiceLog"("agencySlug", "occurredAt");
CREATE INDEX IF NOT EXISTS "ServiceLog_batchId_idx" ON "ServiceLog"("batchId");
