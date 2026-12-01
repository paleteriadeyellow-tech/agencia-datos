"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ArrowDownToLine, ArrowUpToLine, Upload } from "lucide-react";
import { TopBar } from "@/components/top-bar";
import { EmptyState, Panel, inputClass } from "@/components/ui";
import { PanelLoadError } from "@/components/panel-load-error";
import { invalidatePanel, usePanelData } from "@/lib/swr";
import { useAgency } from "@/lib/use-agency";
import { fieldForHeader } from "@/lib/creator-base";
import { cn } from "@/lib/utils";

const URL_BASE = "/api/panel/base-creadores";

type Field = { key: string; label: string };
type Row = {
  id: string;
  username: string;
  orden: number;
  generacion: string | null;
  creatorId: string | null;
  datos: Record<string, string>;
} & Record<string, unknown>;
type Data = { fields: Field[]; columns: string[]; rows: Row[] };

function estadoTone(v: string) {
  const n = v.toLowerCase();
  if (n.includes("activo")) return "bg-emerald-500/15 text-emerald-400";
  if (n.includes("riesgo")) return "bg-orange-500/15 text-orange-400";
  if (n.includes("elimin") || n.includes("baja")) return "bg-red-500/10 text-red-400";
  return "bg-bg-hover text-text-muted";
}

