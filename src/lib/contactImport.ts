// Browser-side CSV reading for "Importar contactos" (ImportContactsDialog).
// Kept dependency-free: Excel and Google Sheets both export CSV, and a
// Spanish-locale Excel uses ";" as the separator, so the delimiter is
// detected from the header row instead of assumed.

export type ImportContactRow = { phone: string; name?: string; email?: string; tags?: string; notes?: string };

export const MAX_IMPORT_ROWS = 5000;

// Column order of the downloadable template — also the "exact data we need"
// contract: only the phone is required; everything else is optional.
export const IMPORT_TEMPLATE_HEADERS = ["telefono", "nombre", "correo", "etiquetas", "notas"] as const;
export const IMPORT_TEMPLATE_EXAMPLE = ["+57 300 123 4567", "María López", "maria@correo.com", "Cliente potencial;Feria 2026", "Pidió precios del plan anual"];

const HEADER_ALIASES: Record<keyof ImportContactRow, string[]> = {
  phone: ["telefono", "teléfono", "celular", "movil", "móvil", "whatsapp", "numero", "número", "phone", "tel"],
  name: ["nombre", "nombre completo", "name", "cliente", "contacto"],
  email: ["correo", "correo electronico", "correo electrónico", "email", "e-mail", "mail"],
  tags: ["etiquetas", "etiqueta", "tags", "tag"],
  notes: ["notas", "nota", "notes", "observaciones", "comentarios"],
};

function detectDelimiter(headerLine: string): string {
  const counts = [";", ",", "\t"].map((d) => [d, headerLine.split(d).length - 1] as const);
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 0 ? counts[0][0] : ",";
}

/** RFC 4180-style parser: quoted fields, escaped quotes (""), newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^﻿/, "");
  const delimiter = detectDelimiter(clean.split(/\r?\n/, 1)[0] ?? "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/\s+/g, " ");
}

export type ParsedImport = { rows: ImportContactRow[]; error: string | null };

/** Maps CSV columns to contact fields by header name (Spanish or English, any order). */
export function rowsFromCsv(text: string): ParsedImport {
  const table = parseCsv(text);
  if (table.length === 0) return { rows: [], error: "El archivo está vacío." };
  const headers = table[0].map(normalizeHeader);
  const indexOf = (field: keyof ImportContactRow) => headers.findIndex((h) => HEADER_ALIASES[field].includes(h));
  const phoneIdx = indexOf("phone");
  if (phoneIdx === -1) {
    return { rows: [], error: 'No encontramos la columna del teléfono. La primera fila debe tener los títulos, por ejemplo "telefono".' };
  }
  const nameIdx = indexOf("name");
  const emailIdx = indexOf("email");
  const tagsIdx = indexOf("tags");
  const notesIdx = indexOf("notes");
  const cell = (r: string[], idx: number) => (idx >= 0 ? (r[idx] ?? "").trim() : undefined);

  const rows = table.slice(1).map((r) => ({
    phone: cell(r, phoneIdx) ?? "",
    name: cell(r, nameIdx),
    email: cell(r, emailIdx),
    tags: cell(r, tagsIdx),
    notes: cell(r, notesIdx),
  }));
  if (rows.length === 0) return { rows, error: "El archivo solo tiene la fila de títulos, sin contactos." };
  if (rows.length > MAX_IMPORT_ROWS) {
    return { rows: [], error: `El archivo tiene ${rows.length} contactos; el máximo por importación es ${MAX_IMPORT_ROWS}. Divídelo en varios archivos.` };
  }
  return { rows, error: null };
}

// ---- Contacts straight from the phone -------------------------------------------------------------------------------
// A phone exports its address book as a .vcf (vCard) file, and Android's browser can also open its own contact picker.
// Both end up as the same rows the CSV import uses; every contact gets this tag so the business can find them later.

export const PHONE_IMPORT_TAG = "Importado del celular";

const MIN_PHONE_DIGITS = 7;

