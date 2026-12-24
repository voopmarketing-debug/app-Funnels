"use client";

import { useRouter } from "next/navigation";

// Inicio summarizes one agent at a time — for an agency (or a client with
// several WhatsApp lines) this switches which one.
export function BusinessPicker({ currentId, businesses }: { currentId: string; businesses: { id: string; name: string }[] }) {
  const router = useRouter();
  return (
    <label className="pn-agente">
      <select value={currentId} onChange={(e) => router.push(`/dashboard?b=${e.target.value}`)} aria-label="Agente">
        {businesses.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
    </label>
  );
}
