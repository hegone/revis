# REV-6 Proofread Engine Evaluation

> 2026-03-06 · Step 1 design note · Linear `REV-6`

## Context

- 현재 브랜치(`chore/proofread-direction-reset`)에는 `src/features/proofread/` 구현이 없고, step1 시점의 repo truth는 계획 문서만 존재한다.
- 다만 `origin/main@9c901ed52c90f7330bca9593aa68c38d44722f8f`에는 이전 proofread 슬라이스가 남아 있다. 재사용 후보 기준점은 `src/core/types/proofread.ts`, `src/features/proofread/services/proofread-service.ts`, `src/features/proofread/services/correction-applier.ts`, `src/features/proofread/actions.ts`, `src/features/proofread/data/proofread-repository.ts`다.
- 그 이전 슬라이스의 `ProofreadResult = { corrections, skipped, stats }`와 좌표 기반 apply 흐름은 step2 이후에도 그대로 유지하는 편이 안전하다.
- 따라서 step1의 목적은 새 엔진을 바로 고정하는 것이 아니라, 후보를 제품 acceptance 기준으로 비교하고 "어댑터가 반드시 제공해야 하는 최소 입력면"을 문서로 잠그는 것이다.
- 이 문서는 조사/계약 고정용이다. `< 15초` latency 증명과 실제 offset 호환성 검증은 step2/step5 PoC에서 닫는다.

## Decision

- **POC 1순위 후보:** `바른`(bareun.ai) 교정 API
- **병행 확인 후보:** `바른한글` 온라인 API / 오프라인 SDK
- **배제:** 공개 웹 기반 `한국어 맞춤법/문법 검사기(old_speller)`를 프로덕션 의존성으로 쓰지 않는다.
- **보류:** step1에서는 proofread 타입 파일을 새로 만들지 않는다. 현재 브랜치에 proofread boundary 자체가 없어서, 계약 초안은 이 문서에서 먼저 잠그고 step2에서 `src/core/types/proofread.ts`, `src/features/proofread/types.ts`, `src/features/proofread/services/*`로 옮긴다.

## Evaluation Criteria

| Candidate | Korean quality fit | License / commercial fit | Self-host / offline | Offset surface | Fast-path risk | Rate-limit / usage policy | Step1 verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `바른` API | 높음 | 상용 도입 전제 | 기본은 cloud, 폐쇄망 설치는 별도 협의 성격 | 공식 문서 예시상 `begin_offset`, `length`, `revised_blocks` 등 span-like 정보 노출 | 중간 | 공식 문서에 큰 제약 없이 auto scale 설명, 다만 공개 SLA/숫자 한도는 없음 | **POC 1순위** |
| `바른한글` API / SDK | 높음 | 상용 도입 전제 | 온라인 API + 오프라인 API/DLL/SDK 제공 | 공개 문서만으로는 응답 좌표 구조 미확인 | 중간 | 공개 호출 제한/가격/SLA 미공개 | **견적 + 샘플 payload 확인 후 2순위** |
| `한국어 맞춤법/문법 검사기(old_speller)` 공개 웹 | 높음 | 공식 안내상 개인/학생 비상업만 허용 | 없음 | UI 수준은 가능하지만 공식 API/구조화 응답 없음 | 높음 | 상업적/자동화 사용 근거 부족 | **프로덕션 후보 제외** |

## Candidate Notes

### 1. `바른` API

**Why it fits**

- 공식 docs 기준으로 교정기 API를 제공하고, 응답 예시에서 `begin_offset`, `length`, `origin.content`, `revised_blocks` 같은 span 매핑용 정보를 노출한다.
- cloud 사용 가이드가 있고, REST보다 gRPC가 더 빠르다고 명시되어 있어 sync fast path 실험이 가능하다.
- 문서상 "오타 교정" 외에도 복합명사, 신조어, 준말 같은 한국어 교정 시나리오를 다룬다고 설명한다.

**Risks**

- 기본 전제는 외부 cloud 의존이다. 온프렘/폐쇄망 설치는 별도 협의 성격으로 보이고, 공개 문서만으로는 일반 self-host 제품처럼 확정할 수 없다.
- 공식 문서가 "처리량 제약이 크지 않다"고 설명하지만, 공개된 hard limit / SLA / p95 latency 수치는 없다.
- 공식 샘플 기준으로 일부 `revised_blocks.origin.length`는 `0`인데 `origin.content`는 채워져 있다. 현재 PoC는 top-level block만 action 대상으로 삼고, span length는 `length > 0 ? length : origin.content.length`로 복원한다. nested block은 top-level merged block과 겹쳐 step3/4 전에는 직접 노출하지 않는다.
- JS/TS 서비스의 offset 계산은 UTF-16 code unit 기준이므로 current PoC request는 `encoding_type: UTF16`으로 맞춘다. astral character가 섞인 본문에서 live API offset이 실제로 동일 기준인지 step2/step5 검증이 필요하다.

