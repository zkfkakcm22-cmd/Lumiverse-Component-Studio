# 0.1.1 · Android 렌더링 및 탭 스크롤 수정

## 확인하고 수정한 결함

0.1.0의 `characterFor()`가 `spindle.chats.get(chatId)`를 호출하면서 사용자 ID를 생략했습니다. 공식 1.3.0의 일반 확장 설치 경로는 scope를 별도로 지정하지 않으면 operator 범위로 설치합니다. 이 범위에서 `chats.get(chatId, userId)`의 두 번째 인자는 필수입니다.

공식 `WorkerHostContentApi.handleChatsGet`과 `WorkerHost.resolveEffectiveUserId`의 실제 코드를 읽어 실행했을 때, 기존 호출은 `userId is required for operator-scoped extensions` 오류를 반환했습니다. 수정 호출은 올바른 캐릭터 ID를 반환했습니다. 이는 사용자 활성화 설정과 별개의 코드 결함입니다. 실제 기기의 과거 로그가 없으므로 모든 관찰 증상의 원인이 이것 하나였다고 단정하지는 않습니다.

이 오류가 발생하면 render 처리기는 패치를 반환하지 못해 원문이 표시 파이프라인에 남고, 자동 지침 주입도 중단됩니다. 알 수 없는 JSX 태그는 Markdown·HTML 정화 단계에서 사라질 수 있으므로, 편집 원문에는 있지만 채팅에는 아무것도 보이지 않는 현상이 가능합니다. HTML로 이스케이프된 호출문은 일반 텍스트로 남을 수도 있습니다.

수정본은 render와 지침 주입 양쪽에서 요청의 `userId`를 전달합니다. 기존 설정 저장 경로와 schema는 유지하며 설정 마이그레이션·덮어쓰기·채팅 수정은 하지 않습니다.

## 요청한 9개 항목 조사

| 항목 | 공식 소스 확인과 수정 |
|---|---|
| 1. 첫인사/AI 표시 | `BubbleMessageDefault`는 greeting.content와 생성 내용을 같은 `MessageContent`에 messageId/chatId와 함께 전달합니다. `MinimalMessage`도 같은 본문 컴포넌트를 사용합니다. 저장된 첫인사만 별도의 render API를 사용하는 구조는 확인되지 않았습니다. 실제 messageId가 없는 카드 편집 미리보기는 별개입니다. |
| 2. 처리기 호출·인자 | `display-message-preprocess.service.ts`가 `{origin:'render',userId,chatId,messageId,isUser,extra:{role,is_user}}`를 전달합니다. worker는 msg.ctx를 그대로 콜백에 넘깁니다. 실제 본체 호출은 ‘서버 render’, 수동 진단 재실행은 ‘진단 재실행’으로 구분합니다. |
| 3. ID·범위 | operator 범위에 필요한 사용자 ID를 채팅 조회에 전달합니다. 실제 chatId/characterId와 컴포넌트별 연결 판정을 진단에 기록합니다. 프런트엔드의 characterId가 일시적으로 비어 있을 때에만 같은 chatId의 서버 마커에 든 캐릭터 ID를 보조 사용합니다. 다른 chatId의 마커는 표시하지 않습니다. |
| 4. 파싱·속성 | 파싱 실패·필수 속성 누락·타입 오류·조건 불일치를 구분해 표시합니다. 저장 원문 검사는 최근 30개 메시지를 읽기 전용으로 확인합니다. 태그 속의 임의 JS를 평가하지 않습니다. |
| 5. 정화 | 공식 healFormattingArtifacts, 인용부호 처리, Markdown, richHtmlSanitizer와 reconcileMessageHtml을 거쳐 data-component-studio/data-no-island 보존을 검사했습니다. 정화기 단독 성공만으로 전체 표시 성공이라고 판단하지 않습니다. |
| 6. 메시지 구조 | 공식 createDOMHelper.listMessageElements의 실제 반환을 확인했습니다. 공인 API가 반환하는 루트만 사용하며, 그 루트 자체의 Shadow DOM까지 탐색하도록 보완했습니다. 실제 루트 수·고유 마커 수·프레임 수를 진단합니다. |
| 7. 프레임 | 공식 createDOMHelper.createSandboxFrame으로 Shadow DOM에 마운트·해제하는 경로를 검사했습니다. 실제 기기에서는 내부 스크립트의 응답으로 실행 여부를 구분합니다. 6초 동안 응답이 없으면 프레임 생성과 실행을 구분한 오류를 표시합니다. 별도 샌드박스 테스트 버튼도 추가했습니다. |
| 8. 자동 주입 | 같은 사용자 ID 누락을 수정했습니다. 실제 기존 요청에서 주입한 태그·위치·텍스트 길이·메시지 개수를 기록합니다. 지침 전문이나 대화는 기록하지 않습니다. 주입 0개와 실패를 구별합니다. 별도 LLM 호출은 하지 않습니다. |
| 9. 진단 | 스튜디오 상단 ‘렌더링 진단’에서 서버 기록, 원문 검사, 표시 다시 처리, 샌드박스 테스트, 선택·복사 가능한 보고서를 제공합니다. 세션 내 기록 수를 제한하고 사용자별로 분리합니다. |

