import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isAgencySlug } from "@/lib/agencies";
import { applyViewAs, getScope } from "@/lib/creator-scope";
import { parseViewAsId, VIEW_AS_COOKIE } from "@/lib/view-as";
import { channelLabel, computeCoverage, serviceLabel, SERVICE_TYPES } from "@/lib/service-log";
import { formatDate, formatDateTime } from "@/lib/utils";
import { PrintButton } from "@/components/print-button";

const DAY = 24 * 60 * 60 * 1000;

/** Hoja imprimible (o "Guardar como PDF") con la bitácora de los últimos 6 meses de un creador. */
export default async function BitacoraPrintPage({
  params,
}: {
  params: Promise<{ agency: string; id: string }>;
}) {
  const { agency, id } = await params;
  if (!isAgencySlug(agency)) notFound();
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.user.agencySlug !== agency) notFound();

  const creator = await prisma.creator.findFirst({
    where: { id, agencySlug: agency },
    select: { id: true, name: true, tiktokUser: true, joinDate: true, managerId: true, manager: { select: { name: true } } },
  });
  if (!creator) notFound();

  const cookieStore = await cookies();
  const { scope } = await applyViewAs(
    getScope({ id: session.user.id, role: session.user.role }),
    agency,
    parseViewAsId(cookieStore.get(VIEW_AS_COOKIE)?.value)
  );
  // Admin, el manager del creador, o quien tiene permiso de ver a todos
  if (!scope.admin && !scope.viewAll && creator.managerId !== scope.userId) notFound();

  const now = new Date();
  const from = new Date(now.getTime() - 180 * DAY);
  const logs = await prisma.serviceLog.findMany({
    where: { creatorId: id, agencySlug: agency, occurredAt: { gte: from } },
    orderBy: { occurredAt: "asc" },
  });
  const authorIds = [...new Set(logs.map((l) => l.createdById).filter(Boolean))] as string[];
  const authors = authorIds.length
    ? await prisma.user.findMany({ where: { id: { in: authorIds } }, select: { id: true, name: true } })
    : [];
  const authorName = new Map(authors.map((a) => [a.id, a.name]));
  const coverage = computeCoverage({ joinDate: creator.joinDate, logs, now });

  const byType = SERVICE_TYPES.map((t) => ({ ...t, n: logs.filter((l) => l.type === t.id).length })).filter(
    (t) => t.n > 0
  );

  return (
    <div className="print-area mx-auto max-w-4xl bg-white p-8 text-black">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-gray-500">Registro de servicios a creador</p>
          <h1 className="text-2xl font-bold">{creator.name}</h1>
          <p className="text-sm text-gray-600">
            {creator.tiktokUser ? `@${creator.tiktokUser.replace(/^@/, "")} · ` : ""}
            En la agencia desde {formatDate(creator.joinDate)} · Manager: {creator.manager?.name ?? "sin asignar"}
          </p>
          <p className="text-sm text-gray-600">
            Periodo: {formatDate(from)} – {formatDate(now)} · {logs.length} registros
          </p>
        </div>
        <PrintButton />
      </div>

      <section className="mb-6 grid grid-cols-3 gap-3 text-sm">
        <div className="rounded border border-gray-300 p-3">
          <p className="text-xs text-gray-500">Contactos en 30 días</p>
          <p className="text-lg font-semibold">{coverage.contacts30}</p>
        </div>
        <div className="rounded border border-gray-300 p-3">
          <p className="text-xs text-gray-500">Capacitaciones básicas</p>
          <p className="text-lg font-semibold">{coverage.trainingDone.length} de 3</p>
          <p className="text-xs text-gray-500">{coverage.trainingDone.map(serviceLabel).join(", ") || "—"}</p>
        </div>
        <div className="rounded border border-gray-300 p-3">
          <p className="text-xs text-gray-500">Servicios por tipo</p>
          <p className="text-xs">{byType.map((t) => `${t.label}: ${t.n}`).join(" · ") || "—"}</p>
        </div>
      </section>

      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-b-2 border-gray-400 text-left">
            <th className="py-2 pr-2">Fecha</th>
            <th className="py-2 pr-2">Servicio</th>
            <th className="py-2 pr-2">Canal</th>
            <th className="py-2 pr-2">Detalle</th>
            <th className="py-2 pr-2">Responsable</th>
            <th className="py-2">Evidencia</th>
          </tr>
        </thead>
        <tbody>
          {logs.length === 0 && (
            <tr>
              <td colSpan={6} className="py-4 text-gray-500">
                Sin registros en este periodo.
              </td>
            </tr>
          )}
          {logs.map((l) => (
            <tr key={l.id} className="border-b border-gray-200 align-top">
              <td className="py-1.5 pr-2 whitespace-nowrap">{formatDateTime(l.occurredAt)}</td>
              <td className="py-1.5 pr-2">{serviceLabel(l.type)}</td>
              <td className="py-1.5 pr-2">{channelLabel(l.channel)}</td>
              <td className="py-1.5 pr-2">{l.note ?? ""}</td>
              <td className="py-1.5 pr-2">{l.createdById ? authorName.get(l.createdById) ?? "" : "Sistema"}</td>
              <td className="py-1.5 break-all">{l.evidenceUrl ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="mt-6 text-[10px] text-gray-500">
        Generado el {formatDateTime(now)}. Los registros automáticos provienen del envío de KPI, mensajes y tareas del panel.
      </p>
    </div>
  );
}
