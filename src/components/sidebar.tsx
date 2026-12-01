"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  CheckSquare,
  Megaphone,
  Wallet,
  FileText,
  Gift,
  Award,
  UserCog,
  UserPlus,
  Gem,
  Smartphone,
  Send,
  MessageCircle,
  Radio,
  Sun,
  UserSearch,
  Target,
  Repeat,
  Image as ImageIcon,
  ClipboardList,
  Table2,
  GraduationCap,
  Layers,
  CalendarRange,
  CalendarClock,
  ListChecks,
  PhoneCall,
  Swords,
  Clapperboard,
  Medal,
  Gavel,
  Menu,
  X,
  ArrowLeftRight,
  Bot,
  Sparkles,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { signOut, useSession } from "next-auth/react";
import { writeViewAsCookie } from "@/lib/view-as";
import { clearPanelCaches } from "@/lib/swr";
import { cn } from "@/lib/utils";
import { filterNavByRole } from "@/lib/permissions";
import { useAgency } from "@/lib/use-agency";
import { useViewAs } from "@/components/view-as";
import { apisForRoute, warmApis } from "@/lib/nav-prefetch";

const nav = [
  { href: "/asistente", label: "Asistente", icon: Sparkles },
  { href: "/robot", label: "Robot diario", icon: Bot },
  { href: "/mi-dia", label: "Tareas diarias", icon: Sun },
  { href: "/metas-creadores", label: "Metas de creadores", icon: Target },
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/creadores", label: "Creadores", icon: Users },
  { href: "/base-creadores", label: "Base de creadores", icon: Table2 },
  { href: "/prospectos", label: "Prospectos", icon: UserSearch },
  { href: "/control-diamantes", label: "Control de diamantes", icon: Gem },
  { href: "/clasificacion", label: "Clasificación de creadores", icon: Layers },
  { href: "/metricas", label: "App livecoins", icon: Smartphone },
  { href: "/envio-kpi", label: "Envío de KPI", icon: Send },
  { href: "/mensajes-wa", label: "Mensajes WhatsApp", icon: MessageCircle },
  { href: "/bitacora", label: "Bitácora de servicios", icon: ClipboardList },
  { href: "/academia", label: "Academia", icon: GraduationCap },
  { href: "/tareas", label: "Tareas", icon: CheckSquare },
  { href: "/plantillas", label: "Tareas fijas", icon: Repeat },
  { href: "/campanas", label: "Campañas", icon: Megaphone },
  { href: "/calendario-mensual", label: "Calendario mensual", icon: CalendarRange },
  { href: "/reclutamiento", label: "Reclutamiento y seguimiento", icon: UserPlus },
  { href: "/programacion", label: "Programación semanal", icon: CalendarClock },
  { href: "/control-usuarios", label: "Control de usuarios", icon: ListChecks },
  { href: "/llamadas", label: "Llamadas 1:1", icon: PhoneCall },
  { href: "/graduacion-batallas", label: "Graduación de batallas", icon: Swords },
  { href: "/sugerencia-video", label: "Sugerencia de video", icon: Clapperboard },
  { href: "/batallas-oficiales", label: "Batallas oficiales", icon: Medal },
  { href: "/finanzas", label: "Finanzas", icon: Wallet },
  { href: "/bonos", label: "Bonos", icon: Gift },
  { href: "/bonos-niveles", label: "Bonos por niveles", icon: Award },
  { href: "/contratos", label: "Contratos", icon: FileText },
  { href: "/managers", label: "Managers", icon: UserCog },
  { href: "/evidencias", label: "Evidencias", icon: ImageIcon },
  { href: "/subastas", label: "Sistema de subastas", icon: Gavel },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const { slug, shortName, path } = useAgency();
  const { viewAsName } = useViewAs();
  const [open, setOpen] = useState(false);

  const role = session?.user?.role;
  const visibleNav = useMemo(() => filterNavByRole(nav, role), [role]);

  useEffect(() => {
    visibleNav.forEach((item) => router.prefetch(path(item.href)));
  }, [router, path, visibleNav]);

  const content = (
    <aside className="flex h-full w-64 flex-col border-r border-border-soft bg-bg-elevated">
      <div className="flex items-center gap-3 border-b border-border-soft px-5 py-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-white">
          <Radio className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate font-[family-name:var(--font-syne)] text-lg font-bold leading-none tracking-tight">
            {shortName}
          </p>
          <p className="mt-1 text-xs text-text-muted">
            {viewAsName
              ? `Vista · ${viewAsName}`
              : role === "admin"
                ? "Admin · Backstage"
                : role === "manager"
                  ? "Manager · Backstage"
                  : "Backstage"}
          </p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {visibleNav.map((item) => {
          const href = path(item.href);
          const active =
            pathname === href || pathname.startsWith(href + "/");
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={href}
              prefetch
              onMouseEnter={() => {
                router.prefetch(href);
                warmApis(apisForRoute(item.href));
              }}
              onFocus={() => {
                router.prefetch(href);
                warmApis(apisForRoute(item.href));
              }}
              onClick={() => setOpen(false)}
              className={cn(
                "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors",
                active
                  ? "bg-accent-soft text-white"
                  : "text-text-muted hover:bg-bg-hover hover:text-text"
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4",
                  active ? "text-accent" : "text-text-muted"
                )}
              />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-border-soft p-4">
        <Link
          href="/"
          onClick={() => {
            writeViewAsCookie(null);
            clearPanelCaches();
            void signOut({ redirect: false });
          }}
          className="flex items-center gap-2 text-xs text-text-muted transition hover:text-accent"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          Cambiar agencia
        </Link>
        <p className="text-[10px] text-text-muted/70">Agencia: {slug}</p>
      </div>
    </aside>
  );

  return (
    <>
      <button
        type="button"
        className="fixed left-4 top-4 z-50 rounded-lg border border-border bg-bg-panel p-2 lg:hidden"
        onClick={() => setOpen((v) => !v)}
        aria-label="Menú"
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      <div className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:block">
        {content}
      </div>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-y-0 left-0">{content}</div>
        </div>
      )}
    </>
  );
}
