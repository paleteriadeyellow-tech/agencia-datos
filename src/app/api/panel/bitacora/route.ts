import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { requireApiAuth } from "@/lib/api-auth";
import {
  cleanNick,
  creatorWhere,
  filterCreatorIdsForScope,
  readScope,
  userIdFromToken,
} from "@/lib/creator-scope";
import { prisma } from "@/lib/prisma";
import {
  BASIC_TRAINING,
  CHANNEL_IDS,
  SERVICE_TYPE_IDS,
  computeCoverage,
} from "@/lib/service-log";

export const dynamic = "force-dynamic";

const DAY = 24 * 60 * 60 * 1000;

function parseDate(raw: string | null) {
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * GET /api/panel/bitacora
 *  - ?summary=1                → semáforo de atención por creador (los que ve el usuario)
 *  - ?creatorId=…&from=…&to=…  → registros (por defecto, últimos 30 días; máx. 500)
 *  - ?type=…                   → filtra por tipo
 */
export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req);
  if (auth.error) return auth.error;
  const { agencySlug } = auth;
  // Leer: quien tiene permiso de "ver todos" ve a todos los creadores
  const scope = readScope(auth.scope);
  const sp = req.nextUrl.searchParams;
  const now = new Date();

  if (sp.get("summary") === "1") {
    const creators = await prisma.creator.findMany({
      where: { ...creatorWhere(scope, agencySlug), status: { not: "baja" } },
      select: {
        id: true,
        name: true,
        tiktokUser: true,
        joinDate: true,
        manager: { select: { name: true } },
        serviceLogs: {
          where: {
            OR: [
              { occurredAt: { gte: new Date(now.getTime() - 30 * DAY) } },
              { type: { in: BASIC_TRAINING } },
            ],
          },
          select: { type: true, occurredAt: true },
        },
      },
      orderBy: { name: "asc" },
    });

    const rows = creators.map((c) => {
      const cov = computeCoverage({ joinDate: c.joinDate, logs: c.serviceLogs, now });
      return {
        id: c.id,
        name: c.name,
        tiktokUser: c.tiktokUser,
        manager: c.manager?.name ?? null,
        ...cov,
      };
    });
    const counts = { verde: 0, amarillo: 0, rojo: 0 };
    for (const r of rows) counts[r.light] += 1;
    return NextResponse.json({ counts, rows });
  }

  const creatorId = sp.get("creatorId");
  const type = sp.get("type");
  const from = parseDate(sp.get("from")) ?? new Date(now.getTime() - 30 * DAY);
  const to = parseDate(sp.get("to")) ?? now;

  const where: Prisma.ServiceLogWhereInput = {
    occurredAt: { gte: from, lte: new Date(to.getTime() + DAY) },
    agencySlug,
    creator: creatorWhere(scope, agencySlug),
  };
  if (creatorId) where.creatorId = creatorId;
  if (type) where.type = type;

  const logs = await prisma.serviceLog.findMany({
    where,
    include: { creator: { select: { id: true, name: true, tiktokUser: true } } },
    orderBy: { occurredAt: "desc" },
    take: 500,
  });

  const authorIds = [...new Set(logs.map((l) => l.createdById).filter(Boolean))] as string[];
  const authors = authorIds.length
    ? await prisma.user.findMany({ where: { id: { in: authorIds }, agencySlug }, select: { id: true, name: true } })
    : [];
  const authorName = new Map(authors.map((a) => [a.id, a.name]));

  return NextResponse.json({
    from: from.toISOString(),
    to: to.toISOString(),
    logs: logs.map((l) => ({
      id: l.id,
      creator: l.creator,
      type: l.type,
      channel: l.channel,
      note: l.note,
      evidenceUrl: l.evidenceUrl,
      occurredAt: l.occurredAt.toISOString(),
      createdAt: l.createdAt.toISOString(),
      source: l.source,
      batchId: l.batchId,
      createdBy: l.createdById ? authorName.get(l.createdById) ?? null : null,
      createdById: l.createdById,
    })),
  });
}

