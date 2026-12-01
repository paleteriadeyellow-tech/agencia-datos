import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { TopBar } from "@/components/top-bar";
import { Panel } from "@/components/ui";
import { LessonQuiz } from "@/components/lesson-quiz";
import { getLesson, LESSONS, PASS_SCORE, publicQuiz } from "@/lib/academia/lessons";
import { agencyPath, isAgencySlug } from "@/lib/agencies";

export default async function LessonPage({
  params,
}: {
  params: Promise<{ agency: string; id: string }>;
}) {
  const { agency, id } = await params;
  if (!isAgencySlug(agency)) notFound();
  const lesson = getLesson(id);
  if (!lesson) notFound();
  const next = LESSONS.find((l) => l.order === lesson.order + 1) ?? null;

  return (
    <div className="mx-auto max-w-3xl">
      <Link href={agencyPath(agency, "/academia")} className="mb-4 inline-flex items-center gap-1 text-sm text-text-muted hover:text-text">
        <ArrowLeft className="h-4 w-4" /> Academia
      </Link>
      <TopBar title={`${lesson.order}. ${lesson.title}`} subtitle={`${lesson.summary} · ${lesson.minutes} min`} />

      <div className="space-y-4">
        {lesson.sections.map((s) => (
          <Panel key={s.heading}>
            <h2 className="mb-2 font-[family-name:var(--font-syne)] text-lg font-semibold">{s.heading}</h2>
            {s.body && <p className="text-sm leading-relaxed text-text/90">{s.body}</p>}
            {s.bullets && (
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-text/90">
                {s.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            )}
          </Panel>
        ))}
      </div>

      <LessonQuiz
        lessonId={lesson.id}
        questions={publicQuiz(lesson)}
        passScore={PASS_SCORE}
        next={next ? { id: next.id, title: next.title } : null}
      />
    </div>
  );
}
