-- Crea las 2 tablas nuevas del panel (Bitácora y Academia). Solo AGREGA tablas: no borra ni cambia datos.
-- Se puede correr más de una vez sin problema. Supabase → SQL Editor → pegar todo → Run.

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

-- Academia El Árbol: avance de managers en lecciones y exámenes.
-- NO aplicar sin respaldo de la base de datos y aprobación de Majo.
CREATE TABLE IF NOT EXISTS "LessonProgress" (
  "id"         TEXT NOT NULL,
  "agencySlug" TEXT NOT NULL DEFAULT 'streamersfederation',
  "userId"     TEXT NOT NULL,
  "lessonId"   TEXT NOT NULL,
  "bestScore"  INTEGER NOT NULL DEFAULT 0,
  "attempts"   INTEGER NOT NULL DEFAULT 0,
  "passedAt"   TIMESTAMP(3),
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"  TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LessonProgress_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "LessonProgress_userId_lessonId_key" ON "LessonProgress"("userId", "lessonId");
CREATE INDEX IF NOT EXISTS "LessonProgress_agencySlug_idx" ON "LessonProgress"("agencySlug");
DO $$ BEGIN
  ALTER TABLE "LessonProgress" ADD CONSTRAINT "LessonProgress_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Bloquea el acceso directo por la API pública de Supabase (el panel entra como dueño y no se ve afectado).
ALTER TABLE "ServiceLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LessonProgress" ENABLE ROW LEVEL SECURITY;

-- Comprobación: debe mostrar las 2 tablas.
SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('ServiceLog', 'LessonProgress');
