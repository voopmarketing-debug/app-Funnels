"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { videoSource } from "@/lib/landingVideos";
import { IconPlay } from "./Icons";

declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement | string, opts: unknown) => { destroy(): void }; PlayerState: { PLAYING: number } };
    onYouTubeIframeAPIReady?: () => void;
  }
}

/**
 * The class video. It counts the seconds actually watched (a pause or a skip forward does not count) and, when they
 * reach `gateSeconds`, tells the page (`onGate`) so the plans appear below. `code` identifies who is watching.
 */
export function ClassPlayer({ src, poster, title, code, gateSeconds, onSeconds, onGate, onDuration }: { src: string; poster?: string; title: string; code: string | null; gateSeconds: number; onSeconds: (s: number) => void; onGate: () => void; onDuration?: (seconds: number) => void }) {
  const source = videoSource(src);
  const watched = useRef(0);
  const gated = useRef(false);
  const lastSent = useRef(0);
  const [started, setStarted] = useState(false);

  // Tell the team once the person gets past the gate (the plans opened): that is the moment to follow up.
  const report = (seconds: number) => {
    if (!code || lastSent.current > 0) return;
    lastSent.current = Math.max(1, seconds);
    void fetch("/api/clase/progreso", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, seconds, reached: true }), keepalive: true }).catch(() => {});
  };

  const tick = useCallback(
    (delta: number) => {
      if (delta <= 0 || delta > 2) return;
      watched.current += delta;
      const whole = Math.floor(watched.current);
      onSeconds(whole);
      if (!gated.current && whole >= gateSeconds) {
        gated.current = true;
        onGate();
      }
      if (gated.current) report(whole);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- report only reads refs and the code
    [code, gateSeconds, onGate, onSeconds],
  );

  // A file: its own clock (timeupdate). Seeking ahead makes a big jump that tick() ignores.
  const fileLast = useRef(0);
  // A short video can end before the gate's minutes: reaching its end opens the plans too.
  const onEnded = () => {
    if (gated.current) return;
    gated.current = true;
    onGate();
    report(Math.floor(watched.current));
  };
  const onTimeUpdate = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    const t = e.currentTarget.currentTime;
    tick(t - fileLast.current);
    fileLast.current = t;
  };

  // YouTube: the IFrame API tells us when it plays; a one-second counter runs only while it does.
  const holder = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!started || source?.kind !== "youtube") return;
    let timer: ReturnType<typeof setInterval> | null = null;
    let player: { destroy(): void } | null = null;
    const id = source.url.split("/embed/")[1];
    const build = () => {
      if (!holder.current || !window.YT) return;
      player = new window.YT.Player(holder.current, {
        videoId: id,
        host: "https://www.youtube-nocookie.com",
        playerVars: { autoplay: 1, rel: 0, modestbranding: 1, playsinline: 1 },
        events: {
          onStateChange: (ev: { data: number }) => {
            if (timer) clearInterval(timer);
            timer = null;
            if (ev.data === window.YT!.PlayerState.PLAYING) timer = setInterval(() => tick(1), 1000);
          },
        },
      });
    };
    if (window.YT?.Player) build();
    else {
      window.onYouTubeIframeAPIReady = build;
      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const s = document.createElement("script");
        s.src = "https://www.youtube.com/iframe_api";
        document.head.appendChild(s);
      }
    }
    return () => {
      if (timer) clearInterval(timer);
      player?.destroy();
    };
  }, [started, source, tick]);

  // Vimeo: no clock to read here, so the count starts when they press play and runs while the page is visible.
  useEffect(() => {
    if (!started || source?.kind !== "vimeo") return;
    const timer = setInterval(() => document.visibilityState === "visible" && tick(1), 1000);
    return () => clearInterval(timer);
  }, [started, source, tick]);

  return (
    <div className="lp-vframe">
      <div className="lp-vframe-in relative aspect-video w-full">
        {!source ? (
          <div className="lp-vph absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
            <span className="lp-play" aria-hidden="true">
              <IconPlay size={30} />
            </span>
            <p className="max-w-md text-base font-semibold text-white sm:text-lg">{title}</p>
            <p className="lp-eyebrow !text-white/50">Aquí va el video de la clase</p>
          </div>
        ) : source.kind === "file" ? (
          <video ref={(el) => { if (el && el.readyState >= 1 && Number.isFinite(el.duration)) onDuration?.(el.duration); }} src={source.url} poster={poster || undefined} controls playsInline preload="metadata" onPlay={() => setStarted(true)} onLoadedMetadata={(e) => onDuration?.(e.currentTarget.duration)} onDurationChange={(e) => Number.isFinite(e.currentTarget.duration) && onDuration?.(e.currentTarget.duration)} onEnded={onEnded} onTimeUpdate={onTimeUpdate} onSeeked={(e) => (fileLast.current = e.currentTarget.currentTime)} className="h-full w-full" />
        ) : started ? (
          source.kind === "youtube" ? (
            <div ref={holder} className="h-full w-full" />
          ) : (
            <iframe src={`${source.url}?autoplay=1`} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen className="h-full w-full border-0" />
          )
        ) : (
          <button type="button" onClick={() => setStarted(true)} aria-label={`Reproducir: ${title}`} className="group absolute inset-0 flex items-center justify-center bg-black/60">
            <span className="lp-play">
              <IconPlay size={30} />
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
