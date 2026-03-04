import Link from "next/link";
import { InViewReveal as Reveal } from "./in-view-reveal";
import { MarketingPricing } from "./marketing-pricing";
import {
  CODEX_CAPABILITIES,
  CODEX_DEMO,
  CONTRADICTIONS,
  FOOTER_LINK_COLUMNS,
  GENRE_SPECIALIZATIONS,
  MARKETING_COLORS,
  MARKETING_FEATURES,
  MARKETING_ICONS,
  MARKETING_PAGE_CSS,
  MARKETING_PLANS,
  PROBLEM_STATS,
} from "./marketing-page-tokens";

/**
 * Injects marketing page scoped styles.
 */
export function MarketingGlobalStyles() {
  return <style dangerouslySetInnerHTML={{ __html: MARKETING_PAGE_CSS }} />;
}

/**
 * Renders the marketing hero section with preview editor card.
 */
export function MarketingHeroSection() {
  return (
    <section
      id="main-content"
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        textAlign: "center",
        padding: "120px 24px 80px",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: "8%",
          right: "8%",
          width: 320,
          height: 320,
          borderRadius: "50%",
          border: `1px solid ${MARKETING_COLORS.borderLight}`,
          opacity: 0.5,
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: "12%",
          left: "5%",
          width: 200,
          height: 200,
          borderRadius: "50%",
          background:
            "radial-gradient(circle,color-mix(in srgb, var(--coral) 4%, transparent) 0%,transparent 70%)",
          pointerEvents: "none",
        }}
      />

      <Reveal>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            background: MARKETING_COLORS.coralLight,
            border: "1px solid color-mix(in srgb, var(--coral) 12%, transparent)",
            borderRadius: 100,
            padding: "6px 16px 6px 10px",
            fontSize: 13,
            color: MARKETING_COLORS.coral,
            fontWeight: 500,
            marginBottom: 36,
          }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: MARKETING_COLORS.coral,
              animation: "pulse 2s infinite",
            }}
          />
          한국 웹소설 작가를 위한 AI 어시스턴트
        </div>
      </Reveal>

      <Reveal delay={0.08}>
        <h1
          className="font-display hero-t"
          style={{
            fontSize: "clamp(2.8rem,6.5vw,4.8rem)",
            fontWeight: 700,
            lineHeight: 1.1,
            color: MARKETING_COLORS.ink,
            maxWidth: 800,
            letterSpacing: -1,
            textWrap: "balance",
          }}
        >
          500화 넘게 써도
          <br />
          <span style={{ color: MARKETING_COLORS.coral }}>
            설정이 꼬이지 않는다
          </span>
        </h1>
      </Reveal>

      <Reveal delay={0.16}>
        <p
          style={{
            fontSize: 17,
            lineHeight: 1.75,
            color: MARKETING_COLORS.inkLight,
            maxWidth: 480,
            marginTop: 24,
            fontWeight: 300,
          }}
        >
          AI가 캐릭터·장소·능력을 자동으로 구조화하고,
          <br />
          회차 간 모순을 실시간으로 감지합니다.
          <br />
          당신은 창작에만 집중하세요.
        </p>
      </Reveal>

      <Reveal delay={0.24}>
        <div
          style={{
            display: "flex",
            gap: 14,
            marginTop: 40,
            flexWrap: "wrap",
            justifyContent: "center",
          }}
        >
          <Link
            href="/login"
            className="btn-coral"
            style={{
              padding: "14px 32px",
              borderRadius: 12,
              fontSize: 15,
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: 8,
              letterSpacing: 0.3,
              textDecoration: "none",
              color: MARKETING_COLORS.surface,
            }}
          >
            무료로 시작하기 {MARKETING_ICONS.arrow}
          </Link>
          <button
            className="btn-ghost"
            style={{
              padding: "14px 28px",
              borderRadius: 12,
              fontSize: 15,
              fontWeight: 400,
            }}
          >
            기능 둘러보기
          </button>
        </div>
      </Reveal>

      <Reveal delay={0.36}>
        <div
          style={{
            marginTop: 64,
            width: "100%",
            maxWidth: 860,
            background: MARKETING_COLORS.surface,
            border: `1px solid ${MARKETING_COLORS.border}`,
            borderRadius: 18,
            overflow: "hidden",
            boxShadow:
              "0 24px 64px color-mix(in srgb, var(--ink) 7%, transparent), 0 0 0 1px color-mix(in srgb, var(--ink) 2%, transparent) inset",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "12px 20px",
              borderBottom: `1px solid ${MARKETING_COLORS.borderLight}`,
              gap: 8,
              background: MARKETING_COLORS.bgAlt,
            }}
          >
            <div style={{ display: "flex", gap: 6 }}>
              <div style={{ width: 10, height: 10, borderRadius: "50%", background: MARKETING_COLORS.error }} />
              <div style={{ width: 10, height: 10, borderRadius: "50%", background: MARKETING_COLORS.warning }} />
              <div style={{ width: 10, height: 10, borderRadius: "50%", background: MARKETING_COLORS.success }} />
            </div>
            <div style={{ flex: 1, textAlign: "center", fontSize: 12, color: MARKETING_COLORS.inkMuted, fontWeight: 500 }}>
              247화 — 그림자가 삼킨 달
            </div>
            <div className="font-mono" style={{ fontSize: 11, color: MARKETING_COLORS.coral, opacity: 0.8 }}>
              5,847자
            </div>
          </div>

          <div style={{ display: "flex", minHeight: 300 }}>
            <div style={{ flex: 1, padding: "28px 36px" }}>
              <div style={{ fontSize: 15, lineHeight: 2.1, color: MARKETING_COLORS.inkLight }}>
                <p style={{ marginBottom: 14, color: MARKETING_COLORS.ink }}>도현은 검을 천천히 들어올렸다.</p>
                <p style={{ marginBottom: 14, color: MARKETING_COLORS.ink }}>&quot;이번엔 네가 먼저 와.&quot;</p>
                <p style={{ marginBottom: 14 }}>
                  서연이 입술을 깨물었다. 그의 눈동자에서 익숙한 냉기가 느껴졌다. 3년 전,
                  처음 만났을 때와 같은 눈이었다.
                </p>
                <p>
                  <span style={{ color: MARKETING_COLORS.ink }}>도현이 </span>
                  <span
                    style={{
                      color: MARKETING_COLORS.error,
                      background: "color-mix(in srgb, var(--error) 6%, transparent)",
                      padding: "1px 4px",
                      borderRadius: 3,
                      borderBottom:
                        "2px solid color-mix(in srgb, var(--error) 30%, transparent)",
                      fontWeight: 500,
                    }}
                  >
                    오른손
                  </span>
                  <span style={{ color: MARKETING_COLORS.ink }}>
                    으로 검을 휘둘렀다. 칼끝이 공기를 갈랐다.
                  </span>
                </p>
              </div>
            </div>

            <div
              className="editor-sb"
              style={{
                width: 250,
                borderLeft: `1px solid ${MARKETING_COLORS.borderLight}`,
                padding: "18px 16px",
                background: MARKETING_COLORS.bgAlt,
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: MARKETING_COLORS.error,
                  letterSpacing: 1.5,
                  textTransform: "uppercase",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <span
                  style={{ width: 6, height: 6, borderRadius: "50%", background: MARKETING_COLORS.error }}
                />
                모순 감지
              </div>
              <div
                style={{
                  background: "color-mix(in srgb, var(--error) 4%, transparent)",
                  border: "1px solid color-mix(in srgb, var(--error) 10%, transparent)",
                  borderRadius: 10,
                  padding: 14,
                  fontSize: 12.5,
                  lineHeight: 1.7,
                  color: MARKETING_COLORS.inkLight,
                }}
              >
                <strong style={{ color: MARKETING_COLORS.error }}>팩트 충돌</strong>
                <br />
                김도현은 <strong style={{ color: MARKETING_COLORS.ink }}>왼손잡이</strong>입니다.
                <br />
                <span style={{ color: MARKETING_COLORS.inkMuted, fontSize: 11 }}>
                  3화에서 확정 · 47회 언급
                </span>
              </div>
              <button
                type="button"
                style={{
                  fontSize: 12,
                  color: MARKETING_COLORS.coral,
                  fontWeight: 600,
                  padding: "8px 12px",
                  background: MARKETING_COLORS.coralLight,
                  borderRadius: 8,
                  textAlign: "center",
                  cursor: "pointer",
                  transition: "background .2s",
                  border: "none",
                  width: "100%",
                }}
              >
                수정하기 →
              </button>
            </div>
          </div>
        </div>
      </Reveal>

      <div
        style={{
          position: "absolute",
          bottom: 36,
          left: "50%",
          transform: "translateX(-50%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 6,
          opacity: 0.3,
          animation: "float 3s ease-in-out infinite",
        }}
      >
        <div
          style={{
            width: 1,
            height: 28,
            background: `linear-gradient(180deg,${MARKETING_COLORS.inkMuted},transparent)`,
          }}
        />
      </div>
    </section>
  );
}

