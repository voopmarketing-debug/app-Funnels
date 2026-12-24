"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether the client's ficha is showing. Two answers, because the screen has two shapes: beside the chat on a wide
 * screen (remembered in this browser), or opened on top of one chat where there is no room for three columns.
 */
const KEY = "funnels-lead-panel-collapsed";
const listeners = new Set<() => void>();
let drawer: string | null = null;
let memory: boolean | null = null;

function readFixed(): boolean {
  if (memory !== null) return memory;
  try {
    memory = localStorage.getItem(KEY) !== "1";
  } catch {
    // Private browsing: it starts open.
    memory = true;
  }
  return memory;
}

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function setFixed(open: boolean) {
  memory = open;
  try {
    localStorage.setItem(KEY, open ? "0" : "1");
  } catch {
    // Not remembered on the next visit, but it still works now.
  }
  emit();
}

export function setDrawer(conversationId: string | null) {
  drawer = conversationId;
  emit();
}

export function useFicha(conversationId: string) {
  const fixed = useSyncExternalStore(subscribe, readFixed, () => true);
  const open = useSyncExternalStore(subscribe, () => drawer === conversationId, () => false);
  return { fixed, drawer: open };
}
