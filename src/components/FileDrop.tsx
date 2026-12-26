"use client";

import { useEffect } from "react";
import { dropText, fileMatches, mayMatch, wrongFileText } from "@/lib/fileDrop";

/** What a screen that places the files itself receives (see `data-zona-evento`). */
export type FilesOver = { phase: "over" | "leave" | "drop"; x: number; y: number; files: File[] };
export const FILES_EVENT = "fl-archivos";

// Where a dragged file may land: a window, a form, or a piece marked by its screen.
const ZONE = "dialog, [role=dialog], form, [data-zona-archivos]";
const WINDOW = "dialog, [role=dialog]";

type Spot = { box: Element; accept: string; text: string; input: HTMLInputElement | null };

/**
 * Drag a file from the computer onto any place of the panel that has a file box: it goes in as if it had been picked.
 * One piece for the whole panel: it finds the box, puts the file in it and tells it ("change"), so every screen keeps
 * its own checks. A file dropped anywhere else does nothing, instead of the browser opening it over the panel.
 *
 * - `data-zona-archivos`: this piece (a card, a chat) takes files for the box it holds. Its value replaces the text shown.
 * - `data-zona-evento="<accept>"`: this piece handles the files itself; it receives the FILES_EVENT event.
 * - `data-confirmar` on a box: asks before putting the file in ("{archivo}" is its name).
 */
