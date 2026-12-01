/**
 * Base de creadores: cómo se leen los encabezados de la hoja "DATOS DE CREADORES"
 * (y de futuros archivos) para guardarlos sin perder ninguna columna.
 */

export const BASE_FIELDS = [
  { key: "mes", label: "Mes" },
  { key: "estado", label: "Estado" },
  { key: "username", label: "Usuario TikTok" },
  { key: "telefono", label: "Teléfono" },
  { key: "talento", label: "Talento" },
  { key: "seguidoresInicio", label: "Seguidores al inicio" },
  { key: "seguidoresActual", label: "Seguidores actuales" },
  { key: "reclutador", label: "Reclutador" },
  { key: "fechaNacimiento", label: "Fecha de nacimiento" },
  { key: "fechaIngreso", label: "Fecha de ingreso" },
] as const;

export type BaseFieldKey = (typeof BASE_FIELDS)[number]["key"];

export function normHeader(h: string) {
  return h
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Encabezado de la hoja → campo fijo. Lo que no está aquí se guarda como columna extra con su nombre original. */
export function fieldForHeader(h: string): BaseFieldKey | null {
  const n = normHeader(h);
  if (!n) return null;
  if (n === "mes") return "mes";
  if (n === "estado") return "estado";
  if (n.startsWith("usuario tiktok") || n === "usuario" || n === "nombre de usuario" || n === "creador" || n === "handle")
    return "username";
  if (n.includes("telefono")) return "telefono";
  if (n === "talento" || n === "nicho") return "talento";
  if (n.includes("seguidores") && n.includes("inicio")) return "seguidoresInicio";
  if (n.includes("seguidores") && n.includes("actual")) return "seguidoresActual";
  if (n === "reclutador") return "reclutador";
  if (n.includes("nacimiento")) return "fechaNacimiento";
  if (n.includes("hora de conexion") || n.includes("fecha de ingreso") || n.includes("incorporacion")) return "fechaIngreso";
  return null;
}

export function cleanUsername(v: string) {
  return v.replace(/^@/, "").replace(/\s+/g, "").trim().toLowerCase();
}
