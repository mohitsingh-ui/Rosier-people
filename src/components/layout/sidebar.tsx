"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_ICONS } from "./icons";
import { LogoMark } from "./logo";
import type { NavItem } from "./nav";

export function isActive(pathname: string, href: string) {
  return href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(href + "/");
}

/** Keka-style dark icon rail: icon with a short label under it. */
export function Sidebar({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const groups = ["main", "work", "admin"] as const;
  return (
    <aside className="hidden lg:flex flex-col shrink-0 w-[92px] bg-rail text-rail-ink sticky top-0 h-dvh">
      <div className="h-16 grid place-items-center border-b border-white/10">
        <Link href="/dashboard" aria-label="Rosier People home" className="rounded-[12px] ring-2 ring-white/15"><LogoMark size={38} /></Link>
      </div>
      <nav className="rail-scroll flex-1 overflow-y-auto py-2 px-2" aria-label="Main">
        {groups.map((g, gi) => {
          const list = items.filter((i) => i.group === g);
          if (!list.length) return null;
          return (
            <ul key={g} className={cn("space-y-1", gi > 0 && "mt-2 pt-2 border-t border-white/10")}>
              {list.map((it) => {
                const Icon = NAV_ICONS[it.icon];
                const on = isActive(pathname, it.href);
                return (
                  <li key={it.href}>
                    <Link href={it.href} aria-current={on ? "page" : undefined}
                      className={cn("relative flex flex-col items-center justify-center gap-1 rounded-[12px] py-2 px-1 text-center transition-colors",
                        on ? "bg-white/12 text-white" : "text-rail-ink/75 hover:bg-white/6 hover:text-white")}>
                      {on && <span className="absolute left-[-8px] top-2 bottom-2 w-1 rounded-r-full bg-orange" />}
                      <span className={cn("size-8 rounded-[10px] grid place-items-center transition-colors", on ? "bg-orange text-white shadow-[0_4px_12px_-2px_rgb(242_107_29/0.6)]" : "")}>
                        <Icon className="size-[19px]" strokeWidth={on ? 2.2 : 1.8} />
                      </span>
                      <span className="text-[10.5px] leading-tight font-medium line-clamp-2">{it.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          );
        })}
      </nav>
    </aside>
  );
}
