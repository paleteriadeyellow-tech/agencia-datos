import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/api-auth";
import { cleanNick, creatorWhere, diamondWhere, readScope } from "@/lib/creator-scope";
import { prisma } from "@/lib/prisma";
import { bandFor, lastPeriods, type BandId } from "@/lib/classification";
import {
  DEFAULT_RETENTION_SETTINGS,
  evaluateRetention,
  type DecisionId,
  type MonthValue,
  type RetentionSettings,
} from "@/lib/retention";

export const dynamic = "force-dynamic";

/** Meses de historial que se revisan para tendencias y "segunda oportunidad". */
const HISTORY_MONTHS = 24;

function yearPeriods(year: number) {
  return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`);
}

/** Lee la configuración; si la tabla aún no existe o no hay fila, usa los valores por defecto. */
async function loadSettings(agencySlug: string): Promise<RetentionSettings> {
  try {
    const row = await prisma.retentionSettings.findUnique({ where: { agencySlug } });
    if (!row) return DEFAULT_RETENTION_SETTINGS;
    const { agencySlug: _a, updatedAt: _u, ...rest } = row;
    void _a;
    void _u;
    return { ...DEFAULT_RETENTION_SETTINGS, ...rest };
  } catch {
    return DEFAULT_RETENTION_SETTINGS;
  }
}

/** Decisión administrativa vigente por usuario (la más reciente). Si la tabla aún no existe, ninguna. */
async function loadDecisions(agencySlug: string) {
  try {
    const rows = await prisma.creatorDecision.findMany({
      where: { agencySlug },
      orderBy: { createdAt: "desc" },
      select: { username: true, decision: true, createdAt: true, userName: true, note: true },
    });
    const map = new Map<string, (typeof rows)[number]>();
    for (const r of rows) if (!map.has(r.username)) map.set(r.username, r);
    return map;
  } catch {
    return new Map<string, { username: string; decision: string; createdAt: Date; userName: string; note: string | null }>();
  }
}

/**
 * Clasificación de creadores por diamantes de cada mes (datos de "Control de diamantes")
 * + estado de retención de cada creador (lib/retention.ts).
 * GET ?year=2026 → enero a diciembre de ese año (por defecto, el año en curso).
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
  const historyPeriods = lastPeriods(HISTORY_MONTHS + 1, now); // incluye el mes en curso
  const wanted = [...new Set([...periods, ...historyPeriods])];

  const scopeWhere = await diamondWhere(scope, agencySlug);
  const [rows, creators, firstByUser, allPeriods, settings, decisions] = await Promise.all([
    prisma.diamondControl.findMany({
      where: { period: { in: wanted }, ...scopeWhere },
      select: { period: true, username: true, diamonds: true, hours: true, days: true, creatorId: true },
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
    loadSettings(agencySlug),
    loadDecisions(agencySlug),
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
    days: Record<string, number>;
    hours: Record<string, number>;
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
      days: {},
      hours: {},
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
      e = {
        key,
        creatorId: null,
        name: nick,
        username: nick,
        manager: null,
        joinDate: null,
        status: null,
        diamonds: {},
        days: {},
        hours: {},
      };
      entries.set(key, e);
    }
    e.diamonds[r.period] = (e.diamonds[r.period] ?? 0) + r.diamonds;
    e.days[r.period] = (e.days[r.period] ?? 0) + r.days;
    e.hours[r.period] = (e.hours[r.period] ?? 0) + r.hours;
  }

  const out = [...entries.values()]
    .map((e) => {
      // Desde qué mes está en la agencia: el más antiguo entre su fecha de ingreso y su primer mes con datos.
      // Los meses anteriores son "N/A" (aún no entraba), no "0" (no prendió).
      const firstRow = (e.username && firstPeriod.get(e.username)) || Object.keys(e.diamonds).sort()[0] || null;
      const joinPeriod = e.joinDate ? e.joinDate.slice(0, 7) : null;
      const startPeriod = [joinPeriod, firstRow].filter(Boolean).sort()[0] ?? null;

      const monthValue = (p: string): MonthValue => {
        if (startPeriod && p < startPeriod) return { kind: "na" };
        if (!periodsWithData.has(p)) return { kind: "nodata" };
        return { kind: "value", diamonds: e.diamonds[p] ?? 0, days: e.days[p] ?? 0, hours: e.hours[p] ?? 0 };
      };

      const na: string[] = [];
      const byPeriod: Record<string, number | null> = {};
      const bands: Record<string, BandId | null> = {};
      for (const p of periods) {
        const v = monthValue(p);
        if (v.kind === "na") {
          na.push(p);
          byPeriod[p] = null;
          bands[p] = null;
        } else if (v.kind === "nodata") {
          byPeriod[p] = null;
          bands[p] = null;
        } else {
          byPeriod[p] = v.diamonds;
          bands[p] = bandFor(v.diamonds);
        }
      }

      // Estado de retención con los últimos 24 meses.
      const months: Record<string, MonthValue> = {};
      for (const p of historyPeriods) months[p] = monthValue(p);
      const latestDecision = e.username ? decisions.get(e.username) : undefined;
      const decisionRow = latestDecision?.decision === "sin_decision" ? undefined : latestDecision;
      const retention = evaluateRetention({
        months,
        current,
        now,
        settings,
        decision: (decisionRow?.decision as DecisionId | undefined) ?? null,
      });

      // Historial compacto para la ficha (meses completos y el en curso).
      const history = historyPeriods.map((p) => {
        const v = months[p];
        return v.kind === "value"
          ? { p, d: v.diamonds, days: v.days ?? 0, hours: Math.round((v.hours ?? 0) * 10) / 10 }
          : { p, d: null, kind: v.kind };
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
        zeroStreak: retention.zeroStreak,
        bajaCandidate: retention.status === "candidato_baja",
        retention,
        decisionInfo: decisionRow
          ? { at: decisionRow.createdAt.toISOString(), by: decisionRow.userName, note: decisionRow.note }
          : null,
        history,
      };
    })
    // En un año pasado no se listan quienes entraron después de ese año.
    .filter((e) => e.na.length < periods.length || e.bajaCandidate || e.retention.status === "segunda_oportunidad");

  const yearsWithData = [...new Set(allPeriods.map((r) => Number(r.period.slice(0, 4))))];
  const years = [...new Set([...yearsWithData, thisYear, thisYear + 1, thisYear - 1])]
    .filter((y) => y >= 2020)
    .sort((a, b) => b - a);
  const closedWithData = periods.filter((p) => p < current && periodsWithData.has(p));

  return NextResponse.json({
    year,
    years,
    current,
    settings,
    periods: periods.map((p) => ({
      period: p,
      hasData: periodsWithData.has(p),
      closed: p < current,
      future: p > current,
      loaded: loadedCount.get(p) ?? 0,
    })),
    lastClosed: closedWithData[closedWithData.length - 1] ?? null,
    bajaStreak: 3,
    entries: out,
  });
}
