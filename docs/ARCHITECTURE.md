# Architecture

> Source of truth for module boundaries, layering rules, and dependency directions.
> All linting rules and structural tests are derived from this document.
> When other docs conflict with this file, **this file wins**.

## Current State

**Next.js 16 App Router project.** All code lives in a single Next.js project.
Domain layering rules are enforced by **directory structure** within `src/` (core
and feature modules), not by separate packages. Workspace-based monorepo
migration is a future goal, not a current requirement.

```
app/                            # Next.js App Router pages & layouts
├── (auth)/                     # Auth-required route group
│   ├── works/
│   ├── editor/
│   ├── codex/
│   ├── dashboard/
│   └── settings/
├── (marketing)/                # Public pages
│   ├── page.tsx                # Landing
│   ├── pricing/
│   └── docs/
├── api/                        # Route handlers
│   ├── works/
│   ├── episodes/
│   ├── codex/
│   ├── analysis/
│   ├── contradictions/
│   ├── foreshadowing/
│   ├── notifications/
│   └── import-export/
└── layout.tsx
src/
├── features/
│   ├── editor/
│   ├── codex/
│   ├── contradiction/
│   ├── foreshadowing/
│   ├── proofread/
│   ├── dashboard/
│   ├── import-export/
│   └── settings/
└── core/
    ├── types/
    ├── db/
    ├── auth/
    ├── ai/
    ├── ui/
    ├── hooks/
    ├── utils/
    └── config/
proxy.ts
```

## Layering Model

Every feature domain follows four layers. The key insight: **Server Actions and
API Routes form the boundary between client and server.** Client components never
directly access the database or AI pipelines.

### Layer Definitions

| Layer            | Contains                                             | Examples                                    |
|------------------|------------------------------------------------------|---------------------------------------------|
| **Types**        | Pure types, interfaces, enums, constants, Zod schemas | `Work`, `Episode`, `CodexEntry`, `AnalysisJob` |
| **Data**         | DB queries, Supabase client, repository functions     | `getEpisodesByWork()`, `upsertCodexEntry()` |
| **Services**     | Business logic, AI pipelines, orchestration           | `extractSettings()`, `detectContradictions()`, `proofreadEpisode()` |
| **UI**           | React components, hooks, Server/Client components     | `EditorPage`, `CodexPanel`, `ContradictionList` |

### Import Direction (who may import whom)

```
UI (components/hooks)  ──→  Services  ──→  Data  ──→  Types
                                                        ↑
                        Server Actions  ──→  Services
                        API Routes      ──→  Services
```

Read the arrows as "imports from." Written as rules:

| Layer              | May import                               | Must NOT import                |
|--------------------|------------------------------------------|--------------------------------|
| **Types**          | Zod, TypeScript stdlib only              | Everything else                |
| **Data**           | Types, Supabase client, core/db          | Services, UI                   |
| **Services**       | Data, Types, Core modules                | UI, API Routes                 |
| **UI (Server)**    | Services, Data, Types, Core              | —                              |
| **UI (Client)**    | Types, core/hooks, core/ui               | Data, Services (use Server Actions) |
| **API Routes**     | Services, Types, Core                    | UI components                  |
| **Server Actions** | Services, Types, Core                    | UI components                  |

**Key consequence:** Client Components never import from `data/` or `services/` directly.
They call Server Actions or fetch from API Routes. Server Components can import
from any server-side layer.

### How the Layers Connect

```typescript
// core/types/codex.ts — pure types
export interface CodexEntry {
  id: string;
  workId: string;
  category: CodexCategory;
  name: string;
  description: string;
  attributes: Record<string, unknown>;
  status: 'confirmed' | 'suggested' | 'archived';
}

// features/codex/data/codex-repository.ts — data access
export async function getCodexEntries(workId: string): Promise<CodexEntry[]> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from('codex_entries')
    .select('*')
    .eq('work_id', workId)
    .order('name');
  if (error) throw new DatabaseError(error.message);
  return data.map(mapToCodexEntry);
}

// features/codex/services/codex-service.ts — business logic
export async function approveCodexSuggestion(
  suggestionId: string,
  workId: string,
): Promise<CodexEntry> {
  const suggestion = await getCodexSuggestion(suggestionId);
  await checkPlanLimit(workId, 'codex_entries');
  const entry = await upsertCodexEntry(suggestion.data);
  await createCodexChangelog(entry.id, 'approved');
  await refreshCodexEmbedding(entry.id);
  return entry;
}

// features/codex/actions.ts — Server Action (boundary)
'use server';
export async function approveCodexSuggestionAction(
  suggestionId: string,
  workId: string,
) {
  const user = await requireAuth();
  await requireWorkOwnership(user.id, workId);
  return approveCodexSuggestion(suggestionId, workId);
}

// features/codex/ui/SuggestionCard.tsx — Client Component
'use client';
export function SuggestionCard({ suggestion, workId }: Props) {
  const [isPending, startTransition] = useTransition();
  const handleApprove = () => {
    startTransition(() => approveCodexSuggestionAction(suggestion.id, workId));
  };
  // ... render
}
```

### Core Packages

Cross-cutting concerns live in `core/` directories. These are the ONLY permitted
way to share infrastructure across feature domains:

