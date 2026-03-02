"use client";

import { useEffect, useRef, useState } from "react";

interface MarketingColors {
  bg: string;
  surface: string;
  border: string;
  ink: string;
  inkLight: string;
  coral: string;
}

interface MarketingNavProps {
  colors: MarketingColors;
}

function MenuIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="4" x2="20" y1="12" y2="12" />
      <line x1="4" x2="20" y1="6" y2="6" />
      <line x1="4" x2="20" y1="18" y2="18" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

function MobileMenu({ colors, onClose }: { colors: MarketingColors; onClose: () => void }) {
  const firstLinkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    // Auto-focus first link on open
    firstLinkRef.current?.focus();

    // Lock body scroll
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Escape key handler
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const links = [
    { text: "기능", href: "#features" },
    { text: "코덱스", href: "#codex" },
    { text: "요금제", href: "#pricing" },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="모바일 메뉴"
      style={{
        position: "fixed",
        inset: 0,
        background: `color-mix(in srgb, ${colors.bg} 97%, transparent)`,
        backdropFilter: "blur(20px)",
        zIndex: 999,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 28,
        overscrollBehavior: "contain",
      }}
    >
      {links.map((link, index) => (
        <a
          key={link.text}
          ref={index === 0 ? firstLinkRef : undefined}
          href={link.href}
          onClick={onClose}
          style={{
            fontSize: 24,
            fontWeight: 500,
            color: colors.ink,
            textDecoration: "none",
            animation: `fadeUp .4s ease ${0.1 * (index + 1)}s both`,
          }}
        >
          {link.text}
        </a>
      ))}
      <a
        href="/login"
        className="btn-coral"
        onClick={onClose}
        style={{
          padding: "14px 36px",
          borderRadius: 12,
          fontSize: 15,
          fontWeight: 600,
          marginTop: 12,
          animation: "fadeUp .4s ease .4s both",
        }}
      >
        무료로 시작
      </a>
    </div>
  );
}

export function MarketingNav({ colors }: MarketingNavProps) {
  const [mobNav, setMobNav] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const nextScrolled = window.scrollY > 48;
      setScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <>
      <nav
        style={{
          position: "fixed",
          top: 12,
          left: 12,
          right: 12,
          zIndex: 1000,
          background: scrolled ? `color-mix(in srgb, ${colors.bg} 82%, transparent)` : "transparent",
          backdropFilter: scrolled ? "blur(20px) saturate(1.6)" : "none",
          WebkitBackdropFilter: scrolled ? "blur(20px) saturate(1.6)" : "none",
          border: scrolled ? `1px solid ${colors.border}` : "1px solid transparent",
          borderRadius: 14,
          padding: "12px 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          transition: "all .35s cubic-bezier(.16,1,.3,1)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              background: colors.ink,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: colors.surface,
              fontWeight: 700,
              fontSize: 15,
              fontFamily: "'Libre Bodoni',serif",
            }}
          >
            R
          </div>
          <span
            className="font-en"
            style={{
              fontSize: 20,
              fontWeight: 600,
              color: colors.ink,
              letterSpacing: 0.5,
            }}
          >
            Revis
          </span>
        </div>

        <div
          className="hide-mobile"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 32,
            fontSize: 14,
            fontWeight: 400,
          }}
        >
          <a href="#features" className="nav-link">
            기능
          </a>
          <a href="#codex" className="nav-link">
            코덱스
          </a>
          <a href="#pricing" className="nav-link">
            요금제
          </a>
          <a
            href="/login"
            className="btn-coral"
            style={{
              padding: "8px 20px",
              borderRadius: 9,
              fontSize: 13,
              fontWeight: 600,
              letterSpacing: 0.3,
            }}
          >
            무료로 시작
          </a>
        </div>

        <button
          type="button"
          aria-label={mobNav ? "모바일 메뉴 닫기" : "모바일 메뉴 열기"}
          aria-expanded={mobNav}
          className="show-mobile"
          style={{
            display: "none",
            cursor: "pointer",
            color: colors.ink,
            background: "transparent",
            border: "none",
            padding: 0,
          }}
          onClick={() => setMobNav((prev) => !prev)}
        >
          {mobNav ? <CloseIcon /> : <MenuIcon />}
        </button>
      </nav>

      {mobNav && (
        <MobileMenu colors={colors} onClose={() => setMobNav(false)} />
      )}
    </>
  );
}
