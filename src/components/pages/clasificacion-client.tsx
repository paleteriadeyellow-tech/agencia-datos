"use client";

import Link from "next/link";
import { useAgency } from "@/lib/use-agency";
import { useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { AlertTriangle, Upload } from "lucide-react";
import { TopBar } from "@/components/top-bar";
import { EmptyState, Panel, inputClass } from "@/components/ui";
import { PanelLoadError } from "@/components/panel-load-error";
import { PANEL, invalidatePanel, usePanelData } from "@/lib/swr";
import { fileFingerprint, findColumnIndex, parseLiveDurationHours, parseNumericCell, resolveTikTokExportColumns } from "@/lib/bonos";
import { BANDS, bandInfo, type BandId } from "@/lib/classification";
import { STATUS_INFO, type RetentionResult, type RetentionStatus } from "@/lib/retention";
import { RetentionDrawer, decisionLabel, type HistoryPoint } from "@/components/retention-drawer";
import { cn, formatDate, formatNumber } from "@/lib/utils";

type Entry = {
  key: string;
  creatorId: string | null;
  name: string;
  username: string | null;
  manager: string | null;
  joinDate: string | null;
  status: string | null;
  diamonds: Record<string, number | null>;
  bands: Record<string, BandId | null>;
  /** meses en que aún no estaba en la agencia */
  na: string[];
  zeroStreak: number;
  bajaCandidate: boolean;
  retention: RetentionResult;
  decisionInfo: { at: string; by: string; note: string | null } | null;
  history: HistoryPoint[];
};

type QuickFilter = "todos" | RetentionStatus | "decididos";
type SortBy = "riesgo" | "rendimiento" | "actividad";

const QUICK_FILTERS: { id: QuickFilter; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "candidato_baja", label: "Candidatos a baja" },
  { id: "segunda_oportunidad", label: "Segunda oportunidad" },
  { id: "riesgo_inactividad", label: "2 meses en 0" },
  { id: "riesgo_rendimiento", label: "Transmite sin generar" },
  { id: "atencion_preventiva", label: "1 mes en 0" },
  { id: "descenso", label: "En descenso" },
  { id: "recuperado", label: "Recuperados" },
  { id: "crecimiento", label: "Crecimiento" },
  { id: "decididos", label: "Con decisión" },
];

/** Texto corto de la alerta para la tabla. */
function alertText(r: RetentionResult) {
  if (r.status === "candidato_baja" || r.status === "riesgo_inactividad" || r.status === "atencion_preventiva")
    return `${r.zeroStreak} ${r.zeroStreak === 1 ? "mes" : "meses"} en 0`;
  if (r.status === "segunda_oportunidad")
    return `${r.zeroStreak} meses en 0 · máx. ${r.secondChance?.diamonds.toLocaleString("es-MX")}`;
  if (r.status === "riesgo_rendimiento") return `${r.zeroStreak} en 0 con LIVE`;
  if ((r.status === "descenso" || r.status === "crecimiento") && r.changePct != null)
    return `${r.changePct > 0 ? "+" : ""}${Math.round(r.changePct * 100)} % vs promedio`;
  if (r.status === "recuperado") return "Volvió a generar";
  return "";
}

type Data = {
  year: number;
  years: number[];
  current: string;
  periods: { period: string; hasData: boolean; closed: boolean; future: boolean; loaded: number }[];
  lastClosed: string | null;
  bajaStreak: number;
  entries: Entry[];
};

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
function monthLabel(p: string) {
  const [y, m] = p.split("-").map(Number);
  return `${MONTHS[m - 1]} ${String(y).slice(2)}`;
}

type Tab = "color" | "historial" | "bajas" | "cargar";

const MONTH_NAMES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

