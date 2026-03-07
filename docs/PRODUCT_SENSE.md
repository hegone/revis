# Product Sense — What, Who, Why

> This document gives the agent (and new humans) enough product context to
> make good decisions when specs are ambiguous. Update this as the product evolves.

## What is this product?

Revis는 **한국 웹소설 작가를 위한 설정 관리 & 집필 보조 SaaS**다. 작가가 회차를 쓰면,
AI가 캐릭터·장소·아이템 등의 설정을 자동 추출하고, 회차 간 모순을 감지하며, 장기적으로는 한국어 교정을
제공하는 웹 기반 플랫폼이다. "AI가 대신 써주는 것"이 아니라 **"작가가 쓴 글의 세계관을
구조화하고 일관성을 지켜주는 것"**에 집중한다.

기술 스택: Next.js 14 + Tiptap 에디터 + Supabase (PostgreSQL + Auth) + OpenAI API (GPT-5 Nano) + Vercel.
수익 모델: 프리미엄 구독 (Free / Pro / Master).

## Who is it for?

### Primary Persona: 활동 연재 작가
- **Context:** 카카오페이지, 문피아, 노벨피아 등에서 유료 연재 중. 주 5~7일, 회당 5,000~7,000자.
  50화 이상 진행 중이거나 계획 중인 20~40대 작가.
- **Core need:** "수백 화에 걸친 설정을 깨뜨리지 않으면서 연재 속도를 유지"해야 한다.
- **Frustrations:** 노션/스프레드시트 수동 관리는 50화만 넘어가면 불가능. 복선을 잊고,
  설정이 꼬이고, 독자가 떠난다.

### Secondary Persona: AI 보조 집필 작가
- **Context:** AI로 초고를 생성하고 편집하는 신규 작가. 디시인사이드 AI 웹소설 갤러리 활동자.
- **Core need:** AI가 생성한 텍스트의 설정 일관성을 검증하고, 여러 세션에 걸친 세계관을
  통합 관리할 수 있어야 한다.

### Tertiary Persona: 지망생 작가
- **Context:** 첫 작품 준비 중. 세계관 구축 단계에서 체계적 도구 필요.
- **Core need:** 무료 플랜으로 시작, 설정 DB 구조를 배우며 연재 시작 후 유료 전환.

## What matters most?

Rank-ordered product values. When two design choices conflict, the higher value wins.

1. **반자동 신뢰 루프** — AI가 제안하고, 작가가 확인하고, 시스템이 기록한다.
   AI의 자동 결정은 없다. 작가의 최종 승인이 항상 필요하다. 이 루프가 끊기면 P0.
2. **에디터 집필 경험** — 에디터에서 글을 쓰고 자동 저장되는 과정이 끊김 없이 매끄러워야 한다.
   자동 저장 실패, 에디터 프리즈, 내용 유실은 P0 차단 이슈.
3. **데이터 정합성** — 코덱스(설정 DB)의 변경 이력이 완전해야 한다.
   회차와 설정의 연결이 항상 추적 가능해야 한다. 데이터 유실은 P0.
4. **비용 예측 가능성** — 모든 AI 호출은 잡으로 추적되고, 플랜별 상한이 있다.
   비용 폭주 없이 예측 가능한 운영이 가능해야 한다.
5. **존중하는 수익화** — 무료 플랜에서 핵심 기능을 충분히 체험할 수 있어야 한다.
   설정 50개 제한 등 자연스러운 전환 트리거를 사용하되, 결제를 압박하지 않는다.

## What does success look like?

| Metric                         | Phase 1 (3개월) | Phase 2 (7개월) | 12개월     |
|--------------------------------|----------------|----------------|-----------|
| 가입자 수                       | 100명           | 500명           | 2,000명    |
| WAU (주간 활성)                 | 30명            | 150명           | 600명      |
| 유료 전환율                     | —              | 5%             | 8%        |
| MRR                            | 0원            | 30만 원         | 208만 원   |
| 평균 설정 등록 수/유저           | 20개            | 50개            | 80개       |
| 주당 평균 작성 회차 수/유저      | 3회            | 5회             | 5회        |
| NPS                            | 30+            | 40+             | 50+       |

### North Star Metric

> **WAU × 주당 평균 작성 회차 수**

"작가들이 실제로 이 도구 위에서 글을 쓰고 있는가"를 측정한다.

## Core User Journeys

> These are the flows that must always work perfectly. Performance budgets,
> E2E tests, and reliability monitoring are anchored to these.

### Journey 1: 신규 사용자 → 작품 생성 → 첫 회차 작성
1. 소셜 로그인 (구글/카카오)으로 가입
2. 작품 생성 (제목, 장르, 플랫폼 선택)
3. 첫 회차 생성 → 에디터 진입
4. 원고 작성 또는 기존 원고 붙여넣기
5. 자동 저장 확인

