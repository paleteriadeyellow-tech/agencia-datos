import { cn } from "@/lib/utils";
import type { Light } from "@/lib/service-log";

const STYLE: Record<Light, string> = {
  verde: "border-success/40 bg-success/10 text-success",
  amarillo: "border-warning/40 bg-warning/10 text-warning",
  rojo: "border-danger/40 bg-danger/10 text-danger",
};

const LABEL: Record<Light, string> = {
  verde: "Al día",
  amarillo: "Atención",
  rojo: "Sin atención",
};

export function ServiceLight({ light, className }: { light: Light; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold",
        STYLE[light],
        className
      )}
    >
      <span className="h-2 w-2 rounded-full bg-current" aria-hidden />
      {LABEL[light]}
    </span>
  );
}