export default function ClasificacionClient() {
  const { path } = useAgency();
  const { data: session } = useSession();
  const admin = session?.user?.role === "admin";
  const [year, setYear] = useState(() => new Date().getFullYear());
  const { data, error, mutate } = usePanelData(`/api/panel/clasificacion?year=${year}`) as {
    data?: Data;
    error?: Error;
    mutate: () => void;
  };
  const [tab, setTab] = useState<Tab>("color");
  const [picked, setPicked] = useState<string | null>(null);
  const [uploadMsg, setUploadMsg] = useState("");
  const [uploading, setUploading] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadPeriod = useRef<string | null>(null);

  /** Sube el Excel de un mes (export de Backstage o una hoja con usuario + diamantes) a Control de diamantes. */
  async function uploadMonth(period: string, file: File) {
    setUploading(period);
    setUploadMsg("");
    try {
      const XLSX = await import("xlsx");
      const book = XLSX.read(await file.arrayBuffer(), { type: "array" });
      const sheet = book.Sheets[book.SheetNames[0]!];
      const rows = sheet ? XLSX.utils.sheet_to_json<(string | number)[]>(sheet, { header: 1, defval: "" }) : [];
      let headerIdx = -1;
      for (let i = 0; i < Math.min(rows.length, 5); i++) {
        const h = (rows[i] ?? []).map(String);
        if (findColumnIndex(h, ["diamantes", "diamonds"]) >= 0) {
          headerIdx = i;
          break;
        }
      }
      if (headerIdx < 0) throw new Error("No encontré la columna de diamantes en las primeras filas.");
      const headers = (rows[headerIdx] ?? []).map(String);
      const { iUser, iDm, iH, iD, iId } = resolveTikTokExportColumns(headers);
      if (iUser < 0 || iDm < 0) throw new Error("Faltan las columnas de usuario o de diamantes.");
      const importRows = [];
      for (let r = headerIdx + 1; r < rows.length; r++) {
        const row = rows[r];
        const username = String(row?.[iUser] ?? "").replace(/^@/, "").trim();
        if (!username) continue;
        importRows.push({
          username,
          tiktokId: iId >= 0 ? String(row[iId] ?? "").trim() : "",
          diamantes: Math.max(0, Math.floor(parseNumericCell(row[iDm]))),
          horas: iH >= 0 ? Math.max(0, Math.round(parseLiveDurationHours(row[iH]) * 10) / 10) : 0,
          dias: iD >= 0 ? Math.max(0, Math.floor(parseNumericCell(row[iD]))) : 0,
        });
      }
      if (!importRows.length) throw new Error("El archivo no tiene usuarios.");
      const res = await fetch(PANEL.diamonds, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ period, rows: importRows, filename: file.name, fileHash: await fileFingerprint(file) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(String(json.error || "Error al importar"));
      setUploadMsg(
        `${monthLabel(period)}: ${Number(json.upserted ?? importRows.length)} creadores cargados` +
          (json.skipped ? ` · ${Number(json.skipped)} omitidos` : "") +
          (json.repeatedFile ? " · este mismo archivo ya se había subido (no se duplicó nada)" : "")
      );
      invalidatePanel("/api/panel/clasificacion", PANEL.diamonds);
      mutate();
    } catch (e) {
      setUploadMsg(e instanceof Error ? e.message : "No se pudo leer el archivo.");
    } finally {
      setUploading(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  }
  const [q, setQ] = useState("");
  const [quick, setQuick] = useState<QuickFilter>("todos");
  const [sortBy, setSortBy] = useState<SortBy>("riesgo");
  const [selected, setSelected] = useState<Entry | null>(null);

  const withData = useMemo(() => (data?.periods ?? []).filter((p) => p.hasData), [data]);
  const period = picked ?? data?.lastClosed ?? withData[withData.length - 1]?.period ?? null;

  const searched = useMemo(() => {
    const query = q.trim().toLowerCase();
    return (data?.entries ?? []).filter(
      (e) =>
        !query ||
        e.name.toLowerCase().includes(query) ||
        (e.username ?? "").includes(query) ||
        (e.manager ?? "").toLowerCase().includes(query)
    );
  }, [data, q]);

  const quickCounts = useMemo(() => {
    const c: Record<string, number> = { todos: searched.length, decididos: 0 };
    for (const e of searched) {
      const st = e.retention?.status;
      if (st) c[st] = (c[st] ?? 0) + 1;
      if (e.retention?.decision) c.decididos += 1;
    }
    return c;
  }, [searched]);

  const entries = useMemo(
    () =>
      searched.filter((e) =>
        quick === "todos" ? true : quick === "decididos" ? Boolean(e.retention?.decision) : e.retention?.status === quick
      ),
    [searched, quick]
  );

  const byBand = useMemo(() => {
    const m = new Map<BandId, Entry[]>(BANDS.map((b) => [b.id, []]));
    if (!period) return m;
    for (const e of entries) {
      const b = e.bands[period];
      if (b) m.get(b)!.push(e);
    }
    for (const list of m.values()) list.sort((a, b) => (b.diamonds[period] ?? 0) - (a.diamonds[period] ?? 0));
    return m;
  }, [entries, period]);

  const candidates = useMemo(
    () => entries.filter((e) => e.bajaCandidate).sort((a, b) => b.zeroStreak - a.zeroStreak),
    [entries]
  );

  if (error) {
    return (
      <div>
        <TopBar title="Clasificación de creadores" />
        <PanelLoadError message={error.message} onRetry={() => mutate()} />
      </div>
    );
  }

  return (
    <div>
      <TopBar
        title="Clasificación de creadores"
        subtitle="Colores por diamantes de cada mes · con datos de Control de diamantes"
      />

      {!data ? (
        <Panel>
          <div className="h-40 animate-pulse rounded-lg bg-bg-hover/40" />
        </Panel>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-wide text-text-muted">Año</label>
              <select
                className={cn(inputClass, "w-auto")}
                value={year}
                onChange={(e) => {
                  setYear(Number(e.target.value));
                  setPicked(null);
                }}
              >
                {(data.years ?? [year]).map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-wide text-text-muted">Mes</label>
              <select
                className={cn(inputClass, "w-auto")}
                value={period ?? ""}
                onChange={(e) => setPicked(e.target.value)}
              >
                {withData.map((p) => (
                  <option key={p.period} value={p.period}>
                    {monthLabel(p.period)}
                    {p.closed ? "" : " (en curso)"}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-[200px] flex-1">
              <label className="mb-1 block text-[11px] uppercase tracking-wide text-text-muted">Buscar</label>
              <input
                className={inputClass}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Nombre, usuario o manager…"
              />
            </div>
          </div>

          {/* Filtros rápidos de seguimiento */}
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {QUICK_FILTERS.map((f) => {
              const n = quickCounts[f.id] ?? 0;
              if (f.id !== "todos" && n === 0) return null;
              const tone = f.id !== "todos" && f.id !== "decididos" ? STATUS_INFO[f.id as RetentionStatus].tone : "";
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setQuick(f.id)}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs transition",
                    quick === f.id ? "ring-2 ring-accent" : "opacity-80 hover:opacity-100",
                    tone || "bg-bg-panel text-text-muted"
                  )}
                >
                  {f.label} · {n}
                </button>
              );
            })}
            <select
              className={cn(inputClass, "ml-auto w-auto py-1.5 text-xs")}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortBy)}
              title="Ordenar historial"
            >
              <option value="riesgo">Ordenar por riesgo</option>
              <option value="rendimiento">Ordenar por rendimiento</option>
              <option value="actividad">Ordenar por último mes activo</option>
            </select>
          </div>

          {/* Leyenda con conteo del mes elegido */}
          <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {BANDS.map((b) => (
              <div key={b.id} className={cn("rounded-lg px-3 py-2", b.tone)}>
                <p className="text-xl font-semibold tabular-nums">{byBand.get(b.id)?.length ?? 0}</p>
                <p className="text-xs font-medium">{b.label}</p>
                <p className="text-[11px] opacity-80">{b.range}</p>
              </div>
            ))}
          </div>

          <div className="mb-4 flex flex-wrap gap-2">
            {(
              [
                ["color", "Por color"],
                ["historial", `Historial ${year}`],
                ["bajas", `Candidatos a baja (${candidates.length})`],
                ...(admin ? ([["cargar", "Cargar meses"]] as [Tab, string][]) : []),
              ] as [Tab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-sm transition",
                  tab === id ? "bg-accent text-white" : "bg-bg-panel text-text-muted hover:bg-bg-hover"
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {withData.length === 0 && tab !== "cargar" && tab !== "bajas" && (
            <EmptyState
              title={`Sin datos de diamantes en ${year}`}
              description={
                admin
                  ? "Usa la pestaña \"Cargar meses\" para subir el Excel de cada mes."
                  : "Aún no se han cargado los meses de este año."
              }
            />
          )}

          {tab === "cargar" && admin && (
            <div className="space-y-3">
              <Panel className="text-sm text-text-muted">
                Sube el Excel de cada mes: el export de Backstage (Datos → Datos del creador, eligiendo ese mes) o cualquier
                hoja con una columna de <b>usuario</b> y otra de <b>diamantes</b>. Si el mes ya tenía datos, se actualizan.
                Así puedes cargar años pasados y los meses que vienen.
              </Panel>
              {uploadMsg && <p className="text-sm text-accent">{uploadMsg}</p>}
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f && uploadPeriod.current) void uploadMonth(uploadPeriod.current, f);
                }}
              />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {data.periods.map((p, i) => (
                  <Panel key={p.period} className={cn("flex flex-col gap-2", p.future && "opacity-60")}>
                    <div className="flex items-center justify-between">
                      <p className="font-medium">{MONTH_NAMES[i]}</p>
                      <span
                        className={cn(
                          "rounded px-2 py-0.5 text-[11px]",
                          p.loaded > 0 ? "bg-emerald-500/15 text-emerald-400" : "bg-bg-hover text-text-muted"
                        )}
                      >
                        {p.loaded > 0 ? `${p.loaded} creadores` : p.future ? "Aún no llega" : "Sin cargar"}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={uploading != null}
                      onClick={() => {
                        uploadPeriod.current = p.period;
                        fileRef.current?.click();
                      }}
                      className="inline-flex items-center justify-center gap-2 rounded-lg border border-border-soft px-3 py-1.5 text-xs hover:bg-bg-hover disabled:opacity-50"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {uploading === p.period ? "Cargando…" : p.loaded > 0 ? "Reemplazar Excel" : "Subir Excel"}
                    </button>
                  </Panel>
                ))}
              </div>
            </div>
          )}

          {tab === "color" && period && (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {BANDS.map((b) => {
                const list = byBand.get(b.id) ?? [];
                return (
                  <Panel key={b.id} className="p-0">
                    <div className={cn("rounded-t-xl px-4 py-2 text-sm font-medium", b.tone)}>
                      {b.label} · {list.length}
                    </div>
                    <ul className="max-h-72 divide-y divide-border-soft/60 overflow-auto text-sm">
                      {list.length === 0 && <li className="px-4 py-3 text-xs text-text-muted">Nadie este mes</li>}
                      {list.map((e) => (
                        <li key={e.key} className="flex items-center justify-between gap-2 px-4 py-1.5">
                          <CreatorName e={e} />
                          <span className="shrink-0 tabular-nums text-text-muted">
                            {formatNumber(e.diamonds[period] ?? 0)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </Panel>
                );
              })}
            </div>
          )}

          {tab === "historial" && (
            <Panel className="overflow-hidden p-0">
              <div className="max-h-[calc(100vh-18rem)] overflow-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-bg-elevated text-[11px] uppercase tracking-wide text-text-muted">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Creador</th>
                      <th className="px-2 py-2.5 font-medium">Estado</th>
                      <th className="px-2 py-2.5 font-medium">Alerta</th>
                      {data.periods.map((p) => (
                        <th key={p.period} className="px-2 py-2.5 text-center font-medium">
                          <span className={cn(p.future && "opacity-50")}>
                            {monthLabel(p.period)}
                            {!p.closed && !p.future && "*"}
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[...entries]
                      .sort((a, b) => {
                        if (sortBy === "riesgo") {
                          const d = STATUS_INFO[a.retention.status].priority - STATUS_INFO[b.retention.status].priority;
                          return d || b.retention.zeroStreak - a.retention.zeroStreak;
                        }
                        if (sortBy === "actividad")
                          return (b.retention.lastActiveMonth ?? "").localeCompare(a.retention.lastActiveMonth ?? "");
                        return (b.retention.lastMonth?.diamonds ?? 0) - (a.retention.lastMonth?.diamonds ?? 0);
                      })
                      .map((e) => {
                        const st = STATUS_INFO[e.retention.status];
                        const dec = decisionLabel(e.retention.decision);
                        return (
                        <tr key={e.key} className="border-t border-border-soft/60">
                          <td className="px-4 py-1.5">
                            <button type="button" onClick={() => setSelected(e)} className="text-left hover:text-accent">
                              <span className="block truncate">{e.name}</span>
                              {e.username && e.username !== e.name && (
                                <span className="block truncate text-xs text-text-muted">@{e.username}</span>
                              )}
                            </button>
                          </td>
                          <td className="px-2 py-1.5">
                            <span className={cn("whitespace-nowrap rounded px-2 py-0.5 text-[11px]", st.tone)}>{st.label}</span>
                            {dec && <span className="mt-0.5 block whitespace-nowrap text-[10px] text-text-muted">Decisión: {dec}</span>}
                          </td>
                          <td className="whitespace-nowrap px-2 py-1.5 text-[11px] text-text-muted">{alertText(e.retention)}</td>
                          {data.periods.map((p) => {
                            const band = e.bands[p.period];
                            const v = e.diamonds[p.period];
                            const notYet = e.na?.includes(p.period);
                            return (
                              <td key={p.period} className="px-1 py-1">
                                <div
                                  title={
                                    notYet
                                      ? "Aún no estaba en la agencia"
                                      : band
                                        ? bandInfo(band).label
                                        : "Sin datos cargados"
                                  }
                                  className={cn(
                                    "rounded px-2 py-1 text-center text-xs tabular-nums",
                                    notYet
                                      ? "border border-dashed border-border-soft text-text-muted"
                                      : band
                                        ? cn(bandInfo(band).solid, "text-white")
                                        : "text-text-muted"
                                  )}
                                >
                                  {notYet ? "N/A" : v == null ? "—" : formatNumber(v)}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
              <p className="border-t border-border-soft px-4 py-2 text-xs text-text-muted">
                * mes en curso · N/A aún no estaba en la agencia · — mes sin datos cargados en Control de diamantes
              </p>
            </Panel>
          )}

          {tab === "bajas" && (
            <div className="space-y-3">
              <Panel className="flex items-start gap-3 border border-orange-500/30">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-orange-400" />
                <div className="text-sm">
                  <p className="font-medium">
                    {data.bajaStreak} meses cerrados seguidos en 0 diamantes = candidato a baja
                  </p>
                  <p className="mt-1 text-text-muted">
                    {admin
                      ? "La baja la decides tú. Antes, revisa en la Bitácora que se intentó rescatarlo, y nunca des de baja a alguien en sus primeros 15 días: TikTok lo cuenta como abandono."
                      : "La baja la decide la dirección. Intenta un último rescate, regístralo en la Bitácora y avisa."}
                    {" "}Un mes sin datos cargados corta la cuenta: carga todos los meses en Control de diamantes.
                  </p>
                </div>
              </Panel>
              {candidates.length === 0 ? (
                <EmptyState title="Nadie para dar de baja" description="Ningún creador lleva 3 meses cerrados seguidos en 0." />
              ) : (
                <Panel className="overflow-x-auto p-0">
                  <table className="w-full min-w-[560px] text-left text-sm">
                    <thead className="text-[11px] uppercase tracking-wide text-text-muted">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">Creador</th>
                        <th className="px-4 py-2.5 font-medium">Meses en 0</th>
                        <th className="px-4 py-2.5 font-medium">En la agencia desde</th>
                        <th className="px-4 py-2.5 font-medium">Manager</th>
                        <th className="px-4 py-2.5 font-medium" />
                      </tr>
                    </thead>
                    <tbody>
                      {candidates.map((e) => (
                        <tr key={e.key} className="border-t border-border-soft/60">
                          <td className="px-4 py-2">
                            <CreatorName e={e} />
                          </td>
                          <td className="px-4 py-2 font-medium text-red-400">{e.zeroStreak}</td>
                          <td className="px-4 py-2 text-text-muted">{e.joinDate ? formatDate(e.joinDate) : "—"}</td>
                          <td className="px-4 py-2 text-text-muted">{e.manager ?? "—"}</td>
                          <td className="px-4 py-2 text-right">
                            {e.creatorId ? (
                              <Link href={path(`/creadores/${e.creatorId}`)} className="text-xs text-accent hover:underline">
                                Ver ficha
                              </Link>
                            ) : (
                              <span className="text-xs text-text-muted">No está en Creadores</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Panel>
              )}
            </div>
          )}
        </>
      )}
      {selected && data && (
        <RetentionDrawer
          entry={data.entries.find((x) => x.key === selected.key) ?? selected}
          current={data.current}
          admin={admin}
          onClose={() => setSelected(null)}
          onChanged={() => mutate()}
        />
      )}
    </div>
  );
}

function CreatorName({ e }: { e: Entry }) {
  const { path } = useAgency();
  const inner = (
    <span className="min-w-0">
      <span className="block truncate">{e.name}</span>
      {e.username && e.username !== e.name && (
        <span className="block truncate text-xs text-text-muted">@{e.username}</span>
      )}
    </span>
  );
  return e.creatorId ? (
    <Link href={path(`/creadores/${e.creatorId}`)} className="min-w-0 hover:text-accent">
      {inner}
    </Link>
  ) : (
    inner
  );
}
