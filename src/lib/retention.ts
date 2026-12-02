/**
 * Clasificación inteligente de creadores: estado de retención de cada creador a partir de su historial mensual.
 * Lógica pura (sin base de datos) para poder probarla con casos fijos. Diseño:
 * oficina-ia/operacion/el-arbol/reconstruccion/04-diseno-clasificacion-inteligente.md
 *
 * Reglas clave:
 *  - Solo cuentan los meses COMPLETOS (anteriores al mes en curso).
 *  - Ventana de evaluación = los últimos 3 meses completos.
 *  - Solo un 0 real cuenta como cero. N/A (aún no estaba) y "sin datos" (mes no cargado) cortan la racha.
 *  - Nunca se recomienda una baja automática: el sistema solo recomienda; la decisión es humana.
 */

export type MonthValue =
  | { kind: "value"; diamonds: number; days?: number | null; hours?: number | null }
  | { kind: "na" } // aún no pertenecía a la agencia
  | { kind: "nodata" }; // el mes no se ha cargado

export type RetentionSettings = {
  /** "Segunda oportunidad": algún mes anterior a la ventana con MÁS de este número de diamantes. */
  secondChanceThreshold: number;
  /** Caída para "Rendimiento en descenso" (0.5 = el último mes vale la mitad o menos del promedio anterior). */
  dropPct: number;
  /** Subida para "Crecimiento destacado" (0.5 = +50 % sobre el promedio anterior). */
  growthPct: number;
  /** Meses completos con dato que se necesitan antes del último mes para comparar tendencias. */
  minHistoryMonths: number;
  /** Promedio mínimo para alertar caídas o crecimientos (evita alertas por números muy chicos). */
  minAverage: number;
  /** Días sin LIVE (solo si hay fecha del último LIVE). */
  liveFollowUpDays: number;
  liveRiskDays: number;
  livePriorityDays: number;
};

export const DEFAULT_RETENTION_SETTINGS: RetentionSettings = {
  secondChanceThreshold: 3000,
  dropPct: 0.5,
  growthPct: 0.5,
  minHistoryMonths: 3,
  minAverage: 1000,
  liveFollowUpDays: 7,
  liveRiskDays: 14,
  livePriorityDays: 30,
};

export type DecisionId = "ya_borrado" | "ya_no_estaba" | "no_borrar" | "segunda_oportunidad";

export const DECISIONS: { id: DecisionId; label: string }[] = [
  { id: "ya_borrado", label: "Ya borrado" },
  { id: "ya_no_estaba", label: "Ya no estaba en la agencia" },
  { id: "no_borrar", label: "No borrar" },
  { id: "segunda_oportunidad", label: "Segunda oportunidad (decidido)" },
];

export type RetentionStatus =
  | "segunda_oportunidad"
  | "candidato_baja"
  | "riesgo_inactividad"
  | "riesgo_rendimiento"
  | "atencion_preventiva"
  | "descenso"
  | "recuperado"
  | "crecimiento"
  | "activo"
  | "sin_historial";

export const STATUS_INFO: Record<RetentionStatus, { label: string; tone: string; priority: number }> = {
  candidato_baja: { label: "Candidato a baja", tone: "bg-red-500/20 text-red-300", priority: 1 },
  segunda_oportunidad: { label: "Segunda oportunidad", tone: "bg-violet-500/20 text-violet-300", priority: 2 },
  riesgo_inactividad: { label: "Riesgo de inactividad", tone: "bg-orange-500/20 text-orange-300", priority: 3 },
  riesgo_rendimiento: { label: "Transmite sin generar", tone: "bg-amber-500/20 text-amber-300", priority: 4 },
  atencion_preventiva: { label: "Atención preventiva", tone: "bg-yellow-400/15 text-yellow-300", priority: 5 },
  descenso: { label: "Rendimiento en descenso", tone: "bg-orange-400/15 text-orange-300", priority: 6 },
  recuperado: { label: "Rendimiento recuperado", tone: "bg-cyan-400/15 text-cyan-300", priority: 7 },
  crecimiento: { label: "Crecimiento destacado", tone: "bg-emerald-500/15 text-emerald-300", priority: 8 },
  activo: { label: "Activo", tone: "bg-emerald-500/10 text-emerald-400", priority: 9 },
  sin_historial: { label: "Sin historial suficiente", tone: "bg-bg-hover text-text-muted", priority: 10 },
};

