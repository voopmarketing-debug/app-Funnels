"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

// Only rendered when a business has more than one embudo (funnel) — most
// businesses have just the one default, and showing a single-option
// dropdown would only add noise.
export function PipelineSwitcher({
  pipelines,
  selectedPipelineId,
  title = false,
}: {
  pipelines: { id: string; name: string }[];
  selectedPipelineId: string;
  /** The funnel's name as the heading of the CRM toolbar (bold capitals) instead of a small dropdown. */
  title?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return (
    <select
      value={selectedPipelineId}
      onChange={(e) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set("pipeline", e.target.value);
        params.delete("conv");
        router.push(`${pathname}?${params.toString()}`);
      }}
      className={title ? "fl-select-key h-8 max-w-[16rem] py-0 pl-3 text-sm font-bold uppercase tracking-wide text-ink outline-none" : "fl-select-key py-2 pl-3 text-xs font-semibold text-ink outline-none"}
      title="Cambiar de embudo"
    >
      {pipelines.map((p) => (
        <option key={p.id} value={p.id}>
          {title ? p.name : `🔀 ${p.name}`}
        </option>
      ))}
    </select>
  );
}
