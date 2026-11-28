"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

// Only rendered when a business has more than one embudo (funnel) — most
// businesses have just the one default, and showing a single-option
// dropdown would only add noise.
export function PipelineSwitcher({
  pipelines,
  selectedPipelineId,
}: {
  pipelines: { id: string; name: string }[];
  selectedPipelineId: string;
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
      className="fl-select-key py-2 pl-3 text-xs font-semibold text-ink outline-none"
      title="Cambiar de embudo"
    >
      {pipelines.map((p) => (
        <option key={p.id} value={p.id}>
          🔀 {p.name}
        </option>
      ))}
    </select>
  );
}
