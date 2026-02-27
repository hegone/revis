# Quality Score — Per-Domain Tracking

> Updated after each slop-detection sweep.
> Grades reflect adherence to GOLDEN_PRINCIPLES.md.
> Trend should be stable or improving. Regressions trigger immediate action.

## Grading Scale

| Grade | Meaning                                                        |
|-------|----------------------------------------------------------------|
| A     | Zero Blocking/High violations. ≤2 Medium. Clean.              |
| B     | Zero Blocking. ≤2 High. ≤5 Medium. Healthy.                   |
| C     | Zero Blocking. ≤5 High. ≤10 Medium. Needs focused cleanup.    |
| D     | Any Blocking violations OR >5 High. Degraded. Prioritize fix. |
| F     | Systemic violations across multiple principles. Stop and fix.  |

## Current Scores

> **Last sweep:** — (코드 없음, 스크래치 시작)
> **Swept by:** —

### Feature Domains

| Domain           | Architecture | Boundaries | Duplication | Error Handling | Async/Fetch | UI/React | Testing | Overall |
|------------------|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| editor           | -   | -   | -   | -   | -   | -   | -   | -   |
| codex            | -   | -   | -   | -   | -   | -   | -   | -   |
| contradiction    | -   | -   | -   | -   | -   | -   | -   | -   |
| foreshadowing    | -   | -   | -   | -   | -   | -   | -   | -   |
| proofread        | -   | -   | -   | -   | -   | -   | -   | -   |
| analysis         | -   | -   | -   | -   | -   | -   | -   | -   |
| dashboard        | -   | -   | -   | -   | -   | -   | -   | -   |
| import-export    | -   | -   | -   | -   | -   | -   | -   | -   |
| settings         | -   | -   | -   | -   | -   | -   | -   | -   |

### Core Packages

| Package          | Architecture | Boundaries | Duplication | Error Handling | Async/Fetch | Testing | Overall |
|------------------|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| core/types       | -   | -   | -   | -   | -   | -   | -   |
| core/db          | -   | -   | -   | -   | -   | -   | -   |
| core/auth        | -   | -   | -   | -   | -   | -   | -   |
| core/ai          | -   | -   | -   | -   | -   | -   | -   |
| core/ui          | -   | -   | -   | -   | -   | -   | -   |
| core/hooks       | -   | -   | -   | -   | -   | -   | -   |
| core/utils       | -   | -   | -   | -   | -   | -   | -   |
| core/config      | -   | -   | -   | -   | -   | -   | -   |

### API Routes

| Route Group      | Boundaries | Error Format | Auth | Rate Limit | Testing | Overall |
|------------------|:---:|:---:|:---:|:---:|:---:|:---:|
| api/works        | -   | -   | -   | -   | -   | -   |
| api/episodes     | -   | -   | -   | -   | -   | -   |
| api/codex        | -   | -   | -   | -   | -   | -   |
| api/analysis     | -   | -   | -   | -   | -   | -   |
| api/contradictions | -  | -   | -   | -   | -   | -   |
| api/notifications | -  | -   | -   | -   | -   | -   |
| api/import-export | -  | -   | -   | -   | -   | -   |

## Sweep History

| Date       | Blocking | High | Medium | Low | PRs Opened | Net Change |
|------------|----------|------|--------|-----|------------|------------|
| —          | -        | -    | -      | -   | -          | Initialized (scratch) |

## Trend Notes

(Record observations about improving/degrading areas and root causes here.)
- Project initialized from scratch. First sweep will happen after Phase 1 MVP completion.
