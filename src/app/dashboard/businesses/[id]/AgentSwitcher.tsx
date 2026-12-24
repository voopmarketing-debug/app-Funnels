"use client";

import { useRouter } from "next/navigation";

// Lets someone with more than one agent (a client on Starter/Pro running
// several lines, or the agency) jump straight to another agent's KPIs/CRM
// without going back through "Agentes de IA" first. `section` is whatever
// sub-path follows the business id ("analytics", "crm", "conversaciones"…) so switching
// stays on the same kind of page.
export function AgentSwitcher({
  businesses,
  currentId,
  section,
}: {
  businesses: { id: string; name: string }[];
  currentId: string;
  // "" = the agent's own setup page (the business root).
  section: "" | "analytics" | "crm" | "conversaciones" | "difusiones";
}) {
  const router = useRouter();

  if (businesses.length <= 1) return null;

  return (
    <label className="pn-agente">
      <select value={currentId} onChange={(e) => router.push(`/dashboard/businesses/${e.target.value}${section ? `/${section}` : ""}`)} aria-label="Agente">
        {businesses.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
    </label>
  );
}
