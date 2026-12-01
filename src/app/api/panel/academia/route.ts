import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/api-auth";
import { userIdFromToken } from "@/lib/creator-scope";
import { prisma } from "@/lib/prisma";
import { getLesson, gradeQuiz, LESSON_IDS } from "@/lib/academia/lessons";

export const dynamic = "force-dynamic";

/**
 * GET            → mi avance en la Academia.
 * GET ?team=1    → (solo admin) avance de cada persona del equipo.
 */
export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req);
  if (auth.error) return auth.error;
  const { agencySlug } = auth;
  // El avance es siempre de la persona que inició sesión (aunque el admin esté usando "ver como")
  const me = userIdFromToken(auth.token);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (req.nextUrl.searchParams.get("team") === "1") {
    if (!auth.isAdmin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const rows = await prisma.lessonProgress.findMany({
      where: { agencySlug, lessonId: { in: LESSON_IDS }, passedAt: { not: null } },
      select: { userId: true },
    });
    const passed: Record<string, number> = {};
    for (const r of rows) passed[r.userId] = (passed[r.userId] ?? 0) + 1;
    return NextResponse.json({ total: LESSON_IDS.length, passed });
  }

  const progress = await prisma.lessonProgress.findMany({
    where: { userId: me, agencySlug },
    select: { lessonId: true, bestScore: true, attempts: true, passedAt: true },
  });
  return NextResponse.json({ total: LESSON_IDS.length, progress });
}

const postSchema = z.object({
  lessonId: z.string().min(1),
  answers: z.array(z.number().int().min(0)).max(50),
});

/** Califica un examen en el servidor y guarda el mejor resultado. */
export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req);
  if (auth.error) return auth.error;
  const { agencySlug } = auth;
  const me = userIdFromToken(auth.token);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const parsed = postSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });

  const lesson = getLesson(parsed.data.lessonId);
  if (!lesson) return NextResponse.json({ error: "Lección no encontrada" }, { status: 404 });
  if (parsed.data.answers.length !== lesson.quiz.length) {
    return NextResponse.json({ error: "Responde todas las preguntas" }, { status: 400 });
  }

  const result = gradeQuiz(lesson, parsed.data.answers);
  const prev = await prisma.lessonProgress.findUnique({
    where: { userId_lessonId: { userId: me, lessonId: lesson.id } },
    select: { bestScore: true, passedAt: true },
  });
  await prisma.lessonProgress.upsert({
    where: { userId_lessonId: { userId: me, lessonId: lesson.id } },
    create: {
      agencySlug,
      userId: me,
      lessonId: lesson.id,
      bestScore: result.score,
      attempts: 1,
      passedAt: result.passed ? new Date() : null,
    },
    update: {
      bestScore: Math.max(prev?.bestScore ?? 0, result.score),
      attempts: { increment: 1 },
      passedAt: prev?.passedAt ?? (result.passed ? new Date() : null),
    },
  });

  return NextResponse.json(result);
}
