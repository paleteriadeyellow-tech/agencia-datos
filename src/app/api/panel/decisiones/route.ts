import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/api-auth";
import { cleanNick, userIdFromToken } from "@/lib/creator-scope";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** Decisiones válidas. "sin_decision" sirve para quitar una decisión (queda en el historial). */
const DECISION_IDS = ["ya_borrado", "ya_no_estaba", "no_borrar", "segunda_oportunidad", "sin_decision"] as const;

/** GET ?username=… → historial de decisiones de ese creador (la más reciente primero). Solo admin. */
export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req);
  if (auth.error) return auth.error;
  if (!auth.isAdmin) return NextResponse.json({ error: "Solo el admin" }, { status: 403 });
  const username = cleanNick(req.nextUrl.searchParams.get("username") ?? "");
  if (!username) return NextResponse.json({ error: "Falta el usuario" }, { status: 400 });

  const rows = await prisma.creatorDecision.findMany({
    where: { agencySlug: auth.agencySlug, username },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return NextResponse.json({
    history: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
  });
}

const postSchema = z.object({
  username: z.string().trim().min(1).max(120),
  decision: z.enum(DECISION_IDS),
  note: z.string().trim().max(500).nullable().optional(),
});

/**
 * POST → registra una decisión administrativa. Nunca borra ni modifica al creador:
 * "Ya borrado" solo deja constancia (la baja real se hace en Backstage).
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
  const parsed = postSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });

  const username = cleanNick(parsed.data.username);
  const last = await prisma.creatorDecision.findFirst({
    where: { agencySlug, username },
    orderBy: { createdAt: "desc" },
    select: { decision: true },
  });
  if (last?.decision === parsed.data.decision && !parsed.data.note) {
    return NextResponse.json({ ok: true, unchanged: true });
  }

  const tiktok = await prisma.diamondControl.findFirst({
    where: { agencySlug, username, tiktokId: { not: null } },
    select: { tiktokId: true },
  });

  const row = await prisma.creatorDecision.create({
    data: {
      agencySlug,
      username,
      tiktokId: tiktok?.tiktokId ?? null,
      decision: parsed.data.decision,
      previous: last?.decision ?? null,
      note: parsed.data.note || null,
      userId: userIdFromToken(auth.token) ?? null,
      userName: String(auth.token.name ?? "Admin"),
    },
  });
  return NextResponse.json({ ok: true, id: row.id });
}