export function FileDrop() {
  useEffect(() => {
    const root = document.documentElement;
    const veil = document.createElement("div");
    veil.className = "fl-suelta";
    veil.setAttribute("aria-hidden", "true");
    // On top of everything, windows included.
    veil.setAttribute("popover", "manual");
    const note = document.createElement("p");
    note.className = "fl-suelta-aviso";
    note.setAttribute("role", "status");
    note.setAttribute("popover", "manual");
    document.body.append(veil, note);

    let ownDrag = false;
    let last: Spot | null = null;
    let idle = 0;
    let noteTimer = 0;

    const show = (el: HTMLElement) => el.matches(":popover-open") || el.showPopover?.();
    const hide = (el: HTMLElement) => el.matches(":popover-open") && el.hidePopover?.();

    function say(text: string) {
      note.textContent = text;
      hide(note);
      show(note);
      window.clearTimeout(noteTimer);
      noteTimer = window.setTimeout(() => hide(note), 3500);
    }

    /** The nearest box for these files, going up from where the pointer is; never past an open window. */
    function find(from: Element, fits: (accept: string) => boolean): { spot: Spot | null; first: Spot | null; own: boolean } {
      let first: Spot | null = null;
      for (let el: Element | null = from; el && el !== document.body; el = el.parentElement) {
        if (el.matches(".ft-marco")) return { spot: null, first, own: true };
        const zone = el.closest(ZONE);
        if (zone) {
          const inputs = [...el.querySelectorAll<HTMLInputElement>('input[type="file"]:not(:disabled)')].filter((i) => !i.closest("dialog:not([open])"));
          const input = inputs.find((i) => fits(i.accept));
          if (input || (inputs[0] && !first)) {
            const it = input ?? inputs[0];
            const marked = it.closest<HTMLElement>("[data-zona-archivos]");
            const win = it.closest(WINDOW);
            const alone = win?.contains(el) && win.querySelectorAll('input[type="file"]').length === 1;
            const spot = { box: marked ?? (alone ? win! : el), accept: it.accept, text: marked?.dataset.zonaArchivos || dropText(it.accept), input: it };
            if (input) return { spot, first, own: false };
            first = spot;
          }
        }
        if (el instanceof HTMLElement && el.dataset.zonaEvento !== undefined) {
          const accept = el.dataset.zonaEvento;
          const spot = { box: el, accept, text: el.dataset.texto ?? dropText(accept), input: null };
          if (fits(accept)) return { spot, first, own: false };
          first ??= spot;
        }
        if (el.matches(WINDOW)) break;
      }
      return { spot: null, first, own: false };
    }

    const tell = (spot: Spot, detail: FilesOver) => spot.box.dispatchEvent(new CustomEvent<FilesOver>(FILES_EVENT, { detail }));

    function clear() {
      window.clearTimeout(idle);
      if (last && !last.input) tell(last, { phase: "leave", x: 0, y: 0, files: [] });
      last = null;
      delete root.dataset.archivos;
      hide(veil);
    }

    const hasFiles = (e: DragEvent) => !ownDrag && !!e.dataTransfer?.types.includes("Files");
    // A picture of the page itself also travels as a "file": that is not an upload.
    const onStart = () => (ownDrag = true);
    const onEnd = () => (ownDrag = false);

    function onOver(e: DragEvent) {
      if (!hasFiles(e) || !(e.target instanceof Element)) return;
      e.preventDefault();
      // The browser stops telling when the file leaves the window or the person gives up.
      window.clearTimeout(idle);
      idle = window.setTimeout(clear, 900);
      root.dataset.archivos = "";
      const types = [...e.dataTransfer!.items].filter((i) => i.kind === "file").map((i) => i.type);
      const { spot, first, own } = find(e.target, (accept) => types.length === 0 || types.some((t) => mayMatch(t, accept)));
      if (own) return;
      e.dataTransfer!.dropEffect = spot ? "copy" : "none";
      if (last && last.box !== spot?.box && !last.input) tell(last, { phase: "leave", x: 0, y: 0, files: [] });
      last = spot;
      // The kind of file does not go here: the sign says what does, before it is dropped.
      const shown = spot ?? first;
      if (!shown) return void hide(veil);
      if (spot && !spot.input) tell(spot, { phase: "over", x: e.clientX, y: e.clientY, files: [] });
      const r = shown.box.getBoundingClientRect();
      const top = Math.max(r.top, 0);
      const left = Math.max(r.left, 0);
      Object.assign(veil.style, {
        top: `${top}px`,
        left: `${left}px`,
        width: `${Math.min(r.right, window.innerWidth) - left}px`,
        height: `${Math.min(r.bottom, window.innerHeight) - top}px`,
        borderRadius: getComputedStyle(shown.box).borderRadius,
      });
      veil.toggleAttribute("data-claro", !shown.input && shown.box instanceof HTMLElement && shown.box.dataset.velo === "no");
      veil.toggleAttribute("data-no", !spot);
      veil.textContent = spot ? spot.text : wrongFileText(shown.accept);
      show(veil);
    }

    function onDrop(e: DragEvent) {
      if (!hasFiles(e) || !(e.target instanceof Element)) return;
      e.preventDefault();
      const files = [...e.dataTransfer!.files];
      const { spot, first, own } = find(e.target, (accept) => files.some((f) => fileMatches(f, accept)));
      clear();
      if (own || files.length === 0) return;
      if (!spot) return void (first && say(wrongFileText(first.accept)));
      const good = files.filter((f) => fileMatches(f, spot.accept));
      if (!spot.input) return void tell(spot, { phase: "drop", x: e.clientX, y: e.clientY, files: good });
      const ask = spot.input.dataset.confirmar;
      if (ask && !window.confirm(ask.replace("{archivo}", good[0].name))) return;
      const bag = new DataTransfer();
      for (const f of spot.input.multiple ? good : good.slice(0, 1)) bag.items.add(f);
      spot.input.files = bag.files;
      spot.input.dispatchEvent(new Event("change", { bubbles: true }));
    }

    document.addEventListener("dragstart", onStart, true);
    document.addEventListener("dragend", onEnd, true);
    document.addEventListener("dragenter", onOver);
    document.addEventListener("dragover", onOver);
    document.addEventListener("drop", onDrop);
    return () => {
      document.removeEventListener("dragstart", onStart, true);
      document.removeEventListener("dragend", onEnd, true);
      document.removeEventListener("dragenter", onOver);
      document.removeEventListener("dragover", onOver);
      document.removeEventListener("drop", onDrop);
      window.clearTimeout(noteTimer);
      clear();
      veil.remove();
      note.remove();
    };
  }, []);
  return null;
}
