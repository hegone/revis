# Revis — 백엔드 기획서

> 한국 웹소설 작가를 위한 설정 관리 & 집필 보조 SaaS
> 문서 버전: v1.0 | 작성일: 2026년 2월 27일

---

## 목차

1. [개요](#1-개요)
2. [백엔드 책임 범위](#2-백엔드-책임-범위)
3. [시스템 아키텍처](#3-시스템-아키텍처)
4. [데이터 계층 설계](#4-데이터-계층-설계)
5. [API 설계](#5-api-설계)
6. [회차 저장 & 버전 관리](#6-회차-저장--버전-관리)
7. [코덱스(설정 DB) 엔진](#7-코덱스설정-db-엔진)
8. [AI 분석 파이프라인](#8-ai-분석-파이프라인)
9. [모순 감지 시스템](#9-모순-감지-시스템)
10. [한국어 교정 시스템](#10-한국어-교정-시스템)
11. [복선 관리 & 알림](#11-복선-관리--알림)
12. [파일 가져오기 & 내보내기](#12-파일-가져오기--내보내기)
13. [권한·요금제·사용량 제한](#13-권한요금제사용량-제한)
14. [RAG & 벡터 검색](#14-rag--벡터-검색)
15. [관측 가능성 & 운영](#15-관측-가능성--운영)
16. [보안 & 개인정보 보호](#16-보안--개인정보-보호)
17. [MVP 산출물 체크리스트](#17-mvp-산출물-체크리스트)
18. [부록: 전체 스키마](#18-부록-전체-스키마)

---

## 1. 개요

### 1.1 문서의 목적

이 문서는 Revis 제품 기획서(v1.1)에서 정의한 기능을 실제로 구현하기 위해, 백엔드 관점에서 "어떤 구성요소가 필요하고 어떤 계약으로 연결되는지"를 정리한 구현 기획서이다. 제품 기획서에서 제시된 기술 스택(Next.js, Supabase, 벡터 검색, LLM 파이프라인)을 전제로 하며, 데이터 모델, 작업 흐름, API 계약, 비용 통제 전략을 보완한다.

### 1.2 핵심 설계 원칙

Revis 백엔드는 단순 CRUD가 아니다. **"글을 쓰는 행위"를 중심으로 신뢰도 있는 기록을 남기고, 비용을 통제하면서 AI 분석을 반복 가능하게 제공하는 것**이 핵심이다.

| 원칙 | 설명 |
|------|------|
| **회차 중심 데이터 모델** | 파일이 아닌 "화(Episode)"가 모든 데이터의 기본 단위 |
| **반자동 신뢰 루프** | AI가 제안하고, 작가가 확인하고, 시스템이 기록한다 |
| **비용 예측 가능성** | 모든 AI 호출은 잡으로 추적되고, 플랜별 상한이 있다 |
| **재현 가능한 분석** | 같은 입력에 같은 결과를 돌려줄 수 있어야 한다 |
| **점진적 복잡성** | MVP는 단순하게, 같은 패턴 위에서 기능을 확장한다 |

### 1.3 기술 스택 요약

| 레이어 | 기술 | 역할 |
|--------|------|------|
| 동기 API (BFF) | Next.js 14 API Routes / Server Actions | 사용자 요청 즉시 응답 |
| 비동기 작업 | Supabase DB-큐 + Edge Functions / Vercel Cron | AI 분석, 임베딩, 리포트 |
| 데이터베이스 | Supabase (PostgreSQL 15+) | RLS, JSONB, pgvector |
| 인증 | Supabase Auth | 구글/카카오 소셜 로그인 |
| 파일 저장 | Supabase Storage | 원고 백업, 가져오기/내보내기 |
| 벡터 검색 | Supabase pgvector | 코덱스 시맨틱 검색 |
| LLM | OpenAI API (GPT-5 Nano) | 설정 추출, 모순 감지 |
| 배포 | Vercel | 서버리스, CDN, CI/CD |

---

## 2. 백엔드 책임 범위

### 2.1 1차 책임 (MVP 필수)

- 사용자·작품·회차의 데이터 정합성 및 CRUD
- 자동 저장(Draft)과 버전 히스토리(Snapshot)의 안정적 관리
- 코덱스의 일관된 업데이트 — 반자동 승인 포함
- AI 분석 결과(설정 추출, 모순)의 재현 가능한 저장
- 플랜별 사용량 제한과 비용 폭주 방지

### 2.2 2차 책임 (Phase 2 확장)

- 복선 상태 추적 및 규칙 기반 알림
- 대사 스타일 일관성 분석
- 집필 통계 집계 (일/주/월)
- 캐릭터 관계도 데이터 서빙
- 연재 캘린더 및 마감 알림

### 2.3 3차 책임 (Phase 3 이후)

- 장르 특화 분석 (파워 스케일링, 장르 문법)
- 플랫폼별 포맷 변환 엔진
- 시리즈 연결 (전작 설정 DB 이어가기)
- API 공개 및 외부 서비스 연동

---

## 3. 시스템 아키텍처

### 3.1 전체 구조

```
┌───────────────────────────────────────────────────────────┐
│                       클라이언트                             │
│  Next.js 14 (App Router) + Tiptap Editor                  │
│  - ProseMirror JSON ↔ API 통신                             │
│  - 자동 저장 (30초 디바운스)                                  │
│  - 분석 잡 상태 폴링 / Realtime 구독                         │
└─────────────────────────┬─────────────────────────────────┘
                          │
              ┌───────────┼───────────┐
              │ REST API  │ Realtime  │
              │           │ (WS)     │
              ↓           ↓           ↓
┌─────────────────────────────────────────────────────────┐
│                    동기 API 레이어                         │
│  Next.js API Routes / Server Actions (Vercel 서버리스)    │
│                                                         │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────────┐ │
│  │ 작품/회차 │ │ 코덱스   │ │ 복선/모순 │ │ 사용량/인증 │ │
│  │ CRUD     │ │ CRUD    │ │ CRUD     │ │ 미들웨어   │ │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘ └─────┬──────┘ │
│       └────────────┴────────────┴──────────────┘        │
│                         │                               │
│  ┌──────────────────────┴──────────────────────────┐    │
│  │              분석 잡 디스패처                       │    │
│  │  POST /api/analysis → job 생성 → job_id 반환      │    │
│  └──────────────────────┬──────────────────────────┘    │
└─────────────────────────┼───────────────────────────────┘
                          │
                          ↓
┌─────────────────────────────────────────────────────────┐
│                   비동기 작업 레이어                        │
│                                                         │
│  ┌────────────────────────────────────┐                 │
│  │         analysis_jobs 테이블        │   ← DB-큐 패턴  │
│  │  status: pending → running →       │                 │
│  │          completed / failed        │                 │
│  └────────────────┬───────────────────┘                 │
│                   │                                     │
│  ┌────────────────┴───────────────────┐                 │
│  │            워커 (Worker)            │                 │
│  │  Vercel Cron / Edge Functions      │                 │
│  │  - pending 잡 가져오기 (SKIP LOCKED)│                 │
│  │  - 타입별 파이프라인 실행            │                 │
│  │  - 결과 저장 + 상태 갱신            │                 │
│  └────────────────┬───────────────────┘                 │
│                   │                                     │
│      ┌────────────┼────────────┐                        │
│      ↓            ↓            ↓                        │
│  ┌────────┐  ┌─────────┐  ┌─────────────────┐          │
│  │설정 추출│  │모순 감지 │  │교정 분석         │          │
│  │파이프라인│  │파이프라인│  │파이프라인(Post-MVP)│          │
│  └────────┘  └─────────┘  └─────────────────┘          │
└─────────────────────────────────────────────────────────┘
                          │
         ┌────────────────┼────────────────┐
         ↓                ↓                ↓
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│   Supabase   │  │   pgvector   │  │  OpenAI API  │
│  PostgreSQL  │  │  (임베딩)     │  │  GPT-5 Nano  │
│  + Auth      │  │              │  │              │
│  + Storage   │  │              │  │              │
└──────────────┘  └──────────────┘  └──────────────┘
```

### 3.2 동기 vs 비동기 분리 기준

| 구분 | 성격 | 처리 방식 | 예시 |
|------|------|----------|------|
| **동기** | 즉시 응답 필요, DB 읽기/쓰기 | API Route → DB → 응답 | 회차 저장, 코덱스 검색, 설정 승인 |
| **비동기** | 시간 소요, LLM 호출 포함 | 잡 생성 → 워커 처리 → 결과 저장 | 설정 추출, 전체 모순 스캔 |

비동기 작업은 초기에 별도 큐 인프라(Redis, SQS 등) 없이 Supabase PostgreSQL의 **DB-큐 패턴**으로 운영한다. `analysis_jobs` 테이블에 잡을 INSERT하고, 워커가 `SELECT ... FOR UPDATE SKIP LOCKED`로 가져가는 방식이다. 워커는 Vercel Cron(1분 간격) 또는 Supabase Edge Functions 스케줄러로 주기 실행하며, 한 번에 처리할 잡 수를 제한(기본 5개)하여 비용과 장애 리스크를 동시에 줄인다.

### 3.3 Realtime 활용

Supabase Realtime을 다음 용도로 활용한다.

| 채널 | 구독 대상 | 용도 |
|------|----------|------|
| `analysis_jobs:{job_id}` | 특정 잡의 status 변경 | 분석 완료 시 UI 즉시 갱신 |
| `notifications:{user_id}` | 새 알림 INSERT | 복선 리마인드, 모순 발견 알림 |

MVP에서는 Realtime 대신 **폴링(3초 간격)**으로도 충분하다. Realtime은 Phase 2에서 도입하거나, 사용자 경험이 폴링으로 부족할 때 전환한다.

---

## 4. 데이터 계층 설계

### 4.1 멀티테넌시 원칙

모든 테이블은 `work_id`를 축으로 묶어 멀티테넌시를 명확히 한다. 접근 제어는 이중으로 건다.

1. **애플리케이션 레벨**: API 미들웨어에서 현재 사용자 → 소유 작품 범위 검증
2. **데이터베이스 레벨**: PostgreSQL RLS(Row Level Security)로 재검증

소유 구조: `사용자 → 작품 → (회차 / 코덱스 / 복선 / 모순 / 분석잡)`

```sql
-- RLS 기본 정책 예시
ALTER TABLE works ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can only access own works"
  ON works FOR ALL
  USING (user_id = auth.uid());

-- 하위 테이블은 works를 경유
CREATE POLICY "Users can only access episodes of own works"
  ON episodes FOR ALL
  USING (
    work_id IN (SELECT id FROM works WHERE user_id = auth.uid())
  );
```

### 4.2 핵심 테이블 구조

제품 기획서의 데이터 모델을 기반으로, 실제 구현에 필요한 확장 필드와 운영 테이블을 추가한다.

#### 4.2.1 사용자 & 작품

```sql
-- 사용자
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  avatar_url TEXT,
  plan TEXT NOT NULL DEFAULT 'free',  -- free | pro | master
  plan_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 작품
CREATE TABLE works (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  genre TEXT,                    -- regression, hunter, academy, possession, ...
  platform TEXT,                 -- kakaopage, munpia, novelpia, series, ridi
  status TEXT NOT NULL DEFAULT 'active',  -- active | completed | hiatus | archived
  settings JSONB DEFAULT '{}',  -- 장르별 설정, 목표 글자수 등
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

#### 4.2.2 회차

```sql
CREATE TABLE episodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  episode_number INT NOT NULL,
  title TEXT,

  -- 콘텐츠 (이중 저장)
  content_json JSONB,           -- ProseMirror JSON (에디터 렌더링용)
  content_text TEXT,             -- Plain text (AI 분석 + 검색용)

  -- 메타데이터
  char_count INT DEFAULT 0,     -- 공백 미포함 글자 수
  char_count_with_spaces INT DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft',
    -- draft | reviewing | proofread | ready | published
  writing_time_seconds INT DEFAULT 0,  -- 누적 집필 시간

  -- 버전 관리
  version INT NOT NULL DEFAULT 1,
  last_snapshot_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE(work_id, episode_number)
);

-- 인덱스
CREATE INDEX idx_episodes_work_id ON episodes(work_id);
CREATE INDEX idx_episodes_work_status ON episodes(work_id, status);
```

#### 4.2.3 회차 버전 (스냅샷)

```sql
CREATE TABLE episode_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  episode_id UUID NOT NULL REFERENCES episodes(id) ON DELETE CASCADE,
  version_no INT NOT NULL,
  content_json JSONB NOT NULL,
  content_text TEXT NOT NULL,
  char_count INT DEFAULT 0,
  trigger TEXT,                  -- manual | status_change | analysis | auto
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE(episode_id, version_no)
);
```

#### 4.2.4 코덱스 (설정 DB)

```sql
-- 설정 항목
CREATE TABLE codex_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
    -- character | place | item | skill | organization | rule | timeline
  name TEXT NOT NULL,
  description TEXT,
  attributes JSONB DEFAULT '{}',
    -- 카테고리별 구조화된 속성 (외모, 능력, 등급 등)
  speech_samples TEXT[],         -- 캐릭터 말투 샘플
  status TEXT NOT NULL DEFAULT 'confirmed',
    -- confirmed | draft (미리 등록, 본문 미등장)
  first_episode INT,             -- 최초 등장 회차 번호
  last_episode INT,              -- 최근 등장 회차 번호
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_codex_work_category ON codex_entries(work_id, category);
CREATE INDEX idx_codex_work_name ON codex_entries(work_id, name);

-- 캐릭터 관계
CREATE TABLE character_relations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  character_a_id UUID NOT NULL REFERENCES codex_entries(id) ON DELETE CASCADE,
  character_b_id UUID NOT NULL REFERENCES codex_entries(id) ON DELETE CASCADE,
  relation_type TEXT NOT NULL,   -- ally, enemy, family, mentor, lover, rival, ...
  description TEXT,              -- "사제 → 동료 → 연인" 등 변화 서술
  start_episode INT,
  end_episode INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 설정 변경 이력
CREATE TABLE codex_changelog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codex_entry_id UUID NOT NULL REFERENCES codex_entries(id) ON DELETE CASCADE,
  episode_id UUID REFERENCES episodes(id) ON DELETE SET NULL,
  change_type TEXT NOT NULL,     -- created | updated | archived
  field_name TEXT,               -- 변경된 필드명
  old_value JSONB,
  new_value JSONB,
  confirmed_by_author BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 설정 임베딩 (벡터 검색용)
CREATE TABLE codex_embeddings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codex_entry_id UUID NOT NULL REFERENCES codex_entries(id) ON DELETE CASCADE,
  work_id UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  text_chunk TEXT NOT NULL,
  embedding vector(1536),        -- pgvector
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_codex_embeddings_work
  ON codex_embeddings USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);
```

#### 4.2.5 코덱스 제안 (반자동 승인용)

```sql
CREATE TABLE codex_suggestions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  job_id UUID REFERENCES analysis_jobs(id) ON DELETE SET NULL,
  episode_id UUID REFERENCES episodes(id) ON DELETE SET NULL,

  suggestion_type TEXT NOT NULL,  -- new_entry | update_entry | new_relation
  category TEXT,                  -- character, place, item, ...
  target_entry_id UUID REFERENCES codex_entries(id) ON DELETE SET NULL,
    -- update인 경우 기존 엔트리 참조

  suggested_data JSONB NOT NULL,
    -- { name, description, attributes, ... }
  reasoning TEXT,                 -- AI가 왜 이렇게 판단했는지

  status TEXT NOT NULL DEFAULT 'pending',
    -- pending | approved | rejected | modified
  resolved_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

#### 4.2.6 모순

```sql
CREATE TABLE contradictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  job_id UUID REFERENCES analysis_jobs(id) ON DELETE SET NULL,

  type TEXT NOT NULL,
    -- fact_conflict | life_death | timeline | power_scaling
    -- | relation | appearance | speech_style
  severity TEXT NOT NULL,        -- high | medium | low
  description TEXT NOT NULL,

  -- 충돌 위치
  episode_a_id UUID REFERENCES episodes(id),
  episode_a_number INT,
  episode_b_id UUID REFERENCES episodes(id),
  episode_b_number INT,
  location_in_text JSONB,        -- ProseMirror node path + offset

  -- 관련 설정
  related_codex_ids UUID[],
  evidence JSONB,                -- 근거 텍스트 발췌

  -- 상태
  status TEXT NOT NULL DEFAULT 'candidate',
    -- candidate | confirmed | resolved | dismissed
  resolved_at TIMESTAMPTZ,
  resolution_note TEXT,          -- "의도적 변경" 등

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_contradictions_work_status
  ON contradictions(work_id, status);
```

#### 4.2.7 복선

```sql
CREATE TABLE foreshadowing (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,

  content TEXT NOT NULL,         -- 원문 인용
  summary TEXT,                  -- 요약
  setup_episode_id UUID REFERENCES episodes(id),
  setup_episode_number INT NOT NULL,

  expected_payoff_episode INT,   -- 예상 회수 회차 (선택)
  actual_payoff_episode INT,     -- 실제 회수 회차

  status TEXT NOT NULL DEFAULT 'planted',
    -- planted | hinted | partial_payoff | resolved | abandoned
  related_character_ids UUID[],
  related_codex_ids UUID[],
  tags TEXT[],                   -- 사건, 인물 등 자유 태그
  memo TEXT,                     -- 작가 노트

  -- 알림 추적
  last_mentioned_episode INT,    -- 가장 최근 언급된 회차
  episodes_since_mention INT DEFAULT 0,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

#### 4.2.8 분석 잡

```sql
CREATE TABLE analysis_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  episode_id UUID REFERENCES episodes(id) ON DELETE SET NULL,

  type TEXT NOT NULL,
    -- extract_settings | full_contradiction_scan | proofread
    -- | inline_check | batch_import_parse | foreshadow_check
  status TEXT NOT NULL DEFAULT 'pending',
    -- pending | running | completed | failed | cancelled

  -- 입력/출력
  input_params JSONB,            -- 파이프라인별 입력 파라미터
  input_hash TEXT,               -- 동일 입력 캐싱용
  result JSONB,                  -- 파이프라인 결과

  -- 모델 정보
  model TEXT,                    -- gpt-5-nano 등
  token_usage JSONB,             -- { prompt_tokens, completion_tokens, cached_tokens }

  -- 에러
  error JSONB,                   -- { code, message, stack }
  retry_count INT DEFAULT 0,
  max_retries INT DEFAULT 2,

  -- 타이밍
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,

  -- 비용
  estimated_cost_krw NUMERIC(10,2)
);

CREATE INDEX idx_jobs_status ON analysis_jobs(status)
  WHERE status = 'pending';
CREATE INDEX idx_jobs_work ON analysis_jobs(work_id, type);
```

#### 4.2.9 알림

```sql
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  work_id UUID REFERENCES works(id) ON DELETE CASCADE,

  type TEXT NOT NULL,
    -- contradiction_found | foreshadow_reminder | foreshadow_payoff_due
    -- | ghost_character | deadline_approaching | analysis_complete
  title TEXT NOT NULL,
  body TEXT,
  payload JSONB NOT NULL DEFAULT '{}',
    -- 타입별 추가 데이터 (episode_id, contradiction_id 등)

  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_user_unread
  ON notifications(user_id, created_at DESC)
  WHERE read_at IS NULL;
```

#### 4.2.10 사용량 카운터

```sql
CREATE TABLE usage_counters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ym TEXT NOT NULL,               -- '2026-02' (월 단위)
  key TEXT NOT NULL,
    -- analysis_runs | works_count | codex_entries | export_count
  value INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE (user_id, ym, key)
);
```

### 4.3 JSONB 스키마 규약

JSONB 컬럼을 사용하는 경우, 서버 코드에서 Zod 등으로 스키마를 검증한다. 주요 구조:

**codex_entries.attributes — 캐릭터 예시:**
```json
{
  "appearance": "검은 머리, 검은 눈, 175cm",
  "age": { "initial": "17세", "current": "19세", "reference_episodes": [1, 200] },
  "personality": "냉소적, 속정 깊음",
  "speech_style": "반말, 짧은 문장",
  "power": {
    "grades": [
      { "grade": "F급", "episode": 1 },
      { "grade": "C급", "episode": 50 },
      { "grade": "A급", "episode": 150 }
    ],
    "skills": [
      { "name": "그림자 보행", "acquired_episode": 3 },
      { "name": "암살자의 눈", "acquired_episode": 77 }
    ]
  }
}
```

**contradictions.location_in_text:**
```json
{
  "episode_id": "uuid",
  "paragraph_index": 14,
  "node_path": [0, 14, 0],
  "start_offset": 8,
  "end_offset": 11,
  "highlighted_text": "오른손"
}
```

**analysis_jobs.token_usage:**
```json
{
  "prompt_tokens": 2340,
  "completion_tokens": 890,
  "cached_tokens": 1800,
  "total_cost_usd": 0.0012
}
```

---

## 5. API 설계

### 5.1 설계 원칙

- **리소스 중심 API + 분석 잡 API** 두 축으로 구성
- 응답은 일관된 형태: `{ data, error, meta }`
- 에러는 코드(`error_code`)와 사용자 메시지(`message`)를 분리
- 모든 요청에 `x-request-id` 헤더 부착 (로깅용)
- LLM 결과는 반드시 서버 측 Zod 스키마 검증 통과 후 저장

### 5.2 인증 미들웨어

```
모든 API → Supabase Auth 토큰 검증 → user_id 추출
         → 요청 리소스의 소유권 확인 (work.user_id === auth.uid)
         → 플랜별 사용량 확인
         → 비즈니스 로직 실행
```

### 5.3 리소스 API 목록

#### 작품 (Works)

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | `/api/works` | 내 작품 목록 조회 |
| POST | `/api/works` | 작품 생성 |
| GET | `/api/works/:id` | 작품 상세 조회 |
| PATCH | `/api/works/:id` | 작품 정보 수정 |
| DELETE | `/api/works/:id` | 작품 삭제 (soft delete) |

#### 회차 (Episodes)

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | `/api/works/:workId/episodes` | 회차 목록 (페이지네이션) |
| POST | `/api/works/:workId/episodes` | 새 회차 생성 |
| GET | `/api/works/:workId/episodes/:id` | 회차 상세 (본문 포함) |
| PATCH | `/api/works/:workId/episodes/:id` | 회차 수정 (자동 저장 포함) |
| DELETE | `/api/works/:workId/episodes/:id` | 회차 삭제 |
| POST | `/api/works/:workId/episodes/:id/snapshot` | 수동 스냅샷 생성 |
| GET | `/api/works/:workId/episodes/:id/versions` | 버전 이력 조회 |
| POST | `/api/works/:workId/episodes/:id/rollback` | 특정 버전 복원 |
| PATCH | `/api/works/:workId/episodes/:id/status` | 상태 변경 (draft → reviewing → ...) |

#### 코덱스 (Codex)

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | `/api/works/:workId/codex` | 설정 목록 (카테고리 필터, 검색) |
| POST | `/api/works/:workId/codex` | 설정 수동 등록 |
| GET | `/api/works/:workId/codex/:id` | 설정 상세 (변경 이력 포함) |
| PATCH | `/api/works/:workId/codex/:id` | 설정 수정 |
| DELETE | `/api/works/:workId/codex/:id` | 설정 삭제 |
| GET | `/api/works/:workId/codex/search` | 시맨틱 검색 (벡터 + 키워드) |
| GET | `/api/works/:workId/codex/:id/changelog` | 변경 이력 상세 |
| GET | `/api/works/:workId/codex/relations` | 관계 목록 |
| POST | `/api/works/:workId/codex/relations` | 관계 등록 |

#### 코덱스 제안 (Suggestions)

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | `/api/works/:workId/suggestions` | 미처리 제안 목록 |
| POST | `/api/works/:workId/suggestions/:id/approve` | 제안 승인 → codex 반영 |
| POST | `/api/works/:workId/suggestions/:id/reject` | 제안 거절 |
| PATCH | `/api/works/:workId/suggestions/:id` | 제안 수정 후 승인 |

#### 모순 (Contradictions)

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | `/api/works/:workId/contradictions` | 모순 목록 (상태/심각도 필터) |
| GET | `/api/works/:workId/contradictions/:id` | 모순 상세 |
| PATCH | `/api/works/:workId/contradictions/:id` | 상태 변경 (confirmed / resolved / dismissed) |

#### 복선 (Foreshadowing)

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | `/api/works/:workId/foreshadowing` | 복선 목록 (상태 필터) |
| POST | `/api/works/:workId/foreshadowing` | 복선 등록 |
| PATCH | `/api/works/:workId/foreshadowing/:id` | 복선 수정/상태 변경 |
| DELETE | `/api/works/:workId/foreshadowing/:id` | 복선 삭제 |

#### 알림 (Notifications)

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | `/api/notifications` | 내 알림 목록 (미읽음 우선) |
| PATCH | `/api/notifications/:id/read` | 읽음 처리 |
| POST | `/api/notifications/read-all` | 모두 읽음 |

#### 대시보드 & 통계

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | `/api/works/:workId/dashboard` | 작품 건강도 종합 |
| GET | `/api/works/:workId/stats` | 집필 통계 (기간 파라미터) |

### 5.4 분석 잡 API

| 메서드 | 경로 | 설명 |
|--------|------|------|
| POST | `/api/works/:workId/analysis` | 분석 잡 생성 |
| GET | `/api/works/:workId/analysis/:jobId` | 잡 상태/결과 조회 |
| POST | `/api/works/:workId/analysis/:jobId/cancel` | 잡 취소 |
| GET | `/api/works/:workId/analysis` | 잡 이력 목록 |

**잡 생성 요청 예시:**

```json
POST /api/works/:workId/analysis
{
  "type": "extract_settings",
  "episode_id": "uuid",
  "params": {
    "categories": ["character", "place", "item", "skill"]
  }
}
```

**잡 생성 응답:**

```json
{
  "data": {
    "job_id": "uuid",
    "status": "pending",
    "estimated_wait_seconds": 15
  }
}
```

**잡 완료 후 조회 응답 예시 (설정 추출):**

```json
{
  "data": {
    "job_id": "uuid",
    "status": "completed",
    "type": "extract_settings",
    "result": {
      "suggestions": [
        {
          "suggestion_id": "uuid",
          "type": "new_entry",
          "category": "character",
          "data": { "name": "최예린", "description": "...", "attributes": {...} },
          "reasoning": "87화에서 처음 등장. 도현의 새 동료로 소개됨."
        },
        {
          "suggestion_id": "uuid",
          "type": "update_entry",
          "target_entry_id": "uuid",
          "category": "character",
          "data": { "attributes": { "power.grades": [...] } },
          "reasoning": "김도현의 등급이 A급에서 S급으로 변경됨."
        }
      ]
    },
    "token_usage": { "prompt_tokens": 2340, "completion_tokens": 890 },
    "finished_at": "2026-02-27T14:30:00Z"
  }
}
```

### 5.5 에러 응답 형식

```json
{
  "error": {
    "code": "PLAN_LIMIT_EXCEEDED",
    "message": "무료 플랜의 설정 등록 한도(50개)에 도달했습니다.",
    "details": {
      "current": 50,
      "limit": 50,
      "plan": "free",
      "upgrade_url": "/pricing"
    }
  }
}
```

**주요 에러 코드:**

| 코드 | HTTP | 설명 |
|------|------|------|
| `UNAUTHORIZED` | 401 | 인증 실패 |
| `FORBIDDEN` | 403 | 소유권 없음 |
| `NOT_FOUND` | 404 | 리소스 없음 |
| `PLAN_LIMIT_EXCEEDED` | 403 | 플랜 한도 초과 |
| `RATE_LIMITED` | 429 | 요청 속도 제한 |
| `ANALYSIS_FAILED` | 500 | AI 분석 파이프라인 실패 |
| `INPUT_TOO_LONG` | 400 | 입력 텍스트 길이 초과 |
| `CONCURRENT_JOB_LIMIT` | 429 | 동시 실행 잡 수 초과 |

---

## 6. 회차 저장 & 버전 관리

### 6.1 저장 모델

에디터(Tiptap/ProseMirror)의 콘텐츠를 **이중 저장**한다.

| 필드 | 형식 | 용도 |
|------|------|------|
| `content_json` | ProseMirror JSON (JSONB) | 에디터 렌더링, 구조 보존, 하이라이트 좌표 |
| `content_text` | Plain text | AI 분석 입력, 전문 검색, 글자 수 계산 |

### 6.2 자동 저장 흐름

```
[에디터 입력]
    ↓
클라이언트: 30초 디바운스 (마지막 입력 후 30초)
    ↓
PATCH /api/works/:workId/episodes/:id
{
  "content_json": { ... },
  "content_text": "...",
  "char_count": 5847,
  "writing_time_delta": 180  // 이번 세션 추가 집필 시간(초)
}
    ↓
서버:
  1. episodes.content_json, content_text, char_count 업데이트
  2. episodes.updated_at 갱신
  3. episodes.writing_time_seconds += writing_time_delta
  4. 응답: { data: { saved_at, version } }
```

자동 저장은 **Draft 업데이트만** 수행한다. 버전(스냅샷)을 남기지 않는다.

### 6.3 버전 스냅샷 정책

스냅샷은 다음 트리거에서만 생성한다.

| 트리거 | trigger 값 | 설명 |
|--------|-----------|------|
| 수동 저장 | `manual` | 작가가 의도적으로 "버전 저장" 실행 |
| 상태 변경 | `status_change` | draft → reviewing 등 상태 전이 시 |
| 분석 실행 | `analysis` | "분석" 버튼 클릭 → 현재 상태 기록 |
| 롤백 직전 | `pre_rollback` | 롤백 실행 전 현재 상태 안전 보관 |

**보관 정책**: 회차당 최대 50개. 50개 초과 시 `trigger=auto`인 가장 오래된 것부터 삭제.

### 6.4 롤백 흐름

```
POST /api/works/:workId/episodes/:id/rollback
{ "target_version_no": 12 }

서버:
  1. 현재 상태를 스냅샷으로 저장 (trigger: pre_rollback)
  2. target_version의 content_json, content_text를 episodes에 복원
  3. episodes.version += 1
  4. 응답: { data: { restored_version: 12, new_version: 25 } }
```

---

## 7. 코덱스(설정 DB) 엔진

### 7.1 수동 등록 흐름

```
POST /api/works/:workId/codex
{
  "category": "character",
  "name": "김도현",
  "description": "주인공. 냉소적 성격의 검사.",
  "attributes": {
    "appearance": "검은 머리, 검은 눈, 175cm",
    "age": { "initial": "17세" },
    "personality": "냉소적, 속정 깊음",
    "speech_style": "반말, 짧은 문장"
  },
  "speech_samples": ["\"그런 거 신경 쓸 시간에 검이나 잡아.\""],
  "status": "confirmed"
}

서버:
  1. 플랜별 codex_entries 수 제한 확인 (Free: 50개)
  2. codex_entries INSERT
  3. codex_changelog INSERT (change_type: created)
  4. 임베딩 생성 → codex_embeddings INSERT (비동기 가능)
  5. 사용량 카운터 증가
```

### 7.2 자동 추출 → 제안 → 승인 흐름

이것이 코덱스 엔진의 핵심이다. **AI가 제안하고, 작가가 확인하고, 시스템이 기록한다.**

```
[작가: "분석" 버튼 클릭]
    ↓
POST /api/works/:workId/analysis
{ "type": "extract_settings", "episode_id": "uuid" }
    ↓
[서버: analysis_jobs 생성 → job_id 반환]
    ↓
[워커: 잡 처리]
  1. episode의 content_text 로드
  2. 텍스트 청킹 (문단 단위)
  3. Named Entity 추출 (캐릭터명, 장소명, 아이템명, 스킬명)
  4. 추출된 엔티티별 속성 분석 (LLM)
  5. 기존 codex_entries와 비교
     - 신규 엔티티 → suggestion_type: new_entry
     - 기존 엔티티 변경 → suggestion_type: update_entry
     - 새 관계 발견 → suggestion_type: new_relation
  6. codex_suggestions에 저장
  7. analysis_jobs.status → completed
    ↓
[클라이언트: 결과 확인 UI 렌더링]
    ↓
[작가: 각 제안에 대해 승인/거절/수정]
    ↓
POST /api/works/:workId/suggestions/:id/approve
    ↓
[서버]
  1. suggestion.status → approved
  2. codex_entries UPSERT (신규 또는 기존 업데이트)
  3. codex_changelog INSERT (confirmed_by_author: true)
  4. 임베딩 갱신 (비동기)
  5. 관련 codex_suggestions 상태 갱신
```

### 7.3 카테고리별 attributes 스키마

| 카테고리 | 필수 속성 | 선택 속성 |
|---------|----------|----------|
| **character** | name, description | appearance, age, personality, speech_style, power, grades, skills |
| **place** | name, description | location, features, atmosphere |
| **item** | name, description | abilities, grade, restrictions |
| **skill** | name, effect | users, conditions, cooldown, limitations |
| **organization** | name, purpose | scale, hierarchy, members |
| **rule** | name, description | scope, exceptions |
| **timeline** | name, description | events (array), parallel_timelines |

---

## 8. AI 분석 파이프라인

### 8.1 파이프라인 공통 구조

모든 AI 분석은 동일한 **잡 패턴**으로 운영된다.

```
[잡 생성] → [큐 대기] → [워커 픽업] → [파이프라인 실행] → [결과 저장]
```

워커의 처리 흐름:

```
1. SELECT ... FROM analysis_jobs
   WHERE status = 'pending'
   ORDER BY created_at ASC
   LIMIT 5
   FOR UPDATE SKIP LOCKED

2. status → 'running', started_at → now()

3. 타입별 파이프라인 실행:
   - extract_settings → 설정 추출 파이프라인
   - full_contradiction_scan → 모순 감지 파이프라인
   - proofread → 교정 파이프라인 (Post-MVP)
   - inline_check → 실시간 간이 체크
   - foreshadow_check → 복선 알림 체크
   - batch_import_parse → 가져오기 파싱

4. 성공 시:
   - result → 파이프라인 결과 JSON
   - token_usage → 토큰 사용량
   - status → 'completed'
   - finished_at → now()

5. 실패 시:
   - error → { code, message, stack }
   - retry_count += 1
   - retry_count < max_retries → status → 'pending' (재시도)
   - retry_count >= max_retries → status → 'failed'
```

### 8.2 설정 추출 파이프라인 상세

```
입력: episode.content_text (회차 원문)

단계 1 — 텍스트 청킹
  - 문단 단위로 분리
  - 각 청크에 문단 인덱스 부여

단계 2 — Named Entity 추출
  - LLM에 시스템 프롬프트 + 원문 전달
  - 출력: [{ name, category, context_sentence }]
  - JSON 스키마 강제 (response_format)

단계 3 — 엔티티별 속성 분석
  - 추출된 각 엔티티에 대해:
    - "이 캐릭터의 새로운 정보가 있는가?" 질의
    - 카테고리별 attributes 스키마에 맞춰 구조화
  - 배치 처리 (여러 엔티티를 하나의 호출로 묶기)

단계 4 — 기존 코덱스 대조
  - codex_entries에서 name 매칭 (정확 매칭 + 유사 검색)
  - 기존 엔트리 있음 → diff 계산 → update 제안
  - 기존 엔트리 없음 → new_entry 제안

단계 5 — 결과 정리
  - codex_suggestions에 저장
  - analysis_jobs.result에 요약 저장

프롬프트 캐싱 전략:
  - 시스템 프롬프트 (장르별 추출 규칙) → 캐싱 대상 (90% 할인)
  - 기존 코덱스 요약 (자주 사용되는 설정) → 캐싱 대상
  - 회차 원문 → 매번 변경, 캐싱 불가
```

### 8.3 비용 통제

| 통제 항목 | 방법 | MVP 기본값 |
|----------|------|-----------|
| 동시 실행 잡 수 | 사용자당 제한 | 2개 |
| 회차당 분석 횟수 | 일 단위 제한 | 10회/일 |
| 입력 텍스트 길이 | 바이트 제한 | 50,000자 (약 15만 바이트) |
| 월별 총 분석 횟수 | 플랜별 제한 | Free: 3회, Pro: 무제한, Master: 무제한 |
| 비용 상한선 | 사용자당 월 상한 | 내부적으로 ₩5,000/월/사용자 |

---

## 9. 모순 감지 시스템

### 9.1 두 가지 감지 모드

#### 실시간 간이 체크 (inline_check)

집필 중 문단 완성 시점에 트리거된다. **LLM 호출을 최소화**하는 것이 핵심이다.

```
[클라이언트: 문단 완성 감지 (마침표 후 줄바꿈, 또는 일정 타이핑 간격)]
    ↓
POST /api/works/:workId/analysis
{
  "type": "inline_check",
  "episode_id": "uuid",
  "params": {
    "paragraph_text": "도현이 오른손으로 검을 휘둘렀다.",
    "paragraph_index": 14
  }
}
    ↓
[서버 — 동기 처리 (빠른 응답 필요)]
  1단계: 키워드 추출 (정규식 + 사전 매칭)
    → "도현", "오른손", "검" 추출

  2단계: 관련 설정 검색 (codex_entries WHERE name LIKE)
    → 김도현: { "왼손잡이 (3화 확정)" }

  3단계: 룰 기반 충돌 판정
    → "오른손" vs "왼손잡이" → 후보 발견

  4단계 (선택): 애매한 경우에만 LLM 대조
    → 시스템 프롬프트: "다음 두 정보가 모순되는지 판단하라"
    ↓
응답: { contradictions: [{ severity: "high", type: "fact_conflict", ... }] }
```

**핵심**: 1~3단계는 DB 쿼리만으로 처리하고, LLM은 정말 애매한 케이스에만 사용한다. 대부분의 팩트 충돌(왼손/오른손, 생사, 외모)은 키워드 매칭 + 단순 룰로 잡을 수 있다.

#### 전체 스캔 (full_contradiction_scan)

회차 완성 후 "분석" 버튼으로 트리거된다. 비동기 잡으로 처리한다.

```
[워커 처리]
  1단계: 회차 전체 텍스트에서 팩트 추출 (LLM)
    → [{ subject, predicate, object, paragraph_index }]
    → 예: { "김도현", "사용하다", "오른손 검술", 14 }

  2단계: 각 팩트에 대해 관련 설정 검색
    → 벡터 유사도 + 키워드 + 관계형 쿼리

  3단계: LLM 대조 분석 (배치)
    → 여러 (팩트, 설정) 쌍을 한 번에 비교
    → JSON 스키마 강제 출력

  4단계: 모순 후보 → contradictions 테이블 저장
    → status: candidate
    → 심각도 자동 분류

  5단계: 리포트 생성
    → analysis_jobs.result에 요약
    → notifications 생성 (모순 발견 시)
```

### 9.2 모순 상태 전이

```
candidate (AI 발견)
    ├─→ confirmed (작가: "맞다, 모순이다")
    │       └─→ resolved (수정 완료, resolution_note 기록)
    └─→ dismissed (작가: "의도적 변경임")
            └─→ 관련 codex_entries 업데이트 유도
```

---

## 10. 한국어 교정 시스템

> Post-MVP candidate. 2026-03-07 결정 기준으로 Phase 1 launch scope에서는 제외한다.

### 10.1 교정 레이어 구조

```
[원문 텍스트]
    ↓
레이어 1 — 웹소설 문체 인식 (전처리)
  - 의도적 표현 태깅: 감탄사 반복, 문장 파편, 효과음 → SKIP 마크
  - 대사 영역 식별: 따옴표 내부 → 대사 모드 전환
    ↓
레이어 2 — 룰 기반 교정
  - 맞춤법 사전 매칭: "됬다" → "됐다"
  - 띄어쓰기 패턴: "할수있다" → "할 수 있다"
  - 중복 표현: "역전앞" → "역 앞"
    ↓
레이어 3 — LLM 문맥 교정
  - 동음이의어: "로서/로써", "되다/돼다"
  - 문맥 의존적 판단이 필요한 케이스만
    ↓
레이어 4 — 대사 스타일 체크 (Phase 2)
  - 캐릭터 말투 프로필 대조
  - 존댓말/반말 전환 감지
    ↓
[교정 결과: { corrections: [...], skipped: [...] }]
```

### 10.2 교정 결과 데이터 구조

```json
{
  "corrections": [
    {
      "id": "corr_001",
      "type": "spelling",          // spelling | spacing | homophone | redundant | style
      "severity": "error",         // error | suggestion | style
      "location": {
        "paragraph_index": 3,
        "start_offset": 12,
        "end_offset": 14,
        "node_path": [0, 3, 0]
      },
      "original": "됬다",
      "suggestion": "됐다",
      "rule": "spelling_dict_001",
      "can_auto_fix": true
    }
  ],
  "skipped": [
    {
      "text": "으아아아아아",
      "reason": "intentional_exclamation",
      "paragraph_index": 7
    }
  ],
  "stats": {
    "total_errors": 5,
    "total_suggestions": 3,
    "total_skipped": 2
  }
}
```

### 10.3 웹소설 문체 예외 사전

서버에 JSON 형태의 예외 사전을 관리한다. 작가별 커스텀 사전도 지원한다.

```json
{
  "global_exceptions": {
    "exclamation_repeats": { "pattern": "[가-힣ㅏ-ㅣ]{1,2}(\\1{2,})", "action": "skip" },
    "ellipsis_fragments": { "pattern": "^\\.\\.\\..+\\.$", "action": "skip" },
    "sound_effects": { "patterns": ["쿠[과광쾅]{2,}", "스[으]{2,}윽"], "action": "skip" },
    "intentional_short": { "max_length": 10, "consecutive": 3, "action": "skip" }
  },
  "user_dictionary": {
    "work_id": {
      "allowed": ["닥쳐", "어쩌라고", "뭐냐고"],
      "ignored_rules": ["spacing_rule_042"]
    }
  }
}
```

---

## 11. 복선 관리 & 알림

### 11.1 복선 등록

**드래그 등록 (클라이언트 → 서버):**

```json
POST /api/works/:workId/foreshadowing
{
  "content": "도현의 그림자가 순간 두 개로 갈라졌다.",
  "summary": "도현의 그림자 분리 현상 — 잠재된 능력의 복선",
  "setup_episode_number": 45,
  "setup_episode_id": "uuid",
  "related_character_ids": ["uuid_dohyun"],
  "tags": ["그림자 능력", "각성"],
  "expected_payoff_episode": 120,
  "memo": "100화 근처에서 힌트를 한 번 더 주고, 120화에서 회수"
}
```

### 11.2 복선 상태 전이

```
planted (설치됨)
  → hinted (힌트 제공 — 작가가 수동 변경하거나, 관련 태그 언급 감지 시)
  → partial_payoff (부분 회수)
  → resolved (완전 회수)
  → abandoned (의도적 폐기)
```

### 11.3 복선 알림 규칙 (스케줄 작업)

주기: 매일 1회 (Vercel Cron 또는 Supabase Edge Function 스케줄러)

```
[복선 알림 워커]

규칙 1: 장기 미언급
  SELECT * FROM foreshadowing
  WHERE status IN ('planted', 'hinted')
    AND episodes_since_mention >= 30
  → notification: "복선 '{summary}'가 {episodes_since_mention}화째 언급되지 않았습니다"

규칙 2: 예상 회수 시점 도래
  현재 최신 회차 번호 가져오기
  SELECT * FROM foreshadowing
  WHERE expected_payoff_episode IS NOT NULL
    AND expected_payoff_episode <= 현재_최신_회차 + 5
    AND status NOT IN ('resolved', 'abandoned')
  → notification: "복선 '{summary}'의 예상 회수 시점({expected_payoff_episode}화)이 다가옵니다"

규칙 3: 관련 캐릭터 재등장
  최신 회차 분석 결과에서 등장 캐릭터 추출
  SELECT * FROM foreshadowing
  WHERE related_character_ids && 등장_캐릭터_ids
    AND status IN ('planted', 'hinted')
  → notification: "복선 '{summary}'와 관련된 {character_name}이 이번 화에 등장합니다"
```

### 11.4 episodes_since_mention 갱신

설정 추출 분석이 완료될 때마다:

```
1. 분석 결과에서 추출된 엔티티 이름/태그 목록 확보
2. foreshadowing.tags 또는 related_character_ids와 매칭
3. 매칭된 복선:
   - last_mentioned_episode → 현재 회차
   - episodes_since_mention → 0
4. 매칭되지 않은 복선:
   - episodes_since_mention += 1
```

MVP에서는 복선에 관련 캐릭터/사건 태그를 강제(또는 강하게 유도)하고, 이후 회차 분석 결과에서 해당 태그가 언급되었는지 정도로만 판정한다. 완벽한 자동 판정보다 **실용적 알림**이 우선이다.

---

## 12. 파일 가져오기 & 내보내기

### 12.1 지원 포맷

#### 가져오기 (Import)

| 포맷 | 우선순위 | 파싱 방법 | 비고 |
|------|---------|----------|------|
| **TXT** | MVP 필수 | 직접 읽기, 구분자 기반 회차 분리 | 가장 범용적 |
| **복사-붙여넣기** | MVP 필수 | 클라이언트에서 plain text 수신 | 실제 가장 많이 사용될 경로 |
| **DOCX** | MVP 필수 | `mammoth` 또는 `pandoc` 서버 파싱 | 구글독스, MS Word 사용자 |
| **HWPX** | Phase 2 | XML 기반 파싱 (ODF 호환) | 한컴오피스 신규 포맷 |
| **HWP (레거시)** | Phase 2~3 | `hwp.js` 또는 외부 변환 서비스 | 바이너리 포맷, 파싱 난이도 높음 |
| **EPUB** | Phase 3 | `epub.js` 또는 ZIP 해체 + XHTML | 기존 출간작 가져오기 |

#### 내보내기 (Export)

| 포맷 | 우선순위 | 용도 |
|------|---------|------|
| **TXT** | MVP 필수 | 범용 백업, 플랫폼 업로드 |
| **코덱스 JSON** | MVP 필수 | 설정 DB 백업/이전 |
| **코덱스 CSV** | Phase 2 | 스프레드시트 호환 |
| **플랫폼 포맷** | Phase 3 | 카카오페이지, 문피아, 노벨피아 맞춤 |

### 12.2 가져오기 흐름

```
[사용자: 파일 업로드 또는 텍스트 붙여넣기]
    ↓
POST /api/works/:workId/import
  - multipart/form-data (파일) 또는 { text, separator } (붙여넣기)
    ↓
[서버]
  1. 파일 → Supabase Storage에 원본 저장 (백업)
  2. 파일 유형 감지 → 해당 파서 선택
  3. analysis_job 생성 (type: batch_import_parse)
  4. 즉시 응답: { job_id, status: "processing" }
    ↓
[워커]
  1. 파일 파싱 → plain text 추출
  2. 회차 구분
     - TXT: 구분자 패턴 감지 ("1화", "제1장", "Chapter 1", 빈 줄 N개, ===)
     - DOCX: 페이지 브레이크 또는 헤딩 기반
     - 사용자 지정 구분자 우선
  3. 회차별 episodes INSERT (status: draft)
  4. (선택) 각 회차에 대해 설정 추출 잡 생성 (백그라운드)
  5. job.result: { episodes_created: 48, total_chars: 312000 }
    ↓
[클라이언트: 완료 알림]
  "48개 회차가 생성되었습니다. 설정 분석을 시작하시겠습니까?"
```

### 12.3 HWP 파싱 전략

HWP는 독자 바이너리 포맷으로 서버사이드 파싱이 까다롭다. 단계적 접근:

1. **Phase 2 — HWPX 우선 지원**: XML 기반이라 파싱 안정적. 한컴오피스 2018+ 기본 저장 포맷.
2. **Phase 2 — HWP 레거시 시도**: `hwp.js` 라이브러리로 텍스트 추출 시도. 실패율 모니터링.
3. **Phase 3 — 하이브리드**: 파싱 실패 시 "TXT로 변환 후 업로드" 가이드 제공. 또는 외부 변환 서비스(LibreOffice headless) 연동.

### 12.4 내보내기 흐름

```
POST /api/works/:workId/export
{
  "format": "txt",
  "episode_range": { "from": 1, "to": 100 },  // 선택, 기본 전체
  "include_codex": false
}

서버:
  1. 해당 회차 조회
  2. 포맷별 변환 (Phase 3에서 플랫폼 포맷)
  3. Supabase Storage에 임시 저장 (24시간 후 자동 삭제)
  4. 응답: { download_url, expires_at }
```

---

## 13. 권한·요금제·사용량 제한

### 13.1 플랜별 제한 매트릭스

| 제한 항목 | Free | Pro | Master |
|----------|------|-----|--------|
| 작품 수 | 1 | 3 | 무제한 |
| 코덱스 엔트리 수 (작품당) | 50 | 무제한 | 무제한 |
| 자동 추출 (월) | 3회 | 무제한 | 무제한 |
| 전체 모순 스캔 (월) | 3회 | 무제한 | 무제한 |
| 교정 분석 (월) | Post-MVP | Post-MVP | Post-MVP |
| 회차 버전 보관 수 | 10 | 50 | 50 |
| 파일 가져오기 | TXT만 | TXT, DOCX | 전체 |
| 내보내기 | TXT만 | TXT, JSON | 전체 (플랫폼 포맷 포함) |
| 복선 관리 | ❌ | ✅ | ✅ |
| 대사 일관성 | ❌ | ✅ | ✅ |
| 집필 통계 | 기본 | 상세 | 상세 |
| 장르 특화 기능 | ❌ | ❌ | ✅ |
| 플랫폼 포맷 변환 | ❌ | ❌ | ✅ |

### 13.2 사용량 확인 흐름

```
[API 미들웨어]

1. 요청 타입에 따라 확인할 key 결정
   - POST /codex → key: 'codex_entries'
   - POST /analysis (extract) → key: 'analysis_runs'
   - POST /works → key: 'works_count'

2. usage_counters에서 현재 월 값 조회
   SELECT value FROM usage_counters
   WHERE user_id = $1 AND ym = '2026-02' AND key = $2

3. 플랜별 한도와 비교
   - 한도 초과 → 403 PLAN_LIMIT_EXCEEDED 반환
   - 한도 이내 → 비즈니스 로직 실행 → 카운터 증가

4. 카운터 증가 (트랜잭션)
   INSERT INTO usage_counters (user_id, ym, key, value)
   VALUES ($1, $2, $3, 1)
   ON CONFLICT (user_id, ym, key)
   DO UPDATE SET value = usage_counters.value + 1, updated_at = now()
```

### 13.3 전환 트리거 구현

제품 기획서의 전환 트리거를 백엔드에서 구현하는 방법:

| 트리거 | 백엔드 구현 |
|--------|-----------|
| 설정 50개 제한 도달 | codex 생성 API에서 카운트 확인 → 49개일 때 "1개 남음" 응답 메타, 50개 도달 시 업그레이드 유도 에러 |
| 월 3회 자동 추출 소진 | analysis 생성 API에서 카운트 확인 → 0회 남음 시 미리보기만 제공 |
| 모순 감지 미리보기 | Free 사용자에게 모순 개수만 반환, 상세 내용은 Pro 필요 알림 |

---

## 14. RAG & 벡터 검색

### 14.1 임베딩 전략

임베딩은 `codex_entries`가 승인 완료될 때만 갱신한다. (실시간 갱신은 불필요한 비용)

```
[코덱스 승인/수정 시]
  1. 해당 엔트리의 기존 임베딩 삭제
  2. 텍스트 생성:
     "{name}. {category}. {description}. {attributes 주요 값}"
  3. 텍스트가 긴 경우 청크 분리 (512토큰 단위)
  4. 각 청크 → OpenAI Embedding API → vector(1536)
  5. codex_embeddings INSERT
```

### 14.2 검색 쿼리

코덱스 검색은 **관계형 검색 + 벡터 검색**을 결합한다.

```sql
-- 1단계: 키워드 매칭 (빠름, 정확)
SELECT id, name, category, description,
       ts_rank(to_tsvector('simple', name || ' ' || COALESCE(description, '')),
               plainto_tsquery('simple', $query)) as keyword_rank
FROM codex_entries
WHERE work_id = $work_id
  AND (name ILIKE '%' || $query || '%'
       OR description ILIKE '%' || $query || '%')
LIMIT 10;

-- 2단계: 벡터 유사도 (의미 기반)
SELECT ce.id, ce.name, ce.category,
       1 - (emb.embedding <=> $query_embedding) as similarity
FROM codex_embeddings emb
JOIN codex_entries ce ON ce.id = emb.codex_entry_id
WHERE emb.work_id = $work_id
ORDER BY emb.embedding <=> $query_embedding
LIMIT 10;

-- 3단계: 결과 병합 및 재순위
-- 키워드 정확 매칭 > 벡터 유사도 순으로 정렬
-- 중복 제거
```

### 14.3 모순 감지에서의 RAG 활용

```
[새 문단 텍스트] → 키워드 추출 → 관련 설정 검색
  - 키워드 매칭으로 직접 관련 설정 가져오기
  - 벡터 유사도로 간접 관련 설정 가져오기
  - 상위 N개 설정을 LLM 컨텍스트에 포함
  - "다음 설정과 새 텍스트가 모순되는지 판단하라"
```

---

## 15. 관측 가능성 & 운영

### 15.1 로깅 구조

| 로그 대상 | 기록 항목 |
|----------|----------|
| **API 요청** | request_id, user_id, method, path, status_code, latency_ms |
| **분석 잡** | job_id, type, input_length, model, token_usage, execution_time, error |
| **LLM 호출** | job_id, model, prompt_tokens, completion_tokens, cached_tokens, latency_ms |
| **인증** | user_id, auth_method, success, ip |

### 15.2 모니터링 지표

| 지표 | 알림 기준 |
|------|----------|
| 잡 큐 길이 | pending > 50개 |
| 잡 실패율 | 최근 1시간 > 10% |
| API 응답 시간 p95 | > 2초 |
| LLM 일일 비용 | > ₩50,000 |
| DB 연결 수 | > 80% pool |

### 15.3 도구

| 용도 | 도구 | 비용 |
|------|------|------|
| 웹 분석 | Vercel Analytics | 무료 (Vercel Pro 포함) |
| 사용자 행동 | PostHog (Cloud) | 무료 (월 100만 이벤트) |
| 에러 추적 | Sentry | 무료 (월 5,000 이벤트) |
| 서버 로깅 | Vercel Logs + Supabase Logs | 무료 |

### 15.4 안전장치

| 항목 | 제한 | 방법 |
|------|------|------|
| 동시 실행 잡 | 사용자당 2개 | analysis_jobs 카운트 확인 |
| 회차당 분석 | 10회/일 | usage_counters |
| 입력 텍스트 | 50,000자 | API 밸리데이션 |
| API Rate Limit | 60요청/분 | Vercel Edge Middleware |
| 자동 저장 | 30초 디바운스 | 클라이언트 측 |

---

## 16. 보안 & 개인정보 보호

### 16.1 데이터 보호

| 항목 | 방법 |
|------|------|
| 전송 암호화 | HTTPS (Vercel 기본) |
| 저장 암호화 | Supabase 기본 (AES-256) |
| 인증 토큰 | JWT (Supabase Auth, httpOnly 쿠키) |
| RLS | 모든 테이블에 Row Level Security 적용 |
| API 키 | 서버 환경변수, 클라이언트 노출 금지 |

### 16.2 원고 데이터와 LLM

작가의 원고는 민감 데이터이다. LLM 제공사로 전송되는 범위를 명확히 한다.

| 항목 | 정책 |
|------|------|
| LLM에 전송되는 데이터 | 분석 요청된 회차 원문 + 관련 코덱스 설정 요약 |
| LLM 제공사 데이터 보관 | OpenAI API: 학습에 미사용 (기본 정책) |
| 서비스 약관 명시 | "원고 데이터는 분석 목적으로만 AI에 전달되며, 외부 학습에 사용되지 않습니다" |
| 옵트아웃 | Phase 2에서 "AI 분석 시 원고 전송 범위" 설정 제공 고려 |

### 16.3 계정 삭제

GDPR/한국 개인정보보호법 준수를 위한 계정 삭제 시:

```
1. users 레코드 soft delete (30일 유예)
2. 30일 후 hard delete:
   - CASCADE로 works → episodes → codex → 등 전체 삭제
   - Supabase Storage의 파일 삭제
   - codex_embeddings 삭제
```

---

## 17. MVP 산출물 체크리스트

Phase 1 (Month 1~3) 백엔드에서 완성해야 하는 산출물 목록:

### 17.1 인프라 & 스키마

- [ ] Supabase 프로젝트 셋업 (DB, Auth, Storage)
- [ ] 전체 스키마 마이그레이션 (위 테이블 전체)
- [ ] RLS 정책 적용 (모든 테이블)
- [ ] 소셜 로그인 설정 (구글, 카카오)

### 17.2 핵심 CRUD

- [ ] 작품 CRUD API
- [ ] 회차 CRUD API + 자동 저장
- [ ] 회차 버전 스냅샷 + 롤백 API
- [ ] 코덱스 수동 등록/수정/삭제/검색 API
- [ ] 코덱스 관계 등록/조회 API

### 17.3 AI 분석 파이프라인

- [ ] analysis_jobs 테이블 + 워커 기본 구조
- [ ] 설정 추출 파이프라인 (extract_settings)
- [ ] 코덱스 제안 → 승인/거절 API + codex 반영 로직
- [ ] codex_changelog 자동 기록
- [ ] 기본 모순 감지 파이프라인 (full_contradiction_scan)
- [ ] 실시간 간이 체크 (inline_check) — 룰 기반 우선

### 17.4 벡터 검색

- [ ] pgvector 확장 활성화
- [ ] 코덱스 임베딩 생성/갱신 로직
- [ ] 시맨틱 + 키워드 결합 검색 API

### 17.5 사용량 & 요금제

- [ ] usage_counters 테이블 + 미들웨어
- [ ] Free/Pro/Master 플랜별 제한 적용
- [ ] 전환 트리거 응답 (한도 도달 시 업그레이드 유도)

### 17.6 파일 가져오기

- [ ] TXT 가져오기 (회차 자동 분리)
- [ ] DOCX 가져오기 (텍스트 추출 + 회차 분리)
- [ ] 복사-붙여넣기 가져오기
- [ ] TXT 내보내기

### 17.7 Post-MVP 후보

- [ ] 기본 교정 파이프라인 (proofread) — 맞춤법 + 웹소설 예외
- [ ] 교정 결과 인라인 하이라이트 좌표 체계

### 17.8 운영

- [ ] API 에러 응답 표준화
- [ ] request_id 로깅
- [ ] Sentry 에러 추적 연동
- [ ] 비용 모니터링 (LLM 토큰 사용량 집계)

---

## 18. 부록: 전체 스키마 요약

### 18.1 테이블 목록

| 테이블 | 설명 | Phase |
|--------|------|-------|
| `users` | 사용자 | MVP |
| `works` | 작품 | MVP |
| `episodes` | 회차 | MVP |
| `episode_versions` | 회차 스냅샷 | MVP |
| `codex_entries` | 설정 항목 | MVP |
| `character_relations` | 캐릭터 관계 | MVP |
| `codex_changelog` | 설정 변경 이력 | MVP |
| `codex_embeddings` | 설정 임베딩 | MVP |
| `codex_suggestions` | AI 추출 제안 | MVP |
| `contradictions` | 모순 | MVP |
| `foreshadowing` | 복선 | Phase 2 |
| `analysis_jobs` | 분석 잡 | MVP |
| `notifications` | 알림 | MVP (기본) |
| `usage_counters` | 사용량 카운터 | MVP |

### 18.2 테이블 관계 다이어그램

```
users
  └── works (1:N)
        ├── episodes (1:N)
        │     └── episode_versions (1:N)
        ├── codex_entries (1:N)
        │     ├── codex_changelog (1:N)
        │     └── codex_embeddings (1:N)
        ├── character_relations (1:N)
        ├── codex_suggestions (1:N)
        ├── contradictions (1:N)
        ├── foreshadowing (1:N)
        └── analysis_jobs (1:N)

users
  ├── notifications (1:N)
  └── usage_counters (1:N)
```

### 18.3 인덱스 전략

| 테이블 | 인덱스 | 용도 |
|--------|--------|------|
| episodes | (work_id, episode_number) UNIQUE | 회차 조회 |
| episodes | (work_id, status) | 상태별 필터 |
| codex_entries | (work_id, category) | 카테고리 필터 |
| codex_entries | (work_id, name) | 이름 검색 |
| codex_embeddings | IVFFlat (embedding) | 벡터 유사도 검색 |
| contradictions | (work_id, status) | 미해결 모순 조회 |
| analysis_jobs | (status) WHERE pending | 워커 잡 픽업 |
| notifications | (user_id, created_at) WHERE unread | 미읽음 알림 |

---

> **문서 이력**
>
> | 버전 | 날짜 | 변경 내용 |
> |------|------|----------|
> | v1.0 | 2026-02-27 | 초안 작성 |