**Step1 assessment**

- 현재 acceptance에서 가장 중요한 "결정적 span + 빠른 request/response 경로"에 가장 근접한 후보다.
- step2는 이 후보를 우선 어댑터 PoC 대상으로 삼고, representative 본문 3종 latency를 별도 측정한다.

### 2. `바른한글` 온라인 API / 오프라인 SDK

**Why it fits**

- 공식 안내 기준으로 온라인 API, 오프라인 API, 오프라인 DLL/SDK를 모두 제공한다.
- Linux/Windows/macOS/Android와 C/C++/C#/PHP/Java/Python 연동을 명시해 두어 self-host 또는 폐쇄망 요구가 생겨도 선택지가 넓다.
- 한국어 맞춤법/문법 검사기 계열의 상용화 경로라서 한국어 품질 기대치는 높다.

**Risks**

- 공개 페이지에서 payload 구조, 좌표 제공 여부, suggestion 후보 구조를 확인할 수 없다.
- 호출 제한, 과금, SLA, 평균 응답 속도도 공개 자료만으로는 판단하기 어렵다.
- 즉, 품질 기대치는 높지만 step2에 바로 들어갈 만큼 기계 계약이 명확하지 않다.

**Step1 assessment**

- procurement / 온프렘 옵션으로는 매력적이지만, 실제 `ProofreadResult` 매핑 가능성은 샘플 응답을 받아 보기 전까지 미확정이다.
- step2 착수 전에 vendor sample payload 또는 trial endpoint를 먼저 확보해야 한다.

### 3. 공개 웹 `한국어 맞춤법/문법 검사기(old_speller)`

**Why it is tempting**

- 한국어 품질 벤치마크로는 유용하고, 수동 비교 기준선으로 쓰기 쉽다.

**Why it is rejected**

- 공식 안내가 "개인이나 학생만 비상업적 용도로 사용"으로 제한돼 있어 SaaS 프로덕션 의존성으로 채택할 수 없다.
- 공식 API, SDK, self-host 안내가 없다.
- UI 기반 결과는 있더라도 `paragraphIndex + startOffset + endOffset` 계약으로 안정적으로 끌어오기 어렵다.

**Step1 assessment**

- 프로덕션 후보가 아니라 QA benchmark 후보로만 취급한다.

## Screened-Out Alternative

### LanguageTool

- 장점은 명확하다. 공개 HTTP API가 `offset`/`length`를 노출하고 self-host 경로도 있다.
- 하지만 step1 조사 시점에는 official public docs/API만으로 Korean 지원을 확정하지 못했다.
- 따라서 REV-6의 한국어 proofread MVP 후보에서는 제외한다.

## Reusable Contract From Prior Proofread Flow

현재 브랜치에는 proofread 타입이 없지만, `origin/main@9c901ed52c90f7330bca9593aa68c38d44722f8f:src/core/types/proofread.ts`와 `origin/main@9c901ed52c90f7330bca9593aa68c38d44722f8f:src/features/proofread/services/correction-applier.ts` 기준의 이전 계약은 다음 필드를 요구했다.

```ts
type ProofreadResult = {
  corrections: Correction[];
  skipped: SkippedItem[];
  stats: {
    totalErrors: number;
    totalSuggestions: number;
    totalSkipped: number;
  };
};

type Correction = {
  id: string;
  type: "spelling" | "spacing" | "homophone" | "redundant" | "style";
  severity: "error" | "suggestion" | "style";
  location: {
    paragraphIndex: number;
    startOffset: number;
    endOffset: number;
  };
  original: string;
  suggestion: string;
  reason: string;
  canAutoFix: boolean;
};

type SkippedItem = {
  text: string;
  reason:
    | "intentional_exclamation"
    | "onomatopoeia"
    | "mimetic_word"
    | "ellipsis_fragment"
    | "intentional_short_sentence"
    | "dialogue_style"
    | "sound_effect";
  paragraphIndex: number;
};
```

### Contract Implications