- **Success criteria:** 가입 → 에디터에서 글 쓰기 시작까지 3분 이내.

### Journey 2: 일일 집필 루프 (핵심 반복 루프)
1. 로그인 → 작품 목록에서 진행 중 작품 선택
2. 최신 회차의 에디터 진입, 이전 저장 상태 복원
3. 원고 작성 (글자 수 실시간 카운트)
4. 자동 저장 30초 디바운스로 안전하게 저장
5. 작성 완료 후 상태 변경 (draft → reviewing)

- **Success criteria:** 에디터 로딩 < 2초. 자동 저장 누락 0건. 글자 수 정확.

### Journey 3: 설정 추출 → 코덱스 → 모순 감지
1. 회차 작성 완료 후 "분석" 버튼 클릭
2. AI가 설정 추출 → 제안 목록 표시 (신규/업데이트 구분)
3. 작가가 제안을 승인/수정/거절
4. 승인된 설정이 코덱스에 반영
5. 모순 감지 결과 표시 (심각도 + 위치 + 근거)
6. 모순 확인/해결/기각

- **Success criteria:** 분석 잡 완료 < 30초. 제안 승인 3클릭 이내. 모순 위치 정확.

### Future Journey 4: 한국어 교정 (Post-MVP candidate)
1. 에디터에서 "교정" 버튼 클릭
2. AI 교정 결과: 맞춤법/띄어쓰기/동음이의어 교정 표시
3. 웹소설 문체 예외 (의도적 파격) 자동 건너뜀
4. 작가가 교정을 수락/거절
5. 수락한 교정이 원고에 반영

- **Note:** 현재 Phase 1 MVP launch criteria에는 포함하지 않는다. 상용 공급자/범위 재승인 후 재개한다.
- **Success criteria:** 교정 완료 < 15초. 의도적 표현 오탐률 < 5%.

### Journey 5: 기존 원고 가져오기 (대량 Import)
1. 설정 > 가져오기에서 TXT/DOCX 파일 업로드 또는 텍스트 붙여넣기
2. 회차 자동 구분 (구분자 패턴 감지)
3. 미리보기 확인 → 가져오기 실행
4. 각 회차별 설정 추출 일괄 실행 (비동기)

- **Success criteria:** 100화 TXT 파일 가져오기 < 2분. 회차 구분 정확도 > 95%.

## What this product is NOT

- **"AI가 대신 써주는 도구"가 아니다.** Revis는 작가가 이미 쓴 글을 분석하고 관리하는 도구다.
  AI 대필 기능은 만들지 않는다.
- **소셜 네트워크가 아니다.** 팔로우, 댓글, 피드 없음. 작품은 철저히 개인 단위.
- **범용 글쓰기 도구가 아니다.** 한국 웹소설 장르(회귀물, 헌터물, 아카데미물 등)의
  특수 문법과 구조에 최적화된다. 일반 에세이/논문/기사 작성 도구가 아니다.
- **오프라인/로컬 앱이 아니다.** 클라우드 기반 SaaS. 로컬 전용 모드는 제공하지 않는다.
- **기업/팀 기능은 없다.** 작품은 개인 소유. 협업 편집, 팀 관리 기능은 스코프 밖.

## Tone & Voice

- **에러 메시지:** 구체적이고 도움이 되며, 절대 사용자를 탓하지 않는다.
  "원고를 저장할 수 없었어요. 네트워크 연결을 확인한 뒤 다시 시도해 주세요."
- **빈 상태:** 가능성을 열어주는 말투.
  "아직 등록된 설정이 없어요. 회차를 분석하면 설정을 자동으로 추출할 수 있어요."
- **확인:** 짧고 명확하게. "저장됐어요." / "설정이 승인됐어요."
- **AI 제안:** 압박하지 않는 제안 톤.
  "이런 설정 변화가 감지됐어요. 확인해 주세요." — 자동 적용하지 않는다.
- **수익화:** 압박하지 않는다.
  "무료 플랜의 설정 한도에 도달했어요. Pro 플랜으로 무제한 설정을 관리해 보세요."
  잠금 아이콘 사용 최소화.
- **전반적 톤:** 서재 같은 차분하고 전문적인 톤. 작가가 자신의 작품을 진지하게
  다루고 있다는 느낌. 과도한 감탄사나 이모지 없이.

## Product Specs

Detailed specs for individual features live in `docs/product-specs/`.
Each spec follows the template in `docs/product-specs/TEMPLATE.md`.

Agents must read the relevant spec before implementing or modifying a feature.
If no spec exists for a non-trivial feature, create one before writing code.
