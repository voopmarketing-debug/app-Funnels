// The AI picks which photo or PDF to send by reading only its name, so a name like "IMG 4821" makes a file useless to it.

/** The name a file gets when nobody wrote one: its own, without extension or separators. */
export function labelFromFilename(filename: string): string {
  return (
    filename
      .replace(/\.[^.]+$/, "")
      .replace(/[_-]+/g, " ")
      .trim()
      .slice(0, 80) || "Archivo"
  );
}

const CAMERA_NAMES =
  /^(img|dsc|dcim|pxl|image|imagen|images|foto|photo|picture|archivo|file|document|documento|doc|scan|untitled|sin t[ií]tulo|download|descarga|unnamed|screenshot|screen shot|captura( de pantalla)?|whatsapp image|whatsapp|gemini generated image|chatgpt image|dall.?e|freepik|copia( de)?|copy( of)?)?[\s\d().,:a-f-]*$/i;

/** True when a name says nothing about what the file shows ("IMG 4821", "Gemini Generated Image ge28nge28"). */
export function isEmptyLabel(label: string): boolean {
  const clean = label
    .trim()
    // Codes apps add to a file name: a run of letters and digits mixed together.
    .replace(/\b(?=[a-z0-9]*\d)(?=[a-z0-9]*[a-z])[a-z0-9]{8,}\b/gi, "")
    // "Gemini Generated Image sgzpiusgzpiusgzp", "WhatsApp Image 2026-01-02 at 3.04.05 PM".
    .replace(/^((?:gemini generated|chatgpt|whatsapp) image)\b.*$/i, "$1")
    .trim();
  return CAMERA_NAMES.test(clean);
}

/** The example chat next to a file: what the customer might ask, and how the AI would send it. */
export function exampleChat(label: string, mediaType: string): { ask: string; answer: string } {
  const name = label.trim();
  if (!name || isEmptyLabel(name)) {
    return mediaType === "document" ? { ask: "¿Me envías más información?", answer: "Claro, aquí la tienes." } : { ask: "¿Me muestras una foto?", answer: "Claro, mírala." };
  }
  // The thing itself, without the price or the details after it.
  const thing = name.split(/\s*[,;:|($]|\s[-–—]\s/)[0].trim() || name;
  const short = thing.length > 60 ? `${thing.slice(0, 57).trimEnd()}…` : thing;
  return mediaType === "document"
    ? { ask: `${short}, ¿me lo envías?`, answer: `Claro, aquí tienes: ${name}` }
    : { ask: `${short}, ¿me muestras una foto?`, answer: `Claro, mira: ${name}` };
}
