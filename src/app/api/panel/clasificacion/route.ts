import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/api-auth";
import { cleanNick, creatorWhere, diamondWhere, readScope } from "@/lib/creator-scope";
import { prisma } from "@/lib/prisma";
import { BAJA_STREAK, bandFor, lastPeriods, zeroStreak, type BandId } from "@/lib/classification";

export const dynamic = "force-dynamic";

function yearPeriods(year: number) {
  return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`);
}

/**
 * Clasificación de creadores por diamantes de cada mes (datos de "Control de diamantes").
 * GET ?year=2026 → enero a diciembre de ese año (por defecto, el año en curso).
 * Los candidatos a baja siempre se calculan con los últimos 3 meses cerrados, sin importar el año elegido.
 * Un manager solo ve a sus creadores.
 */
export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req);
  if (auth.error) return auth.error;
  const { agencySlug } = auth;
  const scope = readScope(auth.scope);

  const now = new Date();
  const thisYear = now.getFullYear();
  const rawYear = Number(req.nextUrl.searchParams.get("year") ?? thisYear);
  const year = Number.isFinite(rawYear) && rawYear >= 2020 && rawYear <= thisYear + 1 ? Math.round(rawYear) : thisYear;

  const periods = yearPeriods(year);
  const current = lastPeriods(1, now)[0];
  // Para la racha de inactividad: los 3 meses cerrados antes del mes en curso.
  const streakPeriods = lastPeriods(BAJA_STREAK + 1, now).slice(0, -1);
  const wanted = [...new Set([...periods, ...streakPeriods])];

  const scopeWhere = await diamondWhere(scope, agencySlug);
  const [rows, creators, firstByUser, allPeriods] = await Promise.all([
    prisma.diamondControl.findMany({
      where: { period: { in: wanted }, ...scopeWhere },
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
    // Primer mes con datos de cada usuario, en todo el historial (para saber desde cuándo está).
    prisma.diamondControl.groupBy({
      by: ["username"],
      where: scopeWhere,
      _min: { period: true },
    }),
    // Meses cargados de toda la agencia (para el selector de año y el apartado de carga).
    prisma.diamondControl.groupBy({
      by: ["period"],
      where: { agencySlug },
      _count: { _all: true },
    }),
  ]);

  const firstPeriod = new Map(firstByUser.map((r) => [cleanNick(r.username), r._min.period ?? null]));
  const periodsWithData = new Set(rows.map((r) => r.period));
  const loadedCount = new Map(allPeriods.map((r) => [r.period, r._count._all]));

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

  const out = [...entries.values()]
    .map((e) => {
      // Desde qué mes está en la agencia: el más antiguo entre su fecha de ingreso y su primer mes con datos.
      // Los meses anteriores son "N/A" (aún no entraba), no "0" (no prendió).
      const firstRow = (e.username && firstPeriod.get(e.username)) || Object.keys(e.diamonds).sort()[0] || null;
      const joinPeriod = e.joinDate ? e.joinDate.slice(0, 7) : null;
      const startPeriod = [joinPeriod, firstRow].filter(Boolean).sort()[0] ?? null;

      const valueFor = (p: string): number | null | "na" => {
        if (startPeriod && p < startPeriod) return "na";
        return periodsWithData.has(p) ? (e.diamonds[p] ?? 0) : null;
      };

      const na: string[] = [];
      const byPeriod: Record<string, number | null> = {};
      const bands: Record<string, BandId | null> = {};
      for (const p of periods) {
        const v = valueFor(p);
        if (v === "na") {
          na.push(p);
          byPeriod[p] = null;
          bands[p] = null;
        } else {
          byPeriod[p] = v;
          bands[p] = v == null ? null : bandFor(v);
        }
      }

      const streakValues: Record<string, number> = {};
      for (const p of streakPeriods) {
        const v = valueFor(p);
        if (typeof v === "number") streakValues[p] = v;
      }
      const zeroCount = zeroStreak({
        closedPeriods: streakPeriods,
        diamondsByPeriod: streakValues,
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
        startPeriod,
        diamonds: byPeriod,
        bands,
        na,
        zeroStreak: zeroCount,
        bajaCandidate: zeroCount >= BAJA_STREAK,
      };
    })
    // En un año pasado no se listan quienes entraron después de ese año.
    .filter((e) => e.na.length < periods.length || e.bajaCandidate);

  const yearsWithData = [...new Set(allPeriods.map((r) => Number(r.period.slice(0, 4))))];
  const years = [...new Set([...yearsWithData, thisYear, thisYear + 1, thisYear - 1])]
    .filter((y) => y >= 2020)
    .sort((a, b) => b - a);
  const closedWithData = periods.filter((p) => p < current && periodsWithData.has(p));

  return NextResponse.json({
    year,
    years,
    current,
    periods: periods.map((p) => ({
      period: p,
      hasData: periodsWithData.has(p),
      closed: p < current,
      future: p > current,
      loaded: loadedCount.get(p) ?? 0,
    })),
    lastClosed: closedWithData[closedWithData.length - 1] ?? null,
    bajaStreak: BAJA_STREAK,
    entries: out,
  });
}
