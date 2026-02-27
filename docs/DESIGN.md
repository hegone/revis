# Design System & UI Principles

> Source of truth for visual design decisions, component patterns, and theming.
> Agents must read this before creating or modifying any UI code.
> For React/component coding conventions (Server vs Client Components, no logic in components),
> see `docs/GOLDEN_PRINCIPLES.md` §6.
> For detailed design tokens, typography, spacing, and animation specs,
> see `docs/DESIGN_PRINCIPLE.md` — the comprehensive design reference.

## Design Philosophy

1. **"작가의 서재" 메타포.** Revis is the writer's study — quiet, trustworthy, and
   focused on the work. Not a flashy AI tool showcase.
2. **Ink & Coral.** 잉크로 글을 쓰고, 코랄 붉은 펜으로 교정한다. This imagery drives
   the entire visual language: dark ink typography + single coral accent.
3. **Light mode first.** MVP ships with a polished light theme. Dark mode is
   Phase 2. The warm off-white background (`#FAFAF7`) is intentional — not pure white.
4. **Content-first.** UI serves the manuscript. The editor is the centerpiece.
   All chrome should be able to disappear in distraction-free mode.
5. **System over individual screens.** Every visual decision is made once in the
   design system (tokens, shared components) and inherited everywhere.
   One-off styling in a single page is slop.

## Color

### Strategy: Ink & Coral Static Palette

Revis uses a **static color palette** defined as CSS custom properties.
No dynamic theming, no color mode detection in MVP.

```css
/* Defined in globals.css :root */

/* Core */
--ink: #1E293B;          /* Headings, logo, emphasis */
--ink-light: #475569;    /* Body text */
--ink-muted: #94A3B8;    /* Secondary text, labels */
--coral: #F0625E;        /* THE accent. CTA, alerts, active states */
--coral-dark: #D94A47;   /* Coral hover/press */
--coral-light: #FEF1F0;  /* Coral tint (badges, notification bg) */

/* Backgrounds */
--bg: #FAFAF7;           /* Page background (warm off-white) */
--bg-alt: #F3F2EE;       /* Sidebar, section dividers, input bg */
--surface: #FFFFFF;      /* Cards, modals, dropdowns */
--border: #E8E6E1;       /* Primary border */
--border-light: #F0EEEA; /* Subtle dividers */

/* Semantic */
--error: #DC2626;        /* High severity contradictions */
--warning: #F59E0B;      /* Medium severity, foreshadowing reminders */
--success: #10B981;      /* Approved settings, resolved items */
--info: #3B82F6;         /* Informational, links, foreshadowing tracker */
--purple: #8B5CF6;       /* Relationship graph, genre features */
```

### Rules
- All color references in components use `var(--*)` CSS variables or Tailwind tokens.
- **Never hardcode hex values in component code.** All colors live in `globals.css`.
- Coral is used at most 3 times per screen: CTA button (1) + key highlights (1–2).
- Semantic colors are used ONLY in their semantic context. No `--error` for decoration.
- Text hierarchy: `--ink` (headings) → `--ink-light` (body) → `--ink-muted` (secondary).
- White text on coral backgrounds only. Never ink-on-coral.

## Typography

Four-font system. See `docs/DESIGN_PRINCIPLE.md` §3 for full type scale.

| Role | Font | Usage |
|------|------|-------|
| **한글 디스플레이** | Noto Serif KR (600, 700) | Section titles, hero, marketing copy |
| **영문 디스플레이** | Libre Bodoni (400–700) | Brand name "Revis", section labels |
| **한글 본문** | Noto Sans KR (300–700) | Body, buttons, navigation, all UI |
| **코드/수치** | JetBrains Mono (400, 500) | Char count, episode numbers, stats |

### Rules
- Noto Serif KR: marketing titles only. Never in editor UI.
- "Revis" brand name: always Libre Bodoni.
- Max 3 fonts visible simultaneously per screen.
- Overline labels: JetBrains Mono + uppercase + `letter-spacing: 2–3px`.
- No hardcoded `font-size`, `font-weight`, or `line-height` in components.

## Spacing & Layout

8px base grid. All spacing values are multiples of 8px (with 4px for micro).
See `docs/DESIGN_PRINCIPLE.md` §4 for full spacing scale.

| Token | Value | Usage |
|-------|-------|-------|
| `--space-1` | 4px | Inline micro gaps |
| `--space-2` | 8px | Icon-text gaps |
| `--space-3` | 12px | List item spacing |
| `--space-4` | 16px | Card internal element spacing |
| `--space-5` | 24px | Card padding, group spacing |
| `--space-6` | 32px | Component gaps |
| `--space-7` | 48px | Section internal spacing |
| `--space-8` | 64px | Section title-to-content |

Max widths: marketing content 1100px, text blocks 640px, editor body 720px, narrow CTA 480px.

## Elevation & Shapes

| Token | Value | Usage |
|-------|-------|-------|
| `--radius-sm` | 6px | Tags, small badges |
| `--radius-md` | 10px | Buttons, inputs |
| `--radius-lg` | 14px | Cards, modals |
| `--radius-xl` | 18px | Large containers |

| Token | Value |
|-------|-------|
| `--shadow-sm` | `0 1px 4px rgba(30,41,59,0.06)` |
| `--shadow-md` | `0 6px 24px rgba(30,41,59,0.06)` |
| `--shadow-lg` | `0 12px 40px rgba(30,41,59,0.06)` |