export type LiveStatus = "sin_dato" | "activo" | "seguimiento" | "riesgo" | "prioritario";

export type RetentionInput = {
  /** Historial por mes "YYYY-MM" (puede faltar un mes: se trata como "sin datos"). */
  months: Record<string, MonthValue>;
  /** Mes en curso "YYYY-MM" (no cuenta como completo). */
  current: string;
  /** Fecha del último LIVE, solo si existe ese dato. */
  lastLiveAt?: Date | string | null;
  now?: Date;
  /** Decisión administrativa vigente, si existe. Nunca se cambia aquí. */
  decision?: DecisionId | null;
  settings?: Partial<RetentionSettings>;
};

export type RetentionResult = {
  status: RetentionStatus;
  label: string;
  /** Decisión manual (si hay): se muestra encima del estado automático, que se conserva. */
  decision: DecisionId | null;
  window: string[];
  zeroStreak: number;
  /** El creador hizo LIVE (días u horas > 0) en algún mes de su racha en 0. */
  transmitsWithoutDiamonds: boolean;
  secondChance: { month: string; diamonds: number } | null;
  maxHistoric: { month: string; diamonds: number } | null;
  lastActiveMonth: string | null;
  lastMonth: { month: string; diamonds: number } | null;
  avgPrev3: number | null;
  avgHistoric: number | null;
  changePct: number | null;
  consecutiveDeclines: number;
  live: { status: LiveStatus; daysSince: number | null };
  recommendation: string;
};

