"use client";

import Link from "next/link";
import { useAgency } from "@/lib/use-agency";
import { useMemo, useState } from "react";
import { TopBar } from "@/components/top-bar";
import { PanelLoadError } from "@/components/panel-load-error";
import { Field, Panel, inputClass } from "@/components/ui";
import { ServiceLogForm } from "@/components/service-log-form";
import { ServiceLight } from "@/components/service-light";
import { usePanelData } from "@/lib/swr";
import { SERVICE_TYPES, channelLabel, serviceLabel, type Light } from "@/lib/service-log";
import { cn, formatDateTime } from "@/lib/utils";

type SummaryRow = {
  id: string;
  name: string;
  tiktokUser: string | null;
  manager: string | null;
  light: Light;
  daysSinceContact: number | null;
  contacts30: number;
  trainingDone: string[];
  reasons: string[];
};
type Summary = { counts: Record<Light, number>; rows: SummaryRow[] };

type Log = {
  id: string;
  creator: { id: string; name: string; tiktokUser: string | null };
  type: string;
  channel: string;
  note: string | null;
  occurredAt: string;
  source: string;
  createdBy: string | null;
};

const BITACORA = "/api/panel/bitacora";
type Tab = "semaforo" | "registrar" | "registros";

const LIGHT_ORDER: Record<Light, number> = { rojo: 0, amarillo: 1, verde: 2 };