export default function BaseCreadoresClient() {
  const { path } = useAgency();
  const { data, error, mutate } = usePanelData(URL_BASE) as { data?: Data; error?: Error; mutate: () => void };
  const [q, setQ] = useState("");
  const [estado, setEstado] = useState("");
  const [newestFirst, setNewestFirst] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const fields = useMemo(() => (data?.fields ?? []).filter((f) => f.key !== "username"), [data]);
  const columns = data?.columns ?? [];

  const estados = useMemo(
    () => [...new Set((data?.rows ?? []).map((r) => String(r.estado ?? "").trim()).filter(Boolean))].sort(),
    [data]
  );

  const rows = useMemo(() => {
    const query = q.trim().toLowerCase();
    const list = (data?.rows ?? []).filter((r) => {
      if (estado && String(r.estado ?? "").trim() !== estado) return false;
      if (!query) return true;
      return (
        r.username.includes(query) ||
        String(r.talento ?? "").toLowerCase().includes(query) ||
        String(r.reclutador ?? "").toLowerCase().includes(query) ||
        String(r.telefono ?? "").includes(query)
      );
    });
    return newestFirst ? [...list].reverse() : list;
  }, [data, q, estado, newestFirst]);

  async function importFile(file: File) {
    setBusy(true);
    setMsg("");
    try {
      const XLSX = await import("xlsx");
      const book = XLSX.read(await file.arrayBuffer(), { type: "array" });
      // Si es el Excel completo de Google (todas las pestañas), usar "DATOS DE CREADORES"; si no, la primera pestaña.
      const names = book.SheetNames;
      const sheetName =
        names.find((n) => /^datos de creadores$/i.test(n.trim())) ??
        names.find((n) => /datos de creadores/i.test(n) && !/copy|copia/i.test(n)) ??
        names[0]!;
      const sheet = book.Sheets[sheetName];
      const grid = sheet ? XLSX.utils.sheet_to_json<(string | number)[]>(sheet, { header: 1, defval: "", raw: false }) : [];

      // Encabezados: la primera fila (de las primeras 40) que tenga la columna de usuario de TikTok.
      let headerIdx = -1;
      for (let i = 0; i < Math.min(grid.length, 40); i++) {
        if ((grid[i] ?? []).some((c) => fieldForHeader(String(c)) === "username")) {
          headerIdx = i;
          break;
        }
      }
      if (headerIdx < 0) throw new Error("No encontré la columna de usuario de TikTok en el archivo.");
      const seenH = new Map<string, number>();
      const headers = (grid[headerIdx] ?? []).map((h, i) => {
        let name = String(h).replace(/\s+/g, " ").trim() || `Columna ${i + 1}`;
        const n = (seenH.get(name) ?? 0) + 1;
        seenH.set(name, n);
        if (n > 1) name = `${name} (${n})`;
        return name;
      });
      const iUser = headers.findIndex((h) => fieldForHeader(h) === "username");

      const out: { generacion: string | null; values: Record<string, string> }[] = [];
      let generacion: string | null = null;
      for (let r = headerIdx + 1; r < grid.length; r++) {
        const row = grid[r] ?? [];
        const user = String(row[iUser] ?? "").trim();
        if (!user) {
          // Filas separadoras tipo "Primera generación" / "SEGUNDA GENERACION".
          const label = row.map((c) => String(c).trim()).find((c) => /generaci/i.test(c));
          if (label) generacion = label;
          continue;
        }
        const values: Record<string, string> = {};
        headers.forEach((h, i) => {
          const v = String(row[i] ?? "").trim();
          if (v) values[h] = v;
        });
        out.push({ generacion, values });
      }
      if (!out.length) throw new Error("El archivo no tiene creadores.");

      const res = await fetch(URL_BASE, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ headers, rows: out }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(String(json.error || "No se pudo integrar el archivo"));
      setMsg(
        `Integrado: ${json.created} nuevos · ${json.updated} actualizados` +
          (json.skipped ? ` · ${json.skipped} filas sin usuario o repetidas` : "")
      );
      invalidatePanel(URL_BASE);
      mutate();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "No se pudo leer el archivo.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  if (error) {
    return (
      <div>
        <TopBar title="Base de creadores" />
        <PanelLoadError message={error.message} onRetry={() => mutate()} />
      </div>
    );
  }

  const cell = "whitespace-nowrap px-3 py-1.5";
  let lastGen: string | null | undefined;

  return (
    <div>
      <TopBar
        title="Base de creadores"
        subtitle="Todos los creadores en orden de llegada, con su proceso de integración · migrada de DATOS DE CREADORES"
      />

      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div className="min-w-[200px] flex-1">
          <label className="mb-1 block text-[11px] uppercase tracking-wide text-text-muted">Buscar</label>
          <input
            className={inputClass}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Usuario, talento, reclutador o teléfono…"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] uppercase tracking-wide text-text-muted">Estado</label>
          <select className={cn(inputClass, "w-auto")} value={estado} onChange={(e) => setEstado(e.target.value)}>
            <option value="">Todos</option>
            {estados.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => setNewestFirst((v) => !v)}
          className="rounded-lg border border-border-soft px-3 py-2.5 text-sm hover:bg-bg-hover"
        >
          {newestFirst ? "Más nuevos primero" : "Más antiguos primero"}
        </button>
        <button
          type="button"
          title="Ir al inicio"
          onClick={() => scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" })}
          className="rounded-lg border border-border-soft p-2.5 hover:bg-bg-hover"
        >
          <ArrowUpToLine className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Ir al final"
          onClick={() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" })}
          className="rounded-lg border border-border-soft p-2.5 hover:bg-bg-hover"
        >
          <ArrowDownToLine className="h-4 w-4" />
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void importFile(f);
          }}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white hover:brightness-110 disabled:opacity-50"
        >
          <Upload className="h-4 w-4" />
          {busy ? "Integrando…" : "Subir archivo"}
        </button>
      </div>

      {msg && <p className="mb-3 text-sm text-accent">{msg}</p>}

      {!data ? (
        <Panel>
          <div className="h-40 animate-pulse rounded-lg bg-bg-hover/40" />
        </Panel>
      ) : data.rows.length === 0 ? (
        <EmptyState
          title="Aún no hay creadores en la base"
          description="Descarga la pestaña DATOS DE CREADORES de tu Excel (Archivo → Descargar → .xlsx) y súbela con “Subir archivo”. Cada vez que subas otro archivo se integra sin duplicar."
        />
      ) : (
        <Panel className="overflow-hidden p-0">
          <p className="border-b border-border-soft px-4 py-2 text-xs text-text-muted">
            {rows.length} de {data.rows.length} creadores · desliza hacia abajo y a los lados
          </p>
          <div ref={scrollRef} className="max-h-[calc(100vh-15rem)] overflow-auto">
            <table className="w-max min-w-full border-separate border-spacing-0 text-left text-xs">
              <thead className="sticky top-0 z-20 bg-bg-elevated text-[11px] uppercase tracking-wide text-text-muted">
                <tr>
                  <th className={cn(cell, "sticky left-0 z-30 w-12 bg-bg-elevated")}>#</th>
                  <th className={cn(cell, "sticky left-12 z-30 min-w-[180px] border-r border-border-soft bg-bg-elevated")}>
                    Usuario TikTok
                  </th>
                  {fields.map((f) => (
                    <th key={f.key} className={cell}>
                      {f.label}
                    </th>
                  ))}
                  {columns.map((c) => (
                    <th key={c} className={cn(cell, "max-w-[220px] truncate")} title={c}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const showGen = !newestFirst && !q && !estado && r.generacion && r.generacion !== lastGen;
                  lastGen = r.generacion;
                  return (
                    <FragmentRow key={r.id}>
                      {showGen && (
                        <tr>
                          <td
                            colSpan={2 + fields.length + columns.length}
                            className="sticky left-0 bg-emerald-900/40 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-300"
                          >
                            {r.generacion}
                          </td>
                        </tr>
                      )}
                      <tr className="border-t border-border-soft/60 hover:bg-bg-hover/30">
                        <td className={cn(cell, "sticky left-0 z-10 bg-bg-elevated text-text-muted tabular-nums")}>
                          {r.orden}
                        </td>
                        <td className={cn(cell, "sticky left-12 z-10 border-r border-border-soft bg-bg-elevated font-medium")}>
                          {r.creatorId ? (
                            <Link href={path(`/creadores/${r.creatorId}`)} className="hover:text-accent">
                              @{r.username}
                            </Link>
                          ) : (
                            <span>@{r.username}</span>
                          )}
                        </td>
                        {fields.map((f) => {
                          const v = String(r[f.key] ?? "");
                          return (
                            <td key={f.key} className={cell}>
                              {f.key === "estado" && v ? (
                                <span className={cn("rounded px-2 py-0.5", estadoTone(v))}>{v}</span>
                              ) : (
                                v
                              )}
                            </td>
                          );
                        })}
                        {columns.map((c) => (
                          <td key={c} className={cn(cell, "max-w-[220px] truncate")} title={r.datos?.[c] ?? ""}>
                            {r.datos?.[c] ?? ""}
                          </td>
                        ))}
                      </tr>
                    </FragmentRow>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </div>
  );
}

function FragmentRow({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