function prevMonth(p: string) {
  const [y, m] = p.split("-").map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Los `n` meses completos anteriores a `current`, del más viejo al más nuevo. */
export function completeMonthsBefore(current: string, n: number) {
  const out: string[] = [];
  let p = current;
  for (let i = 0; i < n; i++) {
    p = prevMonth(p);
    out.unshift(p);
  }
  return out;
}

const DAY = 24 * 60 * 60 * 1000;

export function evaluateRetention(input: RetentionInput): RetentionResult {
  const s = { ...DEFAULT_RETENTION_SETTINGS, ...(input.settings ?? {}) };
  const get = (p: string): MonthValue => input.months[p] ?? { kind: "nodata" };
  const complete = Object.keys(input.months)
    .filter((p) => p < input.current)
    .sort();
  const window = completeMonthsBefore(input.current, 3);
  const lastComplete = window[2];

  // Racha de ceros reales, desde el último mes completo hacia atrás.
  let zeroStreak = 0;
  let transmitsWithoutDiamonds = false;
  for (let p = lastComplete, guard = 0; guard < 240; p = prevMonth(p), guard++) {
    const v = get(p);
    if (v.kind !== "value" || v.diamonds > 0) break;
    zeroStreak++;
    if ((v.days ?? 0) > 0 || (v.hours ?? 0) > 0) transmitsWithoutDiamonds = true;
  }

  const values = complete
    .map((p) => ({ p, v: get(p) }))
    .filter((x): x is { p: string; v: Extract<MonthValue, { kind: "value" }> } => x.v.kind === "value");

  let maxHistoric: RetentionResult["maxHistoric"] = null;
  for (const { p, v } of values) if (!maxHistoric || v.diamonds > maxHistoric.diamonds) maxHistoric = { month: p, diamonds: v.diamonds };
  const lastActive = [...values].reverse().find((x) => x.v.diamonds > 0);

  // Segunda oportunidad: algún mes ANTES de la ventana con más del umbral.
  const before = values.filter((x) => x.p < window[0] && x.v.diamonds > s.secondChanceThreshold);
  const secondChance = before.length
    ? before.reduce((a, b) => (b.v.diamonds > a.v.diamonds ? b : a))
    : null;

  // Tendencia: último mes completo contra el promedio de los 3 meses completos anteriores con dato.
  const lastV = get(lastComplete);
  const lastMonth = lastV.kind === "value" ? { month: lastComplete, diamonds: lastV.diamonds } : null;
  const prev = values.filter((x) => x.p < lastComplete).slice(-s.minHistoryMonths);
  const avgPrev3 = prev.length >= s.minHistoryMonths ? prev.reduce((a, b) => a + b.v.diamonds, 0) / prev.length : null;
  const avgHistoric = values.length ? values.reduce((a, b) => a + b.v.diamonds, 0) / values.length : null;
  const changePct = lastMonth && avgPrev3 && avgPrev3 > 0 ? (lastMonth.diamonds - avgPrev3) / avgPrev3 : null;

  let consecutiveDeclines = 0;
  for (let i = values.length - 1; i > 0; i--) {
    if (values[i].v.diamonds < values[i - 1].v.diamonds && prevMonth(values[i].p) === values[i - 1].p) consecutiveDeclines++;
    else break;
  }

  // Recuperado: el último mes generó y los 2 meses anteriores eran 0 real.
  const p1 = get(prevMonth(lastComplete));
  const p2 = get(prevMonth(prevMonth(lastComplete)));
  const recovered =
    lastMonth != null && lastMonth.diamonds > 0 && p1.kind === "value" && p1.diamonds === 0 && p2.kind === "value" && p2.diamonds === 0;

  // LIVE: solo con fecha real del último LIVE.
  let live: RetentionResult["live"] = { status: "sin_dato", daysSince: null };
  if (input.lastLiveAt) {
    const days = Math.floor(((input.now ?? new Date()).getTime() - new Date(input.lastLiveAt).getTime()) / DAY);
    live = {
      daysSince: days,
      status:
        days >= s.livePriorityDays ? "prioritario" : days >= s.liveRiskDays ? "riesgo" : days >= s.liveFollowUpDays ? "seguimiento" : "activo",
    };
    if (days < s.liveFollowUpDays && zeroStreak > 0) transmitsWithoutDiamonds = true;
  }

  let status: RetentionStatus;
  if (zeroStreak >= 3 && secondChance) status = "segunda_oportunidad";
  else if (zeroStreak >= 3) status = "candidato_baja";
  else if (zeroStreak === 2) status = transmitsWithoutDiamonds ? "riesgo_rendimiento" : "riesgo_inactividad";
  else if (zeroStreak === 1) status = transmitsWithoutDiamonds ? "riesgo_rendimiento" : "atencion_preventiva";
  else if (recovered) status = "recuperado";
  else if (changePct != null && avgPrev3! >= s.minAverage && changePct <= -s.dropPct) status = "descenso";
  else if (changePct != null && avgPrev3! >= s.minAverage && changePct >= s.growthPct) status = "crecimiento";
  else if (!lastMonth) status = "sin_historial";
  else status = "activo";

  const recommendation = recommend(status, { zeroStreak, transmitsWithoutDiamonds, secondChance: secondChance?.p ?? null });

  return {
    status,
    label: STATUS_INFO[status].label,
    decision: input.decision ?? null,
    window,
    zeroStreak,
    transmitsWithoutDiamonds,
    secondChance: secondChance ? { month: secondChance.p, diamonds: secondChance.v.diamonds } : null,
    maxHistoric,
    lastActiveMonth: lastActive?.p ?? null,
    lastMonth,
    avgPrev3,
    avgHistoric,
    changePct,
    consecutiveDeclines,
    live,
    recommendation,
  };
}

function recommend(status: RetentionStatus, x: { zeroStreak: number; transmitsWithoutDiamonds: boolean; secondChance: string | null }) {
  switch (status) {
    case "segunda_oportunidad":
      return `Lleva ${x.zeroStreak} meses en 0, pero en ${x.secondChance} superó el umbral. Contactar para recuperarlo antes de decidir.`;
    case "candidato_baja":
      return x.transmitsWithoutDiamonds
        ? "3 meses en 0 aunque hizo LIVE: revisar su estrategia antes de decidir la baja."
        : "3 meses completos en 0. Revisar historial y contactos; la baja la decide la dirección.";
    case "riesgo_inactividad":
      return "2 meses en 0: contactar ya, antes de que llegue al tercer mes.";
    case "riesgo_rendimiento":
      return "Transmite pero no genera: ofrecer asesoría de monetización (metas, cofres, batallas).";
    case "atencion_preventiva":
      return "1 mes en 0: mensaje de seguimiento preventivo.";
    case "descenso":
      return "Bajó mucho frente a su promedio: preguntar qué cambió y ofrecer apoyo.";
    case "recuperado":
      return "Volvió a generar: reconocerlo y mantener el seguimiento.";
    case "crecimiento":
      return "Creció fuerte: reconocerlo y considerarlo para campañas o batallas.";
    case "sin_historial":
      return "Sin datos del último mes completo: cargar el mes en Control de diamantes.";
    default:
      return "Sin acciones pendientes.";
  }
}
