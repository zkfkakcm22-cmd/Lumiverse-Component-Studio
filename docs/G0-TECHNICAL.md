# G0 기술 검증 · 구현 결정

검사 기준일: 2026-12-14 (한국 시간).

## 공식 근거

공식 저장소: https://github.com/prolix-oc/Lumiverse

- 기본 `main`의 HEAD는 `d60addb2f0064b358bff7edf51d1c8bfc815908e`, package.json은 1.2.5였습니다.
- 대상 1.3.0을 확인하기 위해 `staging`의 `b72145fb2d049d1d1dce0cd3094bd3e7565cb9c1`을 따로 확인했습니다. backend·frontend package.json 모두 1.3.0입니다.
- 따라서 main만 보고 1.3.0 API를 지원한다고 추정하지 않았습니다. 아래 계약 검사는 이 1.3.0 커밋을 기준으로 합니다.

| 확인한 공식 경로 | 근거 |
|---|---|
| `developer-docs/docs/backend-api/message-content-processor.md` | `origin: render`는 비영속 표시 변환, 저장 원문·내보내기·프롬프트와 분리 |
| `src/spindle/worker-host.ts` | chat_mutation·interceptor 권한 검사 및 이벤트 등록 |
| `frontend/src/lib/spindle/sandbox-frame.ts` | opaque-origin 프레임, 엄격한 CSP, 인라인 스크립트, 자동 높이, HTTP 대응 UUID |
| `frontend/src/lib/richHtmlSanitizer.ts` | data-* 속성과 이스케이프된 원문 표시 보존 |
| `frontend/src/lib/spindle/state-selectors.ts` | 공개 `chat.active` 선택자로 현재 방·캐릭터 확인 |
| `developer-docs/docs/frontend-api/ui-placement.md` | Drawer 탭 등록, 한국어 검색·사이드바 노출 |
| `developer-docs/docs/backend-api/storage.md` | 확장별 사용자 저장소 |
| `src/spindle/manager.service.ts` | 배포 빌드 정적 보안 스캔 |

웹 문서:

- https://docs.lumiverse.chat/backend-api/message-content-processor/
- https://docs.lumiverse.chat/frontend-api/dom-helper/
- https://docs.lumiverse.chat/frontend-api/html-islands/
- https://docs.lumiverse.chat/backend-api/interceptors/
- https://docs.lumiverse.chat/backend-api/storage/
- https://docs.lumiverse.chat/getting-started/manifest/
- https://docs.lumiverse.chat/getting-started/capabilities/

## 결정한 구조

1. 백엔드는 등록된 활성 컴포넌트를 방·캐릭터·메시지 대상에 따라 선택합니다.
2. 메시지의 **render 경로에서만** 완전한 호출문을 파싱합니다. 쓰기 경로에서는 반환값이 없습니다.
3. 호출 속성은 JSON 데이터가 됩니다. 호출문 속의 임의 JS 표현식은 평가하지 않습니다.
4. 화면에는 `data-component-studio` 마커와 이스케이프된 호출문을 넣습니다. 저장된 메시지·스와이프는 그대로입니다.
5. 프런트엔드는 공개 메시지 루트에서 이 마커를 찾아 Shadow DOM 안에 호스트 샌드박스를 붙입니다.
6. 코드는 샌드박스에서만 실행합니다. 이벤트·스타일·React 상태도 그 프레임 안에 머뭅니다.
7. 프롬프트 자동 주입은 별도의 interceptor에 두며 기본값은 꺼짐입니다. 기존 캐릭터 카드나 프리셋을 덮어쓰지 않습니다.

다른 확장의 display resolver 소유권을 가져오지 않습니다. Lumiverse 내부 모듈을 설치용 코드에서 import하지 않습니다. `app_manipulation`, `generation`, `cors_proxy`, 파일시스템·프로세스 실행 권한을 요구하지 않습니다.

## 지원 여부

| 항목 | 구현·검증 범위 |
|---|---|
| JSX / TSX | Sucrase 변환 후 React 19 런타임. 타입은 제거되며 정적 타입 검사는 하지 않음 |
| React Hooks | useState 상호작용 확인. 나머지 Hooks는 번들 React에서 제공되나 개별 동작 전부를 시험하지 않음 |
| 조건부 렌더링·이벤트 | JSX와 JavaScript 예제 동작 검사 |
| 아이콘 | 번들 lucide-react. 명시적 import 지원. Riru 스타일 전역 이름도 제공하되 브라우저 기본 전역과 겹치는 이름은 명시적 import 필요 |
| HTML + CSS + JS | 격리 문서에서 실행. 속성 템플릿 자동 이스케이프 |
| JavaScript / TypeScript | render(props, root, assets)와 기본 내보내기 |
| 날짜·IANA·서머타임 | 브라우저 Intl 사용. 표준 시간대 데이터 정확성은 해당 WebView의 Intl 데이터에 의존 |
| Tailwind | 번들 기본 유틸리티 일부. 임의 값 클래스·플러그인·모든 변형은 자동 생성하지 않음. 누락된 스타일은 컴포넌트 CSS로 이식 |
| 외부 npm 패키지 | React·react-dom·lucide-react만 require 매핑. 임의 npm 설치·외부 URL import 불가 |
| Riru 전용 API | `riru.sendMessage` 등은 자동 호환되지 않음. 호출 주입·메시지 전송 API를 샌드박스에 노출하지 않음 |
| CSS 범위 | 별도 문서 + Shadow DOM. host Palette가 프레임 외곽을 꾸미는 영향은 실기기 확인 필요 |
| HTTP/LAN | crypto.randomUUID·secure-context 전제 없음. 공식 정적 검사 통과. 실제 LAN 배포는 미검증 |
| PC·Android | 같은 공식 웹 API 경로 사용. 실제 배포 앱 설치·제스처·백그라운드 복귀 미검증 |

‘범용’은 등록·연결·파싱·실행 구조가 컴포넌트 이름에 의존하지 않는다는 뜻입니다. 다른 플랫폼의 임의 코드를 무수정으로 실행한다는 뜻은 아닙니다. 호환 범위 밖 기능은 원본을 보관하고 변환본을 따로 편집합니다.

## 저장·격리

- 원본 코드 `originalSource`와 편집본 `source`를 분리합니다. 컴파일 결과는 별도로 표시하며 원본에 덮어쓰지 않습니다.
- 원본 지침 `originalPrompt`도 별도로 보관합니다. 제공되지 않은 전문은 지어내지 않습니다.
- 자동 저장은 단일 쓰기 큐와 revision 검사로 충돌을 막습니다.
- 프런트엔드 응답은 요청한 user/session에 지정해 반환합니다.
- userStorage와 채팅 조회의 실제 멀티유저 operator 설치 조합은 통합 검증하지 않았으므로 일반 사용자 범위 설치를 대상으로 합니다.
- 입력 코드가 렌더링 프레임을 무한 반복시키는 CPU 문제까지 격리한다고 주장하지 않습니다.

## 설치 방식 결정

스튜디오 확장 자체는 Lumiverse의 공식 GitHub 설치 경로를 사용합니다. 그 뒤의 컴포넌트는 확장 내부 JSON 가져오기만으로 추가합니다. ZIP 직접 설치나 비공개 GitHub 저장소 설치가 된다고 단정하지 않습니다.