- apply path의 실제 hard requirement는 저장된 job result 안의 `Correction.id`, `location`, `original`, `suggestion`이다.
- action input은 `jobId + correctionId`로 canonical correction을 조회하고, `suggestion`은 caller가 다른 대체안을 적용하고 싶을 때만 쓰는 optional override로 둔다.
- UI와 결과 피드는 `type`, `severity`, `reason`, `SkippedItem`도 필요하다.
- `stats`는 provider가 아니라 service에서 합성해도 된다. 현재 계약에서는 `severity: "suggestion"`과 `severity: "style"`을 모두 `totalSuggestions`로 집계한다.
- `canAutoFix`는 현재 사용자 가치보다 계약 호환성 때문에 유지하는 필드에 가깝다. step2에서는 일단 `true` 기본값 또는 rule-based 산출로 두고, 필요성이 없으면 후속 step에서 축소를 검토한다.

## Internal Adapter Contract Draft

step1 기준의 내부 표준 인터페이스는 provider-specific raw JSON이 아니라, service가 받아서 `ProofreadResult`로 정규화할 수 있는 최소 finding shape를 먼저 고정한다.

```ts
type GrammarCheckerFinding = {
  provider: "bareun" | "barunhangul";
  providerRuleId: string | null;
  original: string;
  suggestion: string;
  message: string;
  span:
    | {
        basis: "document";
        startOffset: number;
        endOffset: number;
      }
    | {
        basis: "paragraph";
        paragraphIndex: number;
        startOffset: number;
        endOffset: number;
      };
  category: string | null;
  providerSeverity: "error" | "warning" | "style" | null;
  metadata?: Record<string, unknown>;
};

interface GrammarCheckerAdapter {
  check(input: {
    contentText: string;
    paragraphs: string[];
  }): Promise<{
    findings: GrammarCheckerFinding[];
    rawResponse: unknown;
  }>;
}
```

### Mapping Rules

1. provider는 **정확한 span**을 줘야 한다. span이 없으면 MVP 후보에서 탈락시킨다.
2. provider span이 문서 전체 기준이면 service가 newline index를 이용해 `paragraphIndex/startOffset/endOffset`로 변환한다.
3. provider는 최소한 deterministic하게 문서 span을 복원할 수 있는 정보(`begin_offset + length` 등)를 줘야 한다. span 정보 자체가 없는 provider는 MVP 후보에서 제외한다.
4. `type`, `severity`, `reason`, `canAutoFix`, `stats`는 service-owned field로 본다.
5. 웹소설 문체 예외 skip 판단은 adapter가 아니라 step3 rule layer에서 담당한다.

## Recommendation For Step2

1. `바른` API를 우선 PoC로 붙여서 실제 payload와 offset 기준을 검증한다.
2. 동시에 `바른한글` 쪽에는 샘플 payload / trial endpoint / 가격 / 호출 제한 / offline 운영 조건을 확인한다.
3. PoC acceptance는 "작은 본문 1회 요청이 결정적 결과 + exact 좌표 + editor apply 호환"으로 둔다.
4. 공개 웹 검사기는 benchmark input/output 비교용으로만 쓴다. 제품 의존성으로 넣지 않는다.

## Open Questions

- `바른` cloud 응답의 span이 UTF-16 code unit 기준인지, code point 기준인지 확인이 필요하다.
- `바른한글` API/SDK가 구조화된 좌표 응답을 주는지, 아니면 HTML/문장 단위 설명만 주는지 샘플 확보가 필요하다.
- representative 본문 3종(짧은 대사 중심, 일반 서술문, 긴 회차) latency 기준을 step5 전에 어디까지 확정할지 결정이 필요하다.
- 이 문서만으로는 `교정 완료 < 15초` acceptance가 증명되지 않는다. 해당 항목은 PoC와 benchmark 결과가 나온 뒤에만 닫는다.

## Reference Links

- `바른` docs root: `https://docs.bareun.ai/`
- `바른` product site: `https://www.bareun.ai/`
- `바른한글` order / product overview: `https://nara-speller.co.kr/barunhangul/order/`
- `바른한글` guide: `https://nara-speller.co.kr/barunhangul/guide/`
- 공개 `한국어 맞춤법/문법 검사기`: `https://speller.cs.pusan.ac.kr/PnuWebSpeller/`
- LanguageTool public HTTP API: `https://dev.languagetool.org/public-http-api.html`
- LanguageTool supported languages: `https://languagetool.org/languages/`
