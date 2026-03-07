import type { ReactNode } from "react";

/**
 * Shared marketing page icon set.
 */
export const MARKETING_ICONS = {
  pen: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>,
  layers: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 12-8.58 3.91a2 2 0 0 1-1.66 0L2 12"/><path d="m22 17-8.58 3.91a2 2 0 0 1-1.66 0L2 17"/></svg>,
  alert: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>,
  bookmark: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>,
  network: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/><path d="M12 8v4"/><path d="m10 14-3.5 2.5"/><path d="m14 14 3.5 2.5"/></svg>,
  shield: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>,
  chart: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><line x1="12" x2="12" y1="20" y2="10"/><line x1="18" x2="18" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="16"/></svg>,
  check: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>,
  arrow: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>,
} as const;

/**
 * Shared color token references used across marketing sections.
 */
export const MARKETING_COLORS = {
  bg: "var(--bg)",
  bgAlt: "var(--bg-alt)",
  surface: "var(--surface)",
  ink: "var(--ink)",
  inkLight: "var(--ink-light)",
  inkMuted: "var(--ink-muted)",
  coral: "var(--coral)",
  coralLight: "var(--coral-light)",
  coralDark: "var(--coral-dark)",
  border: "var(--border)",
  borderLight: "var(--border-light)",
  error: "var(--error)",
  warning: "var(--warning)",
  success: "var(--success)",
  info: "var(--info)",
  accent2: "var(--info)",
  accent3: "var(--purple)",
  accent4: "var(--success)",
  warn: "var(--warning)",
} as const;

export interface MarketingFeature {
  icon: ReactNode;
  title: string;
  sub: string;
  desc: string;
  color: string;
}

export const CODEX_DEMO = {
  name: "김도현",
  role: "주인공",
  traits: [
    { k: "외모", v: "검은 머리, 검은 눈, 175cm" },
    { k: "나이", v: "17세 (1화) → 19세 (200화)" },
    { k: "성격", v: "냉소적, 속정 깊음" },
    { k: "말투", v: '반말, 짧은 문장, "...치"' },
  ],
  grades: [
    { g: "F급", ep: "1화", pct: 15 },
    { g: "C급", ep: "50화", pct: 45 },
    { g: "A급", ep: "150화", pct: 85 },
  ],
  rels: [
    { name: "이서연", r: "사제 → 동료 → 연인" },
    { name: "박정호", r: "적대 → 라이벌" },
  ],
  quotes: [
    '"그런 거 신경 쓸 시간에 검이나 잡아."',
    '"...알았으니까 닥쳐."',
  ],
} as const;

export const CONTRADICTIONS = [
  {
    sev: "high",
    type: "팩트 충돌",
    desc: '"왼손잡이" 설정인 김도현이 247화에서 오른손으로 검을 휘두릅니다.',
    loc: "247화 · 14번째 문단",
  },
  {
    sev: "high",
    type: "생사 모순",
    desc: "30화에서 사망 처리된 한지우가 120화 대화에 등장합니다.",
    loc: "120화 · 7번째 문단",
  },
  {
    sev: "mid",
    type: "타임라인 오류",
    desc: '"화요일 출발" 후 3일 뒤가 "목요일"로 기술되어 있습니다.',
    loc: "89화 · 22번째 문단",
  },
] as const;

