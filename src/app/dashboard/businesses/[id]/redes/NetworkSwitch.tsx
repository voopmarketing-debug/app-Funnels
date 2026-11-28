"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { FacebookGlyph, InstagramGlyph } from "./icons";

export type NetworkFilter = "todas" | "facebook" | "instagram";

// Todas | Facebook | Instagram: breaks the dashboard down by network (kept in the address as ?red=).
export function NetworkSwitch({ value, available }: { value: NetworkFilter; available: ("facebook" | "instagram")[] }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  if (available.length < 2) return null;
  const href = (red: NetworkFilter) => {
    const params = new URLSearchParams(searchParams.toString());
    if (red === "todas") params.delete("red");
    else params.set("red", red);
    const qs = params.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };
  const items: { key: NetworkFilter; label: string; icon?: React.ReactNode }[] = [
    { key: "todas", label: "Todas" },
    { key: "facebook", label: "Facebook", icon: <FacebookGlyph /> },
    { key: "instagram", label: "Instagram", icon: <InstagramGlyph /> },
  ];
  return (
    <div className="inline-flex items-center gap-1.5" role="tablist" aria-label="Red social">
      {items.map((it) => (
        <Link
          key={it.key}
          href={href(it.key)}
          scroll={false}
          role="tab"
          aria-selected={value === it.key}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition [&_svg]:h-3.5 [&_svg]:w-3.5 ${
            value === it.key ? "bg-accent/15 text-accent ring-1 ring-accent/40" : "border border-border text-ink-muted hover:bg-surface-2 hover:text-ink"
          }`}
        >
          {it.icon}
          {it.label}
        </Link>
      ))}
    </div>
  );
}
