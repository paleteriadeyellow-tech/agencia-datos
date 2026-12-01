"use client";

import Link from "next/link";
import { useAgency } from "@/lib/use-agency";
import { Award, CheckCircle2, Circle, Clock, Lock } from "lucide-react";
import { TopBar } from "@/components/top-bar";
import { Panel } from "@/components/ui";
import { PanelLoadError } from "@/components/panel-load-error";
import { PANEL, usePanelData } from "@/lib/swr";
import { cn } from "@/lib/utils";

export type LessonMeta = {
  id: string;
  order: number;
  title: string;
  summary: string;
  minutes: number;
  questions: number;
};

type Progress = { lessonId: string; bestScore: number; attempts: number; passedAt: string | null };

export default function AcademiaClient({ lessons, passScore }: { lessons: LessonMeta[]; passScore: number }) {
  const { path } = useAgency();
  const { data, error, mutate } = usePanelData(PANEL.academia) as {
    data?: { total: number; progress: Progress[] };
    error?: Error;
    mutate: () => void;
  };

  const byId = new Map((data?.progress ?? []).map((p) => [p.lessonId, p]));
  const passed = lessons.filter((l) => byId.get(l.id)?.passedAt).length;
  const pct = lessons.length ? Math.round((passed / lessons.length) * 100) : 0;
  const certified = lessons.length > 0 && passed === lessons.length;
  // Se avanza en orden: la siguiente lección se abre al aprobar la anterior.
  const firstPending = lessons.findIndex((l) => !byId.get(l.id)?.passedAt);

  return (
    <div>
      <TopBar
        title="Academia El Árbol"
        subtitle={`Tu ruta de entrenamiento · aprueba cada examen con ${passScore}% o más`}
      />

      {error ? (
        <PanelLoadError message={error.message} onRetry={() => mutate()} />
      ) : (
        <>
          <Panel className="mb-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-xl",
                    certified ? "bg-emerald-500/15 text-emerald-400" : "bg-accent/15 text-accent"
                  )}
                >
                  <Award className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-medium">{certified ? "Manager certificado" : "Certificación de manager"}</p>
                  <p className="text-xs text-text-muted">
                    {data ? `${passed} de ${lessons.length} lecciones aprobadas` : "Cargando avance…"}
                  </p>
                </div>
              </div>
              <p className="text-2xl font-semibold tabular-nums">{pct}%</p>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-bg-hover">
              <div
                className={cn("h-full rounded-full transition-all", certified ? "bg-emerald-500" : "bg-accent")}
                style={{ width: `${pct}%` }}
              />
            </div>
            {!certified && (
              <p className="mt-3 text-xs text-text-muted">
                Al aprobar todas las lecciones quedas certificado y la dirección te puede asignar creadores.
              </p>
            )}
          </Panel>

          <div className="grid gap-3">
            {lessons.map((l, i) => {
              const p = byId.get(l.id);
              const done = Boolean(p?.passedAt);
              const locked = data != null && firstPending !== -1 && i > firstPending;
              const body = (
                <div className="flex items-start gap-4">
                  <div className="mt-0.5">
                    {done ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    ) : locked ? (
                      <Lock className="h-5 w-5 text-text-muted" />
                    ) : (
                      <Circle className="h-5 w-5 text-accent" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {l.order}. {l.title}
                    </p>
                    <p className="mt-0.5 text-sm text-text-muted">{l.summary}</p>
                    <p className="mt-2 flex flex-wrap items-center gap-3 text-xs text-text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" /> {l.minutes} min
                      </span>
                      <span>{l.questions} preguntas</span>
                      {p && (
                        <span>
                          Mejor resultado: {p.bestScore}% · {p.attempts} {p.attempts === 1 ? "intento" : "intentos"}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              );
              return locked ? (
                <Panel key={l.id} className="opacity-60">
                  {body}
                </Panel>
              ) : (
                <Link key={l.id} href={path(`/academia/${l.id}`)} className="block">
                  <Panel className="transition hover:bg-bg-hover/40">{body}</Panel>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