const postSchema = z
  .object({
    creatorIds: z.array(z.string().min(1)).max(500).optional(),
    /** Para registros automáticos desde pantallas que solo conocen el usuario de TikTok o el nombre. */
    nick: z.string().trim().min(1).max(120).optional(),
    type: z.enum(SERVICE_TYPE_IDS),
    channel: z.enum(CHANNEL_IDS).default("whatsapp"),
    note: z.string().trim().max(1000).nullable().optional(),
    evidenceUrl: z
      .string()
      .trim()
      .max(1000)
      .refine((v) => v === "" || /^https?:\/\//i.test(v), "El enlace debe empezar con http")
      .nullable()
      .optional(),
    occurredAt: z.string().nullable().optional(),
    source: z.enum(["manual", "kpi", "whatsapp"]).default("manual"),
  })
  .refine((v) => (v.creatorIds && v.creatorIds.length > 0) || v.nick, {
    message: "Elige al menos un creador",
  });

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req);
  if (auth.error) return auth.error;
  const { agencySlug, scope } = auth;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const parsed = postSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Datos inválidos" },
      { status: 400 }
    );
  }
  const data = parsed.data;

  let creatorIds = [...new Set(data.creatorIds ?? [])];

  if (!creatorIds.length && data.nick) {
    const key = cleanNick(data.nick);
    const candidates = await prisma.creator.findMany({
      where: creatorWhere(scope, agencySlug),
      select: { id: true, name: true, tiktokUser: true },
    });
    const match = candidates.find(
      (c) => cleanNick(c.tiktokUser ?? "") === key || c.name.toLowerCase().trim() === key
    );
    if (!match) {
      // Sin creador vinculado no hay dónde registrar; no es un error para quien envía el KPI.
      return NextResponse.json({ ok: true, created: 0, skipped: "sin-creador" });
    }
    creatorIds = [match.id];
  }

  // Escribir: solo en creadores propios (o todos si es admin)
  const allowed = await filterCreatorIdsForScope(scope, creatorIds, agencySlug);
  if (allowed.length !== creatorIds.length) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const existing = await prisma.creator.findMany({
    where: { id: { in: creatorIds }, agencySlug },
    select: { id: true, agencySlug: true },
  });
  if (existing.length !== creatorIds.length) {
    return NextResponse.json({ error: "Algún creador no existe" }, { status: 404 });
  }

  let occurredAt = new Date();
  if (data.occurredAt) {
    const d = new Date(data.occurredAt);
    if (Number.isNaN(d.getTime())) {
      return NextResponse.json({ error: "Fecha inválida" }, { status: 400 });
    }
    if (d.getTime() > Date.now() + 5 * 60 * 1000) {
      return NextResponse.json({ error: "La fecha no puede ser futura" }, { status: 400 });
    }
    occurredAt = d;
  }

  const createdById = userIdFromToken(auth.token) ?? null;
  const batchId = existing.length > 1 ? randomUUID() : null;

  await prisma.serviceLog.createMany({
    data: existing.map((c) => ({
      agencySlug: c.agencySlug,
      creatorId: c.id,
      type: data.type,
      channel: data.channel,
      note: data.note?.trim() || null,
      evidenceUrl: data.evidenceUrl?.trim() || null,
      occurredAt,
      source: data.source,
      batchId,
      createdById,
    })),
  });

  return NextResponse.json({ ok: true, created: existing.length });
}

/** DELETE ?id=… — el admin, o quien lo registró dentro de las primeras 24 h (para corregir errores). */
export async function DELETE(req: NextRequest) {
  const auth = await requireApiAuth(req);
  if (auth.error) return auth.error;
  const { agencySlug, scope } = auth;
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Falta id" }, { status: 400 });

  const log = await prisma.serviceLog.findFirst({
    where: { id, agencySlug },
    select: { createdById: true, createdAt: true },
  });
  if (!log) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

  if (!scope.admin) {
    const mine = log.createdById && log.createdById === scope.userId;
    const fresh = Date.now() - log.createdAt.getTime() <= DAY;
    if (!mine || !fresh) {
      return NextResponse.json(
        { error: "Solo puedes borrar tus registros de las últimas 24 horas" },
        { status: 403 }
      );
    }
  }

  await prisma.serviceLog.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
