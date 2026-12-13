# SpyHUD · FIELD LINK — Lumiverse 개인용 이식 초안

사용자가 제공한 Riru JSX와 미리보기의 디자인 및 속성 규약을 기반으로 한 표시 전용 Spindle 확장입니다. 원본 메인 프롬프트는 수정하지 않고 사용합니다. 별도 AI 호출이나 외부 네트워크 요청, 데이터베이스 수정은 수행하지 않습니다.

## 설치 전 확인

대상: Lumiverse 백엔드/프론트엔드 1.3.0, Android ARM64 및 PC. 공식 최신 개발자 문서의 `spindle.registerMessageContentProcessor`와 `origin: "render"`를 사용합니다. 사용자의 실제 1.3.0 빌드에서 API 존재 여부, HTML sanitizer, 스타일 격리, 접기 UI 및 리롤 호환성은 아직 검증되지 않았습니다. 설치 전 전체 데이터 백업을 권장합니다.

1. ZIP을 풀고 `spindle.json`의 `github`, `homepage` 두 값을 실제 저장소 URL로 변경합니다. `author`도 원하는 표시로 변경할 수 있습니다.
2. 재배포 권한이 있는 경우에만 새 GitHub 저장소 루트에 `spindle.json`, `dist/` 및 나머지 파일을 올립니다. 외부 공개가 필요하지 않은 개인용 설치 방법이 해당 빌드에서 지원되는 경우 그 방법을 우선 사용해도 됩니다. ZIP 직접 설치나 비공개 저장소 설치 지원 여부는 미확인입니다.
3. Lumiverse 확장 메뉴에서 저장소 URL을 입력하여 설치합니다. `chat_mutation` 권한은 공식 메시지 처리 API의 필수 권한입니다. 본 코드에서는 `render`에서만 값을 반환하고 생성·편집·스와이프 저장 단계에서는 아무것도 변경하지 않습니다.
4. 확장을 활성화합니다. 실패하면 비활성화하여 원래 표시 방식으로 돌아갈 수 있습니다.

## 캐릭터 설정

- 웨이드 캐릭터 카드에 원본 SPY THRILLER RP ENGINE을 사용합니다. 기존 상태창 출력과 호출 규칙을 보존합니다. 메인 프롬프트에 이미 포함된 SpyHUD 지침을 다른 곳에 중복 추가하지 않습니다.
- 공통 프리셋의 Header/Footer 전용 블록은 이 채팅에 한해 끕니다. 토글이 공통 프리셋 전체에 적용되는 버전이라면 다른 채팅으로 돌아갈 때 다시 켭니다.
- STRICT MARKUP의 예외는 활성화된 캐릭터별 상태창도 포함하도록 설정합니다.
- SpyHUD와 일치하는 기존 표시 정규식이나 HTML 변환이 있으면 중복 활성화하지 않습니다.
- 원본 임무 및 기타 로어북은 별도로 그대로 이전해야 합니다. 이 확장에는 캐릭터 카드/로어북이 포함되지 않습니다.

## 테스트

`example-tag.txt`의 호출문은 사용자가 제공한 미리보기 값을 이용한 테스트 데이터입니다. 실제 RP 지침이나 기존 서사에 추가하지 마세요. 테스트용 채팅의 어시스턴트 메시지 맨 아래에 단독 행으로 넣고 표시를 확인하세요. 일반 유저 메시지에는 렌더링하지 않습니다.

- 실제 출력은 기본 접힘. 예제에 `defaultMissionOpen="true" defaultPeopleOpen="true"`를 추가하면 기본 펼침.
- 2026-03-16T01:15:00Z → 베를린 02:15, 3/16 월요일, UTC+1 / 뉴욕 21:15, 3/15 일요일, UTC-4.
- mission을 비임무로 변경하면 임무 구역 전체 숨김. 인물 구역은 유지.
- 시간 제한 빈 값이면 행 숨김. 두 요청이 모두 비어도 임무 중에는 빈 요청 박스 제목 유지.
- 새로고침, 리롤, 채팅 이동, 앱 재시작, 장문 메시지, Palette 적용 시 확인.
- 메시지 편집창/내보내기에는 HTML이 아니라 원본 호출문이 남아야 합니다.
- 호출문이 표시되지 않으면 확장 로그 및 실제 사용 버전의 API를 먼저 확인하세요. 태그가 생성되지 않는다면 프롬프트, 태그만 보이면 렌더링, HTML이 깨지면 sanitizer 및 후속 정규식을 확인합니다.

## 파일

- `dist/backend.js`: 실제 설치용 JavaScript 및 원본 소스(별도 빌드 불필요).
- `spindle.json`: 확장 매니페스트(저장소 주소를 교체해야 함).
- `example-tag.txt`: 원본 데이터 기반 테스트 호출문.
- `preview.html`: 단독 브라우저 미리보기(실제 Lumiverse 렌더러 검증이 아님).
- `tests/test.cjs`: Node.js 모의 Spindle 테스트. `node tests/test.cjs`.

## 이식상의 차이

JSX/useState 대신 HTML details/summary와 CSS를 사용합니다. Radio, MapPin, Headphones, ChevronDown 아이콘은 외부 라이브러리 없이 간단한 기호로 대체했습니다. 원래 색상, 여백, 최대 너비, 폰트 계열과 조건부 행 구성은 최대한 유지했습니다. 폰트는 기기 설치 여부에 따라 달라질 수 있습니다. 접힘 상태는 메시지 DOM이 재생성될 때 기본값으로 초기화될 수 있습니다. 서버가 시간을 계산하므로 기기 현지 시각을 참조하지 않습니다. 유효하지 않거나 미완성인 태그는 변환하지 않습니다. 사용자의 실제 배포 빌드에서 확인되지 않은 부분은 성공으로 간주하지 않습니다.

공식 문서:
- https://docs.lumiverse.chat/backend-api/message-content-processor/
- https://docs.lumiverse.chat/frontend-api/html-islands/
- https://docs.lumiverse.chat/getting-started/manifest/
