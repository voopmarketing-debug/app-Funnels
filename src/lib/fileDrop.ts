// What a file box accepts, read from its `accept` attribute, for files that are dragged instead of picked.

const list = (accept: string) => accept.split(",").map((a) => a.trim().toLowerCase()).filter(Boolean);

/** Same rule as the browser's file window: by extension (.html), by type (image/png) or by family (image/*). */
export function fileMatches(file: { name: string; type: string }, accept: string): boolean {
  const rules = list(accept);
  if (rules.length === 0) return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return rules.some((r) => (r.startsWith(".") ? name.endsWith(r) : r.endsWith("/*") ? type.startsWith(r.slice(0, -1)) : type === r));
}

/** While a file is still in the air the browser only tells its type, and sometimes not even that: when in doubt, yes. */
export function mayMatch(type: string, accept: string): boolean {
  const rules = list(accept);
  const t = type.toLowerCase();
  if (rules.length === 0 || !t) return true;
  if (rules.some((r) => (r.endsWith("/*") ? t.startsWith(r.slice(0, -1)) : t === r))) return true;
  // Rules by extension only (".csv") say nothing about types, unless the file is clearly a photo, a video or a sound.
  return rules.every((r) => r.startsWith(".")) && !/^(image|video|audio)\//.test(t);
}

/** "Suelta aquí tu foto": what the box asks for. */
export function dropText(accept: string): string {
  const rules = list(accept);
  if (rules.some((r) => r.includes("htm"))) return "Suelta aquí tu archivo .html";
  if (rules.length > 0 && rules.every((r) => r.startsWith("image/"))) return "Suelta aquí tu foto";
  if (rules.some((r) => r.includes("vcf") || r.includes("csv"))) return "Suelta aquí tu lista de contactos";
  return "Suelta aquí tu archivo";
}

/** What to say when the file dropped is not of the kind that goes there. */
export function wrongFileText(accept: string): string {
  const text = dropText(accept);
  if (text.includes(".html")) return "Aquí va un archivo .html";
  if (text.includes("foto")) return accept.includes("*") ? "Aquí va una imagen" : `Aquí va una imagen ${list(accept).map((r) => r.replace("image/", "").replace("jpeg", "jpg").toUpperCase()).join(", ")}`;
  if (text.includes("contactos")) return "Aquí va un archivo .vcf o .csv";
  return "Ese archivo no se puede subir aquí";
}