export default function BitacoraClient() {
  const { path } = useAgency();
  const [tab, setTab] = useState<Tab>("semaforo");
  const summary = usePanelData(`${BITACORA}?summary=1`) as {
    data?: Summary;
    error?: Error;
    mutate: () => Promise<unknown>;
  };
  const [typeFilter, setTypeFilter] = useState("");
  const logsUrl = typeFilter ? `${BITACORA}?type=${typeFilter}` : BITACORA;
  const logs = usePanelData(tab === "registros" ? logsUrl : null) as {
    data?: { logs: Log[] };
    error?: Error;
    mutate: () => Promise<unknown>;
  };

  const [lightFilter, setLightFilter] = useState<Light | "">("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (summary.data?.rows ?? [])
      .filter((r) => !lightFilter || r.light === lightFilter)
      .filter(
        (r) =>
          !q ||
          r.name.toLowerCase().includes(q) ||
          (r.tiktokUser ?? "").toLowerCase().includes(q) ||
          (r.manager ?? "").toLowerCase().includes(q)
      )
      .sort((a, b) => LIGHT_ORDER[a.light] - LIGHT_ORDER[b.light] || a.name.localeCompare(b.name));
  }, [summary.data, lightFilter, search]);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (summary.error) {
    return (
      <div>
        <TopBar title="Bitácora de servicios" subtitle="Evidencia de la atención a cada creador" />
        <PanelLoadError onRetry={() => summary.mutate()} />
      </div>
    );
  }

  const counts = summary.data?.counts ?? { verde: 0, amarillo: 0, rojo: 0 };

  return (
    <div>
      <TopBar title="Bitácora de servicios" subtitle="Evidencia de la atención a cada creador" />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {(["rojo", "amarillo", "verde"] as Light[]).map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => {
              setTab("semaforo");
              setLightFilter(lightFilter === l ? "" : l);
            }}
            className={cn(
              "glass-panel rounded-xl p-5 text-left transition",
              lightFilter === l && "ring-2 ring-accent"
            )}
          >
            <ServiceLight light={l} />
            <p className="mt-3 font-[family-name:var(--font-syne)] text-3xl font-bold">{counts[l]}</p>
            <p className="text-xs text-text-muted">
              {l === "rojo"
                ? "Más de 14 días sin contacto"
                : l === "amarillo"
                  ? "8–14 días sin contacto o capacitación incompleta"
                  : "Contacto esta semana y capacitación completa"}
            </p>
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {(
          [
            ["semaforo", "Semáforo"],
            ["registrar", "Registrar a varios"],
            ["registros", "Registros recientes"],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "rounded-lg px-4 py-2 text-sm font-medium transition",
              tab === id ? "bg-accent text-white" : "border border-border bg-bg-panel text-text-muted hover:text-text"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {(tab === "semaforo" || tab === "registrar") && (
        <div className="mb-4 max-w-sm">
          <input
            className={inputClass}
            placeholder="Buscar creador o manager…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      )}

      {tab === "semaforo" && (
        <Panel className="overflow-x-auto p-0">
          {!summary.data ? (
            <div className="h-48 animate-pulse" />
          ) : rows.length === 0 ? (
            <p className="p-5 text-sm text-text-muted">No hay creadores con ese filtro.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-text-muted">
                <tr className="border-b border-border-soft">
                  <th className="px-4 py-3">Creador</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Último contacto</th>
                  <th className="px-4 py-3">Contactos 30 d</th>
                  <th className="px-4 py-3">Capacitación</th>
                  <th className="px-4 py-3">Manager</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-border-soft/60 align-top">
                    <td className="px-4 py-3">
                      <Link href={path(`/creadores/${r.id}`)} className="font-medium hover:text-accent">
                        {r.name}
                      </Link>
                      {r.tiktokUser && <p className="text-xs text-text-muted">@{r.tiktokUser.replace(/^@/, "")}</p>}
                      {r.reasons.length > 0 && <p className="mt-1 text-xs text-text-muted">{r.reasons.join(" · ")}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <ServiceLight light={r.light} />
                    </td>
                    <td className="px-4 py-3">
                      {r.daysSinceContact == null ? "Nunca" : r.daysSinceContact === 0 ? "Hoy" : `Hace ${r.daysSinceContact} d`}
                    </td>
                    <td className="px-4 py-3">{r.contacts30}</td>
                    <td className="px-4 py-3">{r.trainingDone.length} de 3</td>
                    <td className="px-4 py-3 text-text-muted">{r.manager ?? "Sin manager"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
      )}

      {tab === "registrar" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">1. Elige a los creadores</h2>
              <div className="flex gap-3 text-xs">
                <button type="button" className="text-accent" onClick={() => setSelected(new Set(rows.map((r) => r.id)))}>
                  Todos los de la lista
                </button>
                <button type="button" className="text-text-muted" onClick={() => setSelected(new Set())}>
                  Ninguno
                </button>
              </div>
            </div>
            <p className="mb-3 text-xs text-text-muted">
              Útil para capacitaciones o avisos de grupo: marca a quienes asistieron.
            </p>
            <ul className="max-h-[28rem] space-y-1 overflow-y-auto pr-1 text-sm">
              {rows.map((r) => (
                <li key={r.id}>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-white/5">
                    <input type="checkbox" checked={selected.has(r.id)} onChange={() => toggle(r.id)} />
                    <span className="flex-1">{r.name}</span>
                    <ServiceLight light={r.light} className="scale-90" />
                  </label>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel>
            <h2 className="mb-3 font-semibold">2. Qué servicio fue ({selected.size} seleccionados)</h2>
            <ServiceLogForm
              creatorIds={[...selected]}
              defaultType="cap_normas"
              submitLabel={`Registrar a ${selected.size}`}
              onSaved={() => {
                setSelected(new Set());
                void summary.mutate();
              }}
            />
          </Panel>
        </div>
      )}

      {tab === "registros" && (
        <Panel>
          <div className="mb-4 max-w-xs">
            <Field label="Tipo de servicio">
              <select className={inputClass} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                <option value="">Todos</option>
                {SERVICE_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          {logs.error && <p className="text-sm text-danger">No se pudieron cargar los registros.</p>}
          {!logs.data && !logs.error && <div className="h-40 animate-pulse rounded-lg bg-white/5" />}
          {logs.data && logs.data.logs.length === 0 && (
            <p className="text-sm text-text-muted">Sin registros en los últimos 30 días.</p>
          )}
          {logs.data && logs.data.logs.length > 0 && (
            <ul className="space-y-2 text-sm">
              {logs.data.logs.map((l) => (
                <li
                  key={l.id}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-border-soft bg-bg px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <p>
                      <Link href={path(`/creadores/${l.creator.id}`)} className="font-medium hover:text-accent">
                        {l.creator.name}
                      </Link>
                      <span className="ml-2 text-text-muted">· {serviceLabel(l.type)}</span>
                    </p>
                    {l.note && <p className="mt-0.5 text-xs text-text-muted">{l.note}</p>}
                  </div>
                  <span className="text-xs text-text-muted">
                    {formatDateTime(l.occurredAt)} · {channelLabel(l.channel)}
                    {l.createdBy ? ` · ${l.createdBy}` : ""}
                    {l.source !== "manual" ? " · automático" : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
    </div>
  );
}
