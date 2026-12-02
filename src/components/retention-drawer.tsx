"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useAgency } from "@/lib/use-agency";
import { DECISIONS, STATUS_INFO, type RetentionResult } from "@/lib/retention";
import { cn, formatDate, formatDateTime, formatNumber } from "@/lib/utils";

export type HistoryPoint = { p: string; d: number | null; days?: number; hours?: number; kind?: "na" | "nodata" };

export type RetentionEntry = {
  key: string;
  creatorId: string | null;
  name: string;
  username: string | null;
  manager: string | null;
  joinDate: string | null;
  retention: RetentionResult;
  decisionInfo: { at: string; by: string; note: string | null } | null;
  history: HistoryPoint[];
};

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const ml = (p: string) => {
  const [y, m] = p.split("-").map(Number);
  return `${MONTHS[m - 1]} ${String(y).slice(2)}`;
};

export function decisionLabel(id: string | null | undefined) {
  return DECISIONS.find((d) => d.id === id)?.label ?? null;
}

/** Ficha de seguimiento de un creador (panel lateral). */
type DecisionRow = {
  id: string;
  decision: string;
  previous: string | null;
  note: string | null;
  userName: string;
  createdAt: string;
};

/** Registrar la decisión administrativa (solo deja constancia; nunca borra al creador). */
function DecisionPanel({ username, onSaved }: { username: string; onSaved: () => void }) {
  const [history, setHistory] = useState<DecisionRow[] | null>(null);
  const [decision, setDecision] = useState<string>("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let alive = true;
    fetch(`/api/panel/decisiones?username=${encodeURIComponent(username)}`)
      .then((r) => r.json())
      .then((j) => alive && setHistory(j.history ?? []))
      .catch(() => alive && setHistory([]));
    return () => {
      alive = false;
    };
  }, [username]);

  async function save() {
    if (!decision) return;
    if (decision === "ya_borrado" && !confirm("¿Registrar que ya lo eliminaste en Backstage? Solo queda como constancia.")) return;
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/panel/decisiones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, decision, note: note.trim() || null }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "No se pudo guardar");
      setMsg(j.unchanged ? "Ya tenía esa decisión." : "Decisión guardada.");
      setNote("");
      const h = await fetch(`/api/panel/decisiones?username=${encodeURIComponent(username)}`).then((r) => r.json());
      setHistory(h.history ?? []);
      onSaved();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "No se pudo guardar");
    } finally {
      setBusy(false);
    }
  }

  const label = (id: string | null) =>
    id === "sin_decision" ? "Sin decisión" : (DECISIONS.find((d) => d.id === id)?.label ?? id ?? "—");

  return (
    <div className="mb-5 rounded-lg border border-border-soft p-3">
      <p className="mb-2 text-[11px] uppercase tracking-wide text-text-muted">Decisión administrativa</p>
      <div className="flex flex-wrap gap-2">
        <select
          value={decision}
          onChange={(e) => setDecision(e.target.value)}
          className="rounded-lg border border-border bg-bg px-2 py-1.5 text-sm"
        >
          <option value="">Elegir…</option>
          {DECISIONS.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
          <option value="sin_decision">Quitar decisión</option>
        </select>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Observaciones (opcional)"
          className="min-w-[160px] flex-1 rounded-lg border border-border bg-bg px-2 py-1.5 text-sm"
        />
        <button
          type="button"
          disabled={!decision || busy}
          onClick={save}
          className="rounded-lg bg-accent px-3 py-1.5 text-sm text-white disabled:opacity-50"
        >
          {busy ? "Guardando…" : "Guardar"}
        </button>
      </div>
      {msg && <p className="mt-2 text-xs text-accent">{msg}</p>}
      <p className="mt-2 text-[11px] text-text-muted">
        Solo queda como constancia: la baja real se hace en Backstage. Las decisiones no cambian al importar meses nuevos.
      </p>
      {history && history.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs">
          {history.map((h) => (
            <li key={h.id} className="flex flex-wrap gap-x-2 border-t border-border-soft/60 pt-1">
              <span className="text-text-muted">{formatDateTime(h.createdAt)}</span>
              <span>
                {label(h.previous)} → <b>{label(h.decision)}</b>
              </span>
              <span className="text-text-muted">por {h.userName || "—"}</span>
              {h.note && <span className="w-full text-text-muted">“{h.note}”</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function RetentionDrawer({
  entry,
  current,
  admin = false,
  onClose,
  onChanged,
}: {
  entry: RetentionEntry;
  current: string;
  admin?: boolean;
  onClose: () => void;
  onChanged?: () => void;
}) {
  const { path } = useAgency();
  const r = entry.retention;
  const info = STATUS_INFO[r.status];
  const max = Math.max(1, ...entry.history.map((h) => h.d ?? 0));
  const decision = decisionLabel(r.decision);

  const kpi = (label: string, value: string, hint?: string) => (
    <div className="rounded-lg border border-border-soft p-3">
      <p className="text-[11px] uppercase tracking-wide text-text-muted">{label}</p>
      <p className="mt-1 font-semibold tabular-nums">{value}</p>
      {hint && <p className="text-[11px] text-text-muted">{hint}</p>}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={onClose}>
      <aside
        className="h-full w-full max-w-xl overflow-y-auto border-l border-border-soft bg-bg-elevated p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-lg font-semibold">{entry.name}</p>
            <p className="text-xs text-text-muted">
              {entry.username ? `@${entry.username}` : ""}
              {entry.manager ? ` · Manager: ${entry.manager}` : ""}
              {entry.joinDate ? ` · Ingreso: ${formatDate(entry.joinDate)}` : ""}
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-bg-hover" aria-label="Cerrar">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className={cn("rounded-md px-2 py-1 text-xs font-medium", info.tone)}>{info.label}</span>
          {decision && (
            <span className="rounded-md border border-border-soft px-2 py-1 text-xs">
              Decisión: <b>{decision}</b>
              {entry.decisionInfo ? ` · ${entry.decisionInfo.by} · ${formatDate(entry.decisionInfo.at)}` : ""}
            </span>
          )}
        </div>
        <p className="mb-5 rounded-lg bg-bg-hover/50 p-3 text-sm">{r.recommendation}</p>

        <p className="mb-2 text-[11px] uppercase tracking-wide text-text-muted">Diamantes por mes (últimos 24)</p>
        <div className="mb-1 flex h-32 items-end gap-[3px]">
          {entry.history.map((h) => {
            const isCurrent = h.p === current;
            const title =
              h.kind === "na"
                ? `${ml(h.p)}: aún no estaba`
                : h.kind === "nodata"
                  ? `${ml(h.p)}: sin datos cargados`
                  : `${ml(h.p)}: ${formatNumber(h.d ?? 0)} diamantes · ${h.days ?? 0} días · ${h.hours ?? 0} h${isCurrent ? " (en curso)" : ""}`;
            return (
              <div key={h.p} className="flex h-full flex-1 flex-col justify-end" title={title}>
                {h.d == null ? (
                  <div className="h-1 rounded-sm border border-dashed border-border-soft" />
                ) : h.d === 0 ? (
                  <div className={cn("h-1 rounded-sm", (h.days ?? 0) > 0 ? "bg-amber-400" : "bg-red-500")} />
                ) : (
                  <div
                    className={cn("rounded-sm", isCurrent ? "bg-accent/50" : "bg-accent")}
                    style={{ height: `${Math.max(4, (h.d / max) * 100)}%` }}
                  />
                )}
              </div>
            );
          })}
        </div>
        <div className="mb-5 flex justify-between text-[10px] text-text-muted">
          <span>{ml(entry.history[0].p)}</span>
          <span>rojo = 0 sin LIVE · ámbar = 0 con LIVE · punteado = N/A o sin datos</span>
          <span>{ml(entry.history[entry.history.length - 1].p)}</span>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {kpi("Meses seguidos en 0", String(r.zeroStreak), `Ventana: ${ml(r.window[0])} – ${ml(r.window[2])}`)}
          {kpi(
            "Máximo histórico",
            r.maxHistoric ? formatNumber(r.maxHistoric.diamonds) : "—",
            r.maxHistoric ? ml(r.maxHistoric.month) : undefined
          )}
          {kpi("Último mes con generación", r.lastActiveMonth ? ml(r.lastActiveMonth) : "—")}
          {kpi(
            "Último mes completo",
            r.lastMonth ? formatNumber(r.lastMonth.diamonds) : "Sin datos",
            r.lastMonth ? ml(r.lastMonth.month) : undefined
          )}
          {kpi("Promedio 3 meses previos", r.avgPrev3 != null ? formatNumber(Math.round(r.avgPrev3)) : "—")}
          {kpi(
            "Cambio vs promedio",
            r.changePct != null ? `${r.changePct > 0 ? "+" : ""}${Math.round(r.changePct * 100)} %` : "—",
            r.consecutiveDeclines ? `${r.consecutiveDeclines} meses seguidos bajando` : undefined
          )}
          {kpi(
            "Segunda oportunidad",
            r.secondChance ? formatNumber(r.secondChance.diamonds) : "No",
            r.secondChance ? `en ${ml(r.secondChance.month)}` : undefined
          )}
          {kpi(
            "Último LIVE",
            r.live.status === "sin_dato" ? "Sin dato" : `${r.live.daysSince} días`,
            r.live.status === "sin_dato" ? "Backstage aún no da esta fecha" : undefined
          )}
          {kpi("LIVE en meses en 0", r.transmitsWithoutDiamonds ? "Sí, transmite" : "No registrado")}
        </div>

        {admin && entry.username && <DecisionPanel username={entry.username} onSaved={() => onChanged?.()} />}
        <p className="mb-4 text-xs text-text-muted">
          El sistema solo recomienda: nunca elimina a nadie. Las alertas con historial y el seguimiento de contacto se
          agregan en el siguiente paso.
        </p>
        {entry.creatorId && (
          <Link href={path(`/creadores/${entry.creatorId}`)} className="text-sm text-accent hover:underline">
            Abrir la ficha completa del creador →
          </Link>
        )}
      </aside>
    </div>
  );
}
