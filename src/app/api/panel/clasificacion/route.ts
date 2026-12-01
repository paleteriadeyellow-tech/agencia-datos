import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/api-auth";
import { cleanNick, creatorWhere, diamondWhere, readScope } from "@/lib/creator-scope";
import { prisma } from "@/lib/prisma";
import { BAJA_STREAK, bandFor, lastPeriods, zeroStreak, type BandId } from "@/lib/classification";

export const dynamic = "force-dynamic";

/**
 * Clasificación de creadores por diamantes de cada mes (datos de "Control de diamantes").
 * GET ?months=6  → últimos N meses (incluye el mes en curso, marcado como abierto).
 * Un manager solo ve a sus creadores.
 */
export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req);
  if (auth.error) return auth.error;
  const { agencySlug } = auth;
  const scope = readScope(auth.scope);

  const raw = Number(req.nextUrl.searchParams.get("months") ?? 6);
  const months = Number.isFinite(raw) ? Math.min(Math.max(Math.round(raw), 3), 12) : 6;
  const periods = lastPeriods(months);
  const current = periods[periods.length - 1];

  const [rows, creators] = await Promise.all([
    prisma.diamondControl.findMany({
      where: { period: { in: periods }, ...(await diamondWhere(scope, agencySlug)) },
      select: { period: true, username: true, diamonds: true, creatorId: true },
    }),
    prisma.creator.findMany({
      where: { ...creatorWhere(scope, agencySlug), status: { not: "baja" } },
      select: {
        id: true,
        name: true,
        tiktokUser: true,
        joinDate: true,
        status: true,
        manager: { select: { name: true } },
      },
    }),
  ]);

  const periodsWithData = new Set(rows.map((r) => r.period));
  const closedPeriods = periods.filter((p) => p !== current && periodsWithData.has(p));

  type Entry = {
    key: string;
    creatorId: string | null;
    name: string;
    username: string | null;
    manager: string | null;
    joinDate: string | null;
    status: string | null;
    diamonds: Record<string, number>;
  };
  const entries = new Map<string, Entry>();
  const byNick = new Map<string, string>();

  for (const c of creators) {
    const nick = c.tiktokUser ? cleanNick(c.tiktokUser) : null;
    entries.set(c.id, {
      key: c.id,
      creatorId: c.id,
      name: c.name,
      username: nick,
      manager: c.manager?.name ?? null,
      joinDate: c.joinDate.toISOString(),
      status: c.status,
      diamonds: {},
    });
    if (nick) byNick.set(nick, c.id);
  }

  for (const r of rows) {
    const nick = cleanNick(r.username);
    const key =
      (r.creatorId && entries.has(r.creatorId) ? r.creatorId : null) ?? byNick.get(nick) ?? `u:${nick}`;
    let e = entries.get(key);
    if (!e) {
      // Aparece en Control de diamantes pero no está dado de alta en Creadores (o ya es baja).
      if (r.creatorId) continue;
      e = { key, creatorId: null, name: nick, username: nick, manager: null, joinDate: null, status: null, diamonds: {} };
      entries.set(key, e);
    }
    e.diamonds[r.period] = (e.diamonds[r.period] ?? 0) + r.diamonds;
  }

  const out = [...entries.values()].map((e) => {
    // Desde qué mes está en la agencia: el más antiguo entre su fecha de ingreso y su primer mes con datos.
    // Los meses anteriores son "N/A" (aún no entraba), no "0" (no prendió).
    const firstRow = Object.keys(e.diamonds).sort()[0] ?? null;
    const joinPeriod = e.joinDate ? e.joinDate.slice(0, 7) : null;
    const startPeriod = [joinPeriod, firstRow].filter(Boolean).sort()[0] ?? null;
    const na: string[] = [];
    // Mes con datos cargados y el creador sin fila = 0. Mes sin datos = null (no se sabe).
    const byPeriod: Record<string, number | null> = {};
    const bands: Record<string, BandId | null> = {};
    for (const p of periods) {
      if (startPeriod && p < startPeriod) {
        na.push(p);
        byPeriod[p] = null;
        bands[p] = null;
        continue;
      }
      const v = periodsWithData.has(p) ? (e.diamonds[p] ?? 0) : null;
      byPeriod[p] = v;
      bands[p] = v == null ? null : bandFor(v);
    }
    const zeroCount = zeroStreak({
      closedPeriods: periods.slice(0, -1),
      diamondsByPeriod: Object.fromEntries(
        closedPeriods.filter((p) => !na.includes(p)).map((p) => [p, byPeriod[p] ?? 0])
      ),
      joinDate: startPeriod ? `${startPeriod}-01T00:00:00.000Z` : e.joinDate,
    });
    return {
      key: e.key,
      creatorId: e.creatorId,
      name: e.name,
      username: e.username,
      manager: e.manager,
      joinDate: e.joinDate,
      status: e.status,
      diamonds: byPeriod,
      bands,
      na,
      zeroStreak: zeroCount,
      bajaCandidate: zeroCount >= BAJA_STREAK,
    };
  });

  return NextResponse.json({
    periods: periods.map((p) => ({ period: p, hasData: periodsWithData.has(p), closed: p !== current })),
    lastClosed: closedPeriods[closedPeriods.length - 1] ?? null,
    bajaStreak: BAJA_STREAK,
    entries: out,
  });
}