/**
 * Renders the problem framing section.
 */
export function MarketingProblemSection() {
  return (
    <section style={{ padding: "100px 24px", maxWidth: 920, margin: "0 auto" }}>
      <Reveal>
        <div className="font-mono" style={{ fontSize: 12, color: MARKETING_COLORS.coral, letterSpacing: 3, textTransform: "uppercase", fontWeight: 500, marginBottom: 16 }}>
          Problem
        </div>
        <h2 className="font-display section-t" style={{ fontSize: "clamp(1.8rem,3.5vw,2.8rem)", fontWeight: 700, color: MARKETING_COLORS.ink, lineHeight: 1.25, maxWidth: 640, marginBottom: 20 }}>
          노션으로 설정을 관리하는
          <br />
          시대는 끝나야 합니다
        </h2>
        <p style={{ fontSize: 15.5, lineHeight: 1.8, color: MARKETING_COLORS.inkLight, maxWidth: 560, fontWeight: 300 }}>
          하루 1~2화, 주 7일 연재. 살인적인 속도 속에서 수백 화의 설정을 스프레드시트와
          기억에 의존해 관리하고 있습니다. 50화만 넘어가도 복선은 잊히고, 설정은 꼬이고,
          독자는 떠납니다.
        </p>
      </Reveal>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 1, marginTop: 52, background: MARKETING_COLORS.border, borderRadius: 18, overflow: "hidden" }} className="grid-3">
        {PROBLEM_STATS.map((stat, index) => (
          <Reveal key={stat.n} delay={index * 0.08}>
            <div style={{ padding: "36px 28px", background: MARKETING_COLORS.surface, textAlign: "center" }}>
              <div className="font-display" style={{ fontSize: 40, fontWeight: 700, color: MARKETING_COLORS.coral, marginBottom: 8 }}>
                {stat.n}
              </div>
              <div style={{ fontSize: 13, color: MARKETING_COLORS.inkMuted, lineHeight: 1.5 }}>
                {stat.l}
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/**
 * Renders the feature grid section.
 */
export function MarketingFeaturesSection() {
  return (
    <section id="features" style={{ padding: "60px 24px 100px", maxWidth: 1100, margin: "0 auto" }}>
      <Reveal>
        <div style={{ textAlign: "center", marginBottom: 64 }}>
          <div className="font-mono" style={{ fontSize: 12, color: MARKETING_COLORS.coral, letterSpacing: 3, textTransform: "uppercase", fontWeight: 500, marginBottom: 16 }}>
            Features
          </div>
          <h2 className="font-display section-t" style={{ fontSize: "clamp(1.8rem,3.5vw,2.8rem)", fontWeight: 700, color: MARKETING_COLORS.ink, lineHeight: 1.25 }}>
            창작에만 집중할 수 있도록
          </h2>
        </div>
      </Reveal>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 16 }} className="grid-3">
        {MARKETING_FEATURES.map((feature, index) => (
          <Reveal key={feature.title} delay={index * 0.06}>
            <div
              className="card-hover"
              style={{
                padding: "32px 28px",
                background: MARKETING_COLORS.surface,
                border: `1px solid ${MARKETING_COLORS.borderLight}`,
                borderRadius: 16,
                display: "flex",
                flexDirection: "column",
                gap: 16,
                minHeight: 210,
              }}
            >
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 11,
                  background: `color-mix(in srgb, ${feature.color} 10%, transparent)`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: feature.color,
                }}
              >
                {feature.icon}
              </div>
              <div>
                <h3 style={{ fontSize: 17, fontWeight: 600, color: MARKETING_COLORS.ink, marginBottom: 3 }}>
                  {feature.title}
                </h3>
                <div style={{ fontSize: 12, color: feature.color, fontWeight: 500, marginBottom: 10 }}>
                  {feature.sub}
                </div>
                <p style={{ fontSize: 14, lineHeight: 1.7, color: MARKETING_COLORS.inkLight, fontWeight: 300 }}>
                  {feature.desc}
                </p>
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/**
 * Renders the codex demo section.
 */
export function MarketingCodexSection() {
  return (
    <section id="codex" style={{ padding: "100px 24px", maxWidth: 1060, margin: "0 auto" }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 56, alignItems: "start" }} className="grid-2">
        <Reveal>
          <div>
            <div className="font-mono" style={{ fontSize: 12, color: MARKETING_COLORS.coral, letterSpacing: 3, textTransform: "uppercase", fontWeight: 500, marginBottom: 16 }}>
              Codex
            </div>
            <h2 className="font-display section-t" style={{ fontSize: "clamp(1.8rem,3.2vw,2.6rem)", fontWeight: 700, color: MARKETING_COLORS.ink, lineHeight: 1.25, marginBottom: 20 }}>
              당신의 세계관을
              <br />
              구조화합니다
            </h2>
            <p style={{ fontSize: 15, lineHeight: 1.8, color: MARKETING_COLORS.inkLight, marginBottom: 28, fontWeight: 300 }}>
              회차를 작성하면 AI가 캐릭터, 장소, 아이템, 스킬을 자동으로 추출합니다. 수백 개의
              설정이 하나의 구조화된 데이터베이스로 정리됩니다.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 13 }}>
              {CODEX_CAPABILITIES.map((capability) => (
                <div key={capability} style={{ display: "flex", alignItems: "flex-start", gap: 10, fontSize: 14, color: MARKETING_COLORS.inkLight }}>
                  <span style={{ color: MARKETING_COLORS.coral, marginTop: 2, flexShrink: 0 }}>
                    {MARKETING_ICONS.check}
                  </span>
                  {capability}
                </div>
              ))}
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.12}>
          <div style={{ background: MARKETING_COLORS.surface, border: `1px solid ${MARKETING_COLORS.border}`, borderRadius: 18, overflow: "hidden", boxShadow: "0 16px 48px color-mix(in srgb, var(--ink) 6%, transparent)" }}>
            <div style={{ padding: "18px 22px", borderBottom: `1px solid ${MARKETING_COLORS.borderLight}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 38, height: 38, borderRadius: 10, background: MARKETING_COLORS.ink, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, color: MARKETING_COLORS.surface, fontWeight: 700 }}>
                  김
                </div>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: MARKETING_COLORS.ink }}>{CODEX_DEMO.name}</div>
                  <div style={{ fontSize: 12, color: MARKETING_COLORS.coral, fontWeight: 500 }}>{CODEX_DEMO.role}</div>
                </div>
              </div>
              <div className="font-mono" style={{ fontSize: 11, color: MARKETING_COLORS.inkMuted, background: MARKETING_COLORS.bgAlt, padding: "3px 8px", borderRadius: 5 }}>
                247화 등장
              </div>
            </div>

            <div style={{ padding: "18px 22px", display: "flex", flexDirection: "column", gap: 18 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                {CODEX_DEMO.traits.map((trait) => (
                  <div key={trait.k} style={{ display: "flex", gap: 12, fontSize: 13 }}>
                    <span style={{ color: MARKETING_COLORS.inkMuted, minWidth: 36, fontWeight: 500 }}>{trait.k}</span>
                    <span style={{ color: MARKETING_COLORS.inkLight }}>{trait.v}</span>
                  </div>
                ))}
              </div>

              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: MARKETING_COLORS.inkMuted, letterSpacing: 1, textTransform: "uppercase", marginBottom: 10 }}>
                  등급 변화
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 0 }}>
                  {CODEX_DEMO.grades.map((grade, index) => (
                    <div key={grade.g} style={{ display: "flex", alignItems: "center", flex: 1 }}>
                      <div
                        style={{
                          background:
                            index === 0
                              ? MARKETING_COLORS.bgAlt
                              : index === 1
                                ? "color-mix(in srgb, var(--info) 8%, transparent)"
                                : MARKETING_COLORS.coralLight,
                          color:
                            index === 0
                              ? MARKETING_COLORS.inkMuted
                              : index === 1
                                ? MARKETING_COLORS.accent2
                                : MARKETING_COLORS.coral,
                          padding: "4px 10px",
                          borderRadius: 6,
                          fontSize: 12,
                          fontWeight: 600,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {grade.g}
                      </div>
                      {index < CODEX_DEMO.grades.length - 1 && (
                        <div style={{ flex: 1, height: 1, background: MARKETING_COLORS.borderLight, margin: "0 6px", position: "relative" }}>
                          <div
                            style={{
                              position: "absolute",
                              right: -2,
                              top: -3,
                              width: 0,
                              height: 0,
                              borderTop: "3px solid transparent",
                              borderBottom: "3px solid transparent",
                              borderLeft: `5px solid ${MARKETING_COLORS.border}`,
                            }}
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 5 }}>
                  {CODEX_DEMO.grades.map((grade) => (
                    <span key={grade.ep} className="font-mono" style={{ fontSize: 10, color: MARKETING_COLORS.inkMuted, flex: 1 }}>
                      {grade.ep}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: MARKETING_COLORS.inkMuted, letterSpacing: 1, textTransform: "uppercase", marginBottom: 8 }}>
                  관계
                </div>
                {CODEX_DEMO.rels.map((relation, index) => (
                  <div key={relation.name} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderBottom: index < CODEX_DEMO.rels.length - 1 ? `1px solid ${MARKETING_COLORS.borderLight}` : "none" }}>
                    <span style={{ fontSize: 13, color: MARKETING_COLORS.ink, fontWeight: 500 }}>{relation.name}</span>
                    <span style={{ fontSize: 12, color: MARKETING_COLORS.inkMuted }}>{relation.r}</span>
                  </div>
                ))}
              </div>

              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: MARKETING_COLORS.inkMuted, letterSpacing: 1, textTransform: "uppercase", marginBottom: 8 }}>
                  말투 샘플
                </div>
                {CODEX_DEMO.quotes.map((quote, index) => (
                  <div
                    key={quote}
                    style={{
                      fontSize: 13,
                      color: MARKETING_COLORS.inkLight,
                      fontStyle: "italic",
                      borderLeft: "2px solid color-mix(in srgb, var(--coral) 28%, var(--surface))",
                      paddingLeft: 12,
                      marginBottom: index < CODEX_DEMO.quotes.length - 1 ? 8 : 0,
                      lineHeight: 1.6,
                    }}
                  >
                    {quote}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/**
 * Renders the contradiction report section.
 */
export function MarketingContradictionSection() {
  return (
    <section style={{ padding: "100px 24px", maxWidth: 920, margin: "0 auto" }}>
      <Reveal>
        <div style={{ textAlign: "center", marginBottom: 52 }}>
          <div className="font-mono" style={{ fontSize: 12, color: MARKETING_COLORS.error, letterSpacing: 3, textTransform: "uppercase", fontWeight: 500, marginBottom: 16 }}>
            Contradiction Detection
          </div>
          <h2 className="font-display section-t" style={{ fontSize: "clamp(1.8rem,3.5vw,2.8rem)", fontWeight: 700, color: MARKETING_COLORS.ink, lineHeight: 1.25 }}>
            실수는 AI가 잡아냅니다
          </h2>
        </div>
      </Reveal>

      <div style={{ background: MARKETING_COLORS.surface, border: `1px solid ${MARKETING_COLORS.border}`, borderRadius: 18, overflow: "hidden", boxShadow: "0 12px 40px color-mix(in srgb, var(--ink) 5%, transparent)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 22px", borderBottom: `1px solid ${MARKETING_COLORS.borderLight}`, fontSize: 13, color: MARKETING_COLORS.inkMuted, fontWeight: 500, background: MARKETING_COLORS.bgAlt }}>
          <span>모순 감지 리포트 — 247화</span>
          <span style={{ background: "color-mix(in srgb, var(--error) 7%, transparent)", color: MARKETING_COLORS.error, padding: "3px 10px", borderRadius: 6, fontSize: 12, fontWeight: 600 }}>
            3건 발견
          </span>
        </div>

        {CONTRADICTIONS.map((item, index) => (
          <Reveal key={item.loc} delay={index * 0.08}>
            <div
              style={{
                padding: "18px 22px",
                borderBottom: index < CONTRADICTIONS.length - 1 ? `1px solid ${MARKETING_COLORS.borderLight}` : "none",
                display: "flex",
                gap: 14,
                alignItems: "flex-start",
                cursor: "pointer",
              }}
              className="contradiction-row"
            >
              <div style={{ width: 8, height: 8, borderRadius: "50%", marginTop: 6, flexShrink: 0, background: item.sev === "high" ? MARKETING_COLORS.error : item.sev === "mid" ? MARKETING_COLORS.warning : MARKETING_COLORS.success }} />
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: item.sev === "high" ? MARKETING_COLORS.error : MARKETING_COLORS.warning }}>
                    {item.type}
                  </span>
                  <span className="font-mono" style={{ fontSize: 11, color: MARKETING_COLORS.inkMuted }}>
                    {item.loc}
                  </span>
                </div>
                <p style={{ fontSize: 14, lineHeight: 1.6, color: MARKETING_COLORS.inkLight }}>{item.desc}</p>
              </div>
              <span style={{ fontSize: 12, color: MARKETING_COLORS.coral, fontWeight: 500, cursor: "pointer", whiteSpace: "nowrap", opacity: 0.8 }}>
                확인 →
              </span>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/**
 * Renders the genre-specialized capability section.
 */
export function MarketingGenreSection() {
  return (
    <section style={{ padding: "60px 24px 100px", maxWidth: 960, margin: "0 auto" }}>
      <Reveal>
        <div style={{ textAlign: "center", marginBottom: 52 }}>
          <div className="font-mono" style={{ fontSize: 12, color: MARKETING_COLORS.accent3, letterSpacing: 3, textTransform: "uppercase", fontWeight: 500, marginBottom: 16 }}>
            Genre Specialized
          </div>
          <h2 className="font-display section-t" style={{ fontSize: "clamp(1.8rem,3.5vw,2.8rem)", fontWeight: 700, color: MARKETING_COLORS.ink, lineHeight: 1.25, marginBottom: 12 }}>
            장르의 문법을 이해합니다
          </h2>
          <p style={{ fontSize: 15, color: MARKETING_COLORS.inkLight, fontWeight: 300, maxWidth: 440, margin: "0 auto" }}>
            회귀물, 헌터물, 아카데미물 — 각 장르만의 규칙을 내장하고 있습니다.
          </p>
        </div>
      </Reveal>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 14 }} className="grid-4">
        {GENRE_SPECIALIZATIONS.map((genre, index) => (
          <Reveal key={genre.genre} delay={index * 0.06}>
            <div className="card-hover" style={{ background: MARKETING_COLORS.surface, border: `1px solid ${MARKETING_COLORS.borderLight}`, borderRadius: 14, padding: "24px 20px" }}>
              <div style={{ fontSize: 17, fontWeight: 600, color: genre.ac, marginBottom: 14 }}>{genre.genre}</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {genre.checks.map((check) => (
                  <div key={check} style={{ fontSize: 13, color: MARKETING_COLORS.inkMuted, display: "flex", alignItems: "center", gap: 7 }}>
                    <span style={{ color: genre.ac, opacity: 0.45, fontSize: 8 }}>●</span>
                    {check}
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/**
 * Renders the pricing section.
 */
export function MarketingPricingSection() {
  return (
    <section id="pricing" style={{ padding: "100px 24px", maxWidth: 1060, margin: "0 auto" }}>
      <Reveal>
        <div style={{ textAlign: "center", marginBottom: 52 }}>
          <div className="font-mono" style={{ fontSize: 12, color: MARKETING_COLORS.coral, letterSpacing: 3, textTransform: "uppercase", fontWeight: 500, marginBottom: 16 }}>
            Pricing
          </div>
          <h2 className="font-display section-t" style={{ fontSize: "clamp(1.8rem,3.5vw,2.8rem)", fontWeight: 700, color: MARKETING_COLORS.ink, lineHeight: 1.25 }}>
            심플한 요금제
          </h2>
        </div>
      </Reveal>
      <MarketingPricing
        plans={MARKETING_PLANS.map((plan) => ({
          ...plan,
          feats: [...plan.feats],
        }))}
        colors={{
          surface: MARKETING_COLORS.surface,
          ink: MARKETING_COLORS.ink,
          inkMuted: MARKETING_COLORS.inkMuted,
          coral: MARKETING_COLORS.coral,
          coralLight: MARKETING_COLORS.coralLight,
          border: MARKETING_COLORS.border,
          borderLight: MARKETING_COLORS.bgAlt,
          accent4: MARKETING_COLORS.accent4,
        }}
      />
    </section>
  );
}

/**
 * Renders the final call-to-action section.
 */
export function MarketingFinalCtaSection() {
  return (
    <section style={{ padding: "100px 24px 60px", textAlign: "center", position: "relative" }}>
      <div
        style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%,-50%)",
          width: 500,
          height: 500,
          borderRadius: "50%",
          border: `1px solid ${MARKETING_COLORS.borderLight}`,
          opacity: 0.35,
          pointerEvents: "none",
        }}
      />
      <Reveal>
        <h2 className="font-display" style={{ fontSize: "clamp(1.8rem,4vw,3.2rem)", fontWeight: 700, color: MARKETING_COLORS.ink, lineHeight: 1.2, maxWidth: 600, margin: "0 auto 16px" }}>
          당신의 세계관은
          <br />
          <span style={{ color: MARKETING_COLORS.coral }}>
            지켜질 자격이 있습니다
          </span>
        </h2>
      </Reveal>
      <Reveal delay={0.08}>
        <p style={{ fontSize: 15.5, color: MARKETING_COLORS.inkLight, maxWidth: 420, margin: "0 auto 36px", lineHeight: 1.7, fontWeight: 300 }}>
          500화가 넘어도 처음 세운 설정 그대로.
          <br />
          Revis와 함께 창작의 비전을 지키세요.
        </p>
      </Reveal>
      <Reveal delay={0.16}>
        <Link href="/login" className="btn-coral" style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "15px 36px", borderRadius: 13, fontSize: 16, fontWeight: 600, letterSpacing: 0.3, textDecoration: "none", color: MARKETING_COLORS.surface }}>
          무료로 시작하기 {MARKETING_ICONS.arrow}
        </Link>
      </Reveal>
    </section>
  );
}

/**
 * Renders the landing footer.
 */
export function MarketingFooterSection() {
  return (
    <footer style={{ padding: "56px 24px 36px", maxWidth: 1060, margin: "0 auto", borderTop: `1px solid ${MARKETING_COLORS.borderLight}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 36 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 10 }}>
            <div
              style={{
                width: 26,
                height: 26,
                borderRadius: 7,
                background: MARKETING_COLORS.ink,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: MARKETING_COLORS.surface,
                fontWeight: 700,
                fontSize: 13,
                fontFamily: "'Libre Bodoni',serif",
              }}
            >
              R
            </div>
            <span className="font-en" style={{ fontSize: 17, fontWeight: 600, color: MARKETING_COLORS.ink }}>
              Revis
            </span>
          </div>
          <p style={{ fontSize: 13, color: MARKETING_COLORS.inkMuted, maxWidth: 260, lineHeight: 1.6 }}>
            Revision + Vision — 퇴고를 넘어, 창작의 비전을 지키다.
          </p>
        </div>
        <div style={{ display: "flex", gap: 44, flexWrap: "wrap" }}>
          {FOOTER_LINK_COLUMNS.map((column) => (
            <div key={column.t}>
              <div style={{ fontSize: 12, fontWeight: 600, color: MARKETING_COLORS.inkMuted, letterSpacing: 1, textTransform: "uppercase", marginBottom: 14 }}>
                {column.t}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                {column.ls.map((link) => (
                  <a key={link.href} href={link.href} className="footer-link" style={{ textDecoration: "none" }}>
                    {link.label}
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div style={{ marginTop: 44, paddingTop: 20, borderTop: `1px solid ${MARKETING_COLORS.borderLight}`, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, fontSize: 12, color: MARKETING_COLORS.inkMuted }}>
        <span>&copy; 2026 Revis. All rights reserved.</span>
        <span className="font-mono" style={{ fontSize: 11 }}>
          Built for Korean web novel writers
        </span>
      </div>
    </footer>
  );
}
