"use client";

import { useEffect, useRef } from "react";

export function AuthBackground() {
  const coralWrapperRef = useRef<HTMLDivElement | null>(null);
  const blueWrapperRef = useRef<HTMLDivElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const normalizedMouseRef = useRef({ x: 0.5, y: 0.5 });

  useEffect(() => {
    const prefersReducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

    if (prefersReducedMotion) {
      return;
    }

    const applyParallax = () => {
      animationFrameRef.current = null;
      const mouse = normalizedMouseRef.current;
      const offsetX = (mouse.x - 0.5) * -18;
      const offsetY = (mouse.y - 0.5) * -18;

      const coralWrapper = coralWrapperRef.current;
      if (coralWrapper) {
        coralWrapper.style.transform = `translate(${offsetX}px, ${offsetY}px)`;
      }

      const blueWrapper = blueWrapperRef.current;
      if (blueWrapper) {
        blueWrapper.style.transform = `translate(${-offsetX * 0.78}px, ${-offsetY * 0.78}px)`;
      }
    };

    const handleMouseMove = (event: MouseEvent) => {
      normalizedMouseRef.current = {
        x: event.clientX / window.innerWidth,
        y: event.clientY / window.innerHeight,
      };

      if (animationFrameRef.current !== null) return;
      animationFrameRef.current = window.requestAnimationFrame(applyParallax);
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      if (animationFrameRef.current !== null) {
        window.cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Organic blob — coral */}
      <div
        ref={coralWrapperRef}
        className="absolute -right-[8%] -top-[5%] h-[480px] w-[480px]"
      >
        <div
          className="auth-animated h-full w-full blur-[40px]"
          style={{
            borderRadius: "42% 58% 55% 45% / 52% 43% 57% 48%",
            background:
              "radial-gradient(circle at 40% 35%, rgba(240,98,94,0.18) 0%, rgba(240,98,94,0.06) 50%, transparent 75%)",
            animation: "auth-float-1 22s ease-in-out infinite",
          }}
        />
      </div>

      {/* Organic blob — blue */}
      <div
        ref={blueWrapperRef}
        className="absolute -bottom-[8%] -left-[5%] h-[420px] w-[420px]"
      >
        <div
          className="auth-animated h-full w-full blur-[40px]"
          style={{
            borderRadius: "55% 45% 42% 58% / 48% 55% 45% 52%",
            background:
              "radial-gradient(circle at 55% 60%, rgba(59,130,246,0.15) 0%, rgba(59,130,246,0.04) 50%, transparent 75%)",
            animation: "auth-float-2 26s ease-in-out infinite",
          }}
        />
      </div>

      {/* Small accent blob — purple */}
      <div
        className="auth-animated absolute left-[60%] top-1/2 h-[240px] w-[240px] blur-[30px]"
        style={{
          borderRadius: "48% 52% 55% 45% / 55% 48% 52% 45%",
          background:
            "radial-gradient(circle, rgba(139,92,246,0.1) 0%, transparent 65%)",
          animation: "auth-float-3 16s ease-in-out infinite",
        }}
      />

      {/* Dot grid */}
      <div
        className="absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            "radial-gradient(rgba(30,41,59,0.5) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />
    </div>
  );
}