스크린샷의 생성 호출에는 `sceneTime="2026-03-10 21:30"`, `EST`처럼 원래 시간 규약과 다른 값이 있습니다. 이들은 현재 문자열 속성 검사에서 호출 전체를 거부하는 조건이 아닙니다. 카드가 렌더링된 뒤 시각이 ‘미확인’으로 나오는 문제와 카드 자체가 보이지 않는 문제를 구분해야 합니다. 이 업데이트는 해당 원문이나 사용자 지침을 임의로 바꾸지 않습니다.

## 캐시와 다른 확장

0.1.0은 설정을 저장한 뒤 메시지의 표시 캐시를 갱신하지 않았습니다. 처음 비활성화·미연결 상태로 표시된 첫인사가 캐시에 남을 수 있습니다. 0.1.1은 최초 설정 로드 및 서버 저장 완료 시 공개 `ctx.display.invalidate(['*'])`를 호출합니다. 진단 화면에서도 직접 다시 처리할 수 있습니다.

공식 `useDisplayRegex.fetchDisplayPreprocess`에는 다른 확장이 표시 소유권을 가진 채팅을 해당 resolver로 보내고 백엔드로 폴백하지 않는 분기가 있습니다. 스튜디오는 다른 확장의 소유권이나 설정을 강제로 바꾸지 않습니다. ‘원문 재검사는 마커 생성 성공 → 실제 서버 render 기록 없음 → DOM 마커 없음’이면 이 분기와 표시 캐시·후속 표시 규칙을 점검할 근거가 됩니다. 실제 사용자의 조합에서 어느 분기가 실행됐는지는 진단 결과로 확인해야 합니다.

공식 태그 interceptor는 이 커밋에서 쌍 태그를 인식하며 `<Tag ... />`를 그대로 지원하지 않습니다. 따라서 기존 호출 형식을 임의로 바꾸거나 이 API만 연결해 해결됐다고 처리하지 않았습니다.

## 스크롤 수정

공식 `TabPanelContent`는 바깥 컨테이너만 height:100%로 만들고, 확장에 돌려주는 tab.root에는 높이가 지정되어 있지 않습니다. 0.1.0은 그 안에 100% 높이 요소를 넣어 계산 기준이 끊겼고, Shadow DOM 안의 cs-app도 높이 제약이 없었습니다.

수정본은 tab.root → 전용 wrapper → cs-app → studio까지 높이·min-height:0를 연결하고, studio를 실제 세로 overflow 영역으로 만듭니다. 코드·미리보기의 가로 스크롤은 유지합니다. 이 확장이 소유한 화면 안의 일반 wheel/단일 손가락 move만 상위로 전파하지 않으며 preventDefault는 하지 않습니다. 다중 터치·Ctrl+wheel은 기존 호스트로 전달하고 전역 이벤트 리스너를 제거하지 않습니다. 진단 보고서의 scroll 항목에서 실제 기기의 가시 높이와 내용 높이를 확인할 수 있습니다.

