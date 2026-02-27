# Plans — How to Read and Write Execution Plans

> Execution plans are first-class artifacts. They are versioned, checked into the
> repo, and serve as the primary mechanism for coordinating multi-step work
> between humans and agents.

## When to Use a Plan

| Situation                                    | Plan Type        |
|----------------------------------------------|------------------|
| Single-file change, clear scope              | No plan needed   |
| Multi-file change, < 1 day                   | Lightweight plan |
| Multi-day feature, architectural change      | Full exec plan   |
| Bug fix with non-obvious root cause          | Lightweight plan |
| Refactoring across multiple modules          | Full exec plan   |

## Linear Integration

Each exec plan corresponds to one or more Linear issues in the **Revis** project.

- Plan filename includes the Linear issue ID: `plan-rev-12-codex-crud.md`
- Plan status syncs with Linear issue status
- When a plan step is completed, update both the plan file and the Linear issue

## Lightweight Plan

For small-to-medium work. Embedded directly in the PR description or as a
comment in the task prompt. Minimum fields:

```markdown
## Goal
[One sentence: what does "done" look like?]

## Steps
1. [ ] Step one
2. [ ] Step two
3. [ ] Step three

## Acceptance Criteria
- [ ] Tests pass
- [ ] No lint violations
- [ ] [Specific behavioral check]
```

## Full Execution Plan

For complex work. Lives as a markdown file in one of:
- `docs/plans/features/`
- `docs/plans/tickets/`
- `docs/plans/maintenance/`

Plan-adjacent design notes live in `docs/plans/design-notes/` (these are not execution plans).

### Template

```markdown
# [Plan Title]

**Status:** Draft | In Progress | Blocked | Complete
**Author:** [human or "Agent"]
**Created:** <DATE>
**Last Updated:** <DATE>
**Linear:** REV-XX
**Related Spec:** `docs/product-specs/[filename].md` (if applicable)

## Goal

[What does "done" look like? One paragraph max. Concrete and verifiable.]

## Context

[Why is this work needed? Link to product spec or Linear issue.]

## Non-Goals

[What is explicitly out of scope?]

## Approach

[High-level technical strategy. Which layers are affected?]

## Steps

Each step should be independently completable and verifiable.

1. [ ] **Step title** — Brief description.
   - Affected files/packages: [...]
   - Acceptance: [what "done" looks like for this step]
   - Completed: <DATE>

2. [ ] **Step title** — Brief description.
   - Affected files/packages: [...]
   - Acceptance: [...]
   - Completed:

## Acceptance Criteria (Overall)

- [ ] All steps complete
- [ ] All tests pass (`pnpm test`)
- [ ] Lint clean (`pnpm lint`)
- [ ] TypeScript strict mode passes (`pnpm typecheck`)
- [ ] No new violations in GOLDEN_PRINCIPLES.md
- [ ] [Feature-specific criteria]

## Decision Log

| Date       | Decision                    | Rationale                      |
|------------|-----------------------------|--------------------------------|
| <DATE>     | [what was decided]          | [why]                          |

## Risks & Open Questions

- [ ] [Risk or question 1]

## Rollback Plan

[If this change causes issues, how do we revert safely?]
```

## Plan Lifecycle

```
Draft → In Progress → Complete → Moved to docs/plans/archived/
                   ↘ Blocked → (resolve blocker) → In Progress
```

1. **Draft:** Human writes the Goal, Context, and rough Steps. Or: human prompts
   agent to draft the plan given a goal and the relevant specs.
2. **In Progress:** Agent executes step by step. Updates checkboxes and dates.
   Logs decisions in the Decision Log. Opens PRs per step.
3. **Blocked:** Agent couldn't proceed. Logs the blocker. Human reviews and unblocks.
4. **Complete:** All acceptance criteria met. Plan is archived with final date.

## Rules

1. **Plans are never deleted.** Completed plans are archived, not removed.
2. **One plan per major initiative.** Don't combine unrelated work.
3. **Steps are atomic.** Each step can be its own PR.
4. **Log decisions as they happen.** The decision log is for future agents/humans.
5. **Update the plan before the code.** If the approach changes, update the plan first.

## Referencing Plans

In PR descriptions and commit messages, link to the plan:

```
Plan: docs/plans/features/rev-12-codex-crud/plan-rev-12-codex-crud.md (Step 3)
```
