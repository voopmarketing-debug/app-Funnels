// The address of a page: the last part of its public link (…/sitio/<address>), written by its owner.

export const ADDRESS_MIN = 3;
export const ADDRESS_MAX = 60;

/** "Clínica Áurea · Citas" → "clinica-aurea-citas": lower case, no accents, words joined by hyphens. */
export function cleanAddress(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, ADDRESS_MAX)
    .replace(/(^-|-$)+/g, "");
}

/** The same while it is being typed: a hyphen at the end stays, or the next word could never be written. */
export function typedAddress(text: string): string {
  const clean = cleanAddress(text);
  return clean && clean.length < ADDRESS_MAX && /[^a-z0-9]$/i.test(text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")) ? `${clean}-` : clean;
}

/** What is wrong with it, for the person; null when it can be used. */
export function addressProblem(address: string): string | null {
  if (address.length < ADDRESS_MIN) return `Usa al menos ${ADDRESS_MIN} letras o números.`;
  return null;
}
