-- Clasificación inteligente de creadores (paso 2).
-- Solo AGREGA columnas y tablas: no borra ni cambia datos existentes. Se puede correr más de una vez.
-- Antes de correrlo: Supabase → Database → Backups (confirma que hay un respaldo reciente).

-- 1) ID de TikTok (estable aunque el creador cambie su @)
ALTER TABLE "DiamondControl" ADD COLUMN IF NOT EXISTS "tiktokId" TEXT;
CREATE INDEX IF NOT EXISTS "DiamondControl_agencySlug_tiktokId_idx" ON "DiamondControl"("agencySlug", "tiktokId");
ALTER TABLE "Creator" ADD COLUMN IF NOT EXISTS "tiktokId" TEXT;

-- 2) Auditoría de importaciones
ALTER TABLE "DiamondImportLog" ADD COLUMN IF NOT EXISTS "fileHash" TEXT;
ALTER TABLE "DiamondImportLog" ADD COLUMN IF NOT EXISTS "totalDiamonds" INTEGER NOT NULL DEFAULT 0;

-- 3) Seguimiento de retención dentro de Tareas
ALTER TABLE "Task" ADD COLUMN IF NOT EXISTS "followupStatus" TEXT;
ALTER TABLE "Task" ADD COLUMN IF NOT EXISTS "nextFollowUp" TIMESTAMP(3);
ALTER TABLE "Task" ADD COLUMN IF NOT EXISTS "alertId" TEXT;
ALTER TABLE "Task" ADD COLUMN IF NOT EXISTS "retentionUser" TEXT;

-- 4) Umbrales configurables
CREATE TABLE IF NOT EXISTS "RetentionSettings" (
  "agencySlug"            TEXT NOT NULL,
  "secondChanceThreshold" INTEGER NOT NULL DEFAULT 3000,
  "dropPct"               DOUBLE PRECISION NOT NULL DEFAULT 0.5,
  "growthPct"             DOUBLE PRECISION NOT NULL DEFAULT 0.5,
  "minHistoryMonths"      INTEGER NOT NULL DEFAULT 3,
  "minAverage"            INTEGER NOT NULL DEFAULT 1000,
  "liveFollowUpDays"      INTEGER NOT NULL DEFAULT 7,
  "liveRiskDays"          INTEGER NOT NULL DEFAULT 14,
  "livePriorityDays"      INTEGER NOT NULL DEFAULT 30,
  "updatedAt"             TIMESTAMP(3) NOT NULL,
  CONSTRAINT "RetentionSettings_pkey" PRIMARY KEY ("agencySlug")
);

-- 5) Decisiones administrativas (historial)
CREATE TABLE IF NOT EXISTS "CreatorDecision" (
  "id"         TEXT NOT NULL,
  "agencySlug" TEXT NOT NULL DEFAULT 'streamersfederation',
  "username"   TEXT NOT NULL,
  "tiktokId"   TEXT,
  "decision"   TEXT NOT NULL,
  "previous"   TEXT,
  "note"       TEXT,
  "userId"     TEXT,
  "userName"   TEXT NOT NULL DEFAULT '',
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CreatorDecision_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "CreatorDecision_agencySlug_username_createdAt_idx" ON "CreatorDecision"("agencySlug", "username", "createdAt");

-- 6) Alertas con historial
CREATE TABLE IF NOT EXISTS "CreatorAlert" (
  "id"          TEXT NOT NULL,
  "agencySlug"  TEXT NOT NULL DEFAULT 'streamersfederation',
  "username"    TEXT NOT NULL,
  "tiktokId"    TEXT,
  "type"        TEXT NOT NULL,
  "status"      TEXT NOT NULL DEFAULT 'abierta',
  "period"      TEXT NOT NULL,
  "data"        JSONB NOT NULL DEFAULT '{}',
  "openedAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "closedAt"    TIMESTAMP(3),
  "closeReason" TEXT,
  "updatedAt"   TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CreatorAlert_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "CreatorAlert_agencySlug_status_idx" ON "CreatorAlert"("agencySlug", "status");
CREATE INDEX IF NOT EXISTS "CreatorAlert_agencySlug_username_idx" ON "CreatorAlert"("agencySlug", "username");

-- 7) Evolución mensual de indicadores
CREATE TABLE IF NOT EXISTS "RetentionSnapshot" (
  "agencySlug" TEXT NOT NULL,
  "period"     TEXT NOT NULL,
  "counts"     JSONB NOT NULL DEFAULT '{}',
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"  TIMESTAMP(3) NOT NULL,
  CONSTRAINT "RetentionSnapshot_pkey" PRIMARY KEY ("agencySlug", "period")
);

-- Bloquear el acceso directo por la API pública de Supabase (el panel entra como dueño).
ALTER TABLE "RetentionSettings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CreatorDecision" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CreatorAlert" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RetentionSnapshot" ENABLE ROW LEVEL SECURITY;

-- Comprobación: deben salir las 4 tablas nuevas.
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public' AND table_name IN ('RetentionSettings', 'CreatorDecision', 'CreatorAlert', 'RetentionSnapshot');
