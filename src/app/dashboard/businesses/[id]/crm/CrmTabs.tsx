"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

// Tablero and Lista are the two views of the CRM. "board" is the default tab (see crm/page.tsx), so its link is the
// bare pathname; Lista carries the ?tab= param.
const TABS = [
  { key: "board", label: "Tablero" },
  { key: "list", label: "Lista" },
] as const;

export function CrmTabs({ activeTab }: { activeTab: string }) {
  const pathname = usePathname();
  // Keeps the selected embudo (?pipeline=) when switching views.
  const pipelineParam = useSearchParams().get("pipeline");
  const suffix = pipelineParam ? `pipeline=${pipelineParam}` : "";

  return (
    <nav className="fl-seg" aria-label="Vista">
      {TABS.map((tab) => {
        const query = tab.key === "board" ? suffix : [`tab=${tab.key}`, suffix].filter(Boolean).join("&");
        return (
          <Link key={tab.key} href={query ? `${pathname}?${query}` : pathname} aria-current={activeTab === tab.key ? "page" : undefined} className="fl-seg-item">
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