## 검사 결과와 한계

- `npm run build`, `npm run check` 통과.
- 자동 검사 40개 통과: [원본 로그](test-output-0.1.1.txt).
- 공식 스캐너·정화·샌드박스 계약 검사 통과: [원본 로그](upstream-check-0.1.1.txt).
- 공식 operator 오류 재현과 수정, 첫인사/생성 메시지 전처리→정화→DOM 경로 확인: [원본 로그](render-pipeline-0.1.1.txt).
- 검증 스크립트: `scripts/check-render-pipeline.mjs`.
- 원본 채팅 및 기존 컴포넌트 설정 쓰기: 검사 경로에서 0회.

공식 소스 통합 검사는 DB·WebSocket·매크로 환경을 어댑터로 대체하고 해당 실제 함수들을 실행한 것입니다. Android APK·실제 서버 전체·실제 브라우저의 CSP 집행·손가락 제스처를 실행한 검사와 다릅니다. 사용자 기기의 렌더링·스크롤 성공은 업데이트 후 확인이 필요합니다.

기준 커밋: Lumiverse staging `b72145fb2d049d1d1dce0cd3094bd3e7565cb9c1` (backend/frontend 1.3.0). 조사 시 원격 staging도 같은 커밋이었습니다.

주요 공식 경로:

- [기본 설치 범위](https://github.com/prolix-oc/Lumiverse/blob/b72145fb2d049d1d1dce0cd3094bd3e7565cb9c1/src/routes/spindle.routes.ts)
- [채팅 조회 및 사용자 범위](https://github.com/prolix-oc/Lumiverse/blob/b72145fb2d049d1d1dce0cd3094bd3e7565cb9c1/src/spindle/worker-host-content-api.ts)
- [표시 처리기 호출](https://github.com/prolix-oc/Lumiverse/blob/b72145fb2d049d1d1dce0cd3094bd3e7565cb9c1/src/services/display-message-preprocess.service.ts)
- [캐시와 resolver 경로](https://github.com/prolix-oc/Lumiverse/blob/b72145fb2d049d1d1dce0cd3094bd3e7565cb9c1/frontend/src/hooks/useDisplayRegex.ts)
- [메시지 DOM 및 샌드박스 API](https://github.com/prolix-oc/Lumiverse/blob/b72145fb2d049d1d1dce0cd3094bd3e7565cb9c1/frontend/src/lib/spindle/dom-helper.ts)
- [탭 컨테이너](https://github.com/prolix-oc/Lumiverse/blob/b72145fb2d049d1d1dce0cd3094bd3e7565cb9c1/frontend/src/components/panels/TabPanelContent.tsx)

## 업데이트 방법

1. 기존 Component Studio의 **업데이트**를 누릅니다. 삭제·재설치나 SpyHUD JSON 재가져오기는 필요하지 않습니다.
2. 확장을 비활성화했다가 활성화하고 앱 화면을 새로고침하거나 앱을 다시 엽니다.
3. 스튜디오에 **0.1.1**이 표시되는지 확인합니다.
4. 원래 채팅을 열고 스튜디오의 ‘렌더링 진단 → 표시 다시 처리’를 누릅니다.
5. 계속 안 보이면 ‘현재 채팅 원문 검사 → 서버 진단 불러오기’를 누른 뒤 보고서를 확인합니다. 필요하면 같은 영역의 샌드박스 테스트도 실행합니다.

진단 보고서에는 원문·속성값·코드·지침 전문을 넣지 않습니다. chatId/characterId/messageId와 단계별 결과는 포함합니다. 진단 기록은 기존 설정과 분리되어 있으며 확장 재시작 시 초기화됩니다.
