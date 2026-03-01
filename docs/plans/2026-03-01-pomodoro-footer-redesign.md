# Pomodoro Footer UI Redesign

## Context

The initial pomodoro integration added a mode toggle (writing/pomodoro) to the
editor footer. After review, the design violates several design principles and
adds unnecessary complexity. This redesign simplifies the timer area.

## Decision: Remove mode toggle, pomodoro-only footer

- The footer timer section shows **only the pomodoro timer**
- `useWritingTimer` continues running in the background for `consumeDelta`
  (autosave integration) but has no visible UI
- `FooterTimerMode` type and toggle UI are removed

## Design Changes

### Removed
- Coral segmented mode toggle (집필/포모도로)
- Writing timer display (HH:MM:SS + Clock icon + "일시정지" label)
- `FooterTimerMode` type
- `timerMode`, `onTimerModeChange`, `timerSeconds`, `timerRunning`,
  `onToggleTimer` props from EditorFooter

### Modified
- **Play/Pause button**: Uses phase color instead of warning color
  - work phase: coral tinted bg when paused, ink-muted when running
  - break phases: success/info tinted bg when paused
- **Phase label**: Pure text (no tinted background badge), phase color +
  semibold 11px
- **Session count**: Tomato emoji kept (design rule exception for pomodoro
  identity), shows up to `sessionsBeforeLongBreak` based on current cycle

### Unchanged
- Countdown display: MM:SS, font-mono 14px, phase color
- Skip button (SkipForward icon)
- Settings popover (gear icon, click-outside-to-close)
- Left side of footer (char count, progress bar, target)

## Layout

```
[stats + progress]                        [pomodoro timer]
5,000자 | 공백포함 6,200 | 문단 42 | ■■■░ 83% 6,000자 목표    ▶ 25:00 집중 🍅🍅🍅 ⏭ ⚙
```

## Implementation Steps

1. types.ts — Remove `FooterTimerMode`
2. editor-footer.tsx — Remove mode toggle, writing timer display; adjust
   play/pause and phase label styling
3. editor-footer.test.tsx — Remove toggle/writing-mode tests, update remaining
4. editor-page-content.tsx — Remove `timerMode` state, remove writing timer
   props from EditorFooter
5. Verify: `pnpm typecheck && pnpm lint && pnpm test`
