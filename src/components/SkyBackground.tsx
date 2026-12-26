"use client";

import { useEffect, useRef } from "react";

type CloudSpec = {
  top: string;
  left: string;
  scale: number;
  duration: number;
  opacity: number;
};

const clouds: CloudSpec[] = [
  { top: "2%", left: "4%", scale: 1.3, duration: 70, opacity: 0.95 },
  { top: "8%", left: "62%", scale: 1.7, duration: 85, opacity: 0.9 },
  { top: "16%", left: "32%", scale: 1, duration: 60, opacity: 0.85 },
  { top: "24%", left: "82%", scale: 1.2, duration: 95, opacity: 0.8 },
  { top: "33%", left: "10%", scale: 0.9, duration: 75, opacity: 0.75 },
  { top: "40%", left: "50%", scale: 1.4, duration: 100, opacity: 0.7 },
  { top: "50%", left: "78%", scale: 1, duration: 65, opacity: 0.65 },
  { top: "58%", left: "22%", scale: 1.2, duration: 90, opacity: 0.6 },
  { top: "68%", left: "58%", scale: 0.9, duration: 80, opacity: 0.55 },
  { top: "78%", left: "6%", scale: 1.1, duration: 72, opacity: 0.5 },
  { top: "86%", left: "70%", scale: 1.3, duration: 105, opacity: 0.45 },
  { top: "94%", left: "38%", scale: 1, duration: 68, opacity: 0.4 },
];

function Cloud({ opacity }: { opacity: number }) {
  return (
    <svg
      viewBox="0 0 200 100"
      width={200}
      height={100}
      className="overflow-visible"
      style={{ opacity }}
    >
      <g filter="url(#cloud-shadow)">
        <ellipse cx="100" cy="70" rx="80" ry="24" fill="white" />
        <circle cx="55" cy="55" r="28" fill="white" />
        <circle cx="90" cy="42" r="34" fill="white" />
        <circle cx="130" cy="52" r="30" fill="white" />
        <circle cx="160" cy="62" r="22" fill="white" />
      </g>
    </svg>
  );
}

// How close (px) the pointer gets before a cloud moves, and how far it moves.
const REACH = 260;
const MAX_PUSH = 130;

/**
 * Clouds part around the mouse (or a finger) and float back afterwards, with a
 * patch of sunlight following the pointer. Skipped for visitors who have
 * "reduce motion" turned on.
 */
function usePartingClouds() {
  const skyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sky = skyRef.current;
    if (!sky || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const sun = sky.querySelector<HTMLElement>("[data-sun]");
    const parts = Array.from(
      sky.querySelectorAll<HTMLElement>("[data-cloud]"),
      (el) => ({ el, homeX: 0, homeY: 0, x: 0, y: 0, vx: 0, vy: 0 }),
    );
    const pointer = { x: 0, y: 0, on: false };
    const glow = { x: 0, y: 0, alpha: 0 };
    let frame = 0;
    let last = 0;

    const measure = () => {
      for (const p of parts) {
        p.homeX = p.el.offsetLeft + p.el.offsetWidth / 2;
        p.homeY = p.el.offsetTop + p.el.offsetHeight / 2;
      }
    };

    const tick = (now: number) => {
      const step = Math.min((now - last) / 16.7, 2) || 1;
      last = now;
      let moving = pointer.on;

      for (const p of parts) {
        let targetX = 0;
        let targetY = 0;
        if (pointer.on) {
          const dx = p.homeX - pointer.x;
          const dy = p.homeY - pointer.y;
          const dist = Math.hypot(dx, dy) || 1;
          if (dist < REACH) {
            const push = MAX_PUSH * (1 - dist / REACH) + 20;
            targetX = (dx / dist) * push;
            targetY = (dy / dist) * push;
          }
        }
        p.vx = (p.vx + (targetX - p.x) * 0.02 * step) * Math.pow(0.84, step);
        p.vy = (p.vy + (targetY - p.y) * 0.02 * step) * Math.pow(0.84, step);
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
        if (Math.abs(p.x) + Math.abs(p.y) + Math.abs(p.vx) + Math.abs(p.vy) > 0.2) {
          moving = true;
        }
      }

      glow.x += (pointer.x - glow.x) * 0.14 * step;
      glow.y += (pointer.y - glow.y) * 0.14 * step;
      glow.alpha += ((pointer.on ? 1 : 0) - glow.alpha) * 0.08 * step;
      if (glow.alpha > 0.01) moving = true;
      if (sun) {
        sun.style.opacity = glow.alpha.toFixed(3);
        sun.style.transform = `translate3d(${glow.x.toFixed(1)}px, ${glow.y.toFixed(1)}px, 0)`;
      }

      // Stop once everything has settled, so an idle page costs nothing.
      frame = moving ? requestAnimationFrame(tick) : 0;
    };

    const wake = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const move = (x: number, y: number) => {
      if (glow.alpha < 0.02) {
        glow.x = x;
        glow.y = y;
      }
      pointer.x = x;
      pointer.y = y;
      pointer.on = true;
      wake();
    };
    const release = () => {
      pointer.on = false;
      wake();
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "touch") move(e.clientX, e.clientY);
    };
    // Touch events keep firing while the page scrolls; pointer events don't.
    const onTouch = (e: TouchEvent) =>
      move(e.touches[0].clientX, e.touches[0].clientY);

    const listening = new AbortController();
    const options = { passive: true, signal: listening.signal };
    measure();
    window.addEventListener("resize", measure, options);
    window.addEventListener("pointermove", onPointer, options);
    window.addEventListener("touchstart", onTouch, options);
    window.addEventListener("touchmove", onTouch, options);
    window.addEventListener("touchend", release, options);
    window.addEventListener("touchcancel", release, options);
    document.documentElement.addEventListener("pointerleave", release, options);

    return () => {
      listening.abort();
      cancelAnimationFrame(frame);
    };
  }, []);

  return skyRef;
}

export function SkyBackground() {
  const skyRef = usePartingClouds();

  return (
    <div
      ref={skyRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div className="absolute inset-0 bg-gradient-to-b from-pbc-blue/45 via-pbc-blue/15 to-white" />
      <div
        data-sun
        className="absolute rounded-full opacity-0"
        style={{
          width: "min(30rem, 80vw)",
          height: "min(30rem, 80vw)",
          left: "calc(min(30rem, 80vw) / -2)",
          top: "calc(min(30rem, 80vw) / -2)",
          background:
            "radial-gradient(circle, rgb(255 232 160 / 0.9), rgb(255 226 150 / 0.4) 38%, rgb(255 226 150 / 0) 70%)",
        }}
      />
      <svg width="0" height="0" className="absolute">
        <defs>
          <filter id="cloud-shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow
              dx="0"
              dy="6"
              stdDeviation="6"
              floodColor="#4d7cb8"
              floodOpacity="0.18"
            />
          </filter>
        </defs>
      </svg>
      {clouds.map((cloud, i) => (
        <div
          key={i}
          data-cloud
          className="absolute"
          style={{ top: cloud.top, left: cloud.left }}
        >
          <div
            style={{
              transform: `scale(${cloud.scale})`,
              animation: `cloud-drift ${cloud.duration}s ease-in-out infinite`,
              animationDelay: `${i * -9}s`,
            }}
          >
            <Cloud opacity={cloud.opacity} />
          </div>
        </div>
      ))}
    </div>
  );
}
