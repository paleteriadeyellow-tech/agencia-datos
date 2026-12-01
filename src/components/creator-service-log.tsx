"use client";

import Link from "next/link";
import { useAgency } from "@/lib/use-agency";
import { useMemo, useState } from "react";
import { ExternalLink, Printer, Trash2 } from "lucide-react";
import { useSession } from "next-auth/react";
import { Panel } from "@/components/ui";
import { ServiceLogForm } from "@/components/service-log-form";
import { ServiceLight } from "@/components/service-light";
import { usePanelData } from "@/lib/swr";
import { channelLabel, computeCoverage, serviceLabel } from "@/lib/service-log";
import { isAdmin } from "@/lib/permissions";
import { formatDateTime } from "@/lib/utils";

type Log = {
  id: string;
  type: string;
  channel: string;
  note: string | null;
  evidenceUrl: string | null;
  occurredAt: string;
  createdAt: string;
  source: string;
  createdBy: string | null;
  createdById: string | null;
};

const DAY = 24 * 60 * 60 * 1000;

/** Bitácora de servicios dentro de la ficha del creador. */
export function CreatorServiceLog({ creatorId, joinDate }: { creatorId: string; joinDate: string }) {
  const { path } = useAgency();
  const { data: session } = useSession();
  const admin = isAdmin(session?.user?.role);
  const myId = session?.user?.id;
  const from = useMemo(() => new Date(Date.now() - 180 * DAY).toISOString(), []);
  const url = `/api/panel/bitacora?creatorId=${creatorId}&from=${encodeURIComponent(from)}`;
  const { data, error, mutate } = usePanelData(url) as {
    data?: { logs: Log[] };
    error?: Error;
    mutate: () => Promise<unknown>;
  };
  const [showForm, setShowForm] = useState(false);
  const [fail, setFail] = useState("");

  const logs = data?.logs ?? [];
  const coverage = computeCoverage({ joinDate, logs });

  async function remove(id: string) {
    setFail("");
    const res = await fetch(`/api/panel/bitacora?id=${id}`, { method: "DELETE" });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setFail(json.error || "No se pudo borrar");
      return;
    }
    await mutate();
  }

  return (
    <Panel className="mb-8">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-[family-name:var(--font-syne)] text-lg font-semibold">Bitácora de servicios</h2>
          <p className="mt-1 text-xs text-text-muted">
            Evidencia de la atención que recibe. TikTok la puede pedir si el creador quiere salir.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data && <ServiceLight light={coverage.light} />}
          <Link
            href={path(`/bitacora/${creatorId}/imprimir`)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-bg-panel px-3 py-1.5 text-xs font-medium hover:bg-bg-hover"
          >
            <Printer className="h-3.5 w-3.5" />
            Evidencia (6 meses)
          </Link>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white hover:brightness-110"
          >
            {showForm ? "Cerrar" : "+ Servicio"}
          </button>
        </div>
      </div>

      {data && (
        <div className="mb-4 grid gap-3 text-sm sm:grid-cols-3">
          <div className="rounded-lg border border-border-soft bg-bg px-3 py-2">
            <p className="text-xs text-text-muted">Último contacto</p>
            <p className="font-medium">
              {coverage.daysSinceContact == null
                ? "Nunca"
                : coverage.daysSinceContact === 0
                  ? "Hoy"
                  : `Hace ${coverage.daysSinceContact} días`}
            </p>
          </div>
          <div className="rounded-lg border border-border-soft bg-bg px-3 py-2">
            <p className="text-xs text-text-muted">Contactos en 30 días</p>
            <p className="font-medium">{coverage.contacts30}</p>
          </div>
          <div className="rounded-lg border border-border-soft bg-bg px-3 py-2">
            <p className="text-xs text-text-muted">Capacitaciones básicas</p>
            <p className="font-medium">{coverage.trainingDone.length} de 3</p>
          </div>
        </div>
      )}
      {coverage.reasons.length > 0 && data && (
        <ul className="mb-4 list-disc space-y-0.5 pl-5 text-xs text-text-muted">
          {coverage.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}

      {showForm && (
        <div className="mb-5 rounded-xl border border-border-soft bg-bg p-4">
          <ServiceLogForm
            creatorIds={[creatorId]}
            onSaved={() => {
              void mutate();
            }}
          />
        </div>
      )}

      {error && <p className="text-sm text-danger">No se pudo cargar la bitácora.</p>}
      {fail && <p className="mb-2 text-sm text-danger">{fail}</p>}
      {!data && !error && <div className="h-24 animate-pulse rounded-lg bg-white/5" />}
      {data && logs.length === 0 && (
        <p className="text-sm text-text-muted">Aún no hay servicios registrados en los últimos 6 meses.</p>
      )}
      {logs.length > 0 && (
        <ul className="space-y-2 text-sm">
          {logs.map((l) => {
            const canDelete =
              admin || (l.createdById === myId && Date.now() - new Date(l.createdAt).getTime() <= DAY);
            return (
              <li
                key={l.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-border-soft bg-bg px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {serviceLabel(l.type)}
                    <span className="ml-2 text-xs font-normal text-text-muted">
                      {channelLabel(l.channel)}
                      {l.source !== "manual" ? " · automático" : ""}
                    </span>
                  </p>
                  {l.note && <p className="mt-0.5 text-xs text-text-muted">{l.note}</p>}
                  {l.evidenceUrl && (
                    <a
                      href={l.evidenceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-0.5 inline-flex items-center gap-1 text-xs text-accent"
                    >
                      <ExternalLink className="h-3 w-3" /> Evidencia
                    </a>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-text-muted">
                  <span>
                    {formatDateTime(l.occurredAt)}
                    {l.createdBy ? ` · ${l.createdBy}` : ""}
                  </span>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => remove(l.id)}
                      title="Borrar registro"
                      aria-label="Borrar registro"
                      className="rounded p-1 hover:bg-danger/10 hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