/** One row per different phone number, so a contact with two numbers is written to on either. */
function phoneRows(name: string | undefined, phones: string[], email: string | undefined): ImportContactRow[] {
  const seen = new Set<string>();
  const rows: ImportContactRow[] = [];
  for (const raw of phones) {
    const phone = raw.trim();
    const digits = phone.replace(/\D/g, "");
    if (digits.length < MIN_PHONE_DIGITS || seen.has(digits)) continue;
    seen.add(digits);
    rows.push({ phone, name: name?.trim() || undefined, email: email?.trim() || undefined, tags: PHONE_IMPORT_TAG, notes: undefined });
  }
  return rows;
}

function limitCheck(rows: ImportContactRow[]): ParsedImport {
  if (rows.length === 0) return { rows, error: "No encontramos contactos con teléfono en el archivo." };
  if (rows.length > MAX_IMPORT_ROWS) {
    return { rows: [], error: `El archivo tiene ${rows.length} contactos; el máximo por importación es ${MAX_IMPORT_ROWS}. Divídelo en varios archivos.` };
  }
  return { rows, error: null };
}

function decodeQuotedPrintable(value: string): string {
  const bytes: number[] = [];
  const text = value.replace(/=\r?\n/g, "");
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "=" && /^[0-9A-Fa-f]{2}$/.test(text.slice(i + 1, i + 3))) {
      bytes.push(parseInt(text.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(...new TextEncoder().encode(text[i]));
    }
  }
  try {
    return new TextDecoder("utf-8").decode(new Uint8Array(bytes));
  } catch {
    return text;
  }
}

function unescapeVcf(value: string): string {
  return value.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1");
}

/** vCard 2.1, 3.0 and 4.0 (iPhone, Android and Google Contacts): name, every phone and the first email of each card. */
export function rowsFromVcf(text: string): ParsedImport {
  // Long lines are folded: a continuation starts with a space or tab. Old quoted-printable cards fold with a trailing "=".
  const unfolded = text
    .replace(/^﻿/, "")
    .replace(/=\r?\n/g, "=\u0001")
    .replace(/\r?\n[ \t]/g, "")
    .replace(/=\u0001/g, "=\n");
  const lines = unfolded.split(/\r?\n/);
  const rows: ImportContactRow[] = [];
  let card: { fn?: string; n?: string; tels: string[]; email?: string } | null = null;

  for (const line of lines) {
    const upper = line.trim().toUpperCase();
    if (upper === "BEGIN:VCARD") {
      card = { tels: [] };
      continue;
    }
    if (upper === "END:VCARD") {
      if (card) {
        const fromN = card.n
          ?.split(";")
          .map((p) => p.trim())
          .filter(Boolean);
        // "N" is Last;First;Middle;…: show it as "First Middle Last".
        const nameFromN = fromN && fromN.length ? [fromN[1], fromN[2], fromN[0]].filter(Boolean).join(" ") : undefined;
        rows.push(...phoneRows(card.fn || nameFromN, card.tels, card.email));
      }
      card = null;
      continue;
    }
    if (!card) continue;
    const colon = line.indexOf(":");
    if (colon === -1) continue;
    // "item1.TEL;TYPE=CELL" -> property TEL, params TYPE=CELL (Apple prefixes properties with a group name).
    const head = line.slice(0, colon).split(";");
    const property = head[0].split(".").pop()!.toUpperCase();
    const params = head.slice(1).join(";").toUpperCase();
    let value = line.slice(colon + 1);
    if (params.includes("QUOTED-PRINTABLE")) value = decodeQuotedPrintable(value);
    value = value.trim();
    if (!value) continue;
    if (property === "FN") card.fn = unescapeVcf(value);
    else if (property === "N") card.n = value.split(";").map(unescapeVcf).join(";");
    else if (property === "TEL") card.tels.push(value.replace(/^tel:/i, ""));
    else if (property === "EMAIL" && !card.email) card.email = value;
  }
  return limitCheck(rows);
}

/** The shape Android's browser contact picker returns (navigator.contacts.select). */
export type PickedContact = { name?: string[]; tel?: string[]; email?: string[] };

export function rowsFromPicker(contacts: PickedContact[]): ParsedImport {
  const rows = contacts.flatMap((c) => phoneRows(c.name?.[0], c.tel ?? [], c.email?.[0]));
  return limitCheck(rows);
}
