"use client";

import { useEffect } from "react";

// A ✕ in the corner of every pop-up window (<dialog>) that doesn't have its
// own, so there is always a way out without scrolling down to «Cancelar».
// Added from here, once, instead of in each of the many windows: every dialog
// in the app is opened and closed through its ref (showModal / close), so
// closing it from outside is safe, and a window made later gets it too.

const WRAP = "data-dialog-x";

function hasOwnClose(dialog: HTMLDialogElement): boolean {
  return [...dialog.querySelectorAll("button")].some((b) => /^(✕|×|x)$/i.test((b.textContent ?? "").trim()) || /cerrar|close/i.test(b.getAttribute("aria-label") ?? ""));
}

function decorate(dialog: HTMLDialogElement) {
  if (!dialog.open || dialog.hasAttribute("data-no-x") || dialog.querySelector(`:scope > [${WRAP}]`) || hasOwnClose(dialog)) return;
  // Zero height, stuck to the top: it never moves the content and stays in view if the window scrolls.
  const wrap = document.createElement("div");
  wrap.setAttribute(WRAP, "");
  wrap.style.cssText = "position:sticky;top:0;z-index:60;height:0;display:flex;justify-content:flex-end;pointer-events:none;";
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "✕";
  button.setAttribute("aria-label", "Cerrar");
  button.title = "Cerrar";
  button.style.cssText =
    "pointer-events:auto;margin:10px;width:32px;height:32px;flex:none;display:flex;align-items:center;justify-content:center;border-radius:9999px;border:1px solid var(--color-border,#444);background:var(--color-surface-2,#222);color:var(--color-ink-muted,#999);font-size:15px;line-height:1;cursor:pointer;";
  button.addEventListener("click", () => dialog.close());
  wrap.append(button);
  dialog.prepend(wrap);
}

export function DialogCloseButtons() {
  useEffect(() => {
    let queued = false;
    const scan = () => {
      queued = false;
      document.querySelectorAll<HTMLDialogElement>("dialog[open]").forEach(decorate);
    };
    const observer = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(scan);
    });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["open"] });
    scan();
    return () => observer.disconnect();
  }, []);
  return null;
}