**Anti-pattern:** No `border-radius > 18px`. No gradient meshes. No neon/glow effects.

## Iconography

Lucide Icons style — inline SVG, 1.6px stroke, round cap/join.

| Size | Value | Usage |
|------|-------|-------|
| Default | 22px | Standard UI icons |
| Small | 16px | Badge icons, inline |
| Large | 24px | Feature icons, headers |

### Rules
- No emoji as icons. Ever.
- Icon sets must not be mixed (Lucide style only).
- Solo icon buttons: `aria-label` required.
- Feature icon containers: 42×42px, 11px radius, 10% opacity background tint.

## Component Hierarchy

```
core/ui/
├── tokens/
│   └── globals.css           # All CSS custom properties
├── components/
│   ├── Button.tsx            # Primary (coral) / Ghost / Secondary
│   ├── Card.tsx              # Surface card with border
│   ├── Badge.tsx             # Severity badge, category tag
│   ├── Skeleton.tsx          # Loading skeleton components
│   ├── EmptyState.tsx        # Illustration + message + CTA
│   ├── SeverityIndicator.tsx # Color dot + text label (accessible)
│   ├── ChipGroup.tsx         # Single/multi select chips
│   └── Modal.tsx             # Dialog with backdrop
├── editor/
│   ├── EditorToolbar.tsx     # Tiptap toolbar
│   ├── CodexSidebar.tsx      # Setting search + results panel
│   └── ContradictionPanel.tsx # Inline contradiction alerts
└── layout/
    ├── AppShell.tsx          # Authenticated app wrapper
    ├── Sidebar.tsx           # Navigation sidebar
    └── Header.tsx            # Top bar with work title + status
```

### Shared Component Specs

| Component | Key Props | Usage |
|-----------|-----------|-------|
| `Button` | variant: 'coral' \| 'ghost' \| 'secondary', fullWidth, loading | 전역 CTA |
| `Card` | padding, hover, onClick | 작품 목록, 코덱스 카드, 대시보드 |
| `Badge` | severity: 'high' \| 'medium' \| 'low', label | 모순, 코덱스 카테고리 |
| `SeverityIndicator` | severity, label, underline | 모순 표시 (접근성: 색상+텍스트+밑줄) |
| `ChipGroup<T>` | options, selected, onSelect, multi | 결론 verdict, 장르 필터 |
| `EmptyState` | title, description, action | 빈 작품, 빈 코덱스 |
| `Skeleton` | variant: 'text' \| 'card' \| 'list' | 로딩 상태 |

### Rules for Shared Components

1. Every component in `core/ui/components/` must have:
   - A Storybook story or visual test for each visual state
   - JSDoc comment explaining when to use it
   - All customizable aspects exposed as props (no internal hardcoding)
2. Feature-specific components live in `features/<n>/ui/components/`.
   If a feature component is used by a second feature, promote to `core/ui/`.
3. Components must not contain business logic. They receive state and emit events.

## Editor Design

The editor is Revis's core screen. Different density and tone from marketing pages.

```
┌─────────────────────────────────────────────────┐
│ 타이틀바 (회차 제목, 글자 수, 상태)                  │
├──────────────────────────┬──────────────────────┤
│                          │                      │
│   본문 에디터 영역         │   사이드바 (토글)      │
│   (max-width: 720px      │   - 설정 검색          │
│    중앙 정렬)             │   - 모순 알림          │
│                          │   - 교정 제안          │
│                          │                      │
├──────────────────────────┴──────────────────────┤
│ 하단바 (진행률, 목표 글자 수, 타이머)                 │
└─────────────────────────────────────────────────┘
```

| Area | Background | Font |
|------|-----------|------|
| Editor body | `--surface` | Noto Sans KR 400, 16px, line-height 2.0–2.2 |
| Sidebar | `--bg-alt` | Noto Sans KR 400, 13px |
| Title bar | `--bg-alt` | — |

Special modes:
- **Focus mode:** Current paragraph at full opacity, rest at 0.3.
- **Distraction-free:** Sidebar + title bar + bottom bar hidden. Only manuscript.

## Animation

See `docs/DESIGN_PRINCIPLE.md` §7 for full specs.

| Type | Easing | Duration |
|------|--------|----------|
| Micro (hover, toggle) | ease | 150–250ms |
| Component transition | `cubic-bezier(0.16, 1, 0.3, 1)` | 300ms |
| Scroll reveal | `cubic-bezier(0.16, 1, 0.3, 1)` | 750ms |
| Stagger delay | — | 60–100ms intervals |

### Rules
- Motion is meaningful: "this appeared" = meaningful, "this is fancy" = not.
- Entry animations fire once (Intersection Observer, `triggerOnce`).
- Always respect `prefers-reduced-motion`.

## Accessibility

| Requirement | Standard |
|-------------|----------|
| Text contrast | WCAG AA (4.5:1 body, 3:1 large) |
| Touch/click targets | Minimum 44×44px |
| Keyboard navigation | Focus ring on all interactive elements |
| Focus order | Visual order = DOM order |
| Motion | `prefers-reduced-motion` respected |
| Icon buttons | `aria-label` required |
| Forms | `<label>` + `htmlFor` required |
| Color independence | Color + text + icon for severity indicators |

## Adding to the Design System

1. Check if an existing shadcn/ui or `core/ui/` component covers the need.
2. If not, create a design doc in `docs/design-docs/`.
3. Implement in `core/ui/components/` with Storybook story and full state coverage.
4. Update this document's component hierarchy section.
