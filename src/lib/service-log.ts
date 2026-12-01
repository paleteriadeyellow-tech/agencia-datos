/**
 * Bitácora de servicios (catálogo compartido entre servidor y cliente).
 *
 * TikTok (Procedimientos de resolución, oct-2026) deja salir a un creador si prueba que la agencia
 * no le dio los servicios básicos: comunicación diaria, formación básica (funciones de LIVE,
 * técnicas y normas) y respuesta a sus dudas. Lo prometido en la invitación también cuenta.
 */

export type ServiceGroup = "basico" | "adicional" | "otro";

export const SERVICE_TYPES = [
  { id: "comunicacion", label: "Comunicación", group: "basico" },
  { id: "cap_funciones", label: "Capacitación: funciones de LIVE", group: "basico" },
  { id: "cap_tecnicas", label: "Capacitación: técnicas de LIVE", group: "basico" },
  { id: "cap_normas", label: "Capacitación: normas de contenido", group: "basico" },
  { id: "respuesta_duda", label: "Respuesta a una duda", group: "basico" },
  { id: "aviso_evento", label: "Aviso de evento o campaña", group: "basico" },
  { id: "equipo", label: "Equipo entregado", group: "adicional" },
  { id: "asesoria", label: "Asesoría de LIVE", group: "adicional" },
  { id: "video", label: "Servicio de video corto", group: "adicional" },
  { id: "pago", label: "Pago o premio", group: "adicional" },
  { id: "kpi", label: "KPI enviado", group: "otro" },
  { id: "aviso_reglas", label: "Aviso de reglas", group: "otro" },
  { id: "one_on_one", label: "Reunión 1:1", group: "otro" },
  { id: "recordatorio", label: "Recordatorio de LIVE", group: "otro" },
  { id: "tarea", label: "Seguimiento (tarea cerrada)", group: "otro" },
] as const satisfies readonly { id: string; label: string; group: ServiceGroup }[];

export type ServiceTypeId = (typeof SERVICE_TYPES)[number]["id"];

export const SERVICE_TYPE_IDS = SERVICE_TYPES.map((t) => t.id) as [ServiceTypeId, ...ServiceTypeId[]];

export const CHANNELS = [
  { id: "whatsapp", label: "WhatsApp" },
  { id: "llamada", label: "Llamada" },
  { id: "live", label: "En su LIVE" },
  { id: "presencial", label: "Presencial" },
  { id: "backstage", label: "Backstage" },
  { id: "otro", label: "Otro" },
] as const;

export type ChannelId = (typeof CHANNELS)[number]["id"];
export const CHANNEL_IDS = CHANNELS.map((c) => c.id) as [ChannelId, ...ChannelId[]];

export const BASIC_TRAINING: ServiceTypeId[] = ["cap_funciones", "cap_tecnicas", "cap_normas"];

/**
 * Registro automático desde el navegador (KPI enviado, mensaje de WhatsApp abierto).
 * Nunca bloquea ni interrumpe la acción principal.
 */
export function autoLogService(payload: {
  creatorIds?: string[];
  nick?: string;
  type: ServiceTypeId;
  source: "kpi" | "whatsapp";
  note?: string;
}) {
  if (typeof window === "undefined") return;
  void fetch("/api/panel/bitacora", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ channel: "whatsapp", ...payload, note: payload.note?.slice(0, 300) ?? null }),
    keepalive: true,
  }).catch(() => {
    /* sin conexión: no interrumpe el envío */
  });
}

export function serviceLabel(id: string) {
  return SERVICE_TYPES.find((t) => t.id === id)?.label ?? id;
}

export function channelLabel(id: string) {
  return CHANNELS.find((c) => c.id === id)?.label ?? id;
}

/** Tipos que cuentan como "contacto" con el creador para el semáforo. */
const CONTACT_TYPES = new Set<string>(SERVICE_TYPES.map((t) => t.id));

export type Light = "verde" | "amarillo" | "rojo";

export type CoverageInput = {
  joinDate: Date | string;
  /** Registros del creador (al menos los de los últimos 30 días y todas sus capacitaciones). */
  logs: { type: string; occurredAt: Date | string }[];
  now?: Date;
};

export type Coverage = {
  light: Light;
  daysSinceContact: number | null;
  contacts30: number;
  trainingDone: ServiceTypeId[];
  trainingMissing: ServiceTypeId[];
  reasons: string[];
};

const DAY = 24 * 60 * 60 * 1000;

/**
 * Semáforo de atención (últimos 30 días):
 *  - verde: contacto en los últimos 7 días y capacitaciones básicas completas
 *    (a los nuevos se les da hasta 30 días desde su ingreso para completarlas).
 *  - amarillo: 8–14 días sin contacto, o capacitaciones incompletas.
 *  - rojo: más de 14 días sin contacto (o nunca).
 */
export function computeCoverage({ joinDate, logs, now = new Date() }: CoverageInput): Coverage {
  const t = now.getTime();
  const join = new Date(joinDate).getTime();
  const contactTimes = logs
    .filter((l) => CONTACT_TYPES.has(l.type))
    .map((l) => new Date(l.occurredAt).getTime())
    .filter((x) => x <= t);
  const last = contactTimes.length ? Math.max(...contactTimes) : null;
  const daysSinceContact = last == null ? null : Math.floor((t - last) / DAY);
  const contacts30 = contactTimes.filter((x) => t - x <= 30 * DAY).length;

  const doneSet = new Set(logs.map((l) => l.type));
  const trainingDone = BASIC_TRAINING.filter((id) => doneSet.has(id));
  const trainingMissing = BASIC_TRAINING.filter((id) => !doneSet.has(id));
  const isNew = t - join <= 30 * DAY;

  const reasons: string[] = [];
  let light: Light = "verde";

  if (daysSinceContact == null || daysSinceContact > 14) {
    light = "rojo";
    reasons.push(daysSinceContact == null ? "Sin contacto registrado" : `${daysSinceContact} días sin contacto`);
  } else if (daysSinceContact > 7) {
    light = "amarillo";
    reasons.push(`${daysSinceContact} días sin contacto`);
  }

  if (trainingMissing.length && !isNew) {
    if (light === "verde") light = "amarillo";
    reasons.push(`Faltan ${trainingMissing.length} de 3 capacitaciones básicas`);
  } else if (trainingMissing.length && isNew) {
    reasons.push(`Nuevo: completar capacitaciones básicas en sus primeros 30 días`);
  }

  return { light, daysSinceContact, contacts30, trainingDone, trainingMissing, reasons };
}
