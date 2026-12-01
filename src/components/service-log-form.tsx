"use client";

import { useState } from "react";
import { Button, Field, inputClass } from "@/components/ui";
import { CHANNELS, SERVICE_TYPES, type ChannelId, type ServiceTypeId } from "@/lib/service-log";

const BITACORA = "/api/panel/bitacora";

function nowLocalInput() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

/** Formulario para registrar un servicio a uno o varios creadores. */
export function ServiceLogForm({
  creatorIds,
  onSaved,
  submitLabel,
  defaultType = "comunicacion",
}: {
  creatorIds: string[];
  onSaved?: (created: number) => void;
  submitLabel?: string;
  defaultType?: ServiceTypeId;
}) {
  const [type, setType] = useState<ServiceTypeId>(defaultType);
  const [channel, setChannel] = useState<ChannelId>("whatsapp");
  const [when, setWhen] = useState(nowLocalInput);
  const [note, setNote] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!creatorIds.length) {
      setMsg({ ok: false, text: "Elige al menos un creador." });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(BITACORA, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          creatorIds,
          type,
          channel,
          note: note || null,
          evidenceUrl: evidenceUrl || null,
          occurredAt: when ? new Date(when).toISOString() : null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "No se pudo guardar");
      setNote("");
      setEvidenceUrl("");
      setWhen(nowLocalInput());
      setMsg({ ok: true, text: json.created > 1 ? `Registrado para ${json.created} creadores.` : "Registrado." });
      onSaved?.(json.created ?? 0);
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "No se pudo guardar" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Servicio">
          <select className={inputClass} value={type} onChange={(e) => setType(e.target.value as ServiceTypeId)}>
            <optgroup label="Básicos (obligatorios)">
              {SERVICE_TYPES.filter((t) => t.group === "basico").map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Adicionales (si se prometieron)">
              {SERVICE_TYPES.filter((t) => t.group === "adicional").map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Otros">
              {SERVICE_TYPES.filter((t) => t.group === "otro" && t.id !== "tarea").map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </optgroup>
          </select>
        </Field>
        <Field label="Canal">
          <select className={inputClass} value={channel} onChange={(e) => setChannel(e.target.value as ChannelId)}>
            {CHANNELS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Fecha y hora">
          <input
            type="datetime-local"
            className={inputClass}
            value={when}
            max={nowLocalInput()}
            onChange={(e) => setWhen(e.target.value)}
          />
        </Field>
      </div>
      <Field label="Qué se hizo (breve)">
        <input
          className={inputClass}
          value={note}
          maxLength={1000}
          placeholder="Ej.: le expliqué cómo usar la meta de LIVE; resolvimos su duda de pagos"
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      <Field label="Evidencia (enlace a captura, opcional)">
        <input
          className={inputClass}
          value={evidenceUrl}
          maxLength={1000}
          placeholder="https://…"
          onChange={(e) => setEvidenceUrl(e.target.value)}
        />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={busy}>
          {busy ? "Guardando…" : submitLabel ?? "Registrar servicio"}
        </Button>
        {msg && <span className={msg.ok ? "text-sm text-success" : "text-sm text-danger"}>{msg.text}</span>}
      </div>
    </form>
  );
}
