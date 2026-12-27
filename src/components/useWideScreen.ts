import { useSyncExternalStore } from "react";

// A computer (or a tablet with a mouse): the only place where live copies of whole pages are drawn.
const COMPUTER = "(min-width: 768px) and (hover: hover) and (pointer: fine)";
const WIDE = "(min-width: 768px)";

const watch = (query: string) => (tell: () => void) => {
  const q = window.matchMedia(query);
  q.addEventListener("change", tell);
  return () => q.removeEventListener("change", tell);
};
const watchComputer = watch(COMPUTER);
const watchWide = watch(WIDE);

/** False on the server and on phones and tablets. */
export function useComputer(): boolean {
  return useSyncExternalStore(watchComputer, () => window.matchMedia(COMPUTER).matches, () => false);
}

/** Tablet width or more. `server`: what the first drawing assumes. */
export function useWideScreen(server = true): boolean {
  return useSyncExternalStore(watchWide, () => window.matchMedia(WIDE).matches, () => server);
}
