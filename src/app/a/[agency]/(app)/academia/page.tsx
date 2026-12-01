import AcademiaClient from "@/components/pages/academia-client";
import { LESSONS, PASS_SCORE } from "@/lib/academia/lessons";

/** Solo se manda al navegador el índice de lecciones, nunca las respuestas de los exámenes. */
export default function AcademiaPage() {
  const lessons = LESSONS.map(({ id, order, title, summary, minutes, quiz }) => ({
    id,
    order,
    title,
    summary,
    minutes,
    questions: quiz.length,
  }));
  return <AcademiaClient lessons={lessons} passScore={PASS_SCORE} />;
}
