import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { prisma } from "@/lib/prisma";
import { anthropic } from "@/lib/anthropicClient";
import { recordAnthropicUsage, withAiUsage } from "@/lib/aiUsage";
import { AvailabilitySchema, DEFAULT_AVAILABILITY } from "@/lib/agendaAvailability";
import { parseServices } from "@/lib/agendaServices";
import { describeAnthropicError } from "@/lib/aiServiceHealth";
import { FACTS_SYSTEM_PROMPT, FactsSchema, fillFlowHoles, hasHoles, type Facts } from "./businessFacts";
import type { Flow } from "./flow";

// Server side of businessFacts.ts: reads what the business already has and
// asks a small model to tidy it into WhatsApp text.

const FACTS_MODEL = "claude-haiku-4-5";
const DAYS: [keyof typeof DEFAULT_AVAILABILITY, string][] = [
  ["monday", "Lunes"],
  ["tuesday", "Martes"],
  ["wednesday", "Miércoles"],
  ["thursday", "Jueves"],
  ["friday", "Viernes"],
  ["saturday", "Sábado"],
  ["sunday", "Domingo"],
];

/** Everything the business has written about itself, as plain text; null when there is nothing. */
async function gatherSources(businessId: string): Promise<string | null> {
  const [agent, products, agenda] = await Promise.all([
    prisma.aIAgent.findUnique({ where: { businessId }, select: { systemPrompt: true } }),
    prisma.product.findMany({ where: { businessId, active: true }, orderBy: { position: "asc" }, take: 25, select: { name: true, price: true, currency: true, description: true } }),
    prisma.agendaConfig.findFirst({ where: { website: { businessId } }, select: { address: true, services: true, availability: true } }),
  ]);
  const parts: string[] = [];
  if (agent?.systemPrompt?.trim()) parts.push(`INSTRUCCIONES DEL AGENTE:\n${agent.systemPrompt.trim().slice(0, 8000)}`);
  if (products.length > 0) {
    parts.push(`CATÁLOGO:\n${products.map((p) => `- ${p.name}${p.price != null ? ` | ${p.price} ${p.currency}` : ""}${p.description ? ` | ${p.description.slice(0, 100)}` : ""}`).join("\n")}`);
  }
  if (agenda) {
    const lines: string[] = [];
    if (agenda.address?.trim()) lines.push(`Dirección: ${agenda.address.trim()}`);
    const services = parseServices(agenda.services);
    if (services.length > 0) lines.push(`Servicios:\n${services.map((s) => `- ${s.name}${s.price ? ` | ${s.price}` : ""}`).join("\n")}`);
    const availability = AvailabilitySchema.catch(DEFAULT_AVAILABILITY).parse(agenda.availability);
    const open = DAYS.filter(([key]) => availability[key].enabled).map(([key, label]) => `${label} ${availability[key].start}-${availability[key].end}`);
    if (open.length > 0) lines.push(`Horario de la agenda: ${open.join(", ")}`);
    if (lines.length > 0) parts.push(`AGENDA:\n${lines.join("\n")}`);
  }
  return parts.length > 0 ? parts.join("\n\n") : null;
}

export type FactsResult = { ok: true; facts: Facts } | { ok: false; reason: "no_data" } | { ok: false; reason: "ai_failed"; billing: boolean };

/** The business's prices, address, hours and description as tidy text, or why there are none (nothing written, or the AI could not read it). */
export async function loadBusinessFacts(businessId: string): Promise<FactsResult> {
  const sources = await gatherSources(businessId);
  if (!sources) return { ok: false, reason: "no_data" };
  try {
    const res = await withAiUsage(businessId, "ASSISTANT", async () => {
      const out = await anthropic.messages.parse({
        model: FACTS_MODEL,
        max_tokens: 1500,
        system: FACTS_SYSTEM_PROMPT,
        output_config: { format: zodOutputFormat(FactsSchema) },
        messages: [{ role: "user", content: sources }],
      });
      await recordAnthropicUsage(FACTS_MODEL, out.usage);
      return out;
    });
    return res.parsed_output ? { ok: true, facts: res.parsed_output } : { ok: false, reason: "ai_failed", billing: false };
  } catch (err) {
    console.error("[flow facts] failed:", err instanceof Error ? `${err.name}: ${err.message.slice(0, 300)}` : "unknown");
    return { ok: false, reason: "ai_failed", billing: describeAnthropicError(err).billing };
  }
}

/** Fills the holes of a new flow with the business's own data when it has it; never fails (the holes just stay). */
export async function autoFillFlow(businessId: string, flow: Flow): Promise<Flow> {
  if (!hasHoles(flow)) return flow;
  const result = await loadBusinessFacts(businessId);
  return result.ok ? fillFlowHoles(flow, result.facts).flow : flow;
}
