"use client";

import { useRef } from "react";
import { CLASS_LEARN_DETAIL } from "@/lib/landingContent";
import { IconArrow, IconColumns, IconGlobe, IconMegaphone, IconMoon, IconRepeat, IconSpark } from "../Icons";

const ICONS = [IconMoon, IconGlobe, IconColumns, IconSpark, IconRepeat, IconMegaphone];

/** The six things the class teaches, as cards that scroll sideways with arrows. */
export function LearnCarousel() {
  const track = useRef<HTMLDivElement>(null);
  const go = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>("[data-card]");
    el.scrollBy({ left: dir * ((card?.offsetWidth ?? 320) + 20), behavior: "smooth" });
  };
  return (
    <div>
      <div ref={track} className="cz-track" tabIndex={0} aria-label="Lo que vas a aprender">
        {CLASS_LEARN_DETAIL.map((item, i) => {
          const Icon = ICONS[i];
          return (
            <article key={item.title} data-card className="cz-card">
              <span className="cz-br cz-br-tl" />
              <span className="cz-br cz-br-br" />
              <span className="cz-card-icon">
                <Icon />
              </span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          );
        })}
      </div>
      <div className="cz-arrows">
        <button type="button" onClick={() => go(-1)} aria-label="Anterior">
          <span className="cz-arrow-prev"><IconArrow size={18} /></span>
        </button>
        <button type="button" onClick={() => go(1)} aria-label="Siguiente">
          <span className="cz-arrow-next"><IconArrow size={18} /></span>
        </button>
      </div>
    </div>
  );
}