export const MARKETING_FEATURES: MarketingFeature[] = [
  {
    icon: MARKETING_ICONS.layers,
    title: "코덱스",
    sub: "설정 자동 추출 & 구조화",
    desc: "회차를 분석하면 캐릭터, 장소, 아이템, 스킬이 자동으로 추출되어 구조화됩니다.",
    color: MARKETING_COLORS.coral,
  },
  {
    icon: MARKETING_ICONS.alert,
    title: "모순 감지",
    sub: "실시간 설정 충돌 알림",
    desc: "집필 중 기존 설정과 충돌하는 내용을 실시간으로 감지하고 알려드립니다.",
    color: MARKETING_COLORS.coralDark,
  },
  {
    icon: MARKETING_ICONS.bookmark,
    title: "복선 트래커",
    sub: "설치부터 회수까지",
    desc: "복선을 등록하고 상태를 추적합니다. 30화 이상 미회수 시 자동 리마인드.",
    color: MARKETING_COLORS.accent2,
  },
  {
    icon: MARKETING_ICONS.network,
    title: "관계도",
    sub: "캐릭터 관계 시각화",
    desc: "캐릭터 간 관계를 시각적으로 표현하고 회차별 변화까지 추적합니다.",
    color: MARKETING_COLORS.accent3,
  },
  {
    icon: MARKETING_ICONS.shield,
    title: "원고 보호",
    sub: "자동 저장과 복구",
    desc: "집필 중 변경 내용을 안전하게 저장하고, 예기치 않은 종료 뒤에도 복구 흐름을 제공합니다.",
    color: MARKETING_COLORS.accent4,
  },
  {
    icon: MARKETING_ICONS.chart,
    title: "연재 대시보드",
    sub: "작품 건강도 한눈에",
    desc: "미해결 모순, 미회수 복선, 유령 캐릭터, 집필 통계를 한 곳에서 파악하세요.",
    color: MARKETING_COLORS.warn,
  },
];

export const MARKETING_PLANS = [
  {
    name: "Free",
    price: "0",
    priceY: "0",
    desc: "첫 작품을 시작하는 지망생에게",
    feats: [
      "웹소설 전용 에디터",
      "실시간 글자 수 카운터",
      "자동 저장",
      "수동 설정 등록 (50개)",
      "1 작품",
    ],
    cta: "무료로 시작",
    hl: false,
  },
  {
    name: "Pro",
    price: "9,900",
    priceY: "7,900",
    desc: "연재 중인 작가를 위한 핵심 도구",
    feats: [
      "자동 설정 추출",
      "모순 감지 & 알림",
      "복선 관리 시스템",
      "대사 일관성 체크",
      "무제한 설정 등록",
      "3 작품",
    ],
    cta: "Pro 시작하기",
    hl: true,
  },
  {
    name: "Master",
    price: "19,900",
    priceY: "15,900",
    desc: "프로 작가와 다작 작가를 위한 완전체",
    feats: [
      "Pro의 모든 기능",
      "장르 특화 기능",
      "파워 스케일링 추적",
      "플랫폼 포맷 변환",
      "무제한 작품",
      "우선 지원",
    ],
    cta: "Master 시작하기",
    hl: false,
  },
] as const;

export const PROBLEM_STATS = [
  { n: "50화+", l: "설정 관리가 불가능해지는 시점" },
  { n: "70%", l: "복선 망각으로 인한 회수 실패율" },
  { n: "2시간", l: "회당 설정 확인에 소요되는 시간" },
] as const;

export const CODEX_CAPABILITIES = [
  "반자동 추출 — AI가 제안하고, 작가가 확인",
  "캐릭터·장소·아이템·스킬·조직·타임라인",
  "회차별 변경 이력 자동 추적",
  "관계도 시각화 & 능력치 그래프",
] as const;

export const GENRE_SPECIALIZATIONS = [
  {
    genre: "회귀물",
    checks: ["회귀 트리거 시점", "전생 기억 활용", "미래 지식 누설"],
    ac: MARKETING_COLORS.coral,
  },
  {
    genre: "헌터물",
    checks: ["등급 체계 일관성", "던전 난이도 스케일링", "스킬 획득 로직"],
    ac: MARKETING_COLORS.coralDark,
  },
  {
    genre: "아카데미물",
    checks: ["학사 일정 정합성", "교우 관계 추적", "시험/대회 일정"],
    ac: MARKETING_COLORS.accent2,
  },
  {
    genre: "빙의물",
    checks: ["인격 전환 일관성", "전생 지식 범위", "원본 성격 유지"],
    ac: MARKETING_COLORS.accent3,
  },
] as const;

export const FOOTER_LINK_COLUMNS = [
  {
    t: "제품",
    ls: [
      { label: "기능", href: "#features" },
      { label: "요금제", href: "#pricing" },
      { label: "로드맵", href: "/roadmap" },
      { label: "변경 로그", href: "/changelog" },
    ],
  },
  {
    t: "지원",
    ls: [
      { label: "문서", href: "/docs" },
      { label: "커뮤니티", href: "/community" },
      { label: "문의하기", href: "/contact" },
    ],
  },
  {
    t: "법적",
    ls: [
      { label: "이용약관", href: "/terms" },
      { label: "개인정보처리방침", href: "/privacy" },
    ],
  },
] as const;

