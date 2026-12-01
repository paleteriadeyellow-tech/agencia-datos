/**
 * Clasificación mensual de creadores por diamantes (método de la hoja "CLASIFICACION DE CREADORES").
 *
 * Cada mes cerrado, cada creador cae en un color según sus diamantes del mes. Quien lleva
 * 3 meses cerrados seguidos en 0 es candidato a baja. La baja la decide Majo, y nunca en los
 * primeros 15 días del creador (TikTok lo cuenta como abandono).
 */

export type BandId = "cero" | "riesgo" | "desarrollo" | "atencion" | "proximos" | "elite" | "top";

export const BANDS: {
  id: BandId;
  label: string;
  range: string;
  min: number;
  /** clases de color (fondo suave + texto) */
  tone: string;
  /** color sólido para celdas */
  solid: string;
}[] = [
  { id: "cero", label: "Sin diamantes", range: "0", min: 0, tone: "bg-red-500/15 text-red-400", solid: "bg-red-500/70" },
  { id: "riesgo", label: "Riesgo de baja", range: "1 – 4,999", min: 1, tone: "bg-orange-500/15 text-orange-400", solid: "bg-orange-500/70" },
  { id: "desarrollo", label: "En desarrollo", range: "5,000 – 29,999", min: 5_000, tone: "bg-yellow-400/15 text-yellow-300", solid: "bg-yellow-400/70" },
  { id: "atencion", label: "Prestar atención", range: "30,000 – 99,999", min: 30_000, tone: "bg-green-500/15 text-green-400", solid: "bg-green-500/70" },
  { id: "proximos", label: "Próximos graduados", range: "100,000 – 299,999", min: 100_000, tone: "bg-cyan-400/15 text-cyan-300", solid: "bg-cyan-400/70" },
  { id: "elite", label: "Élite", range: "300,000 – 499,999", min: 300_000, tone: "bg-violet-500/15 text-violet-300", solid: "bg-violet-500/70" },
  { id: "top", label: "Élite plus", range: "500,000 o más", min: 500_000, tone: "bg-fuchsia-500/15 text-fuchsia-300", solid: "bg-fuchsia-500/70" },
];

/** Meses seguidos en 0 para proponer la baja. */
export const BAJA_STREAK = 3;

export function bandFor(diamonds: number): BandId {
  let id: BandId = "cero";
  for (const b of BANDS) if (diamonds >= b.min) id = b.id;
  return id;
}

export function bandInfo(id: BandId) {
  return BANDS.find((b) => b.id === id)!;
}

/** "YYYY-MM" del mes actual y de los `count - 1` anteriores, del más viejo al más nuevo. */
export function lastPeriods(count: number, now = new Date()) {
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

/** Primer día del mes siguiente a `period` (cuando ese mes ya está cerrado). */
function periodEnd(period: string) {
  const [y, m] = period.split("-").map(Number);
  return new Date(y, m, 1);
}

export type ZeroStreakInput = {
  /** meses cerrados, del más viejo al más nuevo */
  closedPeriods: string[];
  /** diamantes por mes; un mes sin datos cargados no viene (y corta la racha: no se sabe) */
  diamondsByPeriod: Record<string, number>;
  joinDate?: Date | string | null;
};

/**
 * Cuenta los meses cerrados seguidos en 0, desde el más reciente hacia atrás.
 * Solo cuentan los meses en los que el creador ya estaba en la agencia.
 */
export function zeroStreak({ closedPeriods, diamondsByPeriod, joinDate }: ZeroStreakInput) {
  const join = joinDate ? new Date(joinDate).getTime() : null;
  let streak = 0;
  for (let i = closedPeriods.length - 1; i >= 0; i--) {
    const p = closedPeriods[i];
    // Si entró después de que terminó ese mes, ese mes no cuenta.
    if (join != null && join >= periodEnd(p).getTime()) break;
    const v = diamondsByPeriod[p];
    if (v === undefined || v > 0) break;
    streak++;
  }
  return streak;
}
