"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * On a computer, makes its content exactly as tall as what is left of the screen below it — so the inbox fills the
 * window and the page doesn't scroll — whatever sits above it (a banner, a one-row or two-row header). On a phone it
 * only says how much is left (--alto-lista): the chat handles its own full-screen layout there.
 */
export function FitHeight({
  children,
  bottom = 24,
  bleed = false,
  from = 768,
  className = "md:min-h-[30rem]",
}: {
  children: ReactNode;
  bottom?: number;
  bleed?: boolean;
  /** The window width (px) from which it applies. */
  from?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const wide = window.matchMedia(`(min-width: ${from}px)`);
    // Too narrow for list + chat + ficha: the ficha then opens on top of the chat (see chats.css).
    const measure = () => el.querySelector(":scope > .ch-marco")?.toggleAttribute("data-angosto", wide.matches && el.clientWidth < 1120);
    const fit = () => {
      if (!wide.matches) {
        measure();
        el.style.height = "";
        el.style.position = "";
        el.style.inset = "";
        el.style.zIndex = "";
        // What is left of the screen under the top bar (and the notice, when there is one): see .ch-solo-lista.
        el.style.setProperty("--alto-lista", `calc(100dvh - ${Math.ceil(el.getBoundingClientRect().top + window.scrollY) + 17}px)`);
        return;
      }
      if (bleed) {
        // Edge to edge: from the very top of the window to the bottom, right of the sidebar.
        const left = document.querySelector("main")?.getBoundingClientRect().left ?? 0;
        el.style.position = "fixed";
        el.style.inset = `0 0 0 ${left}px`;
        el.style.height = "";
        el.style.zIndex = "41";
        measure();
        return;
      }
      const top = el.getBoundingClientRect().top + window.scrollY;
      el.style.height = `${Math.max(480, window.innerHeight - top - bottom)}px`;
      measure();
    };
    fit();
    window.addEventListener("resize", fit);
    const observer = new ResizeObserver(fit);
    observer.observe(document.body);
    // Folding or pinning the menu moves the page sideways without changing the window.
    const main = document.querySelector("main");
    if (main) observer.observe(main);
    return () => {
      window.removeEventListener("resize", fit);
      observer.disconnect();
    };
  }, [bottom, bleed, from]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
