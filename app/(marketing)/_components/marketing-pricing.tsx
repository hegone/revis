"use client";

import { useState } from "react";

interface Plan {
  name: string;
  price: string;
  priceY: string;
  desc: string;
  feats: string[];
  cta: string;
  hl: boolean;
}

interface MarketingColors {
  surface: string;
  ink: string;
  inkMuted: string;
  coral: string;
  coralLight: string;
  border: string;
  borderLight: string;
  accent4: string;
}

interface MarketingPricingProps {
  plans: Plan[];
  colors: MarketingColors;
}

function CheckIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

export function MarketingPricing({ plans, colors }: MarketingPricingProps) {
  const [annual, setAnnual] = useState(false);

  return (
    <>
      <div style={{ textAlign: "center", marginBottom: 52 }}>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            background: colors.borderLight,
            borderRadius: 100,
            padding: 4,
            border: `1px solid ${colors.border}`,
          }}
        >
          {[false, true].map((value) => (
            <button
              key={String(value)}
              type="button"
              onClick={() => setAnnual(value)}
              aria-pressed={annual === value}
              style={{
                padding: "8px 20px",
                borderRadius: 100,
                fontSize: 13,
                fontWeight: 500,
                cursor: "pointer",
                color: annual === value ? colors.ink : colors.inkMuted,
                background: annual === value ? colors.surface : "transparent",
                boxShadow: annual === value ? "0 1px 4px rgba(0,0,0,0.06)" : "none",
                transition: "color .25s, background .25s, box-shadow .25s",
                display: "flex",
                alignItems: "center",
                gap: 6,
                border: "none",
              }}
            >
              {value ? "연간" : "월간"}
              {value && (
                <span
                  style={{
                    fontSize: 10,
                    color: colors.coral,
                    fontWeight: 700,
                    background: colors.coralLight,
                    padding: "2px 6px",
                    borderRadius: 4,
                  }}
                >
                  -20%
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3,1fr)",
          gap: 16,
          alignItems: "start",
        }}
        className="grid-3"
      >
        {plans.map((plan, index) => (
          <div
            key={index}
            className="card-hover"
            style={{
              background: colors.surface,
              border: plan.hl ? `1.5px solid ${colors.coral}` : `1px solid ${colors.border}`,
              borderRadius: 18,
              padding: "32px 26px",
              position: "relative",
              overflow: "hidden",
            }}
          >
            {plan.hl && (
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 3,
                  background: colors.coral,
                }}
              />
            )}
            {plan.hl && (
              <div
                style={{
                  display: "inline-block",
                  fontSize: 10,
                  fontWeight: 700,
                  color: colors.coral,
                  background: colors.coralLight,
                  padding: "4px 10px",
                  borderRadius: 6,
                  letterSpacing: 0.5,
                  textTransform: "uppercase",
                  marginBottom: 14,
                }}
              >
                가장 인기
              </div>
            )}
            <div style={{ fontSize: 19, fontWeight: 600, color: colors.ink, marginBottom: 4 }}>
              {plan.name}
            </div>
            <div style={{ fontSize: 13, color: colors.inkMuted, marginBottom: 22, fontWeight: 300 }}>
              {plan.desc}
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 3, marginBottom: 24 }}>
              <span className="font-display" style={{ fontSize: 38, fontWeight: 700, color: colors.ink }}>
                {annual ? plan.priceY : plan.price}
              </span>
              <span style={{ fontSize: 14, color: colors.inkMuted }}>
                {plan.price === "0" ? "원" : "원/월"}
              </span>
            </div>
            <a
              href="/login"
              className={plan.hl ? "btn-coral" : "btn-ghost"}
              style={{
                width: "100%",
                textAlign: "center",
                padding: "12px 0",
                borderRadius: 10,
                fontSize: 14,
                fontWeight: 600,
                marginBottom: 24,
                display: "block",
                textDecoration: "none",
              }}
            >
              {plan.cta}
            </a>
            <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
              {plan.feats.map((feature, featureIndex) => (
                <div
                  key={featureIndex}
                  style={{ display: "flex", alignItems: "center", gap: 9, fontSize: 13, color: colors.ink }}
                >
                  <span style={{ color: plan.hl ? colors.coral : colors.accent4, flexShrink: 0 }}>
                    <CheckIcon />
                  </span>
                  {feature}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