export const MARKETING_PAGE_CSS = `
  *,*::before,*::after{margin:0;padding:0;box-sizing:border-box}
  html{scroll-behavior:smooth}
  ::selection{background:color-mix(in srgb, var(--coral) 15%, transparent);color:${MARKETING_COLORS.ink}}
  .font-display{font-family:'Noto Serif KR','Libre Bodoni',serif}
  .font-en{font-family:'Libre Bodoni',serif}
  .font-mono{font-family:'JetBrains Mono',monospace}

  @keyframes fadeUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
  @keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
  @keyframes pulse{0%,100%{opacity:.5}50%{opacity:1}}
  @keyframes expandW{from{width:0}to{width:100%}}
  @keyframes shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}

  .nav-link{position:relative;cursor:pointer;transition:color .2s;text-decoration:none;color:${MARKETING_COLORS.inkLight}}
  .nav-link:hover{color:${MARKETING_COLORS.coral}}
  .nav-link::after{content:'';position:absolute;bottom:-4px;left:0;width:0;height:1.5px;background:${MARKETING_COLORS.coral};transition:width .3s cubic-bezier(.16,1,.3,1)}
  .nav-link:hover::after{width:100%}
  .nav-link:focus-visible{color:${MARKETING_COLORS.coral};outline:2px solid ${MARKETING_COLORS.coral};outline-offset:4px;border-radius:4px}

  .btn-coral{cursor:pointer;position:relative;overflow:hidden;transition:background .25s cubic-bezier(.16,1,.3,1),box-shadow .25s cubic-bezier(.16,1,.3,1),transform .25s cubic-bezier(.16,1,.3,1);background:${MARKETING_COLORS.coral};color:${MARKETING_COLORS.surface};border:none}
  .btn-coral:hover{background:${MARKETING_COLORS.coralDark};transform:translateY(-1px);box-shadow:0 6px 24px color-mix(in srgb, var(--coral) 20%, transparent)}
  .btn-coral:focus-visible{outline:2px solid ${MARKETING_COLORS.coral};outline-offset:3px}

  .btn-ghost{cursor:pointer;transition:background .25s,color .25s,border-color .25s;border:1.5px solid ${MARKETING_COLORS.border};background:transparent;color:${MARKETING_COLORS.ink}}
  .btn-ghost:hover{border-color:${MARKETING_COLORS.coral};color:${MARKETING_COLORS.coral};background:${MARKETING_COLORS.coralLight}}
  .btn-ghost:focus-visible{outline:2px solid ${MARKETING_COLORS.coral};outline-offset:3px}

  .card-hover{transition:transform .3s cubic-bezier(.16,1,.3,1),box-shadow .3s cubic-bezier(.16,1,.3,1);cursor:pointer}
  .card-hover:hover{transform:translateY(-3px);box-shadow:0 12px 40px color-mix(in srgb, var(--ink) 6%, transparent)}
  .card-hover:focus-visible{outline:2px solid ${MARKETING_COLORS.coral};outline-offset:4px}
  .contradiction-row{cursor:pointer;transition:background .2s}
  .contradiction-row:hover{background:${MARKETING_COLORS.bgAlt}}
  .footer-link{font-size:13px;color:${MARKETING_COLORS.inkLight};cursor:pointer;transition:color .2s}
  .footer-link:hover{color:${MARKETING_COLORS.coral}}

  @media(max-width:768px){
    .hide-mobile{display:none!important}
    .show-mobile{display:flex!important}
    .hero-t{font-size:2.6rem!important;line-height:1.15!important}
    .section-t{font-size:2rem!important}
    .grid-2{grid-template-columns:1fr!important}
    .grid-3{grid-template-columns:1fr!important}
    .grid-4{grid-template-columns:1fr 1fr!important}
    .editor-sb{display:none!important}
  }
  @media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important}}
`;
