import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { requireApiAuth } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { BASE_FIELDS, cleanUsername, fieldForHeader, type BaseFieldKey } from "@/lib/creator-base";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** GET → columnas extra en orden + todas las filas, de la más antigua a la más nueva. Solo admin (trae teléfonos). */
export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req);
  if (auth.error) return auth.error;
  if (!auth.isAdmin) return NextResponse.json({ error: "Solo el admin" }, { status: 403 });
  const { agencySlug } = auth;

  const [config, rows, creators] = await Promise.all([
    prisma.creatorRecordConfig.findUnique({ where: { agencySlug } }),
    prisma.creatorRecord.findMany({ where: { agencySlug }, orderBy: [{ orden: "asc" }, { createdAt: "asc" }] }),
    prisma.creator.findMany({ where: { agencySlug }, select: { id: true, tiktokUser: true } }),
  ]);
  const creatorByNick = new Map(
    creators.filter((c) => c.tiktokUser).map((c) => [cleanUsername(c.tiktokUser!), c.id])
  );

  return NextResponse.json({
    fields: BASE_FIELDS,
    columns: (config?.columns as string[] | undefined) ?? [],
    rows: rows.map((r) => ({
      ...r,
      creatorId: creatorByNick.get(r.username) ?? null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    })),
  });
}

const importSchema = z.object({
  headers: z.array(z.string()).max(200),
  rows: z
    .array(
      z.object({
        generacion: z.string().max(120).nullable().optional(),
        values: z.record(z.string(), z.union([z.string(), z.number(), z.null()])),
      })
    )
    .max(5000),
});

/**
 * POST → integra un archivo (la hoja DATOS DE CREADORES u otro export) sin duplicar:
 *  - cada usuario es una fila; si ya existe, solo se rellenan o actualizan los valores que vienen con dato;
 *  - los usuarios nuevos se agregan al final (orden cronológico);
 *  - las columnas que no son fijas se guardan como columnas extra, conservando su nombre y orden.
 */
export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req);
  if (auth.error) return auth.error;
  if (!auth.isAdmin) return NextResponse.json({ error: "Solo el admin" }, { status: 403 });
  const { agencySlug } = auth;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const parsed = importSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Archivo con formato inválido" }, { status: 400 });
  const { headers, rows } = parsed.data;

  const fieldOf = new Map(headers.map((h) => [h, fieldForHeader(h)]));
  if (![...fieldOf.values()].includes("username")) {
    return NextResponse.json({ error: "No encontré la columna de usuario de TikTok" }, { status: 400 });
  }
  const extraHeaders = headers.filter((h) => h.trim() && !fieldOf.get(h));

  const [config, existing, maxOrden] = await Promise.all([
    prisma.creatorRecordConfig.findUnique({ where: { agencySlug } }),
    prisma.creatorRecord.findMany({ where: { agencySlug }, select: { id: true, username: true, datos: true } }),
    prisma.creatorRecord.aggregate({ where: { agencySlug }, _max: { orden: true } }),
  ]);
  const byUser = new Map(existing.map((e) => [e.username, e]));
  let nextOrden = (maxOrden._max.orden ?? 0) + 1;

  const columns = [...((config?.columns as string[] | undefined) ?? [])];
  for (const h of extraHeaders) if (!columns.includes(h)) columns.push(h);

  let created = 0;
  let updated = 0;
  let skipped = 0;
  const seen = new Set<string>();
  const ops: Prisma.PrismaPromise<unknown>[] = [];

  for (const row of rows) {
    const fixed: Partial<Record<BaseFieldKey, string>> = {};
    const extra: Record<string, string> = {};
    for (const [h, raw] of Object.entries(row.values)) {
      const v = raw == null ? "" : String(raw).trim();
      if (!v) continue;
      const f = fieldOf.get(h) ?? fieldForHeader(h);
      if (f) fixed[f] = v.slice(0, 300);
      else if (h.trim()) extra[h] = v.slice(0, 500);
    }
    const username = fixed.username ? cleanUsername(fixed.username) : "";
    if (!username || seen.has(username)) {
      skipped += 1;
      continue;
    }
    seen.add(username);
    const { username: _u, ...rest } = fixed;
    void _u;
    const data = {
      ...rest,
      ...(row.generacion ? { generacion: row.generacion.slice(0, 120) } : {}),
    };

    const prev = byUser.get(username);
    if (prev) {
      const datos = { ...((prev.datos as Record<string, string>) ?? {}), ...extra };
      ops.push(
        prisma.creatorRecord.update({
          where: { id: prev.id },
          data: { ...data, datos: datos as Prisma.InputJsonValue },
        })
      );
      updated += 1;
    } else {
      ops.push(
        prisma.creatorRecord.create({
          data: { agencySlug, username, orden: nextOrden++, ...data, datos: extra as Prisma.InputJsonValue },
        })
      );
      created += 1;
    }
  }

  // En bloques para no saturar la base ni pasar el tiempo límite.
  for (let i = 0; i < ops.length; i += 100) {
    await prisma.$transaction(ops.slice(i, i + 100));
  }

  await prisma.creatorRecordConfig.upsert({
    where: { agencySlug },
    create: { agencySlug, columns: columns as Prisma.InputJsonValue },
    update: { columns: columns as Prisma.InputJsonValue },
  });

  return NextResponse.json({ ok: true, created, updated, skipped, columns: columns.length });
}
