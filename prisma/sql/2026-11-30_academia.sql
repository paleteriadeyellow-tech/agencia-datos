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
