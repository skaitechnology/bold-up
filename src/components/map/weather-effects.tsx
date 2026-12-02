"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "@/components/ui/theme-toggle";
import type { Weather } from "@/lib/weather";

/** Frames per second of the falling particles: enough to read as rain, half the work of the screen's own rate. */
const FRAME_MS = 1000 / 30;

type Drop = { x: number; y: number; z: number; drift: number };

/** Rain, drizzle or snow on one canvas. Stops while the tab is hidden; fewer particles on phones. */
function Falling({ kind, light }: { kind: "rain" | "drizzle" | "snow" | "storm"; light: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const phone = window.innerWidth < 768;
    const base = { drizzle: 30, rain: 70, storm: 100, snow: 60 }[kind];
    const count = Math.round(base * (phone ? 0.5 : 1));
    const drops: Drop[] = Array.from({ length: count }, () => ({ x: Math.random(), y: Math.random(), z: 0.4 + Math.random() * 0.6, drift: Math.random() * Math.PI * 2 }));
    const ink = light ? "60, 60, 57" : "255, 255, 255";
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;

    const size = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const elapsed = now - last;
      if (elapsed < FRAME_MS) return;
      last = now;
      const step = Math.min(elapsed, 100) / 1000;
      context.clearRect(0, 0, width, height);
      if (kind === "snow") {
        context.fillStyle = light ? "rgba(255, 255, 255, 0.95)" : "rgba(255, 255, 255, 0.75)";
        // on a pale map, flakes need an edge to be seen
        context.strokeStyle = "rgba(60, 60, 57, 0.22)";
        for (const drop of drops) {
          drop.y += (step * (40 + 50 * drop.z)) / height;
          drop.drift += step;
          if (drop.y > 1.02) drop.y = -0.02;
          context.beginPath();
          context.arc(drop.x * width + Math.sin(drop.drift) * 14, drop.y * height, 1 + 1.8 * drop.z, 0, Math.PI * 2);
          context.fill();
          if (light) context.stroke();
        }
        return;
      }
      const length = kind === "drizzle" ? 8 : 15;
      const speed = kind === "drizzle" ? 380 : 720;
      context.lineWidth = 1;
      for (const drop of drops) {
        drop.y += (step * speed * drop.z) / height;
        if (drop.y > 1.05) {
          drop.y = -0.05;
          drop.x = Math.random();
        }
        const x = drop.x * width - drop.y * 40;
        const y = drop.y * height;
        context.strokeStyle = `rgba(${ink}, ${(light ? 0.28 : 0.26) * drop.z})`;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x - length * 0.12, y + length * drop.z);
        context.stroke();
      }
    };

    const run = () => {
      cancelAnimationFrame(frame);
      if (!document.hidden) frame = requestAnimationFrame(draw);
    };
    const observer = new ResizeObserver(size);
    size();
    observer.observe(canvas);
    document.addEventListener("visibilitychange", run);
    run();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", run);
    };
  }, [kind, light]);

  return <canvas ref={ref} className="absolute inset-0 h-full w-full" />;
}

/** The sky over the map: a light veil, never in the way of a tap. */
export function WeatherEffects({ weather }: { weather: Weather }) {
  const light = useTheme() === "light";
  const { kind, isDay } = weather;
  const wet = kind === "rain" || kind === "drizzle" || kind === "storm";
  const clouds = kind === "partly" || kind === "cloudy" || kind === "fog" || wet || kind === "snow";
  return (
    <div className="bu-sky" data-kind={kind} data-day={isDay} aria-hidden data-testid="map-effects">
      {!isDay ? <span className="bu-sky-night" /> : null}
      {isDay && (kind === "clear" || kind === "partly") ? <span className="bu-sky-sun" /> : null}
      {clouds ? (
        <>
          <span className="bu-sky-cloud" data-n="1" />
          <span className="bu-sky-cloud" data-n="2" />
          {kind !== "partly" ? <span className="bu-sky-cloud" data-n="3" /> : null}
        </>
      ) : null}
      {wet || kind === "snow" ? <Falling kind={kind} light={light} /> : null}
    </div>
  );
}
