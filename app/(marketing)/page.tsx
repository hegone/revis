import { MarketingNav } from "./_components/marketing-nav";
import { MARKETING_COLORS } from "./_components/marketing-page-tokens";
import {
  MarketingCodexSection,
  MarketingContradictionSection,
  MarketingFeaturesSection,
  MarketingFinalCtaSection,
  MarketingFooterSection,
  MarketingGenreSection,
  MarketingGlobalStyles,
  MarketingHeroSection,
  MarketingPricingSection,
  MarketingProblemSection,
} from "./_components/marketing-page-sections";

export default function RevisLight() {
  return (
    <div
      style={{
        fontFamily: "'Noto Sans KR', sans-serif",
        background: MARKETING_COLORS.bg,
        color: MARKETING_COLORS.ink,
        minHeight: "100vh",
        overflowX: "hidden",
      }}
    >
      <a href="#main-content" className="skip-link">
        본문으로 건너뛰기
      </a>

      <MarketingGlobalStyles />

      <MarketingNav
        colors={{
          bg: MARKETING_COLORS.bg,
          surface: MARKETING_COLORS.surface,
          border: MARKETING_COLORS.border,
          ink: MARKETING_COLORS.ink,
          inkLight: MARKETING_COLORS.inkLight,
          coral: MARKETING_COLORS.coral,
        }}
      />

      <MarketingHeroSection />
      <MarketingProblemSection />
      <MarketingFeaturesSection />
      <MarketingCodexSection />
      <MarketingContradictionSection />
      <MarketingGenreSection />
      <MarketingPricingSection />
      <MarketingFinalCtaSection />
      <MarketingFooterSection />
    </div>
  );
}