| Package          | Purpose                                      |
|------------------|----------------------------------------------|
| `core/types`     | Shared types, Zod schemas, enums, constants  |
| `core/db`        | Supabase client factory, RLS helpers, migrations |
| `core/auth`      | Auth utilities, `requireAuth()`, session management |
| `core/ai`        | LLM client wrapper, prompt templates, token counting |
| `core/ui`        | Design system components, theme tokens       |
| `core/hooks`     | Shared React hooks                           |
| `core/utils`     | Pure utility functions (formatting, validation) |
| `core/config`    | Environment variables, feature flags, plan limits |

Core packages may depend on each other but must form a DAG (no cycles).

### Feature Package Structure

Each feature is self-contained within its directory:

```
features/<name>/
├── types.ts              # Feature-specific types (if not in core/types)
├── data/
│   └── <name>-repository.ts  # DB queries
├── services/
│   └── <name>-service.ts     # Business logic, AI pipelines
├── actions.ts            # Server Actions (client ↔ server boundary)
└── ui/
    ├── components/       # Feature-specific React components
    └── hooks/            # Feature-specific hooks
```

### Revis Feature Domains

| Domain | Description | Key Types |
|--------|-------------|-----------|
| `editor` | Tiptap editor, autosave, version snapshots, writing timer | `Episode`, `EpisodeVersion` |
| `codex` | Setting DB (characters, places, items, skills), search, CRUD | `CodexEntry`, `CodexChangelog`, `CodexCategory` |
| `contradiction` | Contradiction detection, severity, resolution | `Contradiction`, `ContradictionSeverity` |
| `foreshadowing` | Foreshadowing tracking, reminders, status transitions | `Foreshadowing`, `ForeshadowingStatus` |
| `proofread` | Korean proofreading, web novel style exceptions | `ProofreadResult`, `Correction` |
| `analysis` | AI job dispatcher, pipeline execution, result storage | `AnalysisJob`, `AnalysisType` |
| `dashboard` | Work health dashboard, writing stats | `WorkHealth`, `WritingStats` |
| `import-export` | File import (TXT, DOCX), export (TXT, JSON) | `ImportJob`, `ExportFormat` |
| `settings` | User preferences, notification toggles, plan management | `UserSettings` |

### Shared Types (core/types)

These types are used across multiple feature domains:

```typescript
// Entities
interface User { id: string; email: string; name: string; plan: Plan; }
interface Work { id: string; userId: string; title: string; genre: Genre; platform: Platform; status: WorkStatus; }
interface Episode { id: string; workId: string; episodeNumber: number; title: string; contentJson: ProseMirrorJSON; contentText: string; charCount: number; status: EpisodeStatus; version: number; }
interface CodexEntry { id: string; workId: string; category: CodexCategory; name: string; description: string; attributes: Record<string, unknown>; status: CodexEntryStatus; }
interface Contradiction { id: string; workId: string; type: ContradictionType; severity: Severity; description: string; status: ContradictionStatus; }
interface AnalysisJob { id: string; workId: string; type: AnalysisType; status: JobStatus; result: unknown; }

// Enums
type Plan = 'free' | 'pro' | 'master';
type WorkStatus = 'active' | 'completed' | 'hiatus' | 'archived';
type EpisodeStatus = 'draft' | 'reviewing' | 'proofread' | 'ready' | 'published';
type CodexCategory = 'character' | 'place' | 'item' | 'skill' | 'organization' | 'event' | 'faction' | 'race' | 'rule' | 'timeline' | 'quest' | 'title';
type Severity = 'high' | 'medium' | 'low';
type JobStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
type AnalysisType = 'extract_settings' | 'full_contradiction_scan' | 'proofread' | 'inline_check';
```

## Enforcement Status

| Rule                                    | Status        | Mechanism                          |
|-----------------------------------------|---------------|------------------------------------|
| Import direction (layer boundaries)     | 🛠 Planned    | ESLint import boundaries plugin    |
| No cross-feature imports                | 🛠 Planned    | ESLint import boundaries plugin    |
| Client Components never import data/*   | 🛠 Planned    | ESLint custom rule                 |
| Services never import UI                | 🛠 Planned    | ESLint custom rule                 |
| File size limit (1,200 lines)           | 🛠 Planned    | ESLint max-lines                   |
| Core packages form a DAG               | 🛠 Planned    | Structural test                    |
| 'use server' on all Server Actions      | 🛠 Planned    | ESLint custom rule                 |

> **Convention:** ✅ = enforced in CI today, 🛠 = planned (build the rule next).
>
> When a rule moves from 🛠 to ✅, update this table in the same PR.
> Agents must treat 🛠 rules as mandatory even before CI enforces them.

## Adding a New Feature Domain

1. Create a design doc in `docs/design-docs/` describing the domain.
2. Scaffold the feature directory using the structure above.
3. Define types in `types.ts` or `core/types/` if shared.
4. Implement data access in `data/` with Supabase queries.
5. Write services in `services/` that depend on data functions only.
6. Create Server Actions in `actions.ts` as the client-server boundary.
7. Build UI with React components calling Server Actions.
8. Wire routing in `app/` directory.
9. Add the feature to the quality tracker in `docs/QUALITY_SCORE.md`.

## Localization (i18n)

**Base locale:** Korean (ko). All product copy is written in Korean first.

**English support:** Phase 2 이후. i18n 라이브러리(next-intl 등) 도입 시점에 결정.

**Key rule:** 모든 사용자 노출 문자열은 별도 상수 파일 또는 i18n 키로 관리한다.
컴포넌트 내부에 한글 리터럴을 직접 작성하되, 추후 i18n 전환이 가능한 구조를 유지한다.
