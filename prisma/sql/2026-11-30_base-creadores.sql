-- Base de creadores (nueva pestaña). Solo AGREGA 2 tablas; no toca las demás. Se puede correr más de una vez.
CREATE TABLE IF NOT EXISTS "CreatorRecord" (
  "id"               TEXT NOT NULL,
  "agencySlug"       TEXT NOT NULL DEFAULT 'streamersfederation',
  "username"         TEXT NOT NULL,
  "orden"            INTEGER NOT NULL DEFAULT 0,
  "generacion"       TEXT,
  "mes"              TEXT,
  "estado"           TEXT,
  "telefono"         TEXT,
  "talento"          TEXT,
  "seguidoresInicio" TEXT,
  "seguidoresActual" TEXT,
  "reclutador"       TEXT,
  "fechaNacimiento"  TEXT,
  "fechaIngreso"     TEXT,
  "datos"            JSONB NOT NULL DEFAULT '{}',
  "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CreatorRecord_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "CreatorRecord_agencySlug_username_key" ON "CreatorRecord"("agencySlug", "username");
CREATE INDEX IF NOT EXISTS "CreatorRecord_agencySlug_orden_idx" ON "CreatorRecord"("agencySlug", "orden");

CREATE TABLE IF NOT EXISTS "CreatorRecordConfig" (
  "agencySlug" TEXT NOT NULL,
  "columns"    JSONB NOT NULL DEFAULT '[]',
  "updatedAt"  TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CreatorRecordConfig_pkey" PRIMARY KEY ("agencySlug")
);

ALTER TABLE "CreatorRecord" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CreatorRecordConfig" ENABLE ROW LEVEL SECURITY;

SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public' AND table_name IN ('CreatorRecord', 'CreatorRecordConfig');
