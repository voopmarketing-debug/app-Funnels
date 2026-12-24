// What the drawings of "Conexiones del agente" need to work out (ConnectionScenes.tsx).

/** How tall a stock bar is, in %: never so short that it disappears. */
export function fillLevel(stock: number, top: number): number {
  if (top <= 0) return 10;
  return Math.max(10, Math.min(100, Math.round((stock / top) * 100)));
}

/** The letter inside a person's circle. */
export function initial(name: string): string {
  const letter = name.trim().match(/[\p{L}\p{N}]/u)?.[0];
  return letter ? letter.toUpperCase() : "?";
}

/** A template's text cut into plain text and blanks: "{{1}}" reads as the tag behind it ("nombre"), when there is one. */
export function templatePieces(body: string, tags: string[]): { text: string; tag: boolean }[] {
  return body
    .replace(/\s+/g, " ")
    .trim()
    .split(/(\{\{\s*\w+\s*\}\})/)
    .filter(Boolean)
    .map((part) => {
      const blank = part.match(/^\{\{\s*(\w+)\s*\}\}$/);
      if (!blank) return { text: part, tag: false };
      return { text: tags[Number(blank[1]) - 1] ?? (/^\d+$/.test(blank[1]) ? "dato" : blank[1]), tag: true };
    });
}
