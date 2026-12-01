"use client";

import Link from "next/link";
import { useAgency } from "@/lib/use-agency";
import { useState } from "react";
import { Button, Panel } from "@/components/ui";
import { invalidatePanel, PANEL } from "@/lib/swr";
import { cn } from "@/lib/utils";

type Question = { q: string; options: string[] };
type Result = {
  score: number;
  passed: boolean;
  review: { correct: boolean; answer: number; why: string }[];
};

const nextLinkClass =
  "inline-flex items-center rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white hover:brightness-110";

/** Examen de una lección. Se califica en el servidor; aquí solo se eligen respuestas. */
export function LessonQuiz({
  lessonId,
  questions,
  passScore,
  next,
}: {
  lessonId: string;
  questions: Question[];
  passScore: number;
  next: { id: string; title: string } | null;
}) {
  const { path } = useAgency();
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null));
  const [result, setResult] = useState<Result | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const complete = answers.every((a) => a != null);

  async function submit() {
    if (!complete) return;
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/panel/academia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonId, answers }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "No se pudo calificar");
      setResult(json as Result);
      invalidatePanel(PANEL.academia);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo calificar");
    } finally {
      setSending(false);
    }
  }

  function retry() {
    setAnswers(questions.map(() => null));
    setResult(null);
  }

  return (
    <Panel className="mt-6">
      <h2 className="font-[family-name:var(--font-syne)] text-lg font-semibold">Examen</h2>
      <p className="mb-4 text-xs text-text-muted">
        Necesitas {passScore}% o más para aprobar. Puedes intentarlo las veces que quieras.
      </p>

      <ol className="space-y-5">
        {questions.map((question, qi) => {
          const r = result?.review[qi];
          return (
            <li key={qi}>
              <p className="mb-2 text-sm font-medium">
                {qi + 1}. {question.q}
              </p>
              <div className="space-y-1.5">
                {question.options.map((opt, oi) => {
                  const chosen = answers[qi] === oi;
                  const isRight = r != null && r.answer === oi;
                  const isWrongPick = r != null && chosen && !r.correct;
                  return (
                    <label
                      key={oi}
                      className={cn(
                        "flex items-start gap-2 rounded-lg border px-3 py-2 text-sm transition",
                        result ? "cursor-default" : "cursor-pointer hover:bg-bg-hover/40",
                        isRight
                          ? "border-emerald-500/50 bg-emerald-500/10"
                          : isWrongPick
                            ? "border-danger/50 bg-danger/10"
                            : chosen
                              ? "border-accent bg-accent/10"
                              : "border-border-soft"
                      )}
                    >
                      <input
                        type="radio"
                        name={`q${qi}`}
                        className="mt-0.5"
                        checked={chosen}
                        disabled={Boolean(result)}
                        onChange={() => setAnswers((prev) => prev.map((a, i) => (i === qi ? oi : a)))}
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
              {r && !r.correct && <p className="mt-1.5 text-xs text-text-muted">{r.why}</p>}
            </li>
          );
        })}
      </ol>

      {error && <p className="mt-4 text-sm text-danger">{error}</p>}

      {result ? (
        <div
          className={cn(
            "mt-5 rounded-lg border p-4",
            result.passed ? "border-emerald-500/40 bg-emerald-500/10" : "border-danger/40 bg-danger/10"
          )}
        >
          <p className="font-medium">
            {result.passed ? "¡Aprobado!" : "Todavía no"} · {result.score}%
          </p>
          <p className="mt-1 text-sm text-text-muted">
            {result.passed ? "Lección aprobada. Sigue con la siguiente." : "Repasa la lección y vuelve a intentarlo."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {!result.passed && (
              <Button type="button" variant="secondary" onClick={retry}>
                Intentar de nuevo
              </Button>
            )}
            {result.passed && next && (
              <Link href={path(`/academia/${next.id}`)} className={nextLinkClass}>
                Siguiente: {next.title}
              </Link>
            )}
            {result.passed && !next && (
              <Link href={path("/academia")} className={nextLinkClass}>
                Ver mi certificación
              </Link>
            )}
          </div>
        </div>
      ) : (
        <Button type="button" className="mt-5" disabled={!complete || sending} onClick={submit}>
          {sending ? "Calificando…" : "Enviar respuestas"}
        </Button>
      )}
    </Panel>
  );
}
