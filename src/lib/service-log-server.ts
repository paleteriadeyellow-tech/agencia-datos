import { prisma } from "@/lib/prisma";
import type { ChannelId, ServiceTypeId } from "@/lib/service-log";

/**
 * Registra un servicio en la bitácora. Nunca debe romper la acción principal:
 * si falla, solo se reporta en consola.
 */
export async function logService(input: {
  creatorId: string;
  type: ServiceTypeId;
  channel?: ChannelId;
  note?: string | null;
  source: "manual" | "kpi" | "whatsapp" | "tarea";
  createdById?: string | null;
  occurredAt?: Date;
}) {
  try {
    const creator = await prisma.creator.findUnique({
      where: { id: input.creatorId },
      select: { agencySlug: true },
    });
    if (!creator) return null;
    return await prisma.serviceLog.create({
      data: {
        agencySlug: creator.agencySlug,
        creatorId: input.creatorId,
        type: input.type,
        channel: input.channel ?? "whatsapp",
        note: input.note?.trim() || null,
        source: input.source,
        createdById: input.createdById ?? null,
        occurredAt: input.occurredAt ?? new Date(),
      },
    });
  } catch (err) {
    console.error("[bitacora] no se pudo registrar el servicio", err);
    return null;
  }
}
